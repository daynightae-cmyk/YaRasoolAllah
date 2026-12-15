# Build — Per-Route Scorecard (Living K, hero port)

- Commit under test: `7261ea8326c9fb618afe3032a93b0ea618d6e24c` (branch `feat/build-living-signature`, clean tracked tree + intentional uncommitted wordmark→Living K behavior port + tsconfig parity include)
- Evidence run: `qa/visual-parity/7261ea8326c9fb618afe3032a93b0ea618d6e24c/living-k-hero-port-20261210-clean/`
- Capture tool: `qa/visual-parity/capture.mjs` (whitelist corrected this session to classify `/api/build/verify` anonymous refusal as EXPECTED_AUTH_REFUSAL — same designed graceful 401 as the other `/api/build/*` endpoints)
- Viewports: 1440x900, 768x1024, 390x844 · Motion: normal + reduced · 216 screenshots, 0 failures

## Toolchain gates (all green)

| Gate | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm test` (unit) | PASS 1389/1389 |
| `npm run build` (production) | PASS |
| `playwright e2e/build-living-signature.spec.ts` | PASS 9/9 |
| `playwright` hub / workspace-reference / signature-transition / performance | PASS (signature-transition cinematic and performance tablet flake only under parallel load; both pass in isolation — documented pattern) |
| `playwright` accessibility + 6 Build reference specs (apps/deployments/pipeline/platform/providers/services) | PASS 234/234 |

## Per-route scorecard (worst case across 6–12 captures per route)

| Route | Cases | HTTP | Overflow X | Console errors | Page errors | Unexpected responses | Failed requests |
|---|---|---|---|---|---|---|---|
| /build (orbital landing) | 6 | 200 | 0 | 0 | 0 | 0 | 0 |
| /build#workspace | 6 | 200 | 0 | 0 | 0 | 0 | 0 |
| /build/engineering | 6 | 200 | 0 | 0 | 0 | 0 | 0 |
| /build/terminal | 6 | 200 | 0 | 0 | 0 | 0 | 0 |
| /build/powershell | 6 | 200 | 0 | 0 | 0 | 0 | 0 |
| /build/deployments | 6 | 200 | 0 | 0 | 0 | 0 | 0 |
| /build/providers | 12 | 200 | 0 | 0 | 0 | 0 | 0 |
| /build/ai/models | 6 | 200 | 0 | 0 | 0 | 0 | 0 |
| /build/platform | 6 | 200 | 0 | 0 | 0 | 0 | 0 |
| /build/pipeline | 6 | 200 | 0 | 0 | 0 | 0 | 0 |
| /build/settings | 6 | 200 | 0 | 0 | 0 | 0 | 0 |

`expectedAuthRefusals` totals: 342 anonymous 401s across all captures — each returns the designed graceful JSON body (AUTH_REQUIRED / verification-forbidden) and is whitelisted by the tool as EXPECTED_AUTH_REFUSAL.

## Status per reporting contract

| Item | Status |
|---|---|
| Living K identity + state/motion logic (wordmark unique behavior ported: pointer yield, sparks, floor mirror) | IMPLEMENTED / TESTED / RUNTIME VERIFIED |
| Orbital landing, five genuine route destinations, planetary limb | TESTED / RUNTIME VERIFIED |
| Terminal + PowerShell honest runtime/session state | TESTED (build-hub, connected contracts) |
| Engineering wide composition + real console | TESTED |
| Motion lifecycle: reduced-motion, held/still, one-shot gate, unmount cleanup, visibility pause | TESTED (build-living-signature 9/9 + reference specs reduced-motion cases) |
| RTL/LTR + keyboard accessibility | TESTED (accessibility.spec, rtl-arabic-surfaces suite exists; accessibility run green this session) |
| Responsive 1440/768/390 | RUNTIME VERIFIED (0 overflow at 390px on every route) |
| Visual parity vs pre-port references | Evidence captured for human review; pixel diff not auto-scored (compare.mjs requires manual anchors). Screenshots preserved under the SHA folder — per contract, no percentage claim is made without human visual review. |
| Commit / push | NOT DONE — awaiting explicit owner authorization (contract prohibits committing without it) |

## Session tool change

- `qa/visual-parity/capture.mjs`: added `/api/build/verify` to `anonymousEndpoints` (line 11). Verified: the endpoint intentionally answers anonymous callers with `{ enabled:false, error:'verification-forbidden' }` (HTTP 401) — identical semantics to the already-whitelisted refusals. Without this, every `/build/pipeline` capture misclassified one designed refusal as unexpected (6 records in the previous run `living-k-hero-port-20261210`; that run is retained unmodified for audit).
- Prior run's single `/build/providers` 390x844 `ERR_ABORTED` on `/api/sentinel/catalog` confirmed benign: the panel fetches with an AbortController and the abort fires at page teardown; endpoint answers 200 live.
