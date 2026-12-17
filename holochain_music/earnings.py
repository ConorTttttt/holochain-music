"""Artist-local sales journal. No listener identities or key material."""
from contextlib import closing
import sqlite3
import time


def create_journal(db):
    db.execute("""CREATE TABLE IF NOT EXISTS music_sales (
        request TEXT PRIMARY KEY REFERENCES rentals(request),
        artist TEXT NOT NULL, dna TEXT NOT NULL, recipient TEXT NOT NULL,
        unit_index TEXT NOT NULL, symbol TEXT NOT NULL, product TEXT NOT NULL,
        release_id TEXT NOT NULL, title TEXT NOT NULL, price TEXT NOT NULL,
        settled INTEGER NOT NULL)""")


def record_sale(db, policy, request, accepted):
    """Called in the same transaction as the unique payment reservation."""
    product, _, price, *_ = request["note"].split()
    release = request.get("album_id") if product == "Album" else request["file_id"]
    title = request.get("track_title") or release
    db.execute("INSERT INTO music_sales VALUES (?,?,?,?,?,?,?,?,?,?,?)", (
        request["request_hash"], policy["artist"], policy["dna"], policy["recipient"],
        policy["index"], policy["symbol"], product, release, title, price,
        accepted["timestamp"] // 1_000_000))


def account(policy):
    return dict(dna=policy["dna"], recipient=policy["recipient"],
                unit_index=policy["index"], symbol=policy["symbol"])


def dashboard(artist, verifier=None, error=None):
    path = artist.root / "unyt-rentals.sqlite3"
    sales, used = [], set()
    if path.is_file():
        with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
            db.row_factory = sqlite3.Row
            tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            if "rentals" in tables:
                used = {r[0] for r in db.execute("SELECT request FROM rentals")}
            if "music_sales" in tables:
                sales = [dict(r) for r in db.execute("""
                    SELECT dna, recipient, unit_index, symbol, product, release_id, title,
                           price, settled, memo, state
                    FROM music_sales JOIN rentals USING(request)
                    WHERE artist=? ORDER BY settled DESC, memo""", (artist.me,))]
    albums = {}
    if any(s["product"] == "Album" for s in sales):
        albums = {a["album_id"]: a["title"] for a in artist.my_albums()}
    for s in sales:
        if s["product"] == "Album":
            s["title"] = albums.get(s["release_id"], "Album " + s["release_id"][:8])
    pending = []
    for r in artist.requests():
        if r["granted"] or r["request_hash"] in used:
            continue
        if r["note"].startswith(("Rental 24h ", "Purchase WAV ", "Album ")):
            pending.append(dict(product=r["note"].split()[0], received=r["received_at"],
                                title=("Album " + r["album_id"][:8] if r.get("album_id")
                                       else r["track_title"])))
    now = int(time.time())
    return dict(sales=sales, pending=pending, as_of=now,
                account=account(verifier.policy) if verifier else None,
                balance=verifier.balance if verifier else None,
                status=verifier.status if verifier else error or "Automatic verification is off")
