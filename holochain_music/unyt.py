"""Optional artist-side Unyt Sandbox reader. No payment input from the web UI."""
from __future__ import annotations

from collections import Counter
from contextlib import closing
from decimal import Decimal
from .orders import album_token
from .earnings import create_journal, record_sale
import json
import logging
from pathlib import Path
import re
import sqlite3
import subprocess
import threading
import time

LOG = logging.getLogger(__name__)


def amount(tx, index, expected):
    units = tx["amount"]
    if not isinstance(units, dict) or set(units) != {index}:
        return False
    raw = units[index]
    return (isinstance(raw, str) and bool(re.fullmatch(r"-?[0-9]{1,24}(?:\.[0-9]{1,18})?", raw))
            and Decimal(raw) == expected)


def match_payment(row, request, policy, now):
    """Return the two action hashes and reference for one direct incoming pay."""
    try:
        purchase = request["kind"] == "perpetual-personal"
        album = request["note"].startswith("Album ")
        if album:
            aid, files = request["album_id"], request["album_files"]
            if not purchase or request["file_id"] not in files or not set(files) <= set(policy["tracks"]):
                return
            rate = policy.get("album_prices", {}).get(aid)
            if not rate or Decimal(rate) >= sum(Decimal(policy.get("track_prices", {}).get(
                    fid, policy["purchase_price"])) for fid in files):
                return
        elif purchase:
            rate = policy.get("track_prices", {}).get(request["file_id"], policy.get("purchase_price"))
        else:
            rate = policy.get("price")
        if (not rate or request["kind"] not in ("stream", "perpetual-personal") or request["granted"]
                or request["file_id"] not in policy["tracks"]):
            return
        product = "Purchase WAV" if purchase else "Rental 24h"
        if album:
            product = "Album " + album_token(aid, files)
        prefix = f"{product} {rate} " + "{symbol} {dna} {recipient} ".format(**policy)
        note = request["note"]
        ref = note[len(prefix):]
        if not note.startswith(prefix) or not re.fullmatch("[a-f0-9]{32}", ref):
            return
        tx = row["accept"]
        commit, = tx["history"]
        receiver = policy["recipient"]
        payer = commit["creator"]
        if (row["status"] != "Completed" or tx["tx_type"] != "Accept"
                or tx["creator"] != receiver or tx["counterparty"] != [payer]
                or payer == receiver or not re.fullmatch(r"uhCAk[\w-]{48}", payer, re.ASCII)
                or commit["tx_type"] != "Commitment" or commit["counterparty"] != [receiver]
                or commit["history"] != [] or tx["id"] == commit["id"]
                or not all(re.fullmatch(r"uhCkk[\w-]{48}", v, re.ASCII)
                           for v in (tx["id"], commit["id"]))):
            return
        details = commit["details"]["Commitment"]
        if details["proposal_hash"] is not None or details["payload"] != {"SimpleNote": ("Album " if album else "Purchase " if purchase else "Rental ") + ref}:
            return
        price = Decimal(rate)
        if not (amount(tx, policy["index"], price) and amount(commit, policy["index"], -price)):
            return
        start = request["received_at"]
        if (type(start) is not int or type(commit["timestamp"]) is not int
                or type(tx["timestamp"]) is not int or not now - 86400 <= start <= now
                or not start * 1000000 <= commit["timestamp"] <= tx["timestamp"] <= now * 1000000):
            return
        return tx["id"], commit["id"], ref
    except (KeyError, TypeError, ValueError, AttributeError):
        return


