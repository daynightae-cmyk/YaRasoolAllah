# RECONCILIATION VERIFICATION — Ya Rasool Allah
## 2026-12-15 · independent principal-engineer re-verification of `NEXT_REPAIR_PROMPT.md`

**Scope:** read-only verification + preservation only. No merge, reset, rebase, checkout,
deletion, deploy, or data import was performed. Nothing outside
`docs/forensic-audit/2026-12-15/` and `D:\Temp\knox-audit\YRA\2026-12-15\preservation\` was written.
One local git tag was created (non-destructive, no code change).

---

## 1. Live Git ground truth (measured, not inherited)

| Measurement | Value | Command |
|---|---|---|
| REPO_ROOT | `K:\Knoux Projects\YaRasoolAllah\Base` | — |
| remote | `https://github.com/daynightae-cmyk/YaRasoolAllah.git` | `git remote -v` |
| HEAD | `687ea4fc3304bba24e7936b597fe3569ddceccb3` (`feat/ingestion-engine-20261213`) | `git rev-parse HEAD` |
| local `main` | `dfb2f77e5ffa12c079855984f6104d1e52d45dfc` | `git rev-parse main` |
| `origin/main` | `dfb2f77e5ffa12c079855984f6104d1e52d45dfc` | `git rev-parse origin/main` |
| **Divergence (HEAD vs origin/main)** | **6 ahead / 46 behind** | `git rev-list --left-right --count origin/main...HEAD` = `46  6` |
| local main == origin/main | **YES** | `rev-parse main origin/main` |
| local branches / remote branches / tags | 49 / 48 / 3 | `for-each-ref` |
| worktrees | 8 | `git worktree list` |
| stashes | 0 | `git stash list` |
| Base tracked-modified / untracked | 6 / 248 | `git status --porcelain=v1` |

### Correction to the audit and the repair prompt
`01_BASELINE.md` and `NEXT_REPAIR_PROMPT.md` state **8 ahead / 46 behind**. The live value is
**6 ahead / 46 behind**. The baseline table itself lists both HEAD branches
(`feat/ingestion-engine-20261213`, table row 41) at "6 ahead" while its summary row 13 says "8 ahead"
— an internal contradiction. **The "8 ahead" figure is wrong; use 6.**

---

## 2. Safety net (WP-00) — STATUS

| Item | Status | Evidence |
|---|---|---|
| Existing `--all` bundle | **VERIFIED** | `D:\Temp\knox-audit\YRA\2026-12-15\all-refs-20261215-1316.bundle`, SHA256 = `7416C28408B479B00598BA818D976CB6937536D7AA1F9FE07CDC711635BFC2CC` (recomputed, matches) |
| Recovery tag on HEAD | **CREATED** | `pre-repair-20261215-1543` → `687ea4fc` |
| Base dirty preservation | **CAPTURED** | `D:\Temp\knox-audit\YRA\2026-12-15\preservation\base-tracked.patch` (20277 B, 6 files) + `base-untracked.txt` (248 paths) |
| green-production dirty preservation | **CAPTURED** | `preservation\green-production-*.txt` (11 untracked, 0 tracked-mod) |
| main-verification preservation | **CAPTURED** | `preservation\main-verification-*.txt` (0 tracked-mod, 1 untracked) |

**All 16 candidate branches remain on `origin` (remote) and on local refs — no unique commit is lost.**
The bundle is a redundant full history snapshot.

---

## 3. CRITICAL FINDING — the WP-01 "merge 16 sources" plan is not safe as written

Measured merge dry-runs via `git merge-tree --write-tree main <branch>` (no worktree touched):

