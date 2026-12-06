# 3D Asset Integration Contract — licensed pack → Seerah worlds

Status: **SPEC** (awaiting a licensed asset pack). This document defines the
art direction, the drop layout, the metadata an asset must carry, and the exact
steps that turn a licensed pack into shipped walkable-world content.

It exists because the remaining 3D gap is **not** an engineering gap: the worlds
already cover every Seerah chapter (8/8) and every documented Ghazwah (7/7) with
a first-person walkable scene. What is missing is **fidelity** — rigged cavalry,
anatomically-correct horses & camels, and cloth/drape — and that fidelity cannot
be produced honestly by procedural code (and NVIDIA FLUX/TRELLIS output is
`internal evaluation only`, so it **cannot be shipped**). It therefore requires a
**licensed** pack. Nothing in this contract is fabricated; until a pack lands the
procedural worlds stay exactly as they are.

## 1. Governance constraints (inherit, do not relax)

These are the standing honesty contract of the product; every asset must obey
them or it is **rejected**:

- **No depiction of the Prophet ﷺ, of Allah, of angels, or of any identifiable
  sacred/companion figure.**
- **No combat, no gore, no weapon-impact, no "gameplay" staging.**
- The existing story-art convention is locked to `"depiction": "no_people"`
  (`client/public/visual-golden/art/stories/manifest.json`). The 3D pack
  therefore defaults to **non-human subjects**.

### 1.1 Shippable vs governance-gated subjects

| Subject | Class | Notes |
| --- | --- | --- |
| Horse, camel, mule, donkey, sheep, goat (rigged + animated) | **SHIPPABLE** | Anatomically plausible; idle/walk/trot/graze clips |
| Cloth / drape / tent / rug / awning, saddlery, tack, vessels | **SHIPPABLE** | Static or lightly simulated |
| Terrain/vegetation/props (palm, acacia, well, wall, gate) | **SHIPPABLE** | Replaces/enriches procedural props |
| **Rider figures** (anonymous, non-identifiable, no face) | **GOVERNANCE-GATED** | Default **OFF**; needs an explicit owner ruling; even then: distance-only silhouettes, no combat pose |
| Any identifiable person, sacred figure, combat/gore scene | **PROHIBITED** | Never ship |

The owner's requested terms — *rigged cavalry / anatomical horse & camel / cloth*
— are satisfied at the shippable tier by **rigged horses & camels + cloth/tack**.
"Cavalry" beyond that (mounted, armed riders) is the governance-gated line and is
**not** enabled by this contract.

## 2. Drop layout

Place the licensed pack under the client's public visual tree so it can be
served and hashed like every other golden asset:

```
client/public/visual-golden/models/
  manifest.json                     # the governed index (see §5)
  <packId>/
    horse_arabian.glb
    camel_dromedary.glb
    cloth_tent_medium.glb
    textures/
      horse_arabian_albedo.png
      horse_arabian_normal.png
      ...
    LICENSE.txt                     # the pack's license text (verbatim)
    PROVENANCE.md                   # source, author, url, purchase/receipt id
```

- `<packId>` is a short slug, e.g. `smsa-cc0-barnyard` or `sketchfab-pro-2026`.
- Every file is committed in-repo (no runtime third-party fetch); the manifest
  carries the `sha256` of each `.glb` so drift is detectable.

## 3. Geometry / animation conventions

- **Format:** glTF 2.0 **binary** (`.glb`). Draco or `meshopt` compression
  allowed and preferred for transport.
- **Axes/units:** Y-up, right-handed, **metres**, **+Z = forward**, origin at the
  **ground contact** point (feet/hooves at y=0), centred on x/z.
- **Rig:** a named skeleton. Quadrupeds: a conventional 4-leg rig
  (`spine/neck/head/legFL/legFR/legBL/legBR` + tail). Cloth: either static or a
  small bone chain. Provide clips by **name**: `idle`, `walk`, `trot`, `graze`.
- **Poly budget (per instance):** ≤ 40k triangles for a hero animal, ≤ 12k for
  background props, ≤ 4k for cloth. LOD0 only is acceptable for this pass.
