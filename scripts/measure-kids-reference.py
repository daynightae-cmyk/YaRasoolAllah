"""Measure the REF-05 reference frame so the rebuild uses real numbers.

Usage: python scripts/measure-kids-reference.py <reference.png> [outDir]

Writes a gridded copy of the reference plus a JSON report with the measured
slots, arcade card boxes and their dominant colours, and the gold frame lines.
"""
from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw

REF_W, REF_H = 1672, 941


def dominant(img: Image.Image, top: int = 4) -> list[tuple[int, int, int]]:
    px = list(img.getdata())
    counter = Counter(px)
    return [c for c, _ in counter.most_common(top)]


def gold_line_score(img: Image.Image) -> list[tuple[int, float]]:
    """Rows whose mean saturation-weighted gold brightness stands out."""
    scores = []
    for y in range(img.height):
        row = [img.getpixel((x, y)) for x in range(0, img.width, 4)]
        gold = 0.0
        for r, g, b in row:
            if r > 120 and g > 80 and b < r * 0.72 and (r - b) > 40:
                gold += 1
        scores.append((y, gold / len(row)))
    return scores


def main() -> None:
    ref_path = Path(sys.argv[1])
    out = Path(sys.argv[2] if len(sys.argv) > 2 else "artifacts/reference-parity/kids/04-diff")
    out.mkdir(parents=True, exist_ok=True)

    img = Image.open(ref_path).convert("RGB")
    if img.size != (REF_W, REF_H):
        img = img.resize((REF_W, REF_H), Image.LANCZOS)

    grid = img.copy()
    draw = ImageDraw.Draw(grid)
    for x in range(0, REF_W, 50):
        draw.line([(x, 0), (x, REF_H)], fill=(255, 0, 255) if x % 100 else (0, 255, 255), width=1)
        draw.text((x + 2, 2), str(x), fill=(255, 255, 255))
    for y in range(0, REF_H, 50):
        draw.line([(0, y), (REF_W, y)], fill=(255, 0, 255) if y % 100 else (0, 255, 255), width=1)
        draw.text((2, y + 2), str(y), fill=(255, 255, 255))
    grid.save(out / "reference-grid.png")

    # Arcade row: sample eight equal slices of the measured row.
    row_y0, row_y1 = 498, 632
    slice_w = (1245 - 20) / 8
    arcade = []
    for i in range(8):
        x0 = 259 + 10 + i * slice_w
        box = (int(x0), row_y0 + 6, int(x0 + slice_w - 10), row_y1 - 6)
        crop = img.crop(box)
        art = crop.crop((0, 0, crop.width, int(crop.height * 0.62)))
        arcade.append(
            {
                "index": i,
                "box": [box[0], box[1], box[2], box[3]],
                "artDominant": dominant(art, 3),
                "labelDominant": dominant(crop.crop((0, int(crop.height * 0.66), crop.width, crop.height)), 3),
            }
        )

    rows = gold_line_score(img)
    strong_rows = sorted(rows, key=lambda item: -item[1])[:12]

    report = {
        "reference": str(ref_path),
        "size": [REF_W, REF_H],
        "arcadeRow": {"y": [row_y0, row_y1], "xStart": 259, "xEnd": 1504, "cards": arcade},
        "strongGoldRows": strong_rows,
    }
    (out / "reference-measurement.json").write_text(json.dumps(report, indent=2, ensure_ascii=False))
    print(json.dumps({"arcade": arcade[:2], "strongGoldRows": strong_rows[:6]}, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
