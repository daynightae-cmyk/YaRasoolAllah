# Children's per-scene artwork — commissioning spec

Status: **SPEC / OUTSTANDING (asset + authoring)**. This is the commission
brief for the per-scene children's illustrations and the drop contract for
wiring them. It is derived from the library itself, so the gap is an exact,
falsifiable number — not a claim.

## 1. The exact gap (governed)

Read from `client/src/visual-golden/services/kids-artwork-coverage.ts`
(locked by `scripts/coverage-inventory.test.ts`, 4/4):

| Metric | Value |
| --- | ---: |
| Stories | **45** |
| Scenes (all stories) | **234** |
| Cover plates shipped today (one per story) | **45** |
| Dedicated per-scene plates | **0** |
| Scenes with no plate of their own | **234** |

Breakdown by content family (`shared/kids-stories/*.ts`):

| Family file | Scenes |
| --- | ---: |
| `seerah-madinah.ts` | 77 |
| `seerah-revelation.ts` | 49 |
| `life-and-worship.ts` | 44 |
| `seerah-makkah.ts` | 42 |
| `quran-and-letters.ts` | 22 |
| **Total** | **234** |

**The commission is 234 plates.** Every story already carries a full
multi-scene narrative (`KidsStoryScene[]`); the words exist, the pictures for
each scene do not.

## 2. Plate specification (match the shipped covers)

The 45 existing covers are **1024×1024 JPEG**, ~240 KB each. Per-scene plates
match them exactly so the reader sees one visual language:

- **Dimensions:** 1024×1024, square.
- **Format:** JPEG, sRGB, quality ~85; target ≤ 350 KB; WebP acceptable if the
  manifest records it.
- **No text** of any kind baked into the image (no lettering, no captions, no
  Arabic or Latin script).
- **sRGB colour**, no embedded profiles, no watermarks.
- **Depiction policy: `no_people`** — no depiction of the Prophet ﷺ, of
  companions, of angels, or of any identifiable person; no faces; no combat; no
  gore. This is the standing honesty contract and is non-negotiable.
- Recommended subject matter: place, light, object, animal, cloth, sky,
  landscape — the *setting* of the scene, not its people.

## 3. Art direction

Each story already declares one of three directions in its `illustration`
(`KidsArtDirection`); its scenes inherit it. Plates must be produced in the
**story's own direction**:

| Direction | Character |
| --- | --- |
| `paper-diorama` | layered paper cut-outs, soft directional light, warm desert palette |
| `night-gouache` | matte night gouache, deep indigo, single warm light source |
| `story-clay` | soft clay / stop-motion plasticine look, rounded forms, gentle palette |

## 4. The per-scene brief (already written)

For every scene the source gives the brief:

- `headingAr` — the scene's chapter heading (short title).
- `bodyAr` — the scene body; the plate must depict **this** moment.
- The story's `illustration.sceneAr` is the visual-review anchor pattern for the
  cover; each scene plate gets its own `sceneAr` written the same way
  ("what the picture must show, with no people").

Example — `adaptation-seerah-first-revelation` (direction `night-gouache`),
5 scenes, so 5 plates:

| # | Heading (brief) | Plate must show |
| --- | --- | --- |
| 0 | صوت في الغار | the cave interior, a shaft of light on rock, no figures |
| 1 | في الطريق إلى البيت | the mountain path down at dusk, empty, no figures |
| 2 | دثّروني | a warm lamplit interior, a cloak on a rest, no figures |
| 3 | فترة الوحي | the empty mountain, a long pause, palette dimmed |
| 4 | بداية الطريق | the road back toward Makkah under first light |

(The commissioner receives this table generated from source, so no scene is
left to guesswork.)

## 5. Delivery layout + manifest extension

Ship plates under the stories art tree, one folder per story:

```
client/public/visual-golden/art/stories/scenes/
  <adaptationId>/
    00.jpg 01.jpg 02.jpg ...          # one file per scene, 0-based index
```

Extend the governed provenance manifest
`client/public/visual-golden/art/stories/manifest.json` with a `scenePlates`
array (same provenance discipline as the cover `plates`):

