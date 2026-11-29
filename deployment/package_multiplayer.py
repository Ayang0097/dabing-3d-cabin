"""Package the current public cabin sources for a fresh deployment repository."""

from hashlib import sha256
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

from build_pages import DEPLOYMENT, LOCAL_SCRIPTS, ROOT, SITE_DIRECTORIES, UPLOAD_ASSETS


HANDOFF = ROOT / "多人联机"
CHUNK_SIZE = 16 * 1024 * 1024


def write_script(archive, filename):
    path = ROOT / filename
    if path.stat().st_size <= CHUNK_SIZE:
        archive.write(path, filename)
        return
    prefix = f"deployment/asset-parts/{filename}/"
    digest = sha256()
    with path.open("rb") as source:
        for index, block in enumerate(iter(lambda: source.read(CHUNK_SIZE), b"")):
            archive.writestr(f"{prefix}{index:04}.part", block)
            digest.update(block)
    archive.writestr(prefix + "sha256.txt", digest.hexdigest() + "\n")


def package():
    destination = HANDOFF / "小屋公网部署包.zip"
    with TemporaryDirectory(dir=HANDOFF) as work:
        draft = Path(work) / destination.name
        with ZipFile(draft, "w", ZIP_DEFLATED, compresslevel=6) as archive:
            for name in ("render.yaml", "index.html", "house.css", "multiplayer_server.py", "vendor/THREE-LICENSE.txt"):
                archive.write(ROOT / name, name)
            archive.write(HANDOFF / "公网部署.md", "README.md")
            archive.writestr(".gitignore", "_site/\n__pycache__/\n.DS_Store\n.env*\n")
            archive.writestr(".gitattributes", "*.part binary\n")
            for name in ("build_pages.py", "upload.html", "manage-upload.html", *UPLOAD_ASSETS):
                archive.write(DEPLOYMENT / name, f"deployment/{name}")
            html = (ROOT / "index.html").read_text(encoding="utf-8")
            for filename in sorted(set(re.findall(r'<script src="([^"]+)"', html)) - LOCAL_SCRIPTS):
                write_script(archive, filename)
            for directory in SITE_DIRECTORIES:
                for path in sorted((ROOT / directory).rglob("*")):
                    relative = path.relative_to(ROOT)
                    if path.is_file() and not any(piece.startswith(".") for piece in relative.parts):
                        if path.stat().st_size >= 100 * 1024 * 1024:
                            raise ValueError(f"素材超过 GitHub 单文件限制：{relative}")
                        archive.write(path, relative.as_posix())
        draft.replace(destination)
    return destination


if __name__ == "__main__":
    print(package())
