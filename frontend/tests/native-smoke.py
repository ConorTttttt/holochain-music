"""Run compiled React against the real offline MusicApp and licensed tone fixture."""
import json
import os
from pathlib import Path
import subprocess
from test_v1_app_server import ApiTests

ApiTests.setUpClass()
try:
    api = ApiTests()
    url = f"http://127.0.0.1:{api.port}/react/#token={api.token}"
    for path in ("/react/assets-manifest.json", "/react/src/main.tsx", "/react/assets/../index.html",
                 "/react/assets/%2e%2e/index.html", "/react/assets/index.js.map",
                 "/react/assets/aistudio/server_8d26ff6e.py"):
        assert api.req("GET", path, token=False)[0] == 404, path
    first = {"id": "baadbeef12345678", "name": "Temporary", "tracks": [api.track.file_id]}
    assert api.req("POST", "/api/playlists", {"playlists": [first]})[0] == 200
    first["name"] = "Renamed"
    assert api.req("POST", "/api/playlists", {"playlists": [first]})[0] == 200
    assert api.app.library.playlists() == [first]
    assert api.req("POST", "/api/playlists", {"playlists": []})[0] == 200
    script = Path(__file__).with_suffix(".mjs")
    subprocess.run(["node", str(script)], input=json.dumps({
        "url": url, "screenshots": os.environ.get("HM_SCREENSHOTS"),
    }), text=True, check=True)
    assert api.app.library.playlists()[0]["name"] == "Favourites"
finally:
    ApiTests.tearDownClass()
