# Living-world GLB assets

34 optimized static models used by the existing Seerah world renderer (7 P0-08 staging props + 27 screened and owner-attested imports).

- The P0-08 source files remain unchanged in the existing world-experience staging collection; the owner-attested batch sources remain unchanged in the owner-provided collection named in the attestation.
- The manifest records stable IDs, local file paths, source/derived SHA-256, byte sizes, scene placement and technical metadata.
- The import workflow validates GLB structure, geometry, materials, textures, bounds, scale, dependencies and embedded animation clips.
- **Rights:** owner provenance attestation of 2026-12-17 (`docs/evidence/witness-eye-20261217/OWNER_PROVENANCE_ATTESTATION_20261217.md`) — the inventoried models are free and publicly distributed. That attestation is a rights decision only.
- Anonymous ordinary people are allowed in streets and mosque entrances; distant anonymous groups and armies are allowed without combat.
- No names, named identities or prominent individuals in crowds.
- Never depict Prophet Muhammad ﷺ or any prophet in any form or symbolic substitute.
- The religious/historical screen is unchanged by the rights attestation: no weapons/flags/combat in crowds, no music/speech/recitation, and assets rejected on religious, historical or technical grounds stay rejected (GLB-048, the invalid model, is never shipped).
- Every shipped model is static: 0 animation clips, 0 skins. The renderer never creates an AnimationMixer for these props.
- Models load lazily through the existing world renderer. The worldProps=off query flag disables loading.
