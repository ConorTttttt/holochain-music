"""Order identifiers shared by the artist, verifier and listener."""
import hashlib
import re


def album_token(album_id, files):
    ids = sorted(files)
    if (not re.fullmatch("[a-f0-9]{32}", album_id or "") or len(set(ids)) != len(ids)
            or len(ids) < 2 or not all(re.fullmatch("[a-f0-9]{64}", i) for i in ids)):
        raise ValueError("invalid album contents")
    return album_id + "." + hashlib.sha256(",".join(ids).encode()).hexdigest()


def receipt_id(note, file_id):
    # Keep the v1 licence ID format. The signed ID commits to the private
    # order (including a random reference) and this particular track.
    return hashlib.sha256(f"music-order-v1/{file_id}/{note}".encode()).hexdigest()[:32]


def receipt(note, grant):
    if not note or not note.startswith(("Purchase WAV ", "Album ")):
        return None
    parts = note.split(" ")
    body = grant["body"]
    if (len(parts) != 7 or not re.fullmatch("[a-f0-9]{32}", parts[-1])
            or body.get("licence_id") != receipt_id(note, body["file_id"])):
        return None
    product, token, price, unit, network, recipient, reference = parts
    return dict(product=product, album_id=token.split(".")[0] if product == "Album" else None,
                price=price, unit=unit, network=network, recipient=recipient,
                reference=reference, issued_at=body["issued_at"], licence_id=body["licence_id"])
