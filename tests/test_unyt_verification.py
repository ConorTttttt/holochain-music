"""Offline fixtures for direct Unyt pay, acceptance and grant dispatch."""
import copy
import json
from pathlib import Path
import tempfile
import time
import unittest
from unittest.mock import Mock

from holochain_music.unyt import RentalVerifier, match_payment


class Verification(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.artist = Mock(root=Path(tmp.name), me="artist")
        self.config = self.artist.root / "policy.json"
        receiver, sender = ("uhCAk" + c * 48 for c in "rs")
        dna = "uhC0k" + "d" * 48
        ref = "a" * 32
        self.policy = dict(artist="artist", sandbox=True, dna=dna, recipient=receiver,
                           price="2.50", symbol="HF", index="0", tracks=["song"])
        self.config.write_text(json.dumps(self.policy))
        now = int(time.time())
        self.request = dict(file_id="song", kind="stream", granted=False, received_at=now-20,
                            request_hash="req", note=f"Rental 24h 2.50 HF {dna} {receiver} {ref}")
        self.artist.requests.return_value = [self.request]
        self.commit = dict(id="uhCkk" + "c"*48, tx_type="Commitment", history=[],
                           creator=sender, counterparty=[receiver], timestamp=(now-10)*1000000,
                           amount={"0": "-2.5"}, details={"Commitment": {
                               "proposal_hash": None, "payload": {"SimpleNote": "Rental " + ref}}})
        self.accept = dict(id="uhCkk" + "b"*48, tx_type="Accept", creator=receiver,
                           counterparty=[sender], history=[self.commit], timestamp=(now-5)*1000000,
                           amount={"0": "2.500"})
        self.row = dict(status="Completed", accept=self.accept)

    def verify(self, rows=None):
        RentalVerifier(self.artist, self.config).reconcile([self.row] if rows is None else rows)

    def test_one_grant_across_restarts(self):
        self.verify()
        self.verify()
        self.request["request_hash"] = "another"
        self.verify()
        self.artist.grant.assert_called_once_with(request_hash="req", kind="stream", verified=True)

    def test_rejections(self):
        for obj, changes in [
            (self.row, dict(status="OutstandingActionBy")),
            (self.request, dict(file_id="other", kind="perpetual-personal", granted=True, received_at=0)),
            (self.policy, dict(index="2", price="1", symbol="X", dna="other", recipient="other")),
            (self.accept, dict(creator="other", counterparty=[], tx_type="Receipt", timestamp=0,
                               id="bad", history=[], amount={"0": "2.49"})),
            (self.commit, dict(timestamp=1, amount={"0": "+2.50"}, history=[{}], counterparty=[])),
            (self.commit["details"]["Commitment"], dict(payload={"SimpleNote": "wrong"}, proposal_hash="x")),
        ]:
            for key, value in changes.items():
                with self.subTest(key=key, value=value):
                    old, obj[key] = obj[key], value
                    self.assertIsNone(match_payment(self.row, self.request, self.policy, time.time()))
                    obj[key] = old
        for value in [2.5, "NaN", "2.5e0", "2.500000000000001", "-2.5"]:
            self.accept["amount"] = {"0": value}
            self.verify()
        self.artist.grant.assert_not_called()

    def test_ambiguous(self):
        self.verify([self.row, copy.deepcopy(self.row)])
        self.artist.requests.return_value.append(dict(self.request, request_hash="copy"))
        self.verify()
        self.artist.grant.assert_not_called()

    def test_interrupted_delivery_never_reissues(self):
        self.artist.grant.side_effect = OSError("delivery interrupted")
        with self.assertRaises(OSError):
            self.verify()
        self.verify()
        self.artist.grant.assert_called_once()

    def test_wrong_artist(self):
        self.artist.me = "other"
        with self.assertRaises(ValueError):
            self.verify()
