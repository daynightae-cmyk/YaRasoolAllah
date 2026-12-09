"""Gridded crops of the reference for close measurement.

Usage: python scripts/measure-kids-crops.py <reference.png> <outDir>
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageDraw

REGIONS = {
    "brand-arc": (0, 0, 460, 180),
    "sidebar-top": (0, 60, 270, 330),
    "sidebar-bottom": (0, 600, 270, 941),
    "right-rail": (1300, 60, 1672, 480),
    "right-pillar": (1520, 0, 1672, 941),
    "arcade": (250, 480, 1510, 650),
    "bottom-cards": (250, 630, 1672, 790),
    "dock": (600, 770, 980, 941),
    "journey": (1300, 80, 1672, 280),
}


def main() -> None:
    img = Image.open(sys.argv[1]).convert("RGB")
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    for name, (x0, y0, x1, y1) in REGIONS.items():
        crop = img.crop((x0, y0, x1, y1))
        draw = ImageDraw.Draw(crop)
        for x in range(x0 - x0 % 25, x1, 25):
            draw.line([(x - x0, 0), (x - x0, crop.height)], fill=(255, 0, 255) if x % 100 else (0, 255, 255), width=1)
            draw.text((x - x0 + 2, 2), str(x), fill=(255, 255, 255))
        for y in range(y0 - y0 % 25, y1, 25):
            draw.line([(0, y - y0), (crop.width, y - y0)], fill=(255, 0, 255) if y % 100 else (0, 255, 255), width=1)
            draw.text((2, y - y0 + 2), str(y), fill=(255, 255, 255))
        crop.save(out / f"{name}.png")
    print(f"wrote {len(REGIONS)} gridded crops to {out}")


if __name__ == "__main__":
    main()
