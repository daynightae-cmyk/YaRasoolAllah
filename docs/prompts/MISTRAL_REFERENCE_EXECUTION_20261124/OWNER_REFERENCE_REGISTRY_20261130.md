# Owner reference registry - 2026-11-30

Durable map from the owner's 2026-11-30 reference archive to real routes, components and evidence. Status vocabulary: **RECEIVED -> ANALYZED -> MAPPED -> IMPLEMENTED -> FUNCTIONALLY VERIFIED**, plus **BLOCKED**. A reference is never called verified because a page exists; the evidence column names what was actually captured or run.

## Provenance

- Source RAR: 43 PNGs dated 2026-11-22 and 2026-11-25; extracted to `D:\Temp\opencode\yra-ref-archive`.
- SHA-256 audit: **30 unique hashes**, 13 in-archive duplicates.
- Catalogue: `REFERENCE_MANIFEST.json` now has **91 entries / 64 distinct hashes / 27 aliases**; `REFERENCE_INDEX.md` regenerated to match.
- Batch instructions: `instructions/owner-archive-20261130/README.md`.
- **Correction:** the previous session recorded "20 new images". Ten of those twenty are byte-identical to the approved golden references in `artifacts/visual-references/approved/`. The drop contributes **ten genuinely new frames**; the other twenty unique hashes were already in the repo (ten as approved goldens, ten imported on 2026-11-25).

## A. New world art direction - REF-72 ... REF-81

Shared engine: `client/src/visual-golden/components/seerah/TerrainTheatre3D.tsx` (studio `/seerah/terrain`) and `components/seerah/world/*` (route `/seerah/world`).

| Ref | Frame | Route | Status | Evidence |
|---|---|---|---|---|
| 72 | Command tent overlook | `/seerah/world` | ANALYZED, MAPPED - lighting pass landed, exact staging pending | `seerah-world-1672-dark-ar.png` |
| 73 | Desert camp at dusk | `/seerah/world` | ANALYZED, MAPPED - dusk palette + dust landed | `seerah-world-1672-dark-ar.png` |
| 74 | Command-map vista | `/seerah/terrain` | ANALYZED, MAPPED - elevated relief-table staging pending | - |
| 75 | Madinah caravan ledger | `/seerah/terrain` | ANALYZED, MAPPED - prop cluster pending | - |
| 76 | Khandaq rampart overlook | `/seerah/terrain?event=khandaq` | IMPLEMENTED (engine pass), render verified; night readability fixed | `seerah-terrain-khandaq-1672-dark-ar.png` |
| 77 | Desert camp at night | `/seerah/world` | ANALYZED, MAPPED - moon/fire contrast target | - |
| 78 | Hijrah caravan in sandstorm | `/seerah/world` | ANALYZED, MAPPED - dust veil target | - |
| 79 | Command-map hall | `/seerah/terrain` | ANALYZED, MAPPED | - |
| 80 | Oasis caravan camp | `/seerah/terrain?event=khaybar` | IMPLEMENTED (engine pass), render verified | `seerah-terrain-khaybar-1672-dark-ar.png` |
| 81 | Ghazawat gateway arch | `/seerah` | ANALYZED, MAPPED | - |

What actually changed in the engine on 2026-11-30:

- vertex-coloured gradient sky dome, sun disc + halo anchored to the key light;
- suspended dust motes (deterministic, instanced, reduced on the low tier);
- procedural sand grain / wind-streak map + bump on the heightfield;
- per-instance rock tinting, icosahedral scree, clear foreground corridor;
- warm raking key + cool fill + hemisphere, plus a moonlit ambient pass for night scenes;
- shadows disabled for night scenes (hard shadow bands were crushing trench walls).

Still unverified: frame-by-frame composition parity with REF-72...81 (props, camp staging, relief tables, storm veils). Those remain implementation work, not completed claims.

## B. Wing baselines - REF-82 ... REF-91 (aliases of approved goldens)

