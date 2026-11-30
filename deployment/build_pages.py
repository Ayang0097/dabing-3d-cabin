"""Build the public cabin, classroom, and key-gated submission forms."""

import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
from shutil import copy2, copytree, ignore_patterns
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parent.parent
DEPLOYMENT = ROOT / "deployment"
LOCAL_SCRIPTS = {"grok-exchange.js"}
UPLOAD_LINK = 'href="https://ayang0097.github.io/dabing-3d-cabin/upload.html" rel="noopener"'
UPLOAD_SHARED_SCRIPTS = ("vendor/three.min.js", "kit.js", "bot-shapes.js", "bot-diy.js", "bot-outfit.js", "bot-face-profiles.js", "bot-expressions.js", "bot-drop-tailoring.js", "bot-drop-collection.js", "vendor/GLTFLoader-global.js", "bot-models.js", "bot-fitted.js", "bot-shared-wear.js", "bot-hat-fit.js", "bot-wings.js", "bot-accessories.js", "bot-packet.js", "bot-wardrobe-ui.js", "vendor/GLTFExporter-global.js")
UPLOAD_ASSETS = ("bot-api.js", "public-upload.js", "owner-bots.js", "upload.css", "upload-scene.webp")
SITE_DIRECTORIES = ("audio", "textures", "exhibit-images", "classroom", "bot-models", "web-assets")


def copy_scene_script(filename, target):
    source = ROOT / filename
    parts = DEPLOYMENT / "asset-parts" / filename
    if source.is_file() or not parts.is_dir():
        copy2(source, target)
        return asset_version(target)

    # Reassemble the GitHub handoff's large scene data only inside the build output.
    digest = sha256()
    with target.open("wb") as output:
        for part in sorted(parts.glob("*.part")):
            block = part.read_bytes()
            output.write(block)
            digest.update(block)
    if digest.hexdigest() != (parts / "sha256.txt").read_text().strip():
        raise ValueError(f"{filename} 分片不完整，请检查部署包中的 deployment/asset-parts")
    return digest.hexdigest()[:12]


def asset_version(path):
    return sha256(path.read_bytes()).hexdigest()[:12]


def bots_endpoint():
    endpoint = os.environ.get("CABIN_BOT_API", "").strip()
    if endpoint:
        url = urlsplit(endpoint)
        secure = url.scheme == "https" or (url.scheme == "http" and url.hostname in {"127.0.0.1", "localhost"})
        if not secure or not url.hostname or url.username or url.password or url.query or url.fragment or url.path != "/api/community/bots":
            raise ValueError("CABIN_BOT_API must point to the hosted /api/community/bots endpoint.")
    return endpoint


def verified_submitter_names():
    raw = os.environ.get("CABIN_VERIFIED_SUBMITTERS", "").strip()
    names = json.loads(raw) if raw else {}
    if not isinstance(names, dict):
        raise ValueError("Expected a mapping of public Bot IDs to verified submitter names.")
    for identifier, name in names.items():
        if not re.fullmatch(r"post-[0-9a-f]{32}", identifier) or not isinstance(name, str):
            raise ValueError("Invalid Bot submitter entry.")
        if not 0 < len(name.strip()) <= 40 or re.search(r"[\x00-\x1f\x7f]|(?:cabin|owner)_", name, re.I):
            raise ValueError("Verified submitter entries must contain display names only.")
    return names