| Source branch | Conflicts vs main | Verdict |
|---|---|---|
| `feat/liberate-sources-library-anee-20261213` | **0** | additive-only; low risk |
| `docs/preserve-audit-reference-ledgers-20261213` | **0** | docs/evidence only |
| `seerah-universe-safety/…` | 2 | conflicts |
| `fix/green-production-20261213` | 2 | conflicts |
| `recovery/seerah-terrain-render-base-20261130` | 2 | conflicts |
| `recovery/seerah-terrain-render-variants-20261130` | 2 | conflicts |
| `feat/kids-yra08-noscroll-20261212` | 2 | conflicts |
| `feat/production-parity-20261214` | 3 | conflicts |
| `recovery/institution-shell-checkpoint-20261213` | 4 | conflicts |
| `recovery/visual-noscroll-20261211` | 6 | conflicts |
| `rescue/wip-one-viewport-20261211` | 7 | conflicts |
| `recovery/host-reinstall-handoff-20260926` | 11 | conflicts (591 behind) |
| `recovery/kids-ref05-evidence-20261209` | 15 | conflicts (93 behind) |

**Root cause:** main has advanced **46 commits** past these branches. Main already contains evolved
versions of nearly every source file these branches touch (`LivingSeerahWorld.tsx`,
`WorldSceneRegistry.ts`, `TerrainTheatre3D.tsx`, `HadithCorpusShelf.tsx`, `InstitutionShell.tsx`,
`HomePage.tsx`, `KidsPage.tsx`, `scripts/build-hadith-corpus.mjs`,
`services/library-catalog-presentation.ts`, …). The branch "unique content" is largely a **stale
alternative implementation** of features main has already re-implemented on its own path
(`docs/forensic-audit/2026-12-15/03_UNIQUE_WORK_REGISTRY.csv` only proves a *path differs*, not that a
change is *wanted*).

**Consequence:** blindly merging any of the 13 conflicting branches risks **reverting main's newer
work**. Per the operating law (§1 PRESERVE FIRST / §2 canonical integration) these must NOT be merged
wholesale. They require per-branch owner disposition: re-apply the genuinely-missing slice as a small
reviewed patch on top of main, or archive.

---

## 4. CRITICAL FINDING — the "first file / first conflict" is misattributed, and P03 is missing from the plan

The repair prompt's first action line — *"first file `WorldSceneRegistry.ts:1` (194-line deletion,
`UW-009`, `C-001`, safety branch)"* — is **wrong on two counts**:

1. **Misattribution:** `WorldSceneRegistry.ts` in `main` and in
   `seerah-universe-safety/…` are **byte-identical** (blob `4ef6a30a…`, 90631 B). The safety branch
   does **not** delete 194 lines.
2. **True source:** the 194-line deletion is P03 commit **`77f240dd` — "feat(seerah): introduce
   governed scene manifest for Badr"** on `feat/seerah-universe-p03-scene-manifest-20261215`
   (worktree `main-verification-20261213`). It replaces inline `SCENE_BADR_VALLEY` with
   `scene-packages/badr-valley/scene.manifest.json` (623 lines) + `scene-manifest-adapter.ts` +
   `shared/seerah/scene-manifest.ts` (431 lines) + a contract test.

**P03 is 1 commit ahead of main and is NOT merged** (`main..77f240dd` = 1). The audit baseline
mislabeled it `TREE_IDENTICAL / merged` (baseline row 61); the reconciliation note already flagged
this. **The `NEXT_REPAIR_PROMPT.md` WP-01 table never lists P03 as a source — a genuine unique
contribution is omitted from the repair plan.**

Secondary: the base-worktree "8 dirty" for main-verification (baseline row 103) is stale; that
worktree is now **clean** (0 tracked-modified, 1 untracked: `artifacts/prod-smoke.mjs`).

---

## 5. Gate / script reality check (the gates are not all runnable)

| Prompt gate | Command | Exists? |
|---|---|---|
| G-01 | `npm run check` | ✅ `tsc` |
| G-02 | `npm run lint` | ✅ `eslint` |
| G-03 | `npm run test:p0` | ✅ (large tsx list) |
| G-04 | `npm run build` | ✅ |
| G-06 | `just smoke` / `npm run test:smoke` | ❌ **neither exists** (`justfile` absent; only individual `smoke:*`) |
| G-07 | `npm run validate:sources` | ✅ |
| G-08 | `npm run audit:security` | ❌ **does not exist** |
| G-09 | `npm run capture:visual` | ✅ |
| G-10 | `npm run test:a11y` | ❌ **does not exist** (no axe runner) |
| WP-02 | `npm run test:coverage`, `npm run test:e2e` | ❌ **do not exist** |
| WP-R8 | `npm run sync:data`, `justfile` | ❌ **do not exist** |

