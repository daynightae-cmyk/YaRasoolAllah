# Licensed 3D asset sourcing — proposal for approval

Status: **PROPOSAL — awaiting owner approval. Nothing has been downloaded.**
Requirement: a **rigged horse + camel + cloth** set, **CC0 or CC-BY**, that can be
shipped inside this **public** repo (so the licence must permit redistribution of
the assets themselves), under the standing honesty contract (animals & props
only: no people, no combat, no gore).

Every licence below was read on the source page on 2026-12-07 and is quoted
verbatim. No file was downloaded and no account was created.

## 1. What an unambiguous pick requires

The repo is public and assets are vendored, so:

- **CC0** — ideal: redistribution allowed, no attribution.
- **CC-BY** — acceptable: redistribution allowed, attribution + licence text required in-repo.
- **QAL (Quaternius' newer custom licence) / CC-BY-ND / marketplace/EULA** — **rejected**: forbids or restricts redistributing the assets themselves.

## 2. Horse — rigged & animated

| Candidate | Licence (verbatim) | Format / size | Notes |
| --- | --- | --- | --- |
| **Quaternius — Ultimate Animated Animal Pack** (Jul 2021) `quaternius.com/packs/ultimateanimatedanimals.html` | **"License: CC0"** (links `creativecommons.org/publicdomain/zero/1.0/`) | FBX/OBJ/Blend/**glTF**; Horse ≈ 1.11 MB GLB, ≈ 2,182 tri | 12 animals incl. **Horse** + **White Horse**, each 12+ animations (Gallops, Walk, Jump…). **Untextured** (flat materials) and low-poly. No account needed. |
| Poly Pizza mirror — *Horse* (Quaternius) `poly.pizza/m/qvTrSG9pZF` | **"FBX/GLTF format • Public Domain (CC0)"** | glTF | Same asset; convenient one-file download. |
| *Alternative* — codelove.in "Rigged Animals" `horse-brown-saddle-01` | **MIT License** | **.glb** 328 KB, 39-bone rig, textured | Not CC0/CC-BY but permissive (keep the notice). Textured, higher fidelity. |

**Risk flag:** Quaternius' site now carries a separate **QAL** page for newer
packs; the 2021 pack page still states **CC0** and the FAQ says all models are
CC0. If approved, I will archive the pack page + CC0 grant as evidence at
download time. If you want zero ambiguity, the MIT horse above is the fallback.

## 3. Camel — rigged & animated

**There is no CC0 *rigged* camel on the major open libraries** (verified). The
honest options:

| Candidate | Licence (verbatim) | Format / size | Notes |
| --- | --- | --- | --- |
| **Innerscene — Bactrian camel** `innerscene.com/tools/library/3d-parts/bactrian-camel-0c91b4fc` | **"Public domain (CC0)."** | GLB 8.6 MB, textured, real-world scale (3.43 × 0.82 × 2.27 m) | **Static mesh — no rig/animation.** Could be auto-rigged (see §5). Direct download, no account. |
| **Sketchfab — Camel (original glb)** by *kenchoo* `sketchfab.com/3d-models/camel-...-05a0854…` | **"License: CC Attribution (Creative Commons Attribution)"**, `creativecommons.org/licenses/by/4.0/` | 79.2 k tri | **Animated.** A rebuild of *"Camel" by yankobe*, also CC-BY → attribute **both**. Requires a **free Sketchfab account** to download. |
| CGTrader / Superhive "Camel rigged & animated" | paid / EULA | — | Cleaner rig, but paid and EULA ≠ CC0/CC-BY. |

## 4. Cloth / tent / drape

| Candidate | Licence (verbatim) | Contents |
| --- | --- | --- |
| **Kenney — Survival Kit** `kenney.nl` (also `poly.pizza/bundle/Survival-Kit-yGnSPFp2lH`) | **"CC0 1.0 Universal"** (official page) · Poly Pizza: **"Licence: Public Domain (CC0)"** | glTF/FBX/OBJ, ~1.8 MB, incl. **Tent, Tent Half, Tent Frame, Structure Cloth, Bedroll, Campfire** |
| **Kenney — Furniture Kit** (CC0) | CC0 | "Table cross cloth", rugs, drapes |
| **Poly Haven** `polyhaven.com` (textures) | **"CC0"** | Fabric/cloth **PBR textures** (e.g. "Dirty Carpet", textiles & leather set) for drapes and cloth surfaces |

## 5. Recommended bundle

**Option A — all CC0, no attribution, no accounts (default):**

| Part | Source | Licence |
| --- | --- | --- |
| Horse (rigged, animated) | Quaternius Ultimate Animated Animal Pack → `Horse.glb` (+ `WhiteHorse.glb`) | CC0 |
| Camel | Innerscene Bactrian camel (`bactrian-camel.glb`, static) then auto-rig via a quadruped rigger (afk.ai free) or ship static | CC0 |
| Cloth / tent | Kenney Survival Kit (`Tent`, `Tent Canvas`, `Structure Cloth`) | CC0 |
| Cloth surfaces | Poly Haven fabric textures | CC0 |

**Option B — add a genuinely rigged+animated camel:**

| Part | Source | Licence |
| --- | --- | --- |
| Camel (rigged, animated) | Sketchfab *kenchoo* camel → attribute **kenchoo + yankobe** | CC-BY 4.0 |
| everything else | as Option A | CC0 |

**Honest gap in both:** the camel is the weak link — CC0 gives a *static* camel;
a *rigged* camel costs attribution (and a Sketchfab login).

## 6. Approval gate

On your approval I will, **without any secret and without touching the child's
tree concurrently**:

1. Download only the approved files; record **licence text verbatim** +
   `sha256` + byte size for each into `client/public/visual-golden/models/<packId>/`.
2. Run any CC-BY attribution into an in-repo `ATTRIBUTION.md`.
3. Have the child write the governed `manifest.json` entries (rights gate) and
   opt the intended worlds in; verify with a world smoke + green CI.
4. Report exactly which files arrived and their hashes.

Until approved, **status stays OUTSTANDING (asset)** and nothing is downloaded.

## 7. Status

| Item | Status |
| --- | --- |
| Sourcing research (licences verified at source) | DELIVERED |
| Horse (CC0 rigged) | FOUND — Quaternius |
| Cloth (CC0) | FOUND — Kenney / Poly Haven |
| Camel (CC0 **rigged**) | **NOT FOUND** — CC0 is static; rigged is CC-BY |
| Download / integration | **AWAITING APPROVAL** |
