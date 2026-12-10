# Living-world GLB assets

Seven static-mesh animal and nature models for the Living Seerah worlds.

- **Source:** `_world-experience-staging` (04_HORSES_AND_EQUINES, 05_CAMELS_AND_ANIMALS,
  06_TREES_PLANTS_AND_NATURE). Originals stay untouched in staging; the copies
  here are optimized derivatives.
- **Generation:** NVIDIA NIM TRELLIS output (trimesh container), static meshes —
  **0 animations, 0 skins**. These are props, never characters.
- **Optimization:** `gltf-transform optimize --compress meshopt --texture-compress
  webp --texture-size 1024 --simplify false`. Geometry untouched (triangle
  counts identical to the source files).
- **Rights:** `FULLY_CLEARED` per staging `RIGHTS_LEDGER.md`; license
  "Free to use (NVIDIA NIM output)", attribution not required, redistribution
  and modification allowed. `religious_safety_status: CLEAN_NO_DEPICTION` — no
  asset depicts a person, a companion or a prophet, and none may be presented
  in a context that mixes it with a sacred figure.
- **Manifest:** `manifest.json` carries the full SHA-256 of every shipped file
  and of its staging source. `scripts/world-assets.test.ts` verifies the pair
  on every CI run.
- **Runtime:** loaded lazily by
  `client/src/visual-golden/services/world-assets.ts` through
  `WorldLivingProps` only inside Seerah worlds; never on `/kids` or `/library`
  page load. `?worldProps=off` disables loading.