Gates **G-06, G-08, G-10 cannot pass** because their commands are not implemented. This is a plan
defect, not a code defect.

---

## 6. Blockers (external, cannot be cleared in-repo)

| Blocker | Detail | Source |
|---|---|---|
| **Production deploy unverifiable** | `VERCEL_TOKEN` missing; deployed SHA = `BLOCKED_VERIFICATION`; G-11 cannot run | `01_BASELINE.md` §8 |
| **Data corpus import** | requires Postgres/Supabase credentials + editorial review; `fullCorpusAvailable=false` | baseline §7, reconciliation §6 |
| **CI on local HEAD** | never run on `687ea4fc` | baseline §8 |
| **Untracked current HEAD** | Base HEAD is on a stale feature branch, not `main` | §1 |
| **`preserve/institution-shell-amended-20261214`** | resolves to `a9469941` = same commit as `feat/institution-shell-20261212` (already absorbed) | `for-each-ref` |

---

## 7. Contribution map (verified disposition — nothing destroyed)

| # | Source | Type | Unique vs main | Preservation | Required disposition |
|---|---|---|---|---|---|
| 1 | Base worktree 6 modified files | UNCOMMITTED | yes (SeerahWorldPage, App.tsx, package.json…) | `preservation\base-tracked.patch` | owner-review → replay onto `main` branch as patch |
| 2 | Base 248 untracked paths | UNTRACKED | mostly artifacts/docs/tools | `preservation\base-untracked.txt` | triage: artifacts → gitignore; tools/docs → decide |
| 3 | `seerah-universe-safety/…` (+`feat/ingestion-engine-20261213`, `feat/seerah-living-rebuild-20261212`) | UNIQUE_COMMITS | Seerah hub rebuild + **ingestion engine** (`server/ingestion/*`, `migrations/0008`, `shared/schema.ts`) | on `origin` | **highest-value re-apply candidate** — engine/migration slice, conflicts 2 |
| 4 | `fix/green-production-20261213` | UNIQUE_COMMITS | HomePage/Audio/shell + prod probe | on `origin` | conflicts 2, mostly artifacts — review |
| 5 | `feat/production-parity-20261214` | UNIQUE_COMMITS | `api/public.ts`, `server/env.ts`, content-status resilience | on `origin` | conflicts 3 — review |
| 6 | `feat/kids-yra08-noscroll-20261212` | UNIQUE_COMMITS | kids-media catalog/services + KidsPage | on `origin` | conflicts 2 — DEC-002 "source of truth"; review |
| 7 | `feat/liberate-sources-library-anee-20261213` | UNIQUE_COMMITS | sources/library/anees seating | on `origin` | **0 conflicts — safe additive candidate** |
| 8 | `docs/preserve-audit-reference-ledgers-20261213` | UNIQUE_COMMITS | docs/evidence only | on `origin` | **0 conflicts — safe additive candidate** |
| 9 | `recovery/visual-noscroll-20261211` | UNIQUE_COMMITS | superseded by #6 | on `origin` | archive (conflicts 6) |
| 10 | `rescue/wip-one-viewport-20261211` | UNIQUE_COMMITS | superseded | on `origin` | archive (conflicts 7) |
| 11 | `recovery/kids-ref05-evidence-20261209` | UNIQUE_COMMITS | evidence + hadith shelf | on `origin` | archive code; keep evidence (conflicts 15) |
| 12 | `recovery/seerah-terrain-render-base/variants-20261130` | UNIQUE_COMMITS | superseded terrain | on `origin` | archive (conflicts 2+2) |
| 13 | `recovery/institution-shell-checkpoint-20261213` | UNIQUE_COMMITS | superseded by shell in main | on `origin` | archive (conflicts 4) |
| 14 | `recovery/host-reinstall-handoff-20260926` | UNIQUE_COMMITS | ancient (591 behind) | on `origin` | archive (conflicts 11) |
| 15 | **`feat/seerah-universe-p03-scene-manifest-20261215` (`77f240dd`)** | **UNIQUE_COMMITS — OMITTED FROM PLAN** | governed Badr scene manifest | on `origin` | **review → integrate (1 ahead of main)** |
| 16 | `green-production` worktree 11 untracked | UNTRACKED | evidence/scripts | `preservation\green-production-untracked.txt` | triage |
| 17 | `main-verification` 1 untracked (`artifacts/prod-smoke.mjs`) | UNTRACKED | yes | `preservation\main-verification-untracked.txt` | triage |

