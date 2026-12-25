# VISUAL PARITY REPORT — Mihrab Al-Noor B01–B19

> Purpose: record, branch by branch, what the owner reference shows, what the
> implementation renders, and the honest gap. No claim of a measured
> percentage is made beyond what the automated audit proves (DOM gates:
> 0 overflow, 0 targets < 48px, 0 text < 14px, 0 console errors, single h1).

## Evidence location

- Audit screenshots + JSON: `artifacts/mihrab/audit/` (5 viewports each:
  1672×941, 1280×720, 1200×800, 768×1024, 390×844).
- Audit tool: `node scripts/mihrab-audit.mjs <route> <branchId>`.
- Owner originals: `docs/mihrab-delivery/references/originals/`.
- Generated desktop/mobile references: **BLOCKED** — the configured image
  provider (OpenRouter) returned "Insufficient credits"; the NVIDIA FLUX
  helper returned a blank 6 KB frame which was deleted. No generated
  reference was claimed.

## Parity table

| Branch | Owner reference (composition) | Implemented composition | Audit gate | Known gaps |
|---|---|---|---|---|
| Hub `/mihrab` | واجهة القسم.webp — hero trio (progress card / niche / verse leaf), 5 destination cards, journey strip, activity feed, section description, library + reading row | Same regions with real data (hifz ledger, shield store, journey, reading progress) | PASS 1440/390 | Reference artwork is redrawn in SVG/CSS, not raster |
| B01 `/mihrab/hifz` | Arch scene, 3 hanging lanterns (راسخ/قريب/جديد), «خطة جلسة اليوم» card, «سلسلة النور», stats row + invite banner | Same regions; arch/lantern SVG scene; card right; week strip; honest stats | PASS 5 viewports | Lantern art is flatter than the painted reference |
| B02 `/mihrab/fortress` | Design sketch b02: 3 arches + brick wall + surah cards + gold CTA | 3-arch SVG + ledger-lit brick wall + 114 surah cards + gold CTA | PASS 5 viewports | Sketch-only reference (no painted original) |
| B03 `/mihrab/hifz/river` | Design sketch b03: stage panel + teal wave + 5 pearls + dome + 3 round controls | Same composition with 5 stage pearls, wave SVG, dome | PASS 5 viewports | Sketch-only reference |
| B04 `/mihrab/hifz/atlas` | أطلس المتشابهات: constellation + right panel + compare + actions | Emerald night sky + 7-node constellation + right panel + diff/recall + compare grid | PASS 5 viewports | Compare view uses real verse text instead of placeholder pills (honesty rule) |
| B05 `/mihrab/hifz/tajweed` | معمل التجويد: hero skyline, colored verse panel + legend, listen panel, bottom row (zones, listen&compare, quiz) | Same regions; rule colors computed from Uthmani text; A–B loop; local recording; quiz | PASS 5 viewports | Tajweed coloring is a deterministic orthography reader (disclosed) |
| B06 `/mihrab/hifz/meaning` | خريطة المعنى (2 refs): verse + word bubble, levels, topics, search, tafsir source, daily | Verse word buttons, levels, governed tafsir, normalised topic search, daily verse, and **real lexical glosses** from the pinned OpenITI edition of «المفردات في غريب القرآن» للراغب (1,628 entries, provenance + sha256) | PASS 5 viewports | Function words and proper names are honestly refused (no invented root); corpus coverage measured 38.4 % of distinct Uthmani surface forms (lexicon is classical; non-triliteral forms may miss) |
| B07 `/mihrab/hifz/khatma` | فلك الختمة: 30-lantern orbit, crescent, journey ring, templates, modes, family goal, reminder | 30 orbit lanterns + grid, templates, modes, pause, reminder, calm family goal | PASS 5 viewports | Orbit art is CSS/SVG (reference is painted) |
| B08 `/mihrab/hifz/circle` | حلقة العائلة والمعلّم: orbit of 3 roles, invitation, teacher/parent panels, reports | Role-gated panels + real server API (invite, consent, submit, review, CSV) | PASS 5 viewports | Requires sign-in (personal data) |
| B09 `/mihrab/fortress/shield` | درع النور: hero shield ring, 4 category cards, dhikr card, reminder, family | Same regions with corpus verses, local reminder | PASS 5 viewports | Visual polish earlier commit |
| B10 `/mihrab/fortress/ruqyah` | الوعي بالرقية: hero arch, definition, adhkar, prohibited/health/fraud, authorities, parents | Same cards; corpus verses reader + honest disclaimers | PASS 5 viewports | — |
| B11 `/mihrab/service/times` | مواقيت وقبلة: compass + qibla card, 5 prayer cards, settings, bottom 3 cards | Same with governed AlAdhan provider + compass + settings | PASS 5 viewports | Provider requires network; offline shows cached/last-good honestly |
| B12 `/mihrab/service/prayer` | طريق الصلاة: arch hero, current step, 10-step list, six cards, quiz/sections/progress | Same over the governed 10-step dataset | PASS 5 viewports | Steps are legacy baseline (review pending) — disclosed |
| B13 `/mihrab/service/calendar` | الصيام والتقويم: month grid, today card, authority, sunan tiles, countdown, family | Same with Umm al-Qura Intl calendar | PASS 5 viewports | Month start may differ by local sighting — disclosed |
| B14 `/mihrab/service/zakat` | ميزان الزكاة: scales hero, 5 assets, school, details, result, references/tips/important | Same with shared tested engine | PASS 5 viewports | Metal prices are user-entered with date (no price source integrated) — disclosed |
| B15 `/mihrab/service/library` | مكتبة الموثوق: search + chips, work cards, authorities, review counters | Same over the real 9,129-work catalog | PASS 5 viewports | — |
| B16 `/mihrab/fortress/night` | مصباح الليل: arch stage + ring timer, sleep routine, timer options, dim, volume | Same; timer really stops audio + fades + dims | PASS 5 viewports | — |
| B17 `/mihrab/service/accessibility` | مصحف للجميع: cream mushaf page, settings, transport, modes | Same with real live toggles | PASS 5 viewports | — |
| B18 `/mihrab/service/begin` | بداية الطريق: sunset hero + journey card, 7 stations, glossary, translations, FAQ | Same; stations with saved progress; real translations en/fr/ur + **tr via AlQuran Cloud tr.diyanet** with verse-alignment validation | PASS 5 viewports | 7th-station art is CSS/SVG; the translation provider is a live external service (503 message leaves the Arabic text intact) |
| B19 `/mihrab/service/cards` | بطاقات النور: verify panel, arch card preview, kind/bg/ink/size, saved, share/export | Same; real canvas PNG + verification gate | PASS 5 viewports | — |
| Audio `/mihrab/audio` | (not in originals list) | Existing governed library — audited only | PASS 5 viewports | — |

