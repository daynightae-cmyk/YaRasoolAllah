# P05a crowd-animation benchmark report

- Campaign: `diag-1`
- Application SHA: `c9b06d0e3283a189a3668815d7641a1518abdbc7`
- Harness version: `crowd-bench/1.0.0`
- Created: 2026-12-15T18:38:54.461Z
- Evidence status: **BLOCKED_HARDWARE**
- Technique decision: **OPEN**
- Acceptance: **NOT_ACCEPTED**

## Hardware profiles

| Device | GPU vendor | GPU renderer | Software | Browser | OS | CPU |
| --- | --- | --- | --- | --- | --- | --- |
| soft-angle-google-vulkan-1-3-0-swiftshader-device-subzero-0x | Google Inc. (Google) | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver) | yes | Chromium 159.0.8154.6 | win32 10.0.19045 | Intel(R) Core(TM) i5-4570 CPU @ 3.20GHz |

## Candidate comparison

| Candidate | Technique | Config | Implemented | Runs (ok/total) | Real-GPU runs |
| --- | --- | --- | --- | --- | --- |
| T1 | skinned-mesh-per-entity | a99a3a0db46d… | IMPLEMENTED | 3/3 | 0 |

## Run coverage (per candidate × device × workload)

| Candidate | Device | Workload | Runs | Required | Real-GPU |
| --- | --- | --- | --- | --- | --- |
| T1 | soft-angle-google-vulkan-1-3-0-swiftshader-device-subzero-0x | wl-T1-16 | 1 | 5 | no |
| T1 | soft-angle-google-vulkan-1-3-0-swiftshader-device-subzero-0x | wl-T1-32 | 1 | 5 | no |
| T1 | soft-angle-google-vulkan-1-3-0-swiftshader-device-subzero-0x | wl-T1-8 | 1 | 5 | no |

## Capacity curves

_No capacity curves recorded._
## Failed and rejected runs

| Run | Candidate | Outcome | Kind | Reason |
| --- | --- | --- | --- | --- |
| T1-16-1 | T1 | ok | software-diagnostic | software renderer (diagnostic only) |
| T1-32-1 | T1 | ok | software-diagnostic | software renderer (diagnostic only) |
| T1-8-1 | T1 | ok | software-diagnostic | software renderer (diagnostic only) |

## Reproducibility information

- **T1** configHash `a99a3a0db46dbc2f89e703a895be6047bc1fcf8538279655b713d95637dbeba8`; sampling raf-wallclock; warmup 30 frames; sample 120 frames; minRuns 5.

## Validation findings

| Severity | Code | Message | Path |
| --- | --- | --- | --- |
| blocker | NO_REAL_GPU_EVIDENCE | every run is software-rendered or non-real-GPU; no admissible device evidence | — |

## Technique decision (ADR-P05a-001)

_No accepted technique decision recorded. No winner is declared._

## Unresolved questions

- Evidence status is BLOCKED_HARDWARE; the PoC cannot be accepted yet.
- Technique decision ADR-P05a-001 is OPEN; no tier winner is recorded.
- 3 run(s) are software-rendered (diagnostic only) and excluded from acceptance.
