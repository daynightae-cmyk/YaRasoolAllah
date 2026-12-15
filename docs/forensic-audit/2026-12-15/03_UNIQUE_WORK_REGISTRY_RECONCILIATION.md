# YRA Unique Work Registry Reconciliation
## 2026-12-15 · Read-only forensic follow-up

**Scope:** This note and its companion CSV are written only under `docs/forensic-audit/2026-12-15/`. No application files, Git refs, branches, worktrees, production services, or external source assets were changed. No merge, reset, cleanup, or deletion was performed.

## Authoritative companion inventory

- `03_UNIQUE_WORK_REGISTRY_RECONCILED.csv` — 319 rows.
- 92 `UNIQUE_DIVERGED` branch/path provenance rows across 14 refs.
- Those 92 rows represent 56 distinct paths; repeated paths remain separate rows to retain provenance from every source ref.
- T03 source evidence contains 938 records: 846 `ABSORBED` and 92 `UNIQUE_DIVERGED`.
- 176 current worktree/clean-marker rows, plus archived patch and untracked-inventory evidence, external recovery/data/reference assets, Git backup inventory, and an explicit empty-stash marker.
- CSV SHA256: `3B00319B7CC85816B8DA21C47BE7CF130E8D3FA739E16EE231CDD7804C4FD6C1`.
- Original `03_UNIQUE_WORK_REGISTRY.csv` was preserved unchanged; its SHA256 at reconciliation was `3AF4E5659EE2D95F6C887758603857E7948EBF910280FC7CA434874801555C4D`.

## Live Git and worktree findings

- Base HEAD remains `687ea4fc3304bba24e7936b597fe3569ddceccb3`; `origin/main` remains `dfb2f77e5ffa12c079855984f6104d1e52d45dfc`.
- Base still has 6 tracked modifications and 153 untracked paths when the audit directory itself is excluded.
- Eight worktrees are registered; current scan: Base has 6 modified + 153 untracked; green-production has 11 untracked and no tracked modifications; main-verification has one untracked file; the other five worktrees are clean. Stash count is zero.
- Base tracked modifications have a 6-file patch in `patches/base-worktree.patch`; its untracked inventory is a path list, and those 153 paths were still present in Base at scan time.
- The designated green-production tracked patch is **zero bytes**. The earlier inventory reports 3 tracked dirty files and names only `vercel.json` (15 lines); two paths are unidentified. The current worktree no longer reports tracked changes. The companion CSV records three explicit unresolved rows. The 11 green-production untracked paths are currently present, but their older snapshot is names-only.
- The main-verification tracked patch preserves two diffs: `WorldSceneRegistry.ts` and `world-types.ts`. Its six-path untracked snapshot was names-only. Five of those files are now tracked in P03 commit `77f240dd36dac4c3e60c40a3b90b98f7eb9c355a` with Git blobs; `artifacts/prod-smoke.mjs` remains untracked in that worktree.

## Ref-inventory discrepancy: P03

The live local and remote feature refs both resolve to `77f240dd36dac4c3e60c40a3b90b98f7eb9c355a`, commit `feat(seerah): introduce governed scene manifest for Badr`. A live ancestry count shows zero commits on `origin/main` absent from P03 and one commit on P03 absent from `origin/main`. Therefore P03 is **one commit ahead of main and not merged to main** at this scan. This conflicts with the supplied ref inventory row that reports P03 at the main SHA / tree-identical. Use the live Git ref values, not that stale row, for subsequent reconciliation.

## Preserved external assets and data

- Git safety bundle exists at the supplied D: path, 961,085,350 bytes. Its SHA256 was recomputed and matches the baseline value `7416C28408B479B00598BA818D976CB6937536D7AA1F9FE07CDC711635BFC2CC`.
- Parent-level `_recovery`: 27 files / 63,681,552 bytes.
- Parent-level `_data-staging`: 346 files / 113,087,158 bytes; manifests and engineering handoff files are retained.
- Parent-level `YRA_ULTIMATE_MULTIPLATFORM_PACK`: 52 files / 75,781,913 bytes; reference manifest and START_HERE are present.
- `client/public/data/hadith/` has 337 Git-tracked files; `index.json` is tracked (blob `5c5485de752cac8cf4c9dfa3984c048dcb915593`). T12 separately reports 34,153 local records and `fullCorpusAvailable=false`; local corpus presence does not prove full DB availability, editorial review, or production serving.

## Preview and evidence limits

- YRA's active local server is port 3201, served by the main-verification worktree via `tsx server/index.ts`. Port 3200 belongs to KNOuX Store and was not used as YRA evidence.
- `/`, `/seerah/world`, `/seerah/universe`, `/kids`, `/hadith`, and `/library` return HTTP 200 on 3201, but each response is the same 3,132-byte SPA shell. This is route fallback evidence only; it does not prove screen rendering or functional content.
- Production homepage returned HTTP 200 in this follow-up. This is a single availability probe, not independent verification of every production endpoint or deployed SHA.
- Chrome screenshot capture failed with `Multiple targets are not supported in headless mode`; no visual screenshot is claimed as captured or reviewed.

## Audit-package completeness and disposition

- `tracks/T02.md` and `tracks/T03.md` are absent. `evidence/T02/` is empty; `evidence/T03/path-classification.csv` exists and was used as the source for the 92-row branch/path reconciliation.
- Green-production's missing tracked patch contents and two unidentified paths remain unresolved. Do not issue an unconditional no-loss certificate until recovered or explicitly accepted as unrecoverable by the owner.
- The supplied audit reports `npm run check`, `lint`, and `build` passing, but `test:p0` failing (1 multilingual-closure failure), CI not run on the current local HEAD, and deployed SHA not independently verified. Those remain conditional audit gates.
- No repairs, merges, deploys, data imports, file deletions, or branch operations were executed in this follow-up.
