"""Stage the optional native React build without copying extra build files."""
from pathlib import Path
import shutil
import sys

from holochain_music.react_assets import react_static


def main(source_ui: Path, destination_ui: Path) -> None:
    if not (source_ui / "react").exists():
        return
    assets = react_static(source_ui)
    if not assets:
        raise SystemExit("Invalid native React asset manifest. Rebuild with npm run build.")
    files = [name for name, _ in assets.values()] + ["react/assets-manifest.json"]
    for name in files:
        target = destination_ui / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source_ui / name, target)
        target.chmod(0o644)


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
