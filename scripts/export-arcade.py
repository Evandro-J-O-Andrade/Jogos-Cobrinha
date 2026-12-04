"""Generate a self-contained, offline edition of all three arcade games."""
from base64 import b64encode
import json
from pathlib import Path
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as temporary:
    snake = Path(temporary) / "cobrinha.html"
    subprocess.run([sys.executable, str(root / "scripts/export-offline.py"), str(snake)], check=True)
    embedded_snake = json.dumps(snake.read_text(encoding="utf-8"), ensure_ascii=True).replace("<", r"\u003c")

html = (root / "index.html").read_text(encoding="utf-8")
css = (root / "assets/css/arcade.css").read_text(encoding="utf-8")
portrait = b64encode((root / "assets/image/charisma-lunar.webp").read_bytes()).decode()
css = css.replace("../image/charisma-lunar.webp", f"data:image/webp;base64,{portrait}")
html = html.replace('<link rel="stylesheet" href="assets/css/arcade.css">', f"<style>{css}</style>")
for file in ("arcade-engine.js", "arcade.js"):
    source = (root / "assets/js" / file).read_text(encoding="utf-8")
    if file == "arcade.js":
        source = f"window.lunarSnakeDocument = {embedded_snake};\n{source}"
    html = html.replace(f'<script src="assets/js/{file}" defer></script>', f"<script>{source}</script>")

destination = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "Charisma-Arcade.html"
destination.write_text(html, encoding="utf-8")