| Ref | Approved source | Route | Status | Evidence |
|---|---|---|---|---|
| 82 | `07_seerah_ghazawat.png` | `/seerah` | IMPLEMENTED baseline; hub render verified | `seerah-hub-1672-dark-ar.png` |
| 83 | `09_seerah_timeline.png` | `/seerah` | IMPLEMENTED baseline; timeline gallery present, section capture pending | `seerah-hub-1672-dark-ar.png` |
| 84 | `05_seerah_madinah.png` | `/seerah` | IMPLEMENTED baseline; chapter scene present, section capture pending | `seerah-hub-1672-dark-ar.png` |
| 85 | `01_home_living_seerah.png` | `/` | IMPLEMENTED; closest match to reference (nine arched gateways + arch hero) | `home-hub-1672-dark-ar.png` |
| 86 | `02_sources_archive.png` | `/sources` | IMPLEMENTED; render verified | `sources-1672-dark-ar.png` |
| 87 | `03_quran_chamber.png` | `/quran` | IMPLEMENTED; hero + six study portals render verified | `quran-chamber-1672-dark-ar.png` |
| 88 | `04_hadith_hall.png` | `/hadith` | IMPLEMENTED; hall render verified | `hadith-hall-1672-dark-ar.png` |
| 89 | `06_seerah_hijrah.png` | `/seerah` | IMPLEMENTED baseline; Hijrah chapter + world entry | `seerah-hub-1672-dark-ar.png` |
| 90 | `08_interactive_atlas.png` | `/atlas` | IMPLEMENTED; atlas render verified | `atlas-1672-dark-ar.png` |
| 91 | `10_seerah_personalities.png` | `/relationships` | FUNCTIONALLY VERIFIED - contract 7/7 + live smoke (filters, selection, deep links, 0 runtime errors) | `relationships-1672-dark-ar.png`, `artifacts/relationships/relationships-smoke-report.json` |

## C. Unique frames already imported on 2026-11-25

These ten hashes appear in the RAR but were already in the repo; they were not duplicated.

| Hash prefix | Existing reference | Route / role |
|---|---|---|
| 606AA60983 | `references/library/grand-hall/grand-library-golden-hall-606AA60983.png` | `/library` grand hall |
| 0FA02E2A1B | `references/library/grand-hall/grand-library-sapphire-dome-0FA02E2A1B.png` | `/library` hall variant |
| 8E8E32AFBD | `references/library/reading-rooms/daylight-reading-desk-8E8E32AFBD.png` | `/library` reading room |
| ECDD3784CF | `references/archive/manuscripts/manuscript-exhibition-ECDD3784CF.png` | `/sources` manuscripts |
| 502626D004 | `references/quran/cinematic-studio/royal-quran-studio-stage-502626D004.png` | `/quran` studio |
| A94A5D89FC | `references/audio/recitation-studio/sapphire-recording-studio-A94A5D89FC.png` | `/audio` |
| C0A2C93093 | `references/audio/recitation-studio/golden-recitation-room-C0A2C93093.png` | `/audio` |
| 5C7B21A4A8 | `references/archive/manuscripts/grand-manuscript-hall-5C7B21A4A8.png` | `/sources` |
| CED2AA3D30 | `references/archive/research/manuscript-research-desk-CED2AA3D30.png` | `/sources` research |
| 08F7B83E07 | `references/archive/verification/source-verification-chamber-08F7B83E07.png` | `/sources` verification |

## Verification run on 2026-11-30

- `npx tsc --noEmit` -> exit 0.
- `tsx --test scripts/seerah-world-contract.test.ts scripts/seerah-page-composition.test.ts scripts/world-viewpoints.test.ts scripts/three-runtime-contract.test.ts` -> **57/57 pass**.
- `tsx --test scripts/seerah-terrain.test.ts scripts/atlas-terrain.test.ts scripts/atlas-composition.test.ts` -> **20/20 pass**.
- `tsx --test scripts/world-plates.test.ts scripts/evidence-contract.test.ts scripts/implementation-ledger.test.ts` -> **25/25 pass**.
- Runtime captures on real Chrome (ANGLE / Intel HD 4600), `?door=0&ceremony=0`, Arabic dark shell: `/`, `/seerah`, `/seerah/world`, `/seerah/terrain` (Uhud, Khandaq, Khaybar), `/quran`, `/hadith`, `/atlas`, `/sources`, `/library`, `/relationships` - **zero page errors**.
- Evidence: `artifacts/visual-evidence/20261130/` (12 PNGs at 1672x941 desktop; terrain studio captured at 1411x894 canvas inside that viewport).

## Guardrails honoured

Reference images are specifications only; no reference is used as a page background, screenshot or iframe. No Prophet or Companion depiction; the honourific stays in text. No fabricated Quran text, audio attribution, catalog entries or ratings. No destructive git operations; existing worktrees and branches preserved.
