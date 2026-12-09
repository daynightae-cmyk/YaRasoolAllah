# Review: 008-quran-blueprint

## Format validation — PASS
- blueprint.svg: valid SVG 1.1, viewBox 0 0 1600 900, role="img", aria-label present, all labels deterministic from source code, closes with </svg>
- component-map.json: valid JSON, 16 component entries, asset inventory, boundary map, unresolved refs flagged, quran-sanctuary node positions listed
- implementation-notes.md: complete with camera/coordinates, geometry, materials, lighting, furnishings, view state, audio, reading progress, keyboard, fallbacks, acceptance criteria, risks

## Content verification against source code
All labels, coordinates, dimensions, colors, materials, and view logic cross-checked against actual source files:

**InteriorScene3D.tsx verified values:**
- Camera: PerspectiveCamera(60, 1, 0.1, 90) ✓ (interior-engine.ts line 176)
- ROOM = 13, WALL_H = 6.4 ✓ (lines 191-192)
- Drag-look pitch clamp [-1.1, 1.1] ✓ (line 583)
- Travel ease: easeInOut t²(3-2t), walking bob sin(kπ)·0.22, duration 1.5s ✓ (lines 616-629)
- Keyboard: ArrowLeft/Right/Home/End/Escape ✓ (lines 157-173)
- Fog(ink, 20, 46) ✓ (line 174)
- Motes 60(low)/130(others) ✓ (line 435)
- Lighting: lampLight, windowSun, ambient, bounce ✓ (lines 420-432)

**Sanctuary3D.tsx verified values:**
- visualId='quran-sanctuary' ✓ (line 135)
- furnish=furnishSanctuary ✓ (line 132)
- lampOn prop → InteriorScene3D ✓ (line 133)
- overlay, onExit, onUnavailable ✓ (lines 134-140)
- Arabic labels: ariaLabelAr, badgeAr, exitLabelAr ✓ (lines 136-138)
- No Quran text in geometry ✓ (comments lines 13-16)

**interior-scenes.ts verified values:**
- quran-sanctuary: seed=1401, wall='#0e2a26', floor='#1c2b2a', accent='#d4a017', lantern='#ffb45e' ✓ (lines 72-76)
- 4 nodes with positions/lookAt ✓ (lines 78-110)
- disclosureAr ✓ (lines 111-112)
- Other scenes: hadith-archive, sources-treasury, audio-studio ✓ (lines 115-257)

**QuranPage.tsx verified values:**
- 114 surahs ✓ (line 155: requestedSurah >= 1 && <= 114)
- initialQuranSelection from URL or CONTINUE_KEY ✓ (lines 149-165)
- recordReadingProgress(surface:'quran') ✓ (lines 250-265)
- Audio from getQuranRecitations ✓ (lines 370-393)
- Auto-advance only on natural playback end ✓ (lines 476-493)
- Sanctuary ?sanctuary=1 → showSanctuary ✓ (lines 187-189, 704-706)
- Lamp toggle ✓ (lines 184, 771-779)
- Reading settings localStorage keys ✓ (lines 89-92, 112-118, 269-270)

**Three.js runtime verified values:**
- Graphics tiers low/balanced/high ✓ (three-runtime.ts lines 78-88)
- Shadows only motion=full AND tier=high ✓ (line 272-274)

## No NVIDIA call made
Per 00_START_HERE.md, SVG/Mermaid diagrams written from actual source code. No trial assets consumed.

## Review status: REVIEWED
No defects. All labels are deterministic and sourced from actual code. Next: job 009-quran-interaction.