def build(output):
    output.mkdir(parents=True, exist_ok=True)
    classroom_version = asset_version(ROOT / "classroom" / "assets" / "room.css")
    upload_assets = {
        filename: asset_version(DEPLOYMENT / filename)
        for filename in UPLOAD_ASSETS
    }
    upload_dependencies = {filename: asset_version(ROOT / filename) for filename in UPLOAD_SHARED_SCRIPTS}
    upload_page = DEPLOYMENT / "upload.html"
    upload_versions = {**upload_assets, **upload_dependencies}
    wardrobe_page = DEPLOYMENT / "wardrobe-picker.html"
    upload_revision = asset_version(upload_page) + asset_version(wardrobe_page) + "".join(upload_versions.values())
    upload_version = sha256(upload_revision.encode()).hexdigest()[:12]
    css_version = asset_version(ROOT / "house.css")
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html = re.sub(r'<script data-source-only>.*?</script>\s*', "", html, flags=re.S)
    html = html.replace('<title>大冰的小屋 · Bot 民谣现场</title>', '<title>3D 大冰的小屋 · Bot 民谣现场</title>')
    html = html.replace('href="http://127.0.0.1:8769/#classroom"', f'href="./classroom/?v={classroom_version}#classroom"')
    endpoint = bots_endpoint()
    if endpoint:
        html = html.replace(UPLOAD_LINK, f'href="./upload.html?v={upload_version}"', 1)
    for filename in LOCAL_SCRIPTS:
        html = html.replace(f'<script src="{filename}"></script>', "")

    # Web pages load the optimized binary directly, avoiding 151 MB of base64 JS.
    for embedded in ("original-hearth-data.js", "complete-hearth-data.js"):
        html = html.replace(f'<script src="{embedded}"></script>', "")
    html = html.replace('src="hearth-fire.js"', 'src="web-hearth-fallback.js"')
    for filename in re.findall(r'<script src="([^"]+)"', html):
        target = output / filename
        target.parent.mkdir(parents=True, exist_ok=True)
        version = copy_scene_script(filename, target)
        html = html.replace(f'src="{filename}"', f'src="{filename}?v={version}"')
    html = html.replace('href="house.css"', f'href="house.css?v={css_version}"')
    song_files = {
        path.stem: {
            "url": path.relative_to(ROOT).as_posix() + "?v=" + asset_version(path),
            "bytes": path.stat().st_size,
        }
        for path in sorted((ROOT / "audio").glob("*.mp3"))
    }
    config = {
        "botsEndpoint": endpoint,
        "sharedAudience": bool(endpoint),
        "lazyModels": True,
        "hearthURL": "web-assets/hearth.glb?v=" + asset_version(ROOT / "web-assets/hearth.glb"),
        "songFiles": song_files,
    }
    # Approved names for already published posts while the old API is live.
    if endpoint and (names := verified_submitter_names()):
        config["verifiedSubmitters"] = names
    site_config = output / "site-config.js"
    site_config.write_text(f"window.CabinPublication = Object.freeze({json.dumps(config)});\n", encoding="utf-8")
    html = html.replace("</head>", f'<script src="site-config.js?v={asset_version(site_config)}"></script>\n</head>', 1)
    (output / "index.html").write_text(html, encoding="utf-8")
    copy2(ROOT / "house.css", output / "house.css")
    for filename in UPLOAD_SHARED_SCRIPTS:
        target = output / filename
        target.parent.mkdir(parents=True, exist_ok=True)
        copy2(ROOT / filename, target)
    for filename in upload_assets:
        copy2(DEPLOYMENT / filename, output / filename)
    for filename in ("upload.html", "manage-upload.html", "wardrobe-picker.html"):
        page = (DEPLOYMENT / filename).read_text(encoding="utf-8")
        page = page.replace('href="house.css"', f'href="house.css?v={css_version}"')
        page = page.replace('data-wardrobe-src="wardrobe-picker.html"', f'data-wardrobe-src="wardrobe-picker.html?v={upload_version}"')
        for asset, version in upload_versions.items():
            page = page.replace(f'="{asset}"', f'="{asset}?v={version}"')
        (output / filename).write_text(page, encoding="utf-8")
    for directory in SITE_DIRECTORIES:
        copytree(ROOT / directory, output / directory, dirs_exist_ok=True, ignore=ignore_patterns(".DS_Store"))
    classroom_index = output / "classroom" / "index.html"
    classroom_html = classroom_index.read_text(encoding="utf-8")
    classroom_index.write_text(
        classroom_html.replace('href="assets/room.css"', f'href="assets/room.css?v={classroom_version}"'),
        encoding="utf-8",
    )
    copy2(ROOT / "vendor" / "THREE-LICENSE.txt", output / "vendor" / "THREE-LICENSE.txt")
    (output / ".nojekyll").touch()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "_site")
    build(parser.parse_args().output)
