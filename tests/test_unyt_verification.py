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

    def test_payment_to_encrypted_wav(self):
        self.check_audio("stream")

    def test_permanent_purchase(self):
        self.request.update(kind="perpetual-personal", note=self.request["note"].replace(
            "Rental 24h 2.50", "Purchase WAV 10.00"))
        self.policy["purchase_price"] = "10.00"
        self.accept["amount"] = {"0": "10"}
        self.commit["amount"] = {"0": "-10"}
        # Even a rental paying the full purchase price must not qualify.
        self.assertIsNone(match_payment(self.row, self.request, self.policy, time.time()))
        self.commit["details"]["Commitment"]["payload"] = {"SimpleNote": "Purchase " + "a" * 32}
        for policy in [dict(self.policy, purchase_price=None), dict(self.policy, purchase_price="12")]:
            self.assertIsNone(match_payment(self.row, self.request, policy, time.time()))
        self.assertIsNone(match_payment(self.row, dict(self.request, kind="stream"), self.policy, time.time()))
        del self.policy["price"]
        self.check_audio("perpetual-personal")

    def check_audio(self, kind):
        """Exercise the real artist, verifier, grant and storage with local transport."""
        import wave
        from unittest.mock import patch
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
        from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey
        from holochain_music.artist import ArtistService, ArtistError
        from holochain_storage.package import (
            create_package, decrypt_package, manifest_digest, public_key_bytes,
        )
        from music_catalogue.content_grants import ContentGrantError, unwrap_content_grant

        root = self.artist.root
        signer = Ed25519PrivateKey.generate()
        listener = X25519PrivateKey.generate()
        bridge = Mock(whoami={"agent": "artist"})
        keys = Mock()
        keys.artist_ed25519.return_value = signer
        deliver = Mock(return_value={"delivered": True})
        artist = ArtistService(bridge=bridge, keys=keys, host_root=root, deliver=deliver)
        artist.automatic_rentals = True
        source = root / "sample.wav"
        with wave.open(str(source), "wb") as wav:
            wav.setparams((1, 2, 44100, 0, "NONE", ""))
            wav.writeframes(bytes(range(256)) * 64)
        manifest, key = create_package(source, artist.cas, signer, chunk_size=4096)
        keys.content_key.return_value = key
        fid = manifest["body"]["file_id"]
        track = dict(file_id=fid, manifest_sha256=manifest_digest(manifest), title="Fixture")
        directory = artist.files / fid
        directory.mkdir()
        (directory / "track.json").write_text(json.dumps(track))
        (directory / "manifest.json").write_text(json.dumps(manifest))
        artist.my_tracks = Mock(return_value=[track])
        body = dict(track, schema="holochain-music/inbox-access-request/v1",
                    listener_agent="listener", kind=kind, note=self.request["note"],
                    x25519_public_hex=listener.public_key().public_bytes_raw().hex())
        bridge.call.return_value = [dict(body=body, action_hash="req",
                                        received_at_us=self.request["received_at"] * 1000000)]
        self.config.write_text(json.dumps(dict(self.policy, tracks=[fid])))
        verifier = RentalVerifier(artist, self.config)
        with self.assertRaises(ArtistError):
            artist.grant(request_hash="req", kind=kind)
        verifier.reconcile([dict(self.row, status="Unavailable")])
        deliver.assert_not_called()
        verifier.reconcile([self.row])
        RentalVerifier(artist, self.config).reconcile([self.row])
        deliver.assert_called_once()
        delivery = deliver.call_args.kwargs
        self.assertEqual(delivery["listener"], "listener")
        self.assertEqual(delivery["grant"]["kind"], kind)
        grant = json.loads(delivery["grant"]["grant_json"])
        if kind == "stream":
            expiry = grant["body"]["expires_at"]
            self.assertEqual(expiry - grant["body"]["issued_at"], 86400)
        else:
            self.assertNotIn("expires_at", grant["body"])
            self.assertEqual(grant["body"]["terms"], "perpetual-personal-use")
            expiry = grant["body"]["issued_at"] + 365 * 86400
        trusted = public_key_bytes(signer)

        def unwrap(private):
            return unwrap_content_grant(grant, trusted_artist=trusted, owner_agent="artist",
                                        listener_agent="listener", recipient_private=private,
                                        signed_manifest=manifest)

        with self.assertRaises(ContentGrantError):
            unwrap(X25519PrivateKey.generate())
        output = root / "test-only.wav"
        decrypt_package(manifest, artist.cas, output, unwrap(listener), trusted)
        self.assertEqual(output.read_bytes(), source.read_bytes())
        with patch("music_catalogue.content_grants.time.time", return_value=expiry):
            if kind == "stream":
                with self.assertRaises(ContentGrantError):
                    unwrap(listener)
            else:
                later = root / "one-year-later.wav"
                decrypt_package(manifest, artist.cas, later, unwrap(listener), trusted)
                self.assertEqual(later.read_bytes(), source.read_bytes())