## Measurement method (automated, per viewport)

`scripts/mihrab-audit.mjs` — Playwright in the real shell:
- horizontal overflow: `documentElement.scrollWidth > clientWidth` → must be false;
- targets `< 48×48`: all visible `a[href], button, input, select, textarea, [role=button]` inside the page scope → must be 0;
- text `< 14px`: every visible text node in the page scope → must be 0;
- console/page errors → must be 0;
- single `h1` → must be 1.

All 22 audited routes pass all gates on all 5 viewports (see per-branch
`*-audit.json` in `artifacts/mihrab/audit/`).

## Measurement integrity (validated tool, 2026-12-25)

The metric code was extracted to `scripts/lib/mihrab-metrics.mjs` and validated
on synthetic images by `node --test scripts/mihrab-metrics.test.mjs` (12 tests):
identical → 1.0/1.0; lossless base64 round-trip → identical; ±JPEG noise stays
near 1 (no false alarm); a 1-px shift is detected and `bestShift` recovers it;
a pure colour change keeps SSIM high while chromaShift/pixel-similarity fall;
same background + moved content drops edge agreement to 0; SSIM throws on an
image smaller than its window instead of silently returning 0; alpha is
composited on white before sampling (documented contract).

Two decoding bugs were found and fixed during validation:
1. the old tool used `data:` URLs — the 2.4 MB owner PNGs exceed the URL limit
   and threw EncodingError; images now travel as base64 → Blob → object URL →
   `<img>`;
2. `createImageBitmap` resamples differently from `<img>.drawImage`
   (mean Δ 12.7/255). The object-URL `<img>` path is **byte-identical** to the
   legacy data-URL path (measured: 0 difference), so the numbers stay
   comparable across versions (re-verified on B17: old 77.5/7.0 → new 77.5/7.0
   at identical inputs, then 79.5/11.2 after the layout fix).

## Measured reference similarity (objective, 1672×941, re-measured)

