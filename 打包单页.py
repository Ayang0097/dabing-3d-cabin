"""Bundle the offline room, local engine and original songs into a shareable HTML file."""
from pathlib import Path
from html import escape
import base64
import json
import re
import os
import tempfile
from deployment.build_pages import copy_scene_script

project = Path(__file__).resolve().parent
html = (project / 'index.html').read_text()
html = re.sub(r'<script data-source-only>.*?</script>\s*', '', html, flags=re.S)
css = (project / 'house.css').read_text()
html = html.replace('<link rel="stylesheet" href="house.css">', '<style>\n' + css + '\n</style>')
audio = {
    song.stem: 'data:audio/mpeg;base64,' + base64.b64encode(song.read_bytes()).decode('ascii')
    for song in sorted((project / 'audio').glob('*.mp3'))
}
textures = {
    tex.name: 'data:image/webp;base64,' + base64.b64encode(tex.read_bytes()).decode('ascii')
    for tex in sorted((project / 'textures').glob('*.webp'))
    if tex.name != 'portal-tree.webp'  # Original portal texture kept with the source assets.
}
reflection = project / 'textures/room-reflections.png'
textures[reflection.name] = 'data:image/png;base64,' + base64.b64encode(reflection.read_bytes()).decode('ascii')
exhibit_images = {
    image.name: 'data:image/webp;base64,' + base64.b64encode(image.read_bytes()).decode('ascii')
    for image in sorted((project / 'exhibit-images').glob('*.webp'))
}
xitang_photo = project / 'exhibit-images/xitang-cabin-stage.png'
exhibit_images[xitang_photo.name] = 'data:image/png;base64,' + base64.b64encode(xitang_photo.read_bytes()).decode('ascii')
with tempfile.TemporaryDirectory(prefix='cabin-embed-') as directory:
    def embed_script(match):
        filename = match[1]
        source = project / filename
        if not source.is_file():
            source = Path(directory) / Path(filename).name
            copy_scene_script(filename, source)
        script = source.read_text().replace('</script', r'<\/script')
        return '<script>\n' + script + '\n</script>'

    html = re.sub(r'<script src="([^"]+)"></script>', embed_script, html)
license_text = (project / 'vendor/THREE-LICENSE.txt').read_text()
outfit_assets = {p.stem: 'data:model/gltf-binary;base64,' + base64.b64encode(p.read_bytes()).decode('ascii') for p in (project / 'bot-models').glob('*.glb') if p.stem.endswith('Fitted') or p.stem.startswith(('hat_', 'whole_', 'wear_'))}
assets = '<script>window.CabinOutfitAssets=' + json.dumps(outfit_assets) + ';window.CabinMedia=' + json.dumps(audio, ensure_ascii=False) + ';window.CabinSurfaceImages=' + json.dumps(textures) + ';window.CabinExhibitImages=' + json.dumps(exhibit_images) + ';</script>'
html = html.replace('</main>', '</main>\n' + assets, 1)
html = html.replace('</body>', '<script type="text/plain" id="three-license">\n' + escape(license_text) + '\n</script>\n</body>')
out = project / '大冰的小屋·Bot民谣现场.html'
# Replace the bundle only after the entire HTML has been written successfully.
# A browser refreshing while the bundle is built must not see an empty file.
with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=project, prefix='.cabin-bundle-', suffix='.tmp', delete=False) as tmp:
    temporary = Path(tmp.name)
    try:
        tmp.write(html)
        tmp.flush()
        os.fsync(tmp.fileno())
    except BaseException:
        temporary.unlink(missing_ok=True)
        raise
try:
    temporary.replace(out)
finally:
    temporary.unlink(missing_ok=True)
print(out.name, out.stat().st_size, 'bytes')
