"""Bundle runtime files only. Optionally include the official Windows x64 Python distribution."""
import argparse
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
# Published at https://www.python.org/downloads/release/python-31317/
python_zip = "python-3.13.17-embed-amd64.zip"
python_hash = "9e35319bffedab8b36ad44d8f377cb4f1733bcec257a0b6d04d94f01486ddb38"

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", nargs="?", type=Path, default=root.parent / "ATLAS-TRAVEL-EN-local.zip")
parser.add_argument("--windows-x64", type=Path, metavar="PYTHON_ZIP", help=python_zip)
args = parser.parse_args()
if args.windows_x64 and sha256(args.windows_x64.read_bytes()).hexdigest() != python_hash:
    parser.error("Expected the official CPython archive " + python_zip)
if not (root / "dist/index.html").is_file():
    parser.error("Run npm run build first")

runtime = ["scripts/server.py", "scripts/airfares.py", "src/data/airports.json",
           "public/data/destinations.json", "README.md", "Start ATLAS.cmd"]
files = [root / item for item in runtime] + sorted((root / "dist").rglob("*"))
with ZipFile(args.output, "w", compression=ZIP_DEFLATED) as archive:
    for file in files:
        if file.is_file() and not file.is_symlink() and file.suffix not in (".sqlite", ".env") and not file.name.startswith("."):
            archive.write(file, "atlas-travel/" + file.relative_to(root).as_posix())
    if args.windows_x64:
        with ZipFile(args.windows_x64) as python:
            for name in python.namelist():
                data = python.read(name)
                if name == "python313._pth":
                    # Embedded Python uses an isolated import path. Include the server modules.
                    data += b"\r\n..\\scripts\r\n"
                archive.writestr("atlas-travel/runtime/" + name, data)
with ZipFile(args.output) as archive:
    assert archive.testzip() is None
print(args.output)
