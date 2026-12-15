# P05a — Crowd-animation benchmark harness (infrastructure)

**Status:** Infrastructure **implemented and functionally tested**; the real-GPU proof of
concept is **OPEN**. No technique is selected, nothing is accepted, and P12–P16/P19 remain gated.

This directory holds the P05a benchmark **infrastructure**: the candidate registry, the versioned
evidence schema, the validator, the deterministic report generator, the CLI, the Playwright
execution engine and a standalone benchmark page. The only remaining dependency for a real P05a
result is a genuine GPU benchmark session that records evidence (and the implementation of the
remaining candidate techniques — see “Open work”).

## 1. Authority

Derived from the canonical specification (`LIVING_SEERAH_UNIVERSE_MASTER_EXECUTION_SPEC.md`,
sha256 `10f48dc1e48c236f92f4732998c75e5664c8c56e1e2b5635e7ef088183e710e8`):

- §11.4 render tiers and candidate techniques,
- §40.2 candidates T1–T5 with real limitations,
- §40.3 deterministic `BENCHMARK-FIXTURE` scene,
- §40.4 measurements,
- §40.5 decision rule and fallback ladder,
- §40.6 outputs; Appendix R decision-record template (`ADR-P05a-001`).

## 2. Architecture (all files are new; nothing existing was replaced)

```
shared/seerah/crowd-candidates.ts     Candidate registry T1–T5 (stable identity, versioned
                                      config, workload, reproducibility, limitations, fixture).
shared/seerah/crowd-evidence.ts       Versioned evidence schema + validator + decision validator.
shared/seerah/crowd-report.ts         Deterministic report generator (Markdown + summary).
scripts/crowd-bench/hashing.ts        SHA-256 config-hash byte-source (canonical JSON).
scripts/crowd-bench/aggregate.ts      Raw-run → campaign assembly + capacity curves.
scripts/crowd-bench/cli.ts            CLI: candidates | validate-config | prepare | collect |
                                      validate | report | missing.
scripts/crowd-bench/run.ts            Playwright execution engine (records raw run files).
client/crowd-bench.html               Standalone benchmark page (BENCHMARK-FIXTURE only).
client/.../crowd-bench/fixture-rig.ts Procedural humanoid/quadruped SkinnedMesh rigs.
client/.../crowd-bench/technique.ts   Technique driver interface + deterministic spawn.
client/.../crowd-bench/techniques/    T1 (SkinnedMesh + AnimationMixer) implemented.
client/.../crowd-bench/runner.ts      Browser API: window.__seerahCrowdBench.
```

The benchmark page is standalone and is **not** wired into the product router or the live world
renderer. `BENCHMARK-FIXTURE` is banned from scene packages (enforced by a test).

## 3. Evidence schema (version `1.0.0`)

Entities: **campaign**, **candidate reference**, **device profile**, **workload**, **run**,
**raw samples**, **aggregates**, **capacity curve**, **validation finding**, **technique decision**.

The validator returns exactly one status:

| Status | Meaning |
| --- | --- |
| `VALID_EVIDENCE` | Complete, traceable, real-GPU, ≥ 5 runs per candidate × device × workload, hardware identified. **Not** a technique decision. |
| `INCOMPLETE_EVIDENCE` | Well-formed but missing required runs or mandatory hardware info, or marked `synthetic`. |
| `INVALID_EVIDENCE` | Malformed, duplicated, untraceable, inconsistent, or a real-GPU run on a software renderer. |
| `BLOCKED_HARDWARE` | Every relevant run is software-rendered or the required capability is absent. |

Rejected explicitly: missing required runs, duplicate run ids/numbers, duplicate or inconsistent
candidate identities, missing app SHA, invalid/inconsistent config hashes, missing mandatory
hardware fields, unsupported renderer identification, inconsistent device profiles, incomplete raw
measurements (an `ok` run with zero samples), invalid timestamps, non-monotonic capacity curves, and
evidence that cannot be traced to a real execution.

## 4. Reproducibility contract

Every run carries: `runId`, `candidateId`, `configHash`, `deviceProfileId`, `workloadId`,
`runNumber`, `kind`, `appSha`, `harnessVersion`, `startedAt`/`finishedAt`, `durationMs`, `outcome`,
raw `samples[]`, `aggregates`, and an optional screenshot hash. A run is reproducible from its file:
the configuration hash is `sha256(canonicalJson(candidateConfigDescriptor(candidate)))`, so the raw
JSON plus the registry reproduce the campaign and its report byte-for-byte.

