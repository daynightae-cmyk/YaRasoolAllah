# Living-world GLB assets

35 optimized static models used by the existing Seerah world renderer (7 P0-08 staging props + 27 screened and owner-attested imports + 1 religiously sanitized architectural derivative placed only in `makkah-fath`).

- The P0-08 source files remain unchanged in the existing world-experience staging collection; the owner-attested batch sources remain unchanged in the owner-provided collection named in the attestation; the owner-supplied Kaaba source (`K:\New folder (5)\3d-model.glb`, GLB-005) remains untouched.
- The manifest records stable IDs, local file paths, source/derived SHA-256, byte sizes, scene placement and technical metadata.
- **`kaaba-sanctuary` (GLB-005 derivative, 2026-12-18):** `landmarks/kaaba-sanctuary.glb` is a religiously sanitized architectural subset of the owner-supplied Kaaba model, built by `scripts/witness-eye/build-kaaba-derivative.mjs` (source SHA-256 `f865eda4…f76553e` → derivative SHA-256 `f7c625c4…fe59ad`, 3,412 tris, 0 animations, 0 skins). The calligraphy mesh (`BİSMİLLAHİRRAHMA_001`), author signature (`Vasfi Beyhan Ece_001`), Black Stone ornament (`Group_063`) and all interior sets are excluded before build; the source's 21 missing external textures are replaced by 4 embedded self-authored procedural PBR textures; one self-authored plain gold exterior band (no inscription/emblem/figure) is added around the real outer-shell footprint because the source's own trim bands are interior linings. It is an honest environmental reconstruction, not a surveyed model, and is used only in `makkah-fath` at the authored court landmark. Evidence: `docs/evidence/witness-eye-20261218/kaaba/kaaba-derivative-build.json` and `docs/evidence/witness-eye-20261218/living-world-reconciliation/`.
- The import workflow validates GLB structure, geometry, materials, textures, bounds, scale, dependencies and embedded animation clips.
- **Rights:** owner provenance attestation of 2026-12-17 (`docs/evidence/witness-eye-20261217/OWNER_PROVENANCE_ATTESTATION_20261217.md`) — the inventoried models are free and publicly distributed. That attestation is a rights decision only.
- Anonymous ordinary people are allowed in streets and mosque entrances; distant anonymous groups and armies are allowed without combat.
- No names, named identities or prominent individuals in crowds.
- Never depict Prophet Muhammad ﷺ or any prophet in any form or symbolic substitute.
- The religious/historical screen is unchanged by the rights attestation: no weapons/flags/combat in crowds, no music/speech/recitation, and assets rejected on religious, historical or technical grounds stay rejected (GLB-048, the invalid model, is never shipped).
- Every shipped model is static: 0 animation clips, 0 skins. The renderer never creates an AnimationMixer for these props.
- Models load lazily through the existing world renderer. The worldProps=off query flag disables loading.
