# W6 — المدينة: بيوت `madinah-walk` + حي `madinah-closing`

**التاريخ:** 2026-12-19 · **الأساس:** `46667517f4aa1f0171e979a93b6c0a83128d5cf6` · **الدليل المشترك:** `../w4-w11/`

- **NEW GLB CREATED: 0** · **EXISTING GLB USED: 3** (`mud-house-arab`، `mud-house-square` ×2) + **5 هياكل `structures`** جديدة (إجرائية).
- **IMPLEMENTED:**
  - `madinah-walk`: `lp-madinah-house-arab` (-14,2,-63) yaw 0.2، `lp-madinah-house-square` (35,2,-65) yaw -0.2 (الحارة الشمالية الداخلية خلف جدار الشارع).
  - `madinah-closing`: `lp-closing-house-square` (18,2,39) yaw 0.4 + 5 بيوت/أفنية: (13,27,yaw 1.45,6×3.1×7.5)، (10,50,1.5,7×3.3×8)، (28,54,1.2,7×3.4×8)، (-18,33,-1.3,6×3.1×7.5)، (-29,39,-1.1,6×3.4×7) — حارة سكنية حول الرواق (`lp-closing-arcade`).
- **QA:** 8 مرشحات W6 (3 GLB + 5 هياكل) ضمن 24 → **0 مخالفات** (`w4-w11/placement-qa.json`).
- **RUNTIME VERIFIED** (`w4-w11/scenes-probe.json`):

| المشهد | Viewport | living | GLB HTTP 200 | أنصاب W6 inFrame (NDC) | بشر/حيوانات | draws | tris | fps | errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `madinah-walk` | Desktop | 16/16 | 14/14 | 2/2: arab [0,-0.19] · square [0.042,-0.157] | 68 / 27 | 647 | 778,912 | 28.4 | 0 |
| `madinah-walk` | Tablet | 16/16 | 14/14 | — | 77 / 33 | 645 | 775,730 | 28.2 | 0 |
| `madinah-walk` | Phone | 16/16 | 14/14 | — | 77 / 33 | 625 | 772,618 | 29.2 | 0 |
| `madinah-closing` | Desktop | 5/5 | 5/5 | 1/1: square [0,-0.111] | 2 / 6 | 103 | 328,834 | 29.4 | 0 |
| `madinah-closing` | Tablet | 5/5 | 5/5 | — | 2 / 6 | 100 | 326,156 | 27.4 | 0 |
| `madinah-closing` | Phone | 5/5 | 5/5 | — | 2 / 6 | 95 | 325,332 | 29.7 | 0 |

- ANIMATIONS: 0 في GLB (static).
- **لقطات:** `shots/madinah-walk-desktop-lp-madinah-house-arab.png`، `madinah-walk-desktop-lp-madinah-house-square.png`، `madinah-closing-desktop-lp-closing-house-square.png` + 6 لقطات overview (desktop/tablet/phone لكل مشهد).
