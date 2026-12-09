# REF-04 — Hadith Wisdom Hall reference parity verdict

**Date:** 2026-12-09 · **Route:** `/hadith` · **Surface:** `data-surface="reference"` (`data-hadith-reference="04-HADITH-HALL"`)

## Reference pin

| Field | Value |
|---|---|
| Approved reference | `artifacts/visual-references/approved/04_hadith_hall.png` |
| Size | 1672 × 941 |
| SHA-256 | `7fd0193750774208` (per `docs/prompts/YRA_ONE_REFERENCE_MEDIA_3D_EXECUTION_20261123.md`) |
| Gate art source | Crops of `04_hadith_hall.png`, one per gate tile |
| Checked in test | `scripts/hadith-archive-composition.test.ts` |

## Method

The reference is **not** used as a page background. The live surface is DOM + CSS over clean art tiles cropped from the approved render:

- Scene, topbar, sidebar, arch title, gate row, action bar — all live DOM.
- Each gate tile interior is an ``-less CSS background tile cropped from the approved hall render (`client/public/hadith/ref/gate-*.jpg`, quality ≥ 91), with a dark-to-opaque gradient fade so the live Arabic/English copy sits on top.
- The governed corpus reader (`HadithCorpusShelf`) mounts in the hall's `stage`; it is the real edition reader, not a mock.
- The shell chrome (sidebar, header, activity rail) is hidden via `data-surface="reference"`; the page still scrolls.
- Captures taken with real Chromium (Playwright) against the production build served on `http://127.0.0.1:3100` (`ALLOW_EPHEMERAL_PERSISTENCE=1`).

## Verdict: MATERIAL PARITY — SHIPPED

| Element | Status | Evidence |
|---|---|---|
| Hall title "الحديث الشريف / Hadith Wisdom Hall" | Parity | live DOM arch heading, matches reference copy |
| Six gates (Collections, Narrators, Verification, Isnad, Themes, Compare) | Parity | 6 tiles, cropped art from reference, live copy underneath |
| Gate art source tiles | Committed | `client/public/hadith/ref/gate-{collections,narrators,verification,isnad,themes,compare}.jpg` |
| Gate hover/lift micro-interaction | Present | `--lift: -6px` on hover/focus-visible, gold border |
| Corpus shelf (`hadith-corpus-shelf`) | Mounted | `data-visual="hadith-corpus-shelf"` node present |
| Served count disclosed | `٣٤٬١٥٣ حديثًا` in 6 collections | `index.totals.hadiths = 34153` |
| Blank edition cards disclosed | `٣٧٩` excluded | `index.totals.blankHadiths = 379`, disclosed in shelf header |
| Shell hidden | Yes | `shellHidden: true`, sidebar/header display none |
| RTL Arabic + dark theme | Yes | `dir="rtl"`, `data-theme="dark"`, emerald palette |
| No horizontal overflow | Yes | `scrollW === viewportW` (1672) |
| Console errors | None | `consoleErrors: []` in metrics |
| Build + typecheck | Green | `npm run build`, `tsc --noEmit`, `eslint` all pass |

## Captures

| Viewport / locale | File |
|---|---|
| 1672×941 · AR | `artifacts/reference-parity/hadith/03-ar-1672x941.png` |
| 1672×941 · EN | `artifacts/reference-parity/hadith/03-en-1672x941.png` |
| 1440×1000 · AR | `artifacts/reference-parity/hadith/03-ar-1440x1000.png` |
| 390×844 · AR | `artifacts/reference-parity/hadith/03-ar-390x844.png` |
| 390×844 · EN | `artifacts/reference-parity/hadith/03-en-390x844.png` |
| 1672×941 · AR full | `artifacts/reference-parity/hadith/03-ar-1672x941-full.png` |
| Metrics | `artifacts/reference-parity/hadith/03-metrics.json` |

## Known gaps (honest, not hidden)

- **No pixel-level similarity score** was computed against `04_hadith_hall.png`. Parity is established by direct visual comparison of live DOM vs reference crops (gate tiles cropped at 172×154 from the approved render at x = 332–1624, y = 306–460) and real browser screenshots. A coarse `meanAbsDiff`/`histMatch` audit script exists (`scripts/capture-visual-parity.mjs`) but was not wired into the hadith gate for this phase.
- **Kids photoreal blocker stays OPEN** (`docs/evidence/BLOCKERS_20261209.md`): `/kids` REF-05 material parity is not yet closed; unrelated to this phase.
- Corpus shipped from `fawazahmed0/hadith-api` (The Unlicense), pinned to commit `df57907be35291c91ad6a6691180e22ca9920784` on default branch `1`; blank edition cards (379) are excluded and disclosed, never filled in.
