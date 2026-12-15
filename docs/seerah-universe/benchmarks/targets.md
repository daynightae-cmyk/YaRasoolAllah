# Seerah Universe — benchmark and tour targets (P02a)

Status: **BASELINE_ONLY** · started 2026-12-15 · owner: engineering

This document defines the P02a measurement protocol and records the first
harness baseline. **It does not declare a performance target.** No FPS,
frame-time or memory target is active until it is derived from reproducible
measurements on a named device and profile (v0.2 §27, REQ-26; v0.4 override:
"no FPS/memory targets without device/protocol/measurements").

## 1. Claims policy

- A number without device, browser, viewport, scene, profile and run count is a
  failed report, not a benchmark.
- SwiftShader numbers are **harness baselines**. They prove the runner works and
  give a relative signal on one host; they are never quoted as device FPS.
- Run-to-run spread is reported. A single run is not a baseline.
- Targets are written here only after a hardware measurement exists; a target
  must name the device class, profile, scene, metric and tolerance.

## 2. Harness

| Script | Purpose | Command |
| --- | --- | --- |
| `scripts/seerah-universe-tour.mjs` | One deterministic scene tour: Badr entry → fixed teleport → desert-camp → Uhud → exit. Writes `tour.json` + screenshots. | `npm run tour:seerah` |
| `scripts/verify-seerah-universe-tour.mjs` | Runs the tour twice in fresh browsers and compares stable fields. Writes `verification.json`. | `npm run verify:seerah:tour` |
| `scripts/seerah-universe-tour-compare.mjs` | Pure comparison contract (unit-tested). | `npm run test:seerah:tour` |
| `scripts/seerah-universe-bench.mjs` | Fixed-protocol frame-interval / draw-call / memory harness. Writes `bench.json` + one screenshot. | `npm run bench:seerah` |

Determinism contract (tour): fixed viewport `1440×900`, DPR `1`, `ar` locale,
`Asia/Riyadh` timezone, dark scheme, fixed route/teleport/travel buttons. Stable
fields compared: route + `universe=1`, scene sequence, World Core phase,
load/ready/unload counts, disposal account, published coordinates
(tolerance `1e-5°`), travelled distance (tolerance `1 m`), runtime/ambient
states, screenshot set and dimensions, zero console/page errors and zero failed
requests. Timestamps, durations, frame timings, screenshot bytes and hashes are
recorded but **not** compared.

## 3. Measurement protocol

| Parameter | Value |
| --- | --- |
| Viewport / DPR | `1440×900` / `1` |
| Color scheme / locale / timezone | dark / `ar` / `Asia/Riyadh` |
| Route | `/seerah/universe?universe=1&scene=<scene>&view=entry&diag=1` |
| Scene for baseline | `badr-valley` (entry pose) |
| Warmup | 30 frames |
| Sample | 120 frames (wall-clock `requestAnimationFrame` intervals) |
| Tour settle | 1200 ms after `ready` |
| Browser | installed Chrome/Chromium via Playwright (`CHROME_PATH` in CI) |
| GL path | SwiftShader software rasterizer (`--use-gl=swiftshader --enable-unsafe-swiftshader`) |
| Server | local production build (`npm run build` + `npm start`) for CI baselines; dev server allowed for iteration |
| Runs | ≥ 2 for the tour comparison; ≥ 2 for a quoted baseline |

Frame intervals are wall-clock deltas, not GPU timestamps. Draw calls,
triangles, geometry/texture counts and JS heap are sampled from
`renderer.info` / `performance.memory` and are **diagnostic**, not budgets.

## 4. Recorded device (local harness host)

| Item | Value |
| --- | --- |
| OS | Windows 10 Pro |
| CPU | Intel Core i5-4570 @ 3.20 GHz (4 cores / 4 threads) |
| GPU | Intel HD Graphics 4600 (not used on the SwiftShader path) |
| RAM | 11.9 GB |
| Node | v24.21.0 |
| Browser | Playwright Chromium `159.0.8154.6` (headless) for these runs; system Chrome `158.0.8127.109` also installed |
| Free disk during run | K: ≈ 5.4 GB |

## 5. Baseline measurements

Measured 2026-12-15 against the production build (`npm run build` + `npm start`)
on port `3201`, scene `badr-valley` entry pose, two independent runs. Each row is
one run; the spread row is `run-2 - run-1`. **No target is derived from these
rows.**

