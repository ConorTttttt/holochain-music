"""The generated asset allow-list cannot expose arbitrary package files."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from holochain_music.server import react_static


class ReactStaticTests(unittest.TestCase):
    def test_manifest_allowlists_only_hashed_entry_assets(self):
        with TemporaryDirectory() as tmp:
            ui = Path(tmp)
            root = ui / "react"
            (root / "assets").mkdir(parents=True)
            (root / "index.html").touch()
            js = "assets/index-Abcdef12.js"
            css = "assets/index-Ghijkl34.css"
            for name in (js, css, "assets/draft-Abcdef12.js", "assets/index-Abcdef12.js.map"):
                (root / name).touch()
            manifest = root / "assets-manifest.json"

            def declare(file):
                manifest.write_text(json.dumps({
                    "index.html": {"isEntry": True, "file": file, "css": [css]},
                }), encoding="utf-8")

            declare(js)
            self.assertEqual(set(react_static(ui)), {"/react/", f"/react/{js}", f"/react/{css}"})
            for name in ("../app.js", "/etc/passwd", "assets/index-Abcdef12.js.map",
                         "assets/%2e%2e/index-Abcdef12.js", "assets/other-Abcdef12.js"):
                with self.subTest(name=name):
                    declare(name)
                    self.assertEqual(react_static(ui), {})
