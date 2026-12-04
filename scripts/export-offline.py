"""Build the self-contained Cobrinha from the repository sources."""
from base64 import b64encode
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parent.parent
assets = root / "assets"
html = (assets / "html/index.html").read_text(encoding="utf-8")
css = (assets / "css/lunar.css").read_text(encoding="utf-8")

def data_uri(path, media_type):
    return f"data:{media_type};base64,{b64encode(path.read_bytes()).decode('ascii')}"

css = css.replace("../image/charisma-lunar.webp",
                  data_uri(assets / "image/charisma-lunar.webp", "image/webp"))
html = html.replace('<link rel="stylesheet" href="../css/lunar.css">', f"<style>\n{css}\n</style>")
html = re.sub(r'<a[^>]*data-site-link[^>]*>[^<]*</a>', "", html)
for sound in ("comida", "gameover", "levelup"):
    html = html.replace(f"../audio/{sound}.mp3", data_uri(assets / f"audio/{sound}.mp3", "audio/mpeg"))
for script in ("snake-engine.js", "index.js"):
    source = (assets / "js" / script).read_text(encoding="utf-8")
    html = html.replace(f'<script src="../js/{script}" defer></script>', f"<script>\n{source}\n</script>")
target = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "Cobrinha-Lunar.html"
target.write_text(html, encoding="utf-8")