| Run | GL renderer | Frames | p50 ms | p95 ms | p99 ms | Draw calls p50/max | Triangles p50/max | Textures | Geometries | JS heap start→end |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| run-1 | ANGLE / SwiftShader | 120 | 716.7 | 783.3 | 833.3 | 456 / 458 | 362,373 / 363,245 | 17 | 132 | 39.6 MB → 39.6 MB |
| run-2 | ANGLE / SwiftShader | 120 | 716.6 | 800.0 | 833.3 | 455 / 458 | 362,373 / 363,245 | 17 | 132 | 39.6 MB → 39.6 MB |
| spread | — | 0 | -0.1 | +16.7 | 0.0 | -1 | 0 / 0 | 0 | 0 | 0 |

Additional recorded fields: pixel ratio `1`, drawing buffer `1440×900`, shadow
map `on`, WebGL2, max texture size `8192`, programs `31`, run duration
`152.4 s` / `147.0 s`, console errors `0`, failed requests `0`.

Interpretation: the harness is stable on this host (p50 within 0.1 ms, identical
draw-call and triangle ranges). The absolute values are **software rasterization
on an i5-4570 with no GPU work**; the `1.4 fps` estimate is a diagnostic of the
SwiftShader path, not a statement about the product on a real GPU. Do not quote
these numbers as device performance.

Artifacts: `D:\Temp\opencode\seerah-p02a-evidence\bench-prod-3\bench.json`,
`bench-prod-4\bench.json` (outside the repository; runtime evidence is not
committed).

## 6. Determinism record

`npm run verify:seerah:tour` ran twice against the same production build and
compared stable fields. Result: **PASS, 0 differences**.

| Item | Result |
| --- | --- |
| `npm run verify:seerah:tour` | PASS — 2 runs, both exit `0`, both `15/15` checks, 0 console errors, 0 failed requests |
| Scene sequence | `badr-valley` → `badr-valley` (fixed teleport) → `desert-camp` → `uhud-mountain` → exit |
| Disposal account | 2 reports: `badr-valley` 58/58, `desert-camp` 65/65, residual geometries `0`, residual textures `1` (known P02 pre-dispose limitation, `clean:false` recorded honestly) |
| Coordinates / travelled distance | Badr teleport lat `23.78`, lng `38.789212`; travelled `93.53 m`; max displacement `80.273 m`; Uhud lat `24.506969`, lng `39.613213` — identical in both runs |
| Screenshots | 5 files at `1440×900`, 400 KB–1.09 MB; byte hashes recorded but not compared (animation timing) |
| Differences | `0` (`verification.json` comparisons) |
| Duration | 135.1 s for both runs (≈ 68 s per run) |

Artifacts: `D:\Temp\opencode\seerah-p02a-evidence\tour-prod-3\verification.json`,
`run-1/`, `run-2/` (outside the repository).

## 7. Floating-origin precision test — OPEN

v0.2 withdrew the fixed "4 km" default and requires a measured rebase distance:
render a fixed high-frequency pattern and thin geometry at increasing distance
from the origin, record the distance where vertex jitter or z-fighting becomes
visible on each profile, and store that distance in the profile/benchmark
record.

| Item | Status |
| --- | --- |
| Procedure defined | IMPLEMENTED (this section) |
| Hardware/profile run | OPEN — needs P05 hardware baseline |
| Rebase threshold change | NOT MADE — remains `4096 m` until measured |
| P02 evidence | max displacement `80.27 m`, `rebases: 0` (below threshold; rebase path not exercised) |

The P02a harness records the live origin telemetry on every tour step, so a
future precision run can reuse the same JSON shape instead of inventing a second
one.

## 8. Target policy (what must happen before a number becomes a target)

1. Run the harness on the named hardware profile, ≥ 2 runs, same protocol.
2. Report spread; reject a baseline whose spread exceeds the metric tolerance.
3. Write the target with device class, profile, scene, metric, value and
   tolerance in this file.
4. Enforce it only in a job that runs on that device class; never enforce a
   SwiftShader number on hardware.
5. Regression rule: a patch fails if a tracked metric degrades beyond the
   recorded tolerance, measured on the same device and protocol.

P05 owns the rendering baseline; P05a owns the crowd-technique benchmark. P02a
only guarantees that both can be measured reproducibly.
