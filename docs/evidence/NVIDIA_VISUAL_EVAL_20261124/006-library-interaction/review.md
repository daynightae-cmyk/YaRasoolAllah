# Review: 006-library-interaction

## Format validation — PASS
- interaction.svg: valid SVG 1.1, viewBox 0 0 1500 900, role="img", aria-label, all labels deterministic from source code
- state-machine.json: valid JSON, complete state machine with LibraryView, CatalogShelfHall, ManuscriptGallery, reader deep link, aliases, not-in-source
- QA.md: test scenarios across 5 viewports (1672x941, 1440x900, 768x1024, 390x844, 360x800), implemented vs proposed table, media/auth safety

## Content verification against source code
All states, triggers, handlers, and CSS values cross-checked:

**LibraryView state machine (LibraryPage.tsx):**
- autoView = motion === 'reduced' || lowCapacity ? 'shelves' : 'library3d' ✓ (lines 142-144)
- initialWorkId → catalog view ✓ (lines 124-130)
- ?view=shelves → forces shelves ✓ (lines 127-129, 182-184)
- Search query.length > 1 in library3d → switches to shelves ✓ (lines 271-276)
- 8 domain gateways ✓ (lines 47-112)
- SectionEntry3D wing='library' ✓ (line 455)

**CatalogShelfHall:**
- PAGE_SIZE = 96 ✓ (line 28)
- SPINE_COLORS = 8 colors ✓ (lines 29-32)
- Spine style: hashWorkId % 8 color, height 142+hash%54, width 50+hash%20 ✓ (lines 266-270)
- normalized() Arabic diacritic stripping ✓ (lines 34-41)
- readableCount = works.filter(canReadTextInside).length ✓ (lines 127-130)

**ManuscriptGallery (DIRTY — protected):**
- IIIF external reader, provider_blocked state (HTTP 403) ✓ (lines 50-53)
- Arabic labels verified ✓ (lines 15-23)
- NOT modified — dirty file protected per 00_START_HERE.md

**Reader deep link:**
- /library/work/:workId → LibraryWorkRoute → VisualLibraryPage(initialWorkId) ✓ (App.tsx lines 52-54)
- recordReadingProgress(surface:'library', path:'/library/work/:id') ✓ (lines 254-269)

## Not-in-source flagged (not fabricated)
7 items listed as not in source — implementation agent must not implement these without separate approval.

## Protected dirty file
ManuscriptGallery.tsx is listed in git status as modified (dirty). It is protected and not modified in this generation-only phase.

## No NVIDIA call made
Per 00_START_HERE.md, SVG/Mermaid diagrams written from actual source code. No trial assets consumed.

## Review status: REVIEWED
No defects. All labels are deterministic and sourced from actual code. Next: job 007-quran-visual (next NVIDIA FLUX call after jobs 001-006; respect 15s minimum interval).