## 5. Real-hardware integrity

`run.ts` classifies the GL renderer via the P05 guard (`classifyRendererIdentity`). A software
rasteriser (SwiftShader, llvmpipe, …) is recorded as `software-diagnostic` and **can never** produce
`VALID_EVIDENCE`; a run that *claims* `real-gpu` on a software renderer is `INVALID_EVIDENCE`.

Run kinds: `functional-test`, `compatibility-test`, `software-diagnostic`, `real-gpu`. Only
`real-gpu` on an identified hardware renderer counts toward a device benchmark.

## 6. CLI

```bash
npm run crowd:candidates        # list candidates + config hashes
npm run crowd:validate-config   # validate the registry (exit 1 on failure)
npm run crowd:prepare -- --device <id> --out <plan.json>
npm run crowd:collect -- --runs <dir> --device <id> --app-sha <sha> --out <campaign.json>
npm run crowd:validate -- --campaign <campaign.json> [--expect-sha <sha>]
npm run crowd:report -- --campaign <campaign.json> [--decision <adr.json>] --out <report.md>
npm run crowd:missing -- --campaign <campaign.json> [--decision <adr.json>]
```

Exit codes: `0` success; `1` INVALID evidence / missing requirements; `2` usage error.

## 7. GPU session runbook (the remaining step)

On a named hardware device (real GPU, hardware WebGL2):

```bash
# 1. build + start the app (or run the dev server) so /crowd-bench.html is served
npm run build && npm start            # production on :3200 (or `npx vite --port 3100`)

# 2. run the campaign (5 runs per candidate × population, hardware GL)
BASE_URL=http://127.0.0.1:3200 \
OUT_DIR=artifacts/crowd-bench/<device>-1 \
CANDIDATES=T1 RUNS=5 RUN_KIND=real-gpu \
SEERAH_TOUR_GL=hardware APP_SHA=$(git rev-parse HEAD) \
npm run crowd:run

# 3. assemble, validate and report
npm run crowd:collect -- --runs artifacts/crowd-bench/<device>-1 --device <device-id> --app-sha $(git rev-parse HEAD)
npm run crowd:validate -- --campaign artifacts/crowd-bench/<device>-1/campaign.json --expect-sha $(git rev-parse HEAD)
npm run crowd:report -- --campaign artifacts/crowd-bench/<device>-1/campaign.json --out docs/seerah-universe/evidence/P05a/<device>-report.md
```

`SEERAH_TOUR_GL=hardware` omits the SwiftShader flags so the real GPU is used. Repeat on each device
class; do **not** merge devices into one curve.

## 8. Hardware-runner integration interface

A dedicated GPU runner only needs to: (1) start the app, (2) set `SEERAH_TOUR_GL=hardware`,
`RUN_KIND=real-gpu`, `APP_SHA` and `RUNS≥5`, (3) run `npm run crowd:run`, then `crowd:collect`,
`crowd:validate`, `crowd:report`. The schema, engine and reporter require no changes. The runner is
**not** configured in this patch (Option A).

## 9. What is verified now

- Candidate registry: 5 candidates, stable ids, deterministic config hashes, minRuns ≥ 5.
- Evidence validator: all four statuses, including the software-renderer gate and the synthetic
  guard (`synthetic: true` can never be VALID).
- Report generator: deterministic; never hides failed/software runs; never accepts without a VALID
  decision.
- Execution engine: **functionally tested end-to-end on SwiftShader** (T1, 3 populations, 120
  samples/run, 0 console errors). Diagnostic evidence: `diagnostic/`.
- The diagnostic campaign correctly resolves to **BLOCKED_HARDWARE / NOT_ACCEPTED**.

## 10. Open work (honest)

- **Real-GPU execution** for every candidate on each device class — the only path to `VALID_EVIDENCE`.
- **T2 (VAT), T3 (bone-texture), T4 (WebGPU), T5 (transform-feedback)** technique implementations:
  registered per §40.2 but **not implemented**; no evidence may be recorded for them yet.
- **Tier mapping + decision**: `ADR-P05a-001` remains `OPEN` (skeleton in `adr-P05a-001.json`).
- **Asset-export requirements** for P12–P16 follow from the decision; not derivable until then.
