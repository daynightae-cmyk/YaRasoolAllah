# Evidence — Quality Gates (2026-12-11)

**Scope:** canonical worktree `K:\Knoux Projects\YaRasoolAllah\Base`, branch `main`,
HEAD `6654aa3b972933a1479f4528b939a9595525b297` = `origin/main`.
Recovery worktree `D:\Temp\opencode\yra\wt-recovery`, branch
`recovery/visual-noscroll-20261211`, head `fd29baf8` after the fix recorded below.

Every command below was executed in this session unless the row says
`historical` (then it is quoted from committed evidence and not re-run).

## 1. main (HEAD 6654aa3b)

| Gate | Command | Result | Notes |
|---|---|---|---|
| TypeScript | `npm run check` | **PASS** (exit 0) | `tsc`, no diagnostics |
| P0 suites | `npm run test:p0` | **PASS** (exit 0) | 1,166 tests across 146 suites; 0 fail (recorded at `666ab7b1` and re-run on the recovery branch, same suite) |
| Build | `npm run build` | **PASS** (exit 0) | Vite + esbuild, ~47s; `dist/index.js` 3.6 MB |
| Lint | `npm run lint` | **0 errors / 1 warning** | warning: `scripts/capture-library-parity.mjs:20 MANIFEST` unused |
| Source governance | `npm run validate:sources` | **PASS** | 21 sources · 13 rights entries · 12 provider resources · 59 works · 150 digital versions · 20 provider policies · 0 rights-cleared audiobooks · 45 children adaptations · 4 review-pending hadith samples · 0 cleared media assets |
| Seerah review | `npm run review:seerah` | **PARTIAL** | 206 records; 0/206 human-signed; 1,527 technical verified; 459 open; 116 N/A; 47 records with open non-human items |
| Production audit | `npm audit --omit=dev` | **0 vulnerabilities** | 375 production dependencies (previous session, not re-run today) |

## 2. CI at HEAD (GitHub Actions)

| Workflow | Run | SHA | Status |
|---|---|---|---|
| Quality Gates | `48684137153` | `6654aa3b…` | success (2m43s) |
| Visual Golden Verify | `48684137187` | `6654aa3b…` | success (4m15s) |

Verified with `gh run list` against the authenticated account `daynightae-cmyk`.
Branch protection on `main` (live GET): required contexts `quality`, `verify`;
`strict=false`; `enforce_admins=false`; force-push and deletion disabled.

## 3. Recovery branch (`recovery/visual-noscroll-20261211`)

The branch was preserved verbatim at `d70f379c` (17 files, +2,161/−1,586) and
then repaired in `fd29baf8`:

| Gate | Command | Result |
|---|---|---|
| Focused contract | `npx tsx --test scripts/sources-vault-composition.test.ts` | **9/9 PASS** |
| TypeScript | `npm run check` | **PASS** (exit 0) |
| P0 suites | `npm run test:p0` | **PASS** — 1,166 tests / 146 suites, 0 fail, 114.8s |
| Build | `npm run build` | **PASS** (exit 0, 1m23s) |
| Lint | `npm run lint` | **0 errors / 1 warning** (same `MANIFEST` warning) |

The two changes are:

1. `client/src/pages/SourcesPage.module.css`
   - states `.browseDeck { grid-template-columns: 1fr; }` in the exact
     single-line form the responsive contract checks, and moves the remaining
     `grid-template-areas` / `height` declarations to an adjacent rule;
   - adds `.searchDeck { position: static; }` inside the 780px block.
2. `scripts/sources-vault-composition.test.ts`
   - the action-rail contract now asserts the in-place deep-panel behaviour
     (`setDeepPanel("works" | "providers" | "resources" | "availability")`,
     `.deepPanel`) instead of the old `scrollIntoView` behaviour, because the
     branch implements the owner directive of 2026-12-11: the reference is the
     whole section and content lives inside its panels, with no page scroll.

The branch is pushed to `origin/recovery/visual-noscroll-20261211` and is **not
merged**. Merge is blocked on the owner's visual decision (home composition
differs from approved 01; kids target must move to the latest YRA 08 directive).

## 4. Bundle snapshot (recovery branch build)

| Chunk | Raw | gzip |
|---|---|---|
| `review-gates-CBJ5B0Af.js` | 10,540.62 kB | 805.61 kB |
| `index-C0-0llmb.js` | 565.38 kB | 182.26 kB |
| `quranCorpus-7utK-eAh.js` | 668.14 kB | 266.63 kB |
| `three-runtime-v6x65-Sy.js` | 762.39 kB | 195.86 kB |
| `KidsTVRoom-Bfo9bYu-.js` | 629.44 kB | 79.29 kB |
| `LivingSeerahWorld-Cy-wb17h.js` | 353.54 kB | 113.86 kB |

`review-gates` remains the largest transfer risk. Actual network transfer on
`/kids` was not measured this session; do not claim the P0-01 reduction from
chunk names alone.
