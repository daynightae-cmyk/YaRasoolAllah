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
| B06 `/mihrab/hifz/meaning` | خريطة المعنى (2 refs): verse + word bubble, levels, topics, search, tafsir source, daily | Verse word buttons, levels, governed tafsir, normalised topic search, daily verse | PASS 5 viewports | Lexical gloss/root not fabricated (no verified lexicon ingested) — disclosed |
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
| B18 `/mihrab/service/begin` | بداية الطريق: sunset hero + journey card, 7 stations, glossary, translations, FAQ | Same; stations with saved progress; real translations | PASS 5 viewports | 7th-station art is CSS/SVG; Türkçe translation unavailable at source — disclosed |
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

## Measured reference similarity (objective, 1672×941)

`node scripts/mihrab-visual-compare.mjs` renders every route at the owner
reference size, then computes inside a canvas:
- **pixel similarity** = 1 − mean |ΔRGB| / 255 over a 160×90 downscale;
- **SSIM** = windowed structural similarity over the luminance channel (8×8 windows);
- dominant-colour palettes; plus side-by-side and 50 % overlay images.

Report: `artifacts/mihrab/compare/visual-compare-report.json`.
Images: `E:/yra-compare/<BRANCH>-{app,compare,overlay}.png` (large files kept
off the D: artifacts junction, which is near capacity).

| Branch | Route | Pixel sim | SSIM |
|---|---|---|---|
| HUB | /mihrab | 82.0% | 11.6% |
| B01 | /mihrab/hifz | 88.9% | 13.4% |
| B04 | /mihrab/hifz/atlas | 89.5% | 14.5% |
| B05 | /mihrab/hifz/tajweed | 90.0% | 12.7% |
| B06 | /mihrab/hifz/meaning | 88.5% | 11.2% |
| B07 | /mihrab/hifz/khatma | 89.0% | 11.5% |
| B08 | /mihrab/hifz/circle | 87.7% | 11.5% |
| B09 | /mihrab/fortress/shield | 84.1% | 8.4% |
| B10 | /mihrab/fortress/ruqyah | 87.8% | 11.8% |
| B11 | /mihrab/service/times | 87.6% | 12.8% |
| B12 | /mihrab/service/prayer | 85.5% | 6.6% |
| B13 | /mihrab/service/calendar | 85.9% | 7.7% |
| B14 | /mihrab/service/zakat | 85.7% | 8.9% |
| B15 | /mihrab/service/library | 84.8% | 9.4% |
| B16 | /mihrab/fortress/night | 88.4% | 10.9% |
| B17 | /mihrab/service/accessibility | 79.5% | 10.9% |
| B18 | /mihrab/service/begin | 83.5% | 6.6% |
| B19 | /mihrab/service/cards | 85.5% | 8.6% |

**Honest reading of these numbers:** the reference screenshots include the
owner's own painted artwork (stone arches, lamp-lit leaves, crescent skies)
and a different chrome; the app renders in the real platform shell with
SVG/CSS artwork and real data. Pixel similarity ~80–90 % reflects shared
dominant colours (deep emerald + gold), **not** a 98 % layout match — the
SSIM values (7–15 %) quantify how far the fine structure still is. Closing
that gap requires original painted scene plates (see Blocker A).
