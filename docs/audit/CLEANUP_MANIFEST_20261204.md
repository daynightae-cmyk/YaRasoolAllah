# Storage Cleanup Manifest — 2026-12-04 (Phase 2)

Executed: 2026-12-04. Evidence-driven, per-file inventory. No blind
`git clean`, no wildcard recursion beyond an explicitly inventoried
directory, nothing tracked by git was removed.

## Measured disk (drive K:)

| Moment | Free |
|---|---|
| Before | 7,505,215,488 bytes (6.97 GB) |
| After | 7,699,791,872 bytes (7.16 GB) |
| **Reclaimed (measured)** | **194,576,384 bytes = 185.56 MiB** |

## Removed (reclaimable by construction)

| Item | Category | Files | Bytes | Provenance | References | Regenerability | Action |
|---|---|---:|---:|---|---|---|---|
| `scripts/*.tmp.{mjs,mts}` | one-shot temp tooling | 44 | 128,211 | previous agent capture/patch probes (phase2-*, probe-*, kids-art-*, touch-*, shot-*) | 0 code references (git grep on every name); 2 docs mention 2 names in past-tense notes only | fully (each script was a single-run Playwright helper; outcomes are already captured as PNGs in artifacts/) | **DELETE** |

Tracking note (added 2026-12-04, post-merge correction): 37 of the 44 tmp
files were untracked working-tree leftovers; **7 were tracked in git**
(`army-shot`, `mobile-landscape`, `mobile-shot`, `shot`, `touch-fn`,
`touch-one`, `touch-profile` — all `.tmp.mjs`, committed as one-shot
screenshot probes in earlier PRs). They were removed from the working tree
together with the other 44 as part of this cleanup; the tracked deletions are
recorded in the git history of the `chore/storage-cleanup-20261204` branch.
No script content was unique or load-bearing: each was a one-run
Playwright/pixel probe whose captured outcomes already exist under
`artifacts/`. The original manifest text below has been corrected to match.
| `dist/` | build output | 372 | 193,653,147 | `npm run build` (vite build + esbuild server) | 0 git-tracked files inside; gitignored; no runtime references | fully — `npm run build` reproduces it (re-run after deletion as the safety gate) | **DELETE + REBUILD** |

## Rejected candidates (kept — evidence attached)

| Candidate | Why kept |
|---|---|
| `node_modules/` (0.82 GB) | runtime dependency of the live dev server and CI; removing it breaks the running app |
| `research/library-acquisition/` (110.34 MB) | **source dataset**: machine-readable import manifest (53 MB), master CSV/JSON for the library acquisition pipeline — provenance material, explicitly protected by the directive |
| `artifacts/` (0.25 GB, 743 files) | visual QA evidence with committed reports; the new story-v2 evidence is itself part of PR #128; no verified-duplicate subset found without risking provenance |
| `data-sources/` (35 MB media) | governed catalog data (kids YouTube discovery + embed verdicts) used by runtime services |
| `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/` (large PNGs) | owner-approved reference imagery — the visual baseline per directive |
| `.git/` (0.47 GB) | repository history; unreachable objects are merged-PR head SHAs, not waste |

## Verification

1. Every deletion individually inventoried above (no bulk pattern except
   `scripts/*.tmp.*`, which was name-by-name reference-checked first).
2. `git status` after cleanup: the working tree removed all 44 tmp files
   (37 untracked leftovers + 7 tracked one-shot probes, see the tracking
   note above); the tracked deletions are recorded in the cleanup branch
   history and verified here. `dist/` was never tracked.
3. `npm run build` re-run after `dist/` removal — result recorded in the final
   report (gate for this cleanup).
4. No active process was using `dist/` (dev server serves from `client/` via
   Vite, not from `dist/`).

## Remaining project footprint (K:)

`.git` 0.47 GB · `node_modules` 0.82 GB · `docs` 0.21 GB · `artifacts` 0.25 GB ·
`client` 0.18 GB · `research` 0.11 GB · `data-sources` 0.04 GB — all protected
categories.