```json
{
  "scenePlates": [
    {
      "artId": "scene-hira-cave-0",
      "adaptationId": "adaptation-seerah-first-revelation",
      "sceneIndex": 0,
      "file": "/visual-golden/art/stories/scenes/adaptation-seerah-first-revelation/00.jpg",
      "direction": "night-gouache",
      "altAr": "…accessible description of what is actually depicted…",
      "sceneAr": "غار حراء من الداخل مع شعاع ضوء، بلا أشخاص.",
      "sha256": "…",
      "bytes": 0,
      "status": "verified_visual",
      "depiction": "no_people"
    }
  ]
}
```

Rules: `sha256` and `bytes` required; `depiction` must be `no_people`; a plate
whose file is missing, whose hash mismatches, or whose `depiction` is not
`no_people` is **ignored** and the reader falls back to today's behaviour.

### 5.1 How to deliver (pick one)

| Method | Where / how | What you provide |
| --- | --- | --- |
| **Repo drop** | put files directly at `client/public/visual-golden/art/stories/scenes/<adaptationId>/NN.jpg` in the repo working tree | just the files |
| **Zip** | one archive at the repo root, named `yra-story-scenes.zip`, holding `scenes/<adaptationId>/NN.jpg` (or the `<adaptationId>/` folders at its root) | the `.zip`; I extract + validate + vendor |
| **Link** | an https URL to a `.zip` (or a folder share) | the URL; I fetch it via the in-app browser, then validate |

Optional sidecar (any method): `plates.csv` with
`adaptationId,sceneIndex,altAr,sceneAr` — `direction` is inherited from the
story; if `altAr`/`sceneAr` are omitted I derive placeholders and flag them as
unreviewed.

**Validation on arrival** is automatic:
`node scripts/ingest-story-scene-plates.mjs <stagingDir>` checks every plate
against the library (correct `adaptationId`, contiguous 0-based index,
**1024×1024 JPEG**), computes `sha256` + bytes, and emits the governed
`scenePlates` fragment + a gap report to `artifacts/kids-plates/`. Nothing is
wired into the manifest until it reports `complete` (234/234, 0 invalid).

## 6. Acceptance per plate

A plate is accepted only with: 1024×1024 sRGB JPEG; `sha256` matches the file;
`depiction: no_people` verified by eye; no baked text; produced in the story's
declared direction; `sceneAr` written. A persisted visual-review note is the
record (same discipline as `art/stories/manifest.json`).

## 7. Budget

234 plates × ~240 KB ≈ **56 MB** added to the repo if committed alongside the
assets. If that is too heavy, the pack may be delivered as a compressed archive
with `sha256` recorded, or plates may be WebP (smaller) — either way the
manifest is the source of truth.

## 8. Integration (child-owned, fail-safe)

1. **Resolve per scene:** a service that, given `adaptationId` + `sceneIndex`,
   returns the scene plate entry if it exists and validates, else `null`.
2. **Reader:** `components/present/StoryTheatre.tsx` shows the current scene's
   plate when one resolves; when none does, behaviour is **exactly today's**
   (the story cover). No layout change may occur while `scenePlates` is empty.
3. **Tests locking the boundary:**
   - empty `scenePlates` ⇒ resolver returns `null` and the reader renders the
     cover (today's DOM) unchanged;
   - a malformed entry (missing sha256 / wrong `depiction`) is ignored;
   - a valid entry resolves and renders for its scene index only.
4. `coverage-inventory.test.ts` stays at 4/4; `kidsArtworkCoverage().scenePlates`
   must equal the number of valid shipped scene plates (currently `0`).
5. `validate:kids-youtube` and the visual-golden suite stay green.

## 9. Status

| Item | Status |
| --- | --- |
| Multi-scene story bodies (45 stories / 234 scenes) | DELIVERED (prior) |
| Cover plates (one per story) | DELIVERED (45) |
| **Per-scene plates (234)** | **OUTSTANDING — commission + authoring** |
| Reader/manifest plumbing for per-scene plates | buildable now (child), fail-safe |
| FLUX/TRELLIS generation path | **NOT shippable** (`internal evaluation only`) |
| Production DB persistence · human scholarly sign-off | **BLOCKED** (unchanged) |