class RentalVerifier:
    def __init__(self, artist, config):
        self.artist = artist
        self.policy = p = json.loads(Path(config).read_text(encoding="utf8"))
        prices = [p[k] for k in ("price", "purchase_price") if k in p]
        for field, length in (("track_prices", 64), ("album_prices", 32)):
            values = p.get(field, {})
            if not isinstance(values, dict) or (values and "purchase_price" not in p) or any(
                    not re.fullmatch("[a-f0-9]{%d}" % length, key) for key in values):
                raise ValueError("Invalid " + field)
            prices.extend(values.values())
        if not (p["artist"] == artist.me and p["sandbox"] is True
                and re.fullmatch(r"uhC0k[\w-]{48}", p["dna"], re.ASCII)
                and re.fullmatch(r"uhCAk[\w-]{48}", p["recipient"], re.ASCII)
                and re.fullmatch(r"[A-Za-z][A-Za-z0-9]{0,11}", p["symbol"])
                and prices and all(re.fullmatch(r"(0|[1-9][0-9]{0,7})(\.[0-9]{1,6})?", value)
                                   and Decimal(value) > 0 for value in prices)
                and re.fullmatch("[0-9]+", p["index"])
                and isinstance(p["tracks"], list) and p["tracks"]
                and all(isinstance(t, str) and t for t in p["tracks"])):
            raise ValueError("Invalid Sandbox rental policy")
        self.db = artist.root / "unyt-rentals.sqlite3"
        self.stopping = threading.Event()
        self.status = "Starting Unyt Sandbox reader"
        self.worker = threading.Thread(target=self.run, daemon=True)
        self.proc = None
        self.balance = None

    def reconcile(self, rows):
        requests = self.artist.requests()
        references = Counter(r["note"].split(" ")[-1] for r in requests
                             if r.get("note", "").startswith(("Rental 24h ", "Purchase WAV ", "Album ")))
        with closing(sqlite3.connect(self.db)) as db:
            db.execute("""CREATE TABLE IF NOT EXISTS rentals (
                request TEXT PRIMARY KEY, acceptance TEXT UNIQUE, commitment TEXT UNIQUE,
                memo TEXT UNIQUE, state TEXT NOT NULL)""")
            create_journal(db)
            for req in requests:
                if self.stopping.is_set():
                    return
                matches = [(m, row["accept"]) for row in rows if (m := match_payment(row, req, self.policy, time.time()))]
                if len(matches) != 1 or not req.get("request_hash"):
                    continue
                payment, accepted = matches[0]
                if references[payment[2]] != 1:
                    continue
                key = req["request_hash"]
                # Commit the reservation before any external side effect. An
                # interrupted delivery stays reserved for operator review.
                with db:
                    inserted = db.execute("INSERT OR IGNORE INTO rentals VALUES (?,?,?,?,'reserved')",
                                          (key, *payment)).rowcount
                    if inserted:
                        record_sale(db, self.policy, req, accepted)
                if not inserted:
                    continue
                self.artist.grant(request_hash=key, kind=req["kind"], verified=True)
                with db:
                    db.execute("UPDATE rentals SET state='issued' WHERE request=?", (key,))
            count = db.execute("SELECT count(*) FROM rentals WHERE state='reserved'").fetchone()[0]
            self.status = (f"{count} payment deliveries need review" if count else
                           "Unyt Sandbox connected · checking accepted payments every 30 seconds")

    def run(self):
        try:
            with subprocess.Popen(["node", str(Path(__file__).with_name("unyt-reader.mjs"))],
                                  stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
                                  encoding="utf8") as proc:
                self.proc = proc
                try:
                    proc.stdin.write(json.dumps(self.policy) + "\n")
                    proc.stdin.flush()
                    for line in proc.stdout:
                        if self.stopping.is_set():
                            break
                        try:
                            data = json.loads(line)
                            if isinstance(data, dict) and "balance" in data:
                                value = data["balance"]
                                self.balance = (dict(amount=value, at=int(time.time())) if isinstance(value, str)
                                                and re.fullmatch(r"-?[0-9]{1,30}(?:\.[0-9]{1,18})?", value)
                                                else None)
                                continue
                            if not isinstance(data, list):
                                raise ValueError("Unavailable history")
                            self.reconcile(data)
                        except Exception:
                            self.status = "Unyt verification paused · check reader and delivery log"
                            LOG.exception("Sandbox rental verification failed")
                finally:
                    proc.kill()
        except Exception:
            LOG.exception("Cannot run Unyt Sandbox reader")
        finally:
            self.status = "Unyt reader stopped · check configuration and restart Music"

    def stop(self):
        self.stopping.set()
        if self.proc is not None:
            self.proc.kill()
        self.worker.join(timeout=20)
