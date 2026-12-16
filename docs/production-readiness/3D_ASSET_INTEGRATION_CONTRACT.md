# Living Seerah 3D Asset Integration Contract

Status: active engineering contract for the existing Ya Rasool Allah world engine.

## Mission

Integrate the existing local GLB collection into the current Seerah worlds. Extend the existing Three.js runtime; do not rebuild the app, create a second renderer, create another worktree, or create a parallel project.

## Asset metadata

Record stable ID, original filename, local source path, source and derived SHA-256, byte size, GLB structure, mesh/material/texture/animation/skin counts, scale, bounds, scene placement, optimization state and visual-review result.

Keep original GLB bytes unchanged. Optimized derivatives are separate files with their own SHA-256 and a derivedFrom reference. A successful header parse is not a visual or geometry review.

## People and religious scene policy

- Ordinary unnamed people may walk streets, carry goods, work, trade, herd animals and enter/leave mosques naturally.
- Distant anonymous groups and armies may appear in historical scenes, without combat, blood or gore.
- No person receives a personal name, historical identity, attributed dialogue, badge or unique protagonist framing.
- No central/prominent person in a crowd. Human placements are ordinary or distant.
- Never depict Prophet Muhammad ﷺ or any prophet in any form: body, face, silhouette, shadow, light, sound, first-person avatar, substitute or symbolic stand-in.
- Never present an unidentified model as a named Companion or sacred/historical individual.

## Technical validation

1. Verify source and derived SHA-256, byte size and file existence.
2. Parse the complete GLB container and JSON chunk; validate buffers, accessors, geometry, normals, materials, textures, bounds, scale and dependencies.
3. Inspect actual geometry in the existing WebGL model viewer and capture previews from multiple angles.
4. Play embedded clips where present. Do not describe static models as animated.
5. Record technical failures separately. The malformed tripo_pbr_model_3865b36c-a233-4ba1-90a9-87e3bde6db2f.glb remains in 24_TECHNICAL_QUARANTINE for its structural defect only.
6. Classify actual model appearance and historical suitability from visual evidence, not filenames alone.

## Runtime integration

- Extend WorldImportedProps.ts, WorldSceneRegistry.ts, WorldLivingProps.ts, WorldTravel.ts and existing world systems.
- Use scene-specific lazy loading, caching, reference counting, disposal, LOD and instancing.
- Never load all 54 models at once.
- Use the existing WorldRoads.ts, WorldTerrain.ts, WorldTextures.ts, WorldAudio.ts and shared ThreeRuntime.
- Keep reduced-motion, keyboard, touch, mobile quality and route navigation working.

## Verification

Run npm run check, npm run test:assets, npm run validate:assets, relevant npm run test:seerah:* suites, npm run test:p0, npm run lint and npm run build. Capture desktop and mobile screenshots of the actual route, inspect console/network errors, and report exact exit codes and SHA.

A scene is integrated only when real models load in the live preview and match their manifest, scene policy and performance budget. Never report PASS without runtime evidence.
