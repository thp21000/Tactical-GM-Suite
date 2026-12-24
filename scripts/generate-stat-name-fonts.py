"""Generate compact Latin glyph outlines from pinned, OFL-licensed Google Fonts.
Run: python -m pip install fonttools==4.55.3
     python scripts/generate-stat-name-fonts.py
The browser never needs a remote font service. The scene uses native paths.
"""
import json
import time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from io import BytesIO
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
from fontTools.pens.boundsPen import BoundsPen

REV = "4662aa00aa3cbe69de11428b65ead922c2ab9683"
CATALOG = [
  {
    "font": "Almendra",
    "slug": "almendra",
    "file": "Almendra-Regular.ttf"
  },
  {
    "font": "Pirata One",
    "slug": "pirataone",
    "file": "PirataOne-Regular.ttf"
  },
  {
    "font": "Kaushan Script",
    "slug": "kaushanscript",
    "file": "KaushanScript-Regular.ttf"
  },
  {
    "font": "Sacramento",
    "slug": "sacramento",
    "file": "Sacramento-Regular.ttf"
  },
  {
    "font": "Audiowide",
    "slug": "audiowide",
    "file": "Audiowide-Regular.ttf"
  },
  {
    "font": "Creepster",
    "slug": "creepster",
    "file": "Creepster-Regular.ttf"
  },
  {
    "font": "Black Ops One",
    "slug": "blackopsone",
    "file": "BlackOpsOne-Regular.ttf"
  },
  {
    "font": "Rubik Dirt",
    "slug": "rubikdirt",
    "file": "RubikDirt-Regular.ttf"
  }
]
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/assets/stats/name-fonts-v1"
OUT.mkdir(parents=True, exist_ok=True)

def download(slug, file):
    url = f"https://raw.githubusercontent.com/google/fonts/{REV}/ofl/{slug}/{file}"
    for attempt in range(5):
        try:
            with urlopen(Request(url, headers={"User-Agent": "Tactical-GM-Suite-font-build"}), timeout=30) as response:
                return response.read()
        except HTTPError as error:
            if attempt == 4 or error.code not in (408, 429, 500, 502, 503, 504):
                raise
            retry = error.headers.get("Retry-After", "")
            delay = min(60, max(10 * (2 ** attempt), int(retry) if retry.isdigit() else 0))
            print(f"Font download HTTP {error.code}, retry in {delay}s: {slug}/{file}", flush=True)
            time.sleep(delay)
        except (URLError, TimeoutError):
            if attempt == 4:
                raise
            time.sleep(min(60, 5 * (2 ** attempt)))

class OutlinePen(BasePen):
    def __init__(self, glyphset):
        super().__init__(glyphset)
        self.commands = []
    def add(self, op, *points):
        self.commands.append([op, *[round(v, 3) for p in points for v in p]])
    def _moveTo(self, p): self.add("M", p)
    def _lineTo(self, p): self.add("L", p)
    def _qCurveToOne(self, p1, p2): self.add("Q", p1, p2)
    def _curveToOne(self, p1, p2, p3): self.add("C", p1, p2, p3)
    def _closePath(self): self.add("Z")
    def _endPath(self): pass

for entry in CATALOG:
    slug = entry["slug"]
    target = OUT / (slug + ".json")
    license_file = OUT / (slug + "-OFL.txt")
    if target.exists() and license_file.exists():
        continue
    # Fetch the required license before generating or publishing any outline.
    license_bytes = license_file.read_bytes() if license_file.exists() else download(slug,"OFL.txt")
    if not license_bytes or b"SIL OPEN FONT LICENSE" not in license_bytes.upper():
        raise ValueError(f"Invalid OFL license: {slug}")
    license_file.write_bytes(license_bytes)
    font = TTFont(BytesIO(download(slug, entry["file"])))
    glyphset = font.getGlyphSet()
    cmap = font.getBestCmap()
    codes = [c for c in cmap if 32 <= c <= 0x024F or 0x2000 <= c <= 0x206F]
    glyphs = {}
    glyph_codes = {}
    for code in codes:
        name = cmap[code]
        pen, bounds = OutlinePen(glyphset), BoundsPen(glyphset)
        glyphset[name].draw(pen)
        glyphset[name].draw(bounds)
        glyphs[str(code)] = {"advance": font["hmtx"][name][0], "bounds": bounds.bounds, "commands": pen.commands}
        glyph_codes.setdefault(name, []).append(code)
    kern = {}
    if "kern" in font:
        for table in font["kern"].kernTables:
            for (a,b), value in getattr(table,"kernTable",{}).items():
                for x in glyph_codes.get(a,[]):
                    for y in glyph_codes.get(b,[]):
                        kern[f"{x}:{y}"] = value
    assert all(str(ord(c)) in glyphs for c in "Archis Varruk 0123456789"), entry["font"]
    data = {"unitsPerEm":font["head"].unitsPerEm, "glyphs":glyphs, "kern":kern}
    target.write_text(json.dumps(data, separators=(",",":")), encoding="utf-8")
    print(entry["font"], len(glyphs), "glyphs")
print("Token name fonts ready:",len(CATALOG))