`node scripts/mihrab-visual-compare.mjs` renders every route at the owner
reference size, then computes with the validated module:
- **pixel similarity** = 1 − mean |ΔRGB| / 255 over a 160×90 white-backed grid;
- **SSIM** = windowed structural similarity on luminance (8×8 windows, C1/C2 standard);
- **edge agreement** = symmetric F1 of gradient edges (threshold 24, 1px neighbourhood);
- **chroma shift** = mean chroma-only distance (structure removed);
- **best shift** = best SSIM within ±3 px (alignment diagnosis);
- dominant palettes; side-by-side, overlay and amplified difference heatmap images.

Report: `artifacts/mihrab/compare/visual-compare-report.json`.
Images: `E:/yra-compare/<BRANCH>-{ref,app,compare,overlay,diff}.png` (large
files kept off the D: artifacts junction, which is near capacity).

| Branch | Route | Pixel sim | SSIM | Edge agr. | Chroma shift | Best shift | Diagnosis |
|---|---|---|---|---|---|---|---|
| HUB | /mihrab | 82.0% | 11.9% | 55.5% | 3.9% | (-2,0) +1.1 | artwork-gap |
| B01 | /mihrab/hifz | 88.9% | 13.6% | 59.6% | 4.5% | (2,1) +1.8 | colour-dominant-gap |
| B04 | /mihrab/hifz/atlas | 89.5% | 14.8% | 48.4% | 4.0% | (-3,0) +0.3 | artwork-gap |
| B05 | /mihrab/hifz/tajweed | 89.9% | 12.2% | 55.8% | 4.2% | (0,-3) +3.5 | colour-dominant-gap |
| B06 | /mihrab/hifz/meaning | 88.6% | 11.2% | 62.6% | 4.6% | (3,-3) +2.8 | colour-dominant-gap |
| B07 | /mihrab/hifz/khatma | 88.9% | 11.5% | 49.8% | 4.8% | (-1,3) +2.8 | colour-dominant-gap |
| B08 | /mihrab/hifz/circle | 87.7% | 11.5% | 51.0% | 5.8% | (-1,-3) +2.4 | colour-dominant-gap |
| B09 | /mihrab/fortress/shield | 84.1% | 8.5% | 42.0% | 6.8% | (-3,-1) +1.1 | colour-dominant-gap |
| B10 | /mihrab/fortress/ruqyah | 87.8% | 11.9% | 57.0% | 5.7% | (-3,-3) +1.3 | colour-dominant-gap |
| B11 | /mihrab/service/times | 87.6% | 12.5% | 51.0% | 5.7% | (0,-3) +1.2 | colour-dominant-gap |
| B12 | /mihrab/service/prayer | 85.5% | 6.6% | 54.6% | 6.7% | (-3,-3) +3.6 | colour-dominant-gap |
| B13 | /mihrab/service/calendar | 85.8% | 7.6% | 58.1% | 6.8% | (-3,-2) +1.1 | colour-dominant-gap |
| B14 | /mihrab/service/zakat | 85.8% | 8.8% | 53.8% | 7.4% | (3,1) +1.4 | colour-dominant-gap |
| B15 | /mihrab/service/library | 84.8% | 9.2% | 59.3% | 7.3% | (0,-3) +0.6 | colour-dominant-gap |
| B16 | /mihrab/fortress/night | 88.4% | 10.9% | 53.0% | 5.1% | (2,-3) +1.0 | colour-dominant-gap |
| B17 | /mihrab/service/accessibility | 79.5% | 11.2% | 54.4% | 6.5% | (3,1) +1.2 | colour-dominant-gap |
| B18 | /mihrab/service/begin | 83.5% | 6.8% | 64.4% | 7.9% | (-2,1) +1.7 | colour-dominant-gap |
| B19 | /mihrab/service/cards | 85.5% | 8.6% | 52.7% | 7.1% | (-3,0) +0.9 | colour-dominant-gap |

Diagnosis meaning: `colour-dominant-gap` = SSIM is low, alignment does not
explain it (best-shift gain < 4 points), and colour distance is the main gap;
`artwork-gap` = structure differs beyond colour/alignment.

**Honest reading of these numbers:** the reference screenshots include the
owner's own painted artwork (stone arches, lamp-lit leaves, crescent skies)
and a different chrome; the app renders in the real platform shell with
SVG/CSS artwork and real data. Pixel similarity ~80–90 % reflects shared
dominant colours (deep emerald + gold), **not** a 98 % match — SSIM (6.6–14.8 %)
and edge agreement (42–64 %) quantify how far the fine structure still is.
No aligned shift explains more than 3.6 points of SSIM, so the gap is art,
not capture misalignment. Closing it requires original painted scene plates
(their absence is recorded as Blocker A — image providers failed).
