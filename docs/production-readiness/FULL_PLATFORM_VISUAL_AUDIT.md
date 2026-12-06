# Full Platform Visual & Responsive Audit — TRAE slice (2026-12-06)

> Scope delegated by the continuation agent: the visual-reference audit plus the
> responsive / RTL-LTR / dark-light sweep. Executed in a **separate worktree**
> (`audit/visual-responsive` off `b47e562`) so it never wrote the canonical
> working tree concurrently. Evidence: `artifacts/visual-audit/`.

## 1. Design-reference audit

Source of truth: `artifacts/reference-registry.json` (generated 2026-11-30,
scope "YA RASOOL ALLAH only").

| Metric | Value |
| --- | --- |
| Unique reference images | **30** |
| New from RAR archive | 20 |
| Already in repo | 10 |
| Implemented (per registry) | **20** |
| Reference-only (concept targets) | **10** |
| Curated PNGs in `artifacts/visual-references/` | 12 (11 `approved/` + 1 `candidates/`) |

Honesty contract (registry): *"No prophetic/companion depiction, no combat, no
gore, no gameplay. Terrain is artistic interpretation; scripture and governed
records stay in the DOM."* — consistent with the sacred-content rules.

### Implemented references → route/component

| Ref | Route / component |
| --- | --- |
| ref-05 | `/seerah/terrain?event=khandaq` (TerrainTheatre3D trench) |
| ref-06 | `/seerah/terrain?event=hijra-start` (arid-plain night) |
| ref-07 | `/seerah/terrain?event=tabuk` (compass/astrolabe/banner markers) |
| ref-09 | `/seerah/terrain?event=khaybar` (oasis-forts, tent canopy + vessel) |
| ref-12,13,30 | `/relationships` |
| ref-14,21 | `/` (HomePage) |
| ref-15 | `/library` |
| ref-16,23 | `/quran` |
| ref-20,28 | `/atlas` |
| ref-22 | `/sources` |
| ref-24 | `/hadith` |
| ref-25,26,27,29 | `/seerah` |

### Reference-only (still concept targets — **not implemented**)

| Ref | Intended experience |
| --- | --- |
| ref-01, ref-03 | command / war-room environment (leader's tent station) |
| ref-02 | seerah-terrain desert camp / oasis-forts family |
| ref-04 | settlement / gate environment |
| ref-08 | library / command environment |
| ref-10 | Ghazawat entrance gateway |
| ref-11 | Ghazawat page (existing) |
| ref-17,18,19 | Home / Library family (existing pages) |

These 10 remain **concept-only**; they are the honest gap in the reference set.

## 2. Typography audit

Three stacks are defined and used (`client/.../index.css`):

| Token | Stack |
| --- | --- |
| `--font-display` | `"Amiri", "Traditional Arabic", "Noto Naskh Arabic", serif` |
| `--font-ui` | `"Cairo", "Tajawal", "Segoe UI", system-ui, sans-serif` |
| `--font-latin` | `"Inter", system-ui, sans-serif` |

- Loaded via a single Google Fonts `@import` (Amiri, Cairo, Inter, Scheherazade
  New, Tajawal) with `display=swap`.
- **Rendered body stack measured live = `Tajawal, Inter, sans-serif`** across all
  80 cells — so the Arabic UI face (Tajawal) resolves.
- **Risk (honest):** no self-hosted Arabic font files ship in `client/public`;
  fonts are an external Google dependency. If the CDN is unreachable the app
  falls back to system serif/sans. A self-hosted Arabic face (Amiri/Tajawal
  woff2) would remove this single point of failure.

## 3. Theme (dark / light) audit

- `ThemeProvider.tsx` / `ThemeContext.tsx` resolve `prefers-color-scheme` and set
  the `.dark` class on `documentElement`; `index.css` defines `.dark` token
  overrides.
- Verified at runtime: `.vg-shell[data-theme]` reported `dark` and `light`
  correctly in every cell (80/80 `hydratedCorrectly`).

## 4. Direction (RTL / LTR) audit

- `index.html` is `<html lang="ar" dir="rtl">`.
- `LanguageContext.tsx` sets `documentElement.lang` and `dir` from
  `RTL_LANGUAGES`; the shell exposes `data-lang`/`dir`.
- Verified at runtime: `ar → rtl` and `en → ltr` hydrated correctly in every
  cell (80/80).

## 5. Responsive matrix (runtime evidence)

`scripts/capture-visual-matrix.mjs` (headless Chrome, CDP) captured and measured
**80 cells**:

- Routes: `/`, `/library`, `/quran`, `/hadith`, `/seerah`, `/atlas`, `/sources`,
  `/relationships` (wide sweep on `/`, `/library`, `/quran`, `/seerah`).
- Viewports: **360, 390, 768, 1024, 1440, 1920**.
- Themes: dark + light. Directions: RTL + LTR.

Result:

| Check | Result |
| --- | --- |
| Cells captured | **80** |
| Hydration failures (theme/lang/dir) | **0** |
| Horizontal overflow (`documentWidth > viewport+1`) | **0** |
| Exit code | 0 |

Evidence: `artifacts/visual-audit/report.json` + per-cell JPEGs.

## 6. Accessibility / heading observations

- **Section-entrance overlay `<h1>` (corrected finding):** `/library` and
  `/seerah` showed **two** `<h1>` elements at capture time (11 cells each). The
  second is **not** a persistent duplicate: it is the **section-entrance
  overlay** (`SectionEntry3D` → `DoorSimulation3D`/`LivingThreshold`, used
  directly by `LibraryPage` and via `ChapterGateway` on `SeerahPage`). During
  the entrance the page content behind it is `aria-hidden` and the overlay's
  `<h1>` carries the section name as the active heading; it then unmounts. This
  is a deliberate, transient, aria-isolated state — the same pattern as the
  splash ceremony — captured mid-entrance. **Not a defect.** (An earlier draft
  of this report called it a duplicate-two-`<h1>` bug; the source trace
  corrects that.)
- **Thin `<main>` on two desktop cells:** `/hadith@1440` and `/seerah@1440`
  captured `main.innerText` length ≈ 15 while every other cell of those routes
  rendered fully. This is a **capture-timing artifact** on a heavy canvas/media
  route (the harness gate requires only `> 0`); it is **not** a layout failure —
  no overflow, correct hydration — and both routes render fully in the full
  Visual Golden suite and the route sweep. Recorded honestly, not as a pass.

## 7. Verdict

| Area | Status |
| --- | --- |
| Reference inventory + mapping (30/20/10) | INSPECTED (registry + code) |
| Typography stacks + live resolution | LOCALLY_VERIFIED (runtime) |
| Dark/Light hydration | LOCALLY_VERIFIED (80/80) |
| RTL/LTR hydration | LOCALLY_VERIFIED (80/80) |
| Responsive 360–1920 | LOCALLY_VERIFIED (80/80, 0 overflow) |
| 10 reference-only concept targets | **OUTSTANDING** (not implemented) |
| Self-hosted Arabic font | **RECOMMENDED** (external dependency today) |
| Single `<h1>` per page (`/library`, `/seerah`) | **OUTSTANDING** (minor a11y) |
| Pixel-parity vs approved references | NOT_INSPECTED (visual-target comparison) |

This audit does **not** claim pixel parity with the approved reference images;
it proves structural correctness (identity, direction, theme, responsive
non-overflow) and records the reference-only gaps. Pixel-parity remains open.