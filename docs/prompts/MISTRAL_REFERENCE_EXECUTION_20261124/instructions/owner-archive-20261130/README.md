# Owner reference archive — 2026-11-30

## Provenance

- Source: owner-supplied RAR (`YaRasoolAllah` reference drop), received 2026-11-30.
- Images are dated **2026-11-22** (ten 3D world art-direction frames) and **2026-11-25** (ten full wing UI screens).
- Extracted non-destructively to `D:\Temp\opencode\yra-ref-archive`; originals were never modified.
- 43 PNG files → **30 unique SHA-256 hashes** (13 byte-identical duplicates inside the RAR).

## What was actually new

| Group | Count | Disposition |
|---|---|---|
| 3D world art direction (2026-11-22) | 10 | **New content** — REF-72 … REF-81 |
| Wing UI baselines (2026-11-25) | 10 | **Aliases** of the ten approved golden references already tracked as `artifacts/visual-references/approved/01…10_*.png` — REF-82 … REF-91, `disposition: ALIAS_OF_APPROVED` |
| Other unique frames | 10 | Already imported on 2026-11-25 into `references/library/grand-hall`, `references/library/reading-rooms`, `references/archive/manuscripts`, `references/archive/research`, `references/archive/verification`, `references/quran/cinematic-studio`, `references/audio/recitation-studio` — not duplicated again |

So the drop adds **ten genuinely new images**, not twenty. The ten wing screens confirm the approved baselines already used for Home, Library/Archive, Qur'an, Hadith, Atlas, Hijrah, Madinah, Ghazawat, Timeline and Personalities.

## Rules that apply to every image here

1. These are **specifications**, never page backgrounds, screenshots, iframes or fake UI. Every control shown in a reference must be built as a real, working control or omitted.
2. No depiction of the Prophet ﷺ or the Companions — the honourific stays in text. Scenes are labelled artistic reconstruction, not verified history.
3. No fabricated Quran text, audio attribution, catalog entries or ratings.
4. Preserve the product's existing palette and approved shell; references guide composition, lighting and material craft, not a wholesale restyle.
5. Honour `prefers-reduced-motion`; the 3D layer must degrade to a plate/static fallback without hiding content.

## World-scene art direction (REF-72 … REF-81)

| Ref | Frame | Direction extracted |
|---|---|---|
| 72 | Command tent overlook | Warm lantern pools against dusk; layered tent silhouettes; council table as a mid-ground anchor |
| 73 | Desert camp at dusk | Long low sun, dust-hazed horizon, tent rows receding in depth |
| 74 | Command-map vista | Elevated view over a relief map toward a valley; gold rim light |
| 75 | Madinah caravan ledger | Crates, scrolls and palm shade; settlement scale kept plausible |
| 76 | Khandaq rampart overlook | Trench line reads as geometry; shields/drum as props, never people |
| 77 | Desert camp at night | Cool moonlit sky, warm firelight pools, high contrast without crushing detail |
| 78 | Hijrah caravan in sandstorm | Dust veil, reduced visibility, silhouettes only |
| 79 | Command-map hall | Arched interior, relief table, hanging lamps |
| 80 | Oasis caravan camp | Water, palms, horses as distant props, tent cluster |
| 81 | Ghazawat gateway arch | Stone threshold framing the campaign world |

Implementation target: `client/src/visual-golden/components/seerah/TerrainTheatre3D.tsx` and the `LivingSeerahWorld` scene registry. The 2026-11-30 pass adds a gradient sky dome, sun/halo, suspended dust, per-instance rock tinting and a procedural sand map; matching each frame's exact composition is still **in progress**.

## Wing baselines (REF-82 … REF-91)

Each is byte-identical to an approved golden reference:

| Ref | Alias of | Route |
|---|---|---|
| 82 | `approved/07_seerah_ghazawat.png` | `/seerah` |
| 83 | `approved/09_seerah_timeline.png` | `/seerah` |
| 84 | `approved/05_seerah_madinah.png` | `/seerah` |
| 85 | `approved/01_home_living_seerah.png` | `/` |
| 86 | `approved/02_sources_archive.png` | `/sources` |
| 87 | `approved/03_quran_chamber.png` | `/quran` |
| 88 | `approved/04_hadith_hall.png` | `/hadith` |
| 89 | `approved/06_seerah_hijrah.png` | `/seerah` |
| 90 | `approved/08_interactive_atlas.png` | `/atlas` |
| 91 | `approved/10_seerah_personalities.png` | `/relationships` |
