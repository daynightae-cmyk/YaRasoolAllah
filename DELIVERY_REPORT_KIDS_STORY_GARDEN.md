# Delivery Report — Children's Story Garden (Stage 1)

Status at this commit: implementation complete, local quality gates green, remote merge and deployment still to be verified.

## Stage

- Surface: `/kids/library`, additive to the existing `/kids` page.
- Experience: **حديقة الحكايات** — a real Three.js night garden with one central story tree, twelve topic kiosks on a single ring, per-topic instanced books, focus/reset cameras, orbit controls, raycast picking, kiosk backs with carved panels and accent emblems, and warm lantern strings between the roofs.
- Entry point: a single additive link in the existing `/kids` hero. The protected `/kids` composition test is unchanged.
- The same pure layout model drives the 3D scene, the topic rail, the reading tray, the complete DOM index and the local seen ledger, so the spatial and accessible views cannot disagree.

## Data truth

- Twelve real `KIDS_TOPICS` in registry order; forty-five real `KIDS_STORIES`, each shelved exactly once.
- Every plaque count, shelf position, camera target and story-of-the-day is derived from the registry. No invented title, count, date, hadith or attribution.
- The garden keeps the existing children policy: `no_prophetic_depiction`, `scholarly_review_pending` and `platform_original_not_a_direct_quote`.
- `mediaAssetRegistry` is empty and `APPROVED_YOUTUBE_KIDS_VIDEOS.length === 0`; the garden makes no cleared-media claim and renders text adaptations only.

## Shipped files

- `client/src/visual-golden/services/kids-story-garden.ts` — ring layout, kiosk/bookshelf placement, palettes, overview/focus cameras, story-of-the-day.
- `client/src/visual-golden/components/kids-library/KidsStoryGarden3D.tsx` and `.module.css` — renderer lifecycle, scene, interactions, HUD, fallback, responsive/reduced-motion styling.
- `client/src/visual-golden/pages/KidsStoryGardenPage.tsx` and `.module.css` — hero, real-count ledger, story of the day, lazy 3D stage, complete index, theatre, activities, governance note.
- `scripts/kids-story-garden.test.ts` — 24 contract cases covering registry shelving, geometry, cameras, palettes, policy, duplicate guards, story-of-the-day, route/workspace wiring and the 3D/fallback/a11y hooks.
- Route, canonical path, kids workspace, Arabic-only content declaration, `/kids` portal link, multilingual closure map and `test:p0` registration.

## Local verification

- `npm run check` — pass.
- `npm run lint` — pass.
- `npm run test:p0` — 881 tests / 121 suites, all pass, including the new garden contract.
- `npm run build` — pass; the garden stage is a lazy `KidsStoryGarden3D` chunk (~24 kB, ~9 kB gzip).
- Runtime evidence in Chrome via Playwright at 1440×1000 and 390×844 touch:
  - garden reached `data-garden-state="ready"` on both viewports;
  - twelve topic cards and the complete index rendered;
  - rail → tray → StoryTheatre opened the first Seerah adaptation;
  - DOM index → StoryTheatre opened `نوح والسفينة`;
  - Escape closed the theatre;
  - mobile horizontal overflow `0`;
  - zero console errors and zero page errors.
- Screenshots: `artifacts/kids-story-garden/desktop-full.png`, `desktop-stage.png`, `desktop-focus.png`, `desktop-theatre.png`, `desktop-index-theatre.png`, `mobile-full.png`, `mobile-focus.png`.

## Known limits (not claimed as verified)

- Physical-device GPU/FPS is `UNVERIFIED`: no handset was available. Graphics tiers, reduced-motion behavior and the honest WebGL fallback are code- and test-verified, not measured on hardware.
- Landscape HUD-versus-controls overlap remains `UNVERIFIED`.
- No external media is cleared for children playback; the garden intentionally stays on governed registry text.

## Remote status

- Feature commit: `db94d38215c7aac6799a7c53a565b4d94842d3be`.
- Evidence commit: this commit.
- Push, pull request, protected merge, exact `origin/main` SHA and deployment verification are recorded in the stage handoff once the remote is reachable.
