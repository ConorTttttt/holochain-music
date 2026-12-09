"""Validate the native React build manifest for serving and packaging."""
import json
from pathlib import Path
import re


_REACT_ASSET = re.compile(r"assets/[a-zA-Z0-9_-]+-[a-zA-Z0-9_-]{8}\.(js|css)")
_REACT_MIME = {"js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8"}


def react_static(ui: Path) -> dict[str, tuple[str, str]]:
    # Read the build manifest once per server. Only declared, hashed JS/CSS
    # files are exposed. The manifest itself is private to the application.
    root = ui / "react"
    try:
        manifest = json.loads((root / "assets-manifest.json").read_text(encoding="utf-8"))
        entry = manifest["index.html"]
        names = {entry["file"], *entry.get("css", [])}
        if entry["isEntry"] is not True or not (root / "index.html").is_file():
            return {}
        result = {"/react/": ("react/index.html", "text/html; charset=utf-8")}
        for name in names:
            match = _REACT_ASSET.fullmatch(name)
            asset = root / name
            if (not match or not asset.is_file()
                    or asset.resolve() != root.resolve() / name):
                return {}
            result[f"/react/{name}"] = (f"react/{name}", _REACT_MIME[match[1]])
        return result
    except (OSError, ValueError, KeyError, TypeError):
        return {}