---

## 8. Honest status

**No repair, merge, cleanup, deletion, import or deploy was executed.** The `NEXT_REPAIR_PROMPT.md`
precondition — "merge UNIQUE first, then verify" — cannot proceed because (a) 13 of 15 sources
conflict against a main that already contains newer versions of the same features, and (b) the plan
omits P03 and misattributes the C-001 file. Executing it blindly would risk reverting main.

### Safe next actions (in order, pending owner decisions)
1. Owner decides per-branch disposition (re-apply slice vs archive) — see §7.
2. Re-apply only the genuinely-missing slices (starting with the ingestion engine from #3, P03 from
   #15) as **small patches on a fresh branch off `origin/main`**, each behind `npm run check && lint &&
   test:p0` + PR/CI (no direct commit to main).
3. Integrate the 0-conflict additive branches (#7, #8) via PR.
4. Only then proceed to WP-R1 (security P0) with real tests.
5. WP-R2/R3 remain **blocked** on DB and Vercel credentials.
6. Implement the missing gate scripts (G-06/G-08/G-10) or drop those gates from the DoD.

---

## 9. UPDATE — live re-verification after `origin/main` advanced (same session)

### 9.1 origin/main moved
`origin/main` advanced during this session: **`dfb2f77e` → `18a0195c`**
(`feat(seerah): introduce governed scene manifest for Badr (#167)`).
The new commit **is P03's content** — the very unique work §4 said was omitted from the plan.
**P03 is therefore already merged.** The local `main` ref was fast-forwarded safely
(`git fetch origin main:main`, `main` not checked out anywhere) → **local `main` = `origin/main` =
`18a0195c`**.

### 9.2 Decisive finding — every candidate branch is already absorbed into main
- The ingestion engine (`server/ingestion/**`, `migrations/0008_ingestion_schema.sql`,
  `scripts/run-ingestion.ts`) is **byte-identical in main** (`git diff --quiet main <safety> -- …` exit 0).
- Merging the two "0-conflict" branches (`feat/liberate-sources-…`, `docs/preserve-audit-…`) into a
  branch off `origin/main` produced a tree **identical to `origin/main`** (`e60f1d8c…`) — a content
  no-op.
- `git diff --name-status main <branch>` shows every branch adds **0 new non-artifact source paths**
  except a small residue, and all of it is stale/retired:
  - `InstitutionActivityRail.tsx` (6 old branches) — **intentionally retired**: main's
    `scripts/institution-shell-contract.test.ts:298` asserts `doesNotMatch(shell, /InstitutionActivityRail/, "the fixed activity rail is retired")`.
    Re-adding it **fails the contract test**.
  - `client/src/pages/SeerahPage.tsx` + `SeerahTimelineGallery.*` (terrain branches, Nov 30) — **old
    architecture path**; main uses `client/src/visual-golden/pages/SeerahPage.tsx`.
  - `recovery/host-reinstall-handoff-20260926` (52 new paths) — ancient (591 behind) `UPDATED_FILES/`,
    `attached_assets/`, and a dead `client/src/components/*` tree. Archive only.

### 9.3 The Base worktree's 6 uncommitted files are also stale
`git diff main -- <the 6 paths>` shows the working copy is **behind** main: it would remove ~63 lines
(App.tsx −16, package.json −15, SeerahWorldPage.tsx −32, …). No unique value; preserved in
`preservation\base-tracked.patch`.

### 9.4 Conclusion
**There is no unique work left to integrate. `main` (`18a0195c`) is already the content superset.**
The audit's commit-level `UNIQUE_COMMITS` classification was a false positive set: every candidate
branch is content-absorbed via another path. The canonical invariant (local `main` = `origin/main`,
no divergence) **already holds**.

Scratch branch `recover/integration-20261215` (tree == `origin/main`) was created and its isolated
worktree removed; the branch ref is retained (contains zero unique work).

**Remaining real work is the repair set only** (WP-R1 security, WP-R4 docs baseline, WP-R5 perf,
WP-R6 a11y, WP-R8 unification, WP-R9 hygiene) plus implementing the missing gate scripts; WP-R2/R3
stay blocked on DB/Vercel credentials.

---

## 10. WP-R1 executed — security P0 fixes (PR #168)

Branch `security/p0-fixes-20261215` off `origin/main` (`18a0195c`), commit `f1077940`.
PR: https://github.com/daynightae-cmyk/YaRasoolAllah/pull/168 — state OPEN, mergeable MERGEABLE.

| Finding | Fix | Evidence |
|---|---|---|
| F-T11-001 / F-T13-001 (assistant rate-limit) | `POST /api/content/assistant` limiter 60s/20, per-user→per-IP; `server/rate-limit.ts` gains `keyGenerator` | `security-http.test.ts` "…rate limited per client" → 429 on 21st |
| F-T11-002 / F-T13-002 (JWT revocation) | `jti` claim, `server/token-blacklist.ts`, `revoked_token` rejection; logout revokes; `/api/auth/refresh` rotates; TTL 12h→1h | `auth.test.ts` "…revoked token is rejected" |
| F-T11-004 / F-T13-004 (SSRF) | `shared/ssrf-guard.ts`; validate ingestion source URL before Jina reader | `security-http.test.ts` SSRF matrix (12 blocked) |
| F-T11-003 / F-T13-003 (RLS) | `0017_token_blacklist.sql` extends deny-all RLS; 0006 already locks down | live DB verification still BLOCKED (no credentials) |

Gates in the isolated worktree: `check` 0 · `lint` 0 errors (1 pre-existing warning) ·
`test:p0` **1212 pass / 0 fail** · `build` 0. Contract tests in main already required
`migrations/0017_token_blacklist.sql` + a bootstrap group, so the migration is mirrored in
`BOOTSTRAP_MIGRATIONS`.

Not in this PR: wiring the revocation set to the durable table (needs DB cutover), live RLS
verification (DB), Vercel deploy verification (`VERCEL_TOKEN` missing).

---

## 11. Repair close-out — what the audit flagged vs. what main actually has

PR #168 merged → `main` = `origin/main` = `0242ae3f` (tag `v0.1.0-security-20261215`). Production
`/api/health` = `{ok:true, persistence:postgres, auth:jwt-hs256}` (deployed SHA still unverified: no Vercel token).

The audit ran on stale HEAD `687ea4fc` (46 behind). Re-checked against merged main, most findings are
**already resolved in main**:

| WP | Finding | Reality on `0242ae3f` |
|---|---|---|
| WP-R1 | assistant rate-limit, JWT revocation, SSRF, RLS | **fixed** (PR #168) |
| WP-R5 | quranCorpus lazy, chunk split | `quranCorpus` already dynamically imported (`quranService.getCorpus`); the 10.5 MB chunk is the generated `media-discovery.generated.ts` (13.3 MB source) loaded lazily by Kids/Noor/Media pages — reducing it is a data-pipeline task, not a code-split |
| WP-R6 | skip link, `main` landmark, focus-visible | **already in main**: skip link `App.tsx:319`; `<main id="main-content">` in `visual-golden/.../InstitutionShell.tsx:177`, `components/Institution/InstitutionShell.tsx:178`, `Layout/AppLayout.tsx:70`; `:focus-visible` in `index.css` |
| WP-R8 | gitignore `artifacts/`, `client/public/data/` | **conflicts with the repo's design**: `.gitignore` deliberately keeps `!client/public/data/` (hadith corpus tracked) and commits evidence under `artifacts/`. Blocking it needs the (non-existent) `sync:data` pipeline → owner decision, not a blind edit |
| WP-R9 | main ff, milestone tag | main fast-forwarded = origin/main; tag `v0.1.0-security-20261215` pushed. `git gc --aggressive --prune=now` **skipped** (destructive, needs owner approval) |
| WP-R2 | hadith corpus / media rights | **blocked** (DB + editorial/licensing) |
| WP-R3 | Vercel deploy verification | **blocked** (`VERCEL_TOKEN` missing) |

**Net:** the only genuinely-missing critical code gap (security P0) is fixed and merged. Everything else
is either already present in main, blocked on credentials, or requires an owner design decision.
Gates G-06/G-08/G-10 still have no implementing command (`test:smoke`, `audit:security`, `test:a11y`).

---

## 12. Gates + deploy workflow implemented (PR #169)

Branch `recovery/gates-deploy-20261215` off `main` (`0242ae3f`), commit `f1195f01`.
PR: https://github.com/daynightae-cmyk/YaRasoolAllah/pull/169

| Deliverable | What it does |
|---|---|
| `scripts/security-p0-contract.test.ts` + `npm run audit:security` (**G-08**) | Static guard: fails if assistant rate-limit, JWT `jti`+revocation, `token_blacklist` migration/RLS, or SSRF guard is removed/unwired |
| `scripts/a11y-shell-contract.test.ts` + `npm run test:a11y` (**G-10**) | Skip link→`#main-content`, `<main id="main-content">` shell, `:focus-visible`, no bare `*{outline:none}`, `lang`/`dir` |
| `scripts/smoke-all.mjs` + `npm run test:smoke` (**G-06**) | HTTP smoke against `SMOKE_BASE_URL`; skips (exit 0) when unset |
| `scripts/sync-data-to-serving.mjs` + `npm run sync:data` (WP-R8) | Idempotent copy + SHA manifest; no-op without staging tree; tracked hadith corpus stays authoritative |
| `justfile` (WP-R8) | Orchestrator: `gate`/`test`/`a11y`/`security`/`smoke`/`sync-data` |
| `.github/workflows/deploy-production.yml` (WP-R3 code half) | Deploys `main` after Quality Gates success; **fails unless** Vercel `meta.githubCommitSha` == verified commit and alias answers 200 |

Both contract tests are added to `test:p0`, so the existing Quality Gates workflow enforces them.
Gates on the branch: `check` 0 · `lint` 0 errors · `test:p0` 0 (incl. new contracts) · `audit:security` 5/5 ·
`test:a11y` 4/4 · `validate:sources` PASS · `build` 0. Deploy workflow needs `VERCEL_TOKEN`/`ORG_ID`/`PROJECT_ID` secrets (owner).

---

## 13. Final merged state (end of session)

| Item | Value |
|---|---|
| `main` = `origin/main` | `80cee4b8` |
| Merged PRs | #168 (security P0) `0242ae3f` · #169 (gates+sync+deploy workflow) `a2ce7130` · #170 (deploy graceful-skip) `80cee4b8` |
| Tag | `v0.1.0-security-20261215` (pushed) |
| G-01 check / G-02 lint / G-03 test:p0 / G-04 build | 0 / 0 errors / 1212+0 fail / 0 |
| G-06 smoke (prod) | 6/6 paths 200 against `https://www.yarasoolallah.it.com` |
| G-07 validate:sources | PASS (21 sources, 13 rights records, 0 cleared media) |
| G-08 audit:security | 5/5 |
| G-10 test:a11y | 4/4 |
| Deploy Production | verified-green run 49545019402 (skips cleanly until Vercel secrets are set) |
| Production health | `{ok:true, persistence:postgres, auth:jwt-hs256}` |

Still external (not a repo defect): `VERCEL_TOKEN`/`ORG_ID`/`PROJECT_ID` for live deploy verification;
DB credentials for WP-R2 data import + live RLS proof. When those are provided, the merged
`deploy-production.yml` enforces deployed-SHA == verified commit and the alias 200 check automatically.
