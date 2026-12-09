"""Rebuild the Kids REF-05 clean art tiles from the approved reference.

Every tile is a clean crop of painted artwork (hero plate, medallion faces,
icon art, decorative surfaces). No tile contains a control, a label or the
whole reference page; the live DOM owns every button, card and progress value.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
REF = ROOT / "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/kids/REF-05-islamic-kids-world.png"
OUT = ROOT / "client/public/kids/ref"

img = Image.open(REF).convert("RGB")
assert img.size == (1672, 941), img.size
OUT.mkdir(parents=True, exist_ok=True)


def crop(name: str, box: tuple[int, int, int, int], quality: int = 88, scale: int = 2) -> None:
    x, y, w, h = box
    tile = img.crop((x, y, x + w, y + h))
    if scale > 1:
        tile = tile.resize((w * scale, h * scale), Image.LANCZOS)
        tile = ImageEnhance.Sharpness(tile).enhance(1.1)
    path = OUT / name
    tile.save(path, quality=quality, optimize=True, progressive=True)
    print(f"{name:22s} {tile.size[0]}x{tile.size[1]}  {path.stat().st_size // 1024}KB")


# The full painted hero band, starting at the true sidebar edge (175px).
crop("hero.jpg", (175, 66, 1139, 428), 90)
# Right sky column with the painted hanging-sign frame edge.
crop("right-sky.jpg", (1314, 66, 358, 428), 90)
# The kids medallion inside the sidebar arch (faces only; the arch is CSS).
crop("side-kids.jpg", (34, 48, 112, 102), 92)
# The mosque-and-palms illustration at the foot of the sidebar.
crop("side-mosque.jpg", (0, 762, 175, 179), 88)
# Right-edge floral bloom, starting after the last arcade label.
crop("side-bloom.jpg", (1532, 500, 140, 318), 88, scale=3)
# The child avatar on the hanging progress sign.
crop("avatar-kid.jpg", (1553, 100, 84, 64), 92)

# The carpet band. The painted dais medallions (and their baked labels) are
# blurred out; the live dock owns every control and label.
floor = img.crop((175, 812, 1672, 941))
blurred = floor.filter(ImageFilter.GaussianBlur(16))
mask = Image.new("L", floor.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((300, 0, 960, 129), radius=40, fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(18))
floor = Image.composite(blurred, floor, mask)
floor = ImageEnhance.Brightness(floor).enhance(0.86).resize((floor.width * 2, floor.height * 2), Image.LANCZOS)
floor.save(OUT / "floor.jpg", quality=88, optimize=True, progressive=True)
print(f"{'floor.jpg':22s} {floor.size[0]}x{floor.size[1]}")

# Eight arcade icon panels: card pitch measured at 160.4px from x=266. The
# challenge crop stops above the baked label; the live band owns the words.
arcade_names = ["quran", "prophets", "seerah", "games", "craft", "values", "nasheed", "challenge"]
for i, name in enumerate(arcade_names):
    x = round(266 + i * 160.4 + 10)
    if name == "challenge":
        crop(f"icon-{name}.jpg", (x, 506, 126, 64), 92, scale=4)
    else:
        crop(f"icon-{name}.jpg", (x, 510, 126, 78), 90, scale=4)

# Four feature-card artworks: illustration only, no baked copy or controls.
crop("s2-adventure.jpg", (528, 658, 242, 90), 90, scale=4)
crop("s2-activity.jpg", (925, 662, 87, 104), 90, scale=4)
crop("s2-video.jpg", (1178, 668, 70, 92), 90, scale=4)
crop("s2-weekly.jpg", (1458, 668, 80, 92), 90, scale=4)
