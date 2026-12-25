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
| HUB | /mihrab | 82.0% | 11.2% | 56.7% | 3.9% | (-2,0) +1.2 | artwork-gap |
| B01 | /mihrab/hifz | 88.9% | 14.9% | 59.7% | 4.3% | (-2,-1) +1.5 | colour-dominant-gap |
| B04 | /mihrab/hifz/atlas | 89.3% | 13.2% | 59.4% | 4.0% | (-3,0) +0.7 | colour-dominant-gap |
| B05 | /mihrab/hifz/tajweed | 90.0% | 11.8% | 59.0% | 3.9% | (0,-3) +4.9 | misaligned-capture |
| B06 | /mihrab/hifz/meaning | 88.5% | 12.1% | 65.1% | 4.7% | (3,-3) +2.2 | colour-dominant-gap |
| B07 | /mihrab/hifz/khatma | 88.7% | 11.8% | 59.3% | 5.0% | (-3,3) +1.4 | colour-dominant-gap |
| B08 | /mihrab/hifz/circle | 87.5% | 10.4% | 61.6% | 5.7% | (-3,-3) +3.3 | colour-dominant-gap |
| B09 | /mihrab/fortress/shield | 84.6% | 9.5% | 61.7% | 6.2% | (-3,-2) +0.3 | colour-dominant-gap |
| B10 | /mihrab/fortress/ruqyah | 87.8% | 10.6% | 62.0% | 5.6% | (-3,-3) +2.3 | colour-dominant-gap |
| B11 | /mihrab/service/times | 87.6% | 12.7% | 49.8% | 5.6% | (-2,-3) +1.0 | colour-dominant-gap |
| B12 | /mihrab/service/prayer | 85.5% | 6.7% | 57.4% | 6.5% | (-3,-3) +3.7 | colour-dominant-gap |
| B13 | /mihrab/service/calendar | 85.9% | 7.1% | 62.5% | 6.8% | (-3,-2) +2.3 | colour-dominant-gap |
| B14 | /mihrab/service/zakat | 85.8% | 8.7% | 56.3% | 7.3% | (3,1) +1.9 | colour-dominant-gap |
| B15 | /mihrab/service/library | 85.0% | 9.3% | 59.7% | 7.0% | (1,-3) +1.4 | colour-dominant-gap |
| B16 | /mihrab/fortress/night | 88.7% | 10.6% | 57.3% | 4.9% | (2,-3) +1.6 | colour-dominant-gap |
| B17 | /mihrab/service/accessibility | 79.5% | 11.2% | 54.3% | 6.5% | (3,1) +1.2 | colour-dominant-gap |
| B18 | /mihrab/service/begin | 83.8% | 6.6% | 63.2% | 7.2% | (-1,-2) +1.8 | colour-dominant-gap |
| B19 | /mihrab/service/cards | 85.5% | 8.5% | 55.1% | 7.1% | (2,-3) +0.9 | colour-dominant-gap |

> **Re-measured 2026-12-25 after the painted hero plates were integrated**
> (owner artwork set, `ARTWORK_MANIFEST.json`). What moved and what did not:
> - **Edge agreement rose on the routes that got a plate** — B09 42.0 → 61.7,
>   B04 48.4 → 59.4, B08 51.0 → 61.6, B07 49.8 → 59.3, B10 57.0 → 62.0,
>   B13 58.1 → 62.5, B16 53.0 → 57.3, B06 62.6 → 65.1, B05 55.8 → 59.0,
>   B12 54.6 → 57.4, B15 59.3 → 59.7; B17 (no plate) is unchanged (54.4 → 54.3).
> - **Pixel similarity and SSIM barely moved** (e.g. HUB 82.0 → 82.0,
>   B01 88.9 → 88.9; SSIM within ±1.5 points either way).
> - Reason (honest): the hero band is roughly 8–18 % of a 1672×941 page, and
>   the owner references are **full-bleed painted pages** whose cards, badges
>   and sidebar are also painterly; the app keeps the real platform shell with
>   real data. The remaining gap is page composition, not missing art in the
>   hero — a hero plate cannot lift full-page SSIM on its own.
> - B05 now reports `misaligned-capture` because its best ±3 px shift gains
>   +4.9 SSIM points (up from +3.5) — a vertical offset of a few pixels; the
>   metrics tool flags it rather than hiding it.

Diagnosis meaning: `colour-dominant-gap` = SSIM is low, alignment does not
explain it (best-shift gain < 4 points), and colour distance is the main gap;
`artwork-gap` = structure differs beyond colour/alignment.

**Honest reading of these numbers:** the reference screenshots include the
owner's own painted artwork (stone arches, lamp-lit leaves, crescent skies)
and a different chrome; the app renders in the real platform shell with
SVG/CSS artwork and real data. Pixel similarity ~80–90 % reflects shared
dominant colours (deep emerald + gold), **not** a 98 % match — SSIM (6.6–14.9 %)
and edge agreement (49.8–65.1 %) quantify how far the fine structure still is.
No aligned shift explains more than 4.9 points of SSIM, so the gap is art and
composition, not capture misalignment.

**Update 2026-12-25:** the owner supplied the painted scene plates
(`ya rasoollallah.zip`, 21 masters → 15 hero plates + 5 card backgrounds,
see `ARTWORK_MANIFEST.json` / `ARTWORK_PROMPTS.md` §4). 17 hero routes now show
a painted plate behind real DOM text (B02 and B17 still use their flat SVG;
B06/B13 borrow a band of a portrait card plate). Edge agreement improved
materially where a plate landed (up to +19.7 points, B09), while pixel
similarity and SSIM stayed nearly flat because the hero is a small share of a
full page and the references are full-bleed painted mockups (see the note
under the table). Closing the rest of the gap needs the remaining two plates
**and** a page-composition decision (shell vs. painted mockup), not more hero
art.
