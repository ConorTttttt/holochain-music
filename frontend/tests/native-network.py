"""Run React against two real native conductors and the existing MoQ fixture."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import threading

from holochain_music.artist import normalise_wav
from holochain_music.server import serve
from test_v1_e2e_flow import EndToEndFlow, poll
from test_v1_app_player import Recorder, wait_state
from v1_fixtures import write_tone


def expose(app, fixture):
    server, url = serve(app)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    fixture.addCleanup(server.server_close)
    fixture.addCleanup(server.shutdown)
    return url.replace("/#token=", "/react/#token=")


def main():
    if os.environ.get("HOLOCHAIN_MUSIC_E2E") != "1":
        raise SystemExit("Set HOLOCHAIN_MUSIC_E2E=1 with the pinned native dependencies installed.")
    fixture = EndToEndFlow()
    try:
        fixture.setUp()
        artist, listener = fixture.make_app("artist"), fixture.make_app("listener")
        for app in (artist, listener):
            app.start()
            assert app.online, app.status_message
        assert artist.agent and listener.agent and artist.agent != listener.agent
        wav = fixture.base / "network.wav"
        expected = fixture.base / "canonical.wav"
        write_tone(wav, seconds=30, rate=44100, channels=2, extra_chunk=True)
        normalise_wav(wav, expected)
        script = Path(__file__).with_suffix(".mjs")
        result = subprocess.run(["node", str(script)], text=True, capture_output=True, timeout=1100,
                                input=json.dumps({"artist": expose(artist, fixture),
                                                  "listener": expose(listener, fixture), "wav": str(wav),
                                                  "screenshots": os.environ.get("HM_SCREENSHOTS")}))
        if result.returncode:
            # Do not propagate a launcher URL if the browser reported a navigation error.
            import re
            raise AssertionError(re.sub(r"#token=[A-Za-z0-9_-]+", "#token=[redacted]", result.stderr))
        report = json.loads(result.stdout)
        file_id = report["file_id"]
        own = artist.library.meta(file_id)
        assert own and own["manifest_sha256"] == report["manifest_sha256"]
        assert artist.library.verify_complete(file_id)
        assert report["source"] == "streaming"
        assert sum(r.bytes for r in Recorder.instances) > 0
        assert listener.library.meta(file_id)["grant_kind"] == "perpetual-personal"
        poll(lambda: listener.library.verify_complete(file_id), 120, "download completion")
        assert listener.offline_readiness(file_id)["state"] == "ready"
        for app in (artist, listener):
            app.stop()
        offline = fixture.make_app("listener")
        offline.start(offline=True)
        assert offline.agent == listener.agent
        assert offline.library.playlists()[0]["name"] == "Favourites"
        assert offline.library.history()
        report["offline"] = offline.offline_readiness(file_id)["state"]
        Recorder.instances = []
        offline.player.play(file_id)
        playback = wait_state(offline.player, {"finished", "error"}, 60)
        assert (playback["state"], playback["source"]) == ("finished", "offline"), playback
        pcm = expected.read_bytes()[44:]
        assert Recorder.instances[-1].bytes == len(pcm)
        assert Recorder.instances[-1].digest.hexdigest() == hashlib.sha256(pcm).hexdigest()
        report["offline_pcm_bytes"] = len(pcm)
        export = offline.export_wav(file_id, fixture.base / "export.wav")
        assert export.read_bytes() == expected.read_bytes()
        report["canonical_wav_sha256"] = hashlib.sha256(export.read_bytes()).hexdigest()
        removed = offline.remove_download(file_id)
        assert removed["removed_bytes"] > 0
        assert offline.library.meta(file_id)["grant_kind"] == "perpetual-personal"
        assert offline.offline_readiness(file_id)["state"] != "ready"
        report["removed_encrypted_bytes"] = removed["removed_bytes"]
        print(json.dumps(report, indent=2))
    finally:
        fixture.doCleanups()


if __name__ == "__main__":
    main()
