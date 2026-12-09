"""Reference parity comparison for the Kids REF-05 surface.

Usage: python scripts/compare-kids-parity.py <reference.png> <current.png> [outDir]

Produces, in outDir:
  - side-by-side.png   reference | current at half scale
  - overlay.png        50/50 blend with a difference heat map
  - diff.png          amplified absolute difference
  - crops/*.png       matched crops of the measured slots for close reading
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageEnhance, ImageFilter, ImageDraw

REF_W, REF_H = 1672, 941

# Measured slots (x, y, w, h) in the 1672x941 reference frame (v2: 175px sidebar).
SLOTS = {
    "topbar": (0, 0, 1672, 66),
    "sidebar": (0, 66, 175, 875),
    "hero": (175, 66, 1139, 428),
    "journey": (1314, 95, 334, 146),
    "arcade": (266, 504, 1245, 122),
    "bottom": (300, 646, 1252, 124),
    "dock": (505, 780, 600, 150),
    "corner-tl": (0, 0, 175, 200),
    "corner-tr": (1497, 0, 175, 200),
    "edge-right": (1497, 60, 175, 500),
    "edge-left": (0, 60, 80, 500),
}


def load(path: Path) -> Image.Image:
    img = Image.open(path).convert("RGB")
    if img.size != (REF_W, REF_H):
        img = img.resize((REF_W, REF_H), Image.LANCZOS)
    return img


def main() -> None:
    ref_path = Path(sys.argv[1])
    cur_path = Path(sys.argv[2])
    out = Path(sys.argv[3] if len(sys.argv) > 3 else "artifacts/reference-parity/kids")
    (out / "crops").mkdir(parents=True, exist_ok=True)

    ref = load(ref_path)
    cur = load(cur_path)

    half = (REF_W // 2, REF_H // 2)
    sbs = Image.new("RGB", (REF_W, REF_H), (10, 12, 16))
    sbs.paste(ref.resize(half, Image.LANCZOS), (0, 0))
    sbs.paste(cur.resize(half, Image.LANCZOS), (REF_W // 2, 0))
    draw = ImageDraw.Draw(sbs)
    draw.text((16, 12), "REFERENCE REF-05", fill=(255, 236, 180))
    draw.text((REF_W // 2 + 16, 12), "CURRENT BUILD", fill=(180, 255, 220))
    draw.line([(REF_W // 2, 0), (REF_W // 2, REF_H)], fill=(242, 198, 106), width=2)
    sbs.save(out / "side-by-side.png")

    diff = ImageChops.difference(ref, cur)
    diff = ImageEnhance.Brightness(diff).enhance(4.0)
    diff.save(out / "diff.png")

    overlay = Image.blend(ref, cur, 0.5)
    heat = diff.convert("L").filter(ImageFilter.GaussianBlur(1.2)).point(lambda v: 255 - v if v > 42 else 0)
    red = Image.merge("RGB", (heat.point(lambda v: min(255, int(v * 0.9))), Image.new("L", heat.size, 0), Image.new("L", heat.size, 0)))
    overlay = Image.blend(overlay, red, 0.45)
    overlay.save(out / "overlay.png")

    for name, (x, y, w, h) in SLOTS.items():
        box = (max(0, x), max(0, y), min(REF_W, x + w), min(REF_H, y + h))
        ref_crop = ref.crop(box)
        cur_crop = cur.crop(box)
        pair = Image.new("RGB", (box[2] - box[0], (box[3] - box[1]) * 2 + 8), (10, 12, 16))
        pair.paste(ref_crop, (0, 0))
        pair.paste(cur_crop, (0, box[3] - box[1] + 8))
        pair.save(out / "crops" / f"{name}.png")

    # A quick structural signal: how much of each half differs.
    half_diff = ImageChops.difference(ref, cur).convert("L")
    hist = half_diff.histogram()
    changed = sum(hist[24:])
    print(f"reference: {ref_path}")
    print(f"current:   {cur_path}")
    print(f"changed pixels (>24 luma delta): {changed / (REF_W * REF_H) * 100:.2f}%")
    print(f"wrote {out / 'side-by-side.png'}, diff.png, overlay.png and crops/")


if __name__ == "__main__":
    main()
