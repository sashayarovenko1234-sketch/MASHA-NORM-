"""Bundle only runtime files, excluding user settings, SQLite and API keys."""
from pathlib import Path
import sys
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
output = Path(sys.argv[1]) if len(sys.argv)>1 else root.parent / "ATLAS-TRAVEL-EN-local.zip"
runtime = ["scripts/server.py", "scripts/airfares.py", "src/data/airports.json",
           "public/data/destinations.json", "README.md", "Start ATLAS.cmd"]
assert (root / "dist/index.html").is_file(), "Run npm run build first"
files = [root / item for item in runtime] + sorted((root / "dist").rglob("*"))
with ZipFile(output, "w", compression=ZIP_DEFLATED) as archive:
    for file in files:
        if file.is_file() and not file.is_symlink() and file.suffix not in (".sqlite", ".env") and not file.name.startswith("."):
            archive.write(file, "atlas-travel/" + file.relative_to(root).as_posix())
with ZipFile(output) as archive:
    assert archive.testzip() is None
print(output)
