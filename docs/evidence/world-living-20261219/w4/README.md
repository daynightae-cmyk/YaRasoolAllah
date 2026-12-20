# W4 — Makkah conquest: the Kaaba and the great crowds

Owner target: «هدف Desktop: 1500+ كيان بشري مرئي أو ممثل بكفاءة عبر InstancedMesh/batching/LOD/culling».

## Measured at runtime (live app, `/seerah/universe?scene=makkah-fath&diag=1`)

| Profile | Grand-crowd humans | Grand animals | Banners | Population humans | Ambient visible | Total human representations |
| --- | --- | --- | --- | --- | --- | --- |
| balanced (headless test env) | 900 | 29 | 10 | 60 | 96 | ~1056 |
| **high (capable desktop)** | **1640** | 48 | 14 | 135 | 173 | **~1948** |

The high path matches the owner target: ≥1500 humans, rendered through instanced bands
(figure/silhouette/horizon LOD) with 34 frustum-culling chunks. The tier comes from
`detectGraphicsTier` (≥8 cores and ≥8 GB → high); a mid machine honestly renders the
balanced 900 rather than dropping frames.

## Other live facts from the same probe

- 13 GLB requests, all HTTP 200, including `kaaba-sanctuary.glb`.
- `worldLivingProps: 19/19` loaded, 0 failed.
- `worldRoadCount: 3`, `worldLandmarkCount: 3`, `worldDetailCount: 1107`.
- Environment phase afternoon (15.61 h), clear weather, 40.0 °C, wind 6.03.

## Deterministic proof

`scripts/world-grand-crowd.test.ts` asserts the desktop-high field represents
≥1500 humans with animals and plain banners (`buildGrandCrowdField` in a headless
three.js context) and that every band target is positive on every tier.

## The Kaaba

The sanctioned static derivative `kaaba-sanctuary` is placed at the authored
landmark court (-14, -36) in makkah-fath and served with HTTP 200. It stays a
sanitized architectural derivative with the `NO_PROPHET_DEPICTION` guard.