- **Materials:** PBR **metallic-roughness**. Albedo sRGB, normal + ORM (or
  separate roughness/metalness). Textures PNG or WebP, power-of-two, 1K default,
  2K max for hero animals.
- **License flags:** glTF `extras.license` should mirror the manifest entry.

## 4. Performance / integration budget

- Total added payload for the first pack ≤ **25 MB** committed.
- A world must not regress the Visual Golden suite; new content is opt-in per
  world via the manifest (see §6).
- No new runtime network calls; assets load from the same origin.

## 5. Metadata the pack must carry (manifest schema)

`client/public/visual-golden/models/manifest.json`:

```json
{
  "schemaVersion": 1,
  "generatedWith": "licensed pack ingestion",
  "packs": [
    {
      "packId": "example-cc0",
      "license": "CC0-1.0",
      "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
      "attribution": "Not required (CC0)",
      "source": "https://example.org/pack",
      "assets": [
        {
          "assetId": "horse-arabian",
          "file": "/visual-golden/models/example-cc0/horse_arabian.glb",
          "sha256": "0000000000000000000000000000000000000000000000000000000000000000",
          "bytes": 1234567,
          "subjectClass": "animal",
          "clips": ["idle", "walk", "trot", "graze"],
          "scaleMeters": 1.55,
          "depiction": "no_people",
          "rightsState": "licensed_for_in_app_display"
        }
      ]
    }
  ]
}
```

Required per asset: `assetId`, `file`, `sha256`, `bytes`, `subjectClass`
(`animal` | `cloth` | `prop`), `clips`, `scaleMeters`, `depiction`,
`rightsState`. Required per pack: `packId`, `license`, `licenseUrl`,
`attribution`, `source`.

**Governance gate:** `rightsState` must be `licensed_for_in_app_display`; an
entry with any other value (or a missing `sha256`/`license`) must be **ignored**,
and the world falls back to procedural — fail-closed, never fail-open.

## 6. Integration steps (implementation, child-owned)

1. **Fail-safe loader module** that reads `models/manifest.json`, validates every
   entry (§5 gate), and exposes `resolveAsset(worldId, subjectClass)`. On an empty
   or invalid manifest it returns `null` and the existing procedural path is used
   unchanged — the current worlds must not change while the manifest is empty.
2. **World wiring (opt-in):** a world's acceptance is a **code-side registry**
   (`WORLD_MODEL_ASSET_OPT_IN`) — the manifest is the **rights gate**, the code
   is the **capability**. It ships empty, so no world accepts any asset and
   behaviour is byte-for-byte the procedural world today. *(Accepted
   implementation choice — `aa4eead`.)*
3. **Tests that lock the boundary:**
   - empty manifest ⇒ `resolveAsset() === null` and world output is unchanged;
   - a malformed/invalid-license entry is ignored (fail-closed);
   - a valid entry (a tiny locally-authored **test fixture** mesh — not a shipped
     asset) resolves and is loaded once, sharing instanced clones.
   The fixture is *test data*, never presented as a licensed shipped asset.
4. **No golden-test weakening:** existing world/coverage tests keep their frozen
   counts; `coverage-inventory.test.ts` stays 4/4.

## 7. What counts as done (evidence)

A pack is **integrated** only when, on the integrated SHA with green CI:
`manifest.json` validates, the world-smoke loads the asset (screenshot + console
`runtimeErrors: []`), a gate test proves the empty-manifest fallback, and the
license is recorded in-repo verbatim. Until then this stays **SPEC / OUTSTANDING
(asset)** — it is never reported as delivered.

## 8. Current honest status

| Item | Status |
| --- | --- |
| Procedural walkable worlds | DELIVERED (15: 8 chapters + 7 ghazawat), CI green |
| Rigged animals / anatomical horse & camel / cloth | **OUTSTANDING — needs a licensed pack** (this contract) |
| Rider/cavalry figures | **GOVERNANCE-GATED** — default OFF, owner ruling required |
| FLUX/TRELLIS generation path | **NOT shippable** (`outputPolicy: internal evaluation only`) |
| Production DB persistence, human scholarly sign-off | **BLOCKED** (unchanged) |
