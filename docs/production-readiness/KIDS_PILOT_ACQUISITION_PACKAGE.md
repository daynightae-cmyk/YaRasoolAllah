# Kids per-scene plates — PILOT acquisition package

Status: **BLOCKED — no artwork delivered.** The pilot is fully prepared and
validated end-to-end on fixtures; the only missing input is the five image
files. Nothing is fabricated and nothing is wired until they pass the gates.

## 1. The pilot

| Item | Value |
| --- | --- |
| Adaptation | `adaptation-seerah-first-revelation` |
| Plates | **5** (scene indices `0`–`4`) |
| Direction | `night-gouache` |
| Output path | `client/public/visual-golden/art/stories/scenes/adaptation-seerah-first-revelation/NN.jpg` |
| Brief / filenames | `artifacts/kids-plates/worklist-adaptation-seerah-first-revelation.md` (and `artifacts/kids-plates/pilot/` in this package) |

**Tranche accounting (no double-count):** the pilot's 5 scenes are the first
story **inside** the `seerah-revelation` family (9 stories / **49** scenes). So
the family tranche **includes** the pilot: *5 pilot + 44 rest-of-family = 49*,
and *234 − 49 = 185* remain in the other four families. There is no overlap
beyond the deliberate inclusion.

## 2. What to deliver (3 files/dirs)

1. `adaptation-seerah-first-revelation/00.jpg … 04.jpg` — the five plates.
2. `scene-meta.csv` — fill the `altAr` column (describe each delivered image);
   `sceneAr` is pre-filled with the visual checklist. Template:
   `artifacts/kids-plates/pilot/scene-meta.csv`.
3. `RIGHTS.md` — the rights/provenance declaration (template:
   `artifacts/kids-plates/pilot/RIGHTS.md`), choosing basis **A (commissioned)**
   or **B (original AI-generated; must permit redistribution)**.

## 3. Plate spec (per plate)

- **1024×1024 JPEG**, sRGB, no baked text, **no people** (place / light / object /
  animal / cloth only), no combat/gore, in `night-gouache`.
- Real `altAr` (accessibility) + `sceneAr` (what the plate must show).

## 4. Delivery options (any one)

| Method | How |
| --- | --- |
| Repo drop | files directly under `client/public/visual-golden/art/stories/scenes/adaptation-seerah-first-revelation/` |
| Zip | `yra-story-scenes.zip` at the repo root holding `adaptation-seerah-first-revelation/` (+ `scene-meta.csv`) |
| Link | an https URL to the zip; fetched and validated |

## 5. Validation gates (run on arrival)

```bash
node scripts/ingest-story-scene-plates.mjs "<stagingDir>"
# - correct adaptationId, contiguous 0-based index, 1024x1024 JPEG
# - sha256 + bytes per file
# - requires altAr + sceneAr (else the plate is 'needsMeta', NOT emitted)
# - emits artifacts/kids-plates/scene-plates.fragment.json (manifest-ready)
# - status must be 'complete' for the pilot once all 5 are present + valid
```

Then the **child** merges `scenePlates.fragment.json` into
`client/public/visual-golden/art/stories/manifest.json` (schema in
`story-scene-plates.ts`), and the reader (`StoryTheatre`) shows the scene plate
only where one resolves.

## 6. Why it is safe to wait

`scenePlates` ships **empty**, so `resolveScenePlate(...) → null` and the reader
renders today's `StoryStage` cover, byte-for-byte. A partial or unlicensed drop
changes nothing; it can never fail open.

## 7. Status

| Item | Status |
| --- | --- |
| Worklist / filenames / briefs | DELIVERED |
| Ingest + validate tool (manifest-ready, fail-closed) | DELIVERED (fixture-verified) |
| Rights declaration template | DELIVERED |
| Five pilot plates | **BLOCKED — not delivered** |
| Manifest wiring · runtime screenshots | **BLOCKED** (need plates) |
| Reader behaviour unchanged (empty manifest) | VERIFIED |
