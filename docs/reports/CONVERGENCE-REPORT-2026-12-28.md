# KNOUX CONVERGENCE REPORT — 2026-12-28

- Mode: repository convergence (owner MASTER DIRECTIVE). All new development frozen.
- Repository: `https://github.com/daynightae-cmyk/YaRasoolAllah.git`
- Canonical checkout: `K:/Knoux Projects/YaRasoolAllah/Base` (branch `main`)
- Baseline at start of convergence pass: `b1e3ff91a708354efb3015854caf5a18eb56745c`
- Verified code commit: `1c860ae3f01574b9d2e0aef23d2284abc28f9b00` — Quality Gates `52334648835` success, Visual Golden Verify `52334648703` success.
- This report was first committed as `98916446f466e16f9ff781cffef5c8b94c3c47a1` (docs only) — Quality Gates `52336248688` success, Visual Golden Verify `52336248699` success.
- `LOCAL_MAIN_SHA == ORIGIN_MAIN_SHA` was re-fetched and compared after every push; any later docs-only commit on this file does not change the verified code state.
- Status labels below: **VERIFIED** / **PARTIALLY VERIFIED** / **BLOCKED** / **NOT VERIFIED**.

## 1. What changed in this pass (gate restoration only, no product features)

Commit `1c860ae3` — `fix(gates): restore quality + visual-golden checks on main`:

| File | Change | Why |
| --- | --- | --- |
| `eslint.config.js` | enroll `scripts/mihrab-3d-plates.mjs` in the Playwright browser-globals block | the `no-undef` errors in that script were the only failure in the Quality Gates lint step |
| `scripts/smoke-visual-golden.mjs` | select the shell `<header>` outside the sidebar `<aside>` | the sidebar logo area became a `<header>` in `6a4c67b4`, shadowing the shell header so the home geometry check read a 0-width search box |
| `client/src/visual-golden/components/quran/QuranMushafBook.tsx` | re-run `useLeafFit` on the mushaf `animationend` | the 520 ms surah-unfold transform scaled the rects during measurement, settling the 768px leaf ~3.6 px overfull |

No new feature, UI/UX redesign, refactor, experiment, branch, worktree, dependency upgrade or non-convergence commit was created.

## 2. Authoritative branch verification — VERIFIED

- `git rev-parse HEAD origin/main` → equal after every push (verified for `1c860ae3` and `98916446`); `git log --oneline origin/main..HEAD` → empty.
- Required status checks (`quality`, `verify`) on `1c860ae3`:
  - Quality Gates run `52334648835` — **success**
  - Visual Golden Verify run `52334648703` — **success**
- Required status checks on the docs-only report commit `98916446`:
  - Quality Gates run `52336248688` — **success**
  - Visual Golden Verify run `52336248699` — **success**
- Deploy Production run `52335468681` — **success** but deploy steps **skipped** (no Vercel credentials in CI); production deployment is therefore **NOT VERIFIED** by this pass.

## 3. Local verification evidence (on `1c860ae3` working tree)

| Gate | Result | Evidence |
| --- | --- | --- |
| `npm run build` | **VERIFIED** exit 0 | vite build + dist/index.js |
| `npm run check` (tsc) | **VERIFIED** exit 0 | |
| eslint on the three changed tracked files | **VERIFIED** exit 0 | |
| `npm run validate:sources` | **VERIFIED** PASS (21 sources, 13 rights, 12 providers, 59 works, 150 versions, 20 policies) | |
| Visual golden smoke, full suite, production build (`node dist/index.js`, `CI=true`, `ALLOW_EPHEMERAL_PERSISTENCE=1`) | **VERIFIED** `{ ok: true, captured: 48 }` exit 0 | `D:\Temp\opencode\smoke-evidence-full` |
| `tsx --test scripts/quran-sanctuary.test.ts scripts/visual-evidence-cases.test.ts scripts/a11y-shell-contract.test.ts scripts/overflow-evidence-contract.test.ts` | **VERIFIED** 242/242 pass | |
| `git diff --check` | **VERIFIED** exit 0 | |
| P0 suite / mihrab suite / responsive contract | previously green on `b1e3ff91` (1488/1488 P0, 170/170 mihrab, 8/8 contract); CI Quality Gates re-ran P0 on `1c860ae3` and passed | |

Local-only lint note: `npm run lint` in this checkout reports 241 errors, all in 23 **untracked** owner helper scripts (`scripts/tmp-*.mjs`, `capture*.mjs`, `evidence*.mjs`, …). The tracked tree lints clean and CI lint passes; these untracked files are not part of the repository and were preserved untouched.

## 4. Repository inventory and disposition

### 4.1 Branches

- Local branches: 64 (29 merged ancestors of `main`), remote branches: 64 (33 merged ancestors of `main`). All merged branches stay untouched.
- Remaining unmerged branches (35 local / 31 remote) — every one accounted for:
  - **Patch-equivalent to `main` (`git cherry main` = `-`)**: `docs/audit-20261214-postmerge`, `feat/institution-shell-20261212`, `feat/public-pages-20261213`, `feat/seerah-universe-p03-scene-manifest-20261215`, `fix/google-oauth-default-redirect`, `fix/prod-content-probe-secret-hygiene`, `fix/vercel-api-entry-extension`, `recovery/backlog-fixes-checkpoint-20261204`, `recovery/batch3-honest-tafsir-20261130`, `recovery/daily-wing-checkpoint-20261203`, `recovery/home-hero-gate-fix-20261205`, `recovery/kids-local-tools-20261203`, `recovery/kids-oasis-checkpoint-20261204`, `recovery/library-localization-20260924`, `recovery/main-visual-wip-snapshot-20261205`, `visual/u0-migration-road-20261219`, `visual/u1-homepage-20261219`, `visual/u2-library-20261219`.
  - **Squash-merged by PR; added lines verified present in `main` line-by-line**: `feat/ingestion-engine-20261213` + `seerah-universe-safety/20261214T031416Z-687ea4fc3304` (#147), `feat/kids-yra08-noscroll-20261212` (#140), `feat/liberate-sources-library-anee-20261213` (#142), `feat/seerah-living-rebuild-20261212` (#144), `fix/green-production-20261213` (#146), `feat/production-parity-20261214` (#149), `docs/preserve-audit-reference-ledgers-20261213` (13/13 files), `recovery/kids-ref05-evidence-20261209` (386/390 files; 4 rewritten later in `main`), `recovery/knowledge-audit-snapshot-20261213` (42/43; the remaining test file is an older version of a test `main` has since extended).
  - **Superseded by later merged evolution in `main`**: `recovery/institution-shell-checkpoint-20261213` (merged as #141; its activity rail was deliberately removed by the unified shell), `recovery/seerah-terrain-render-base-20261130` / `-variants-` (merged as `22e35c47`; registry doc extended later), `recovery/visual-noscroll-20261211` / `rescue/wip-one-viewport-20261211` (carried into #142 `98458bfd` and rebuilt in #146 Screen 01), `recovery/host-reinstall-handoff-20260926` (4/5 files in `main`; the 5th is a byte-identical archive copy of a report already in `main`).
  - **Backups**: `pr-179-backup` and `origin/backup/feat-seerah-universe-p03-20261215` @ `642ea30f` — content already in `main` via #167; kept immutable.

### 4.2 Worktrees

- `K:/Knoux Projects/YaRasoolAllah/Base` — `main` @ verified code commit `1c860ae3` (plus docs-only report commits).
- `K:/Knoux Projects/YaRasoolAllah/_worktrees/main-verification-20261213` — clean, branch `feat/seerah-universe-p03-scene-manifest-20261215` @ `642ea30f` (2 commits, content verified in `main` via #167). **Safe-to-remove candidate, NOT removed** (requires owner approval).

### 4.3 Stashes, extra refs, tags

- Stashes: 0.
- Extra refs preserved untouched: 65 (`refs/recovery` 50, `refs/cline` 7, `refs/review` 5, `refs/codex` 3).
- Tags: 4 (untouched).

### 4.4 Pull requests

- Open PRs: **none**.
- Closed, not merged (all inspected):
  - #179 `backup/feat-seerah-universe-p03-20261215` @ `642ea30f` — content in `main` via #167.
  - #135 `feat/education-modernization` @ `49b9dfbb` — ancestor of `main`.
  - #83 `feat/quranenc-translations-internal-20260925` @ `be368ded` — only a `package.json` `test:p0` line; `main` already runs `scripts/quranenc-translations.test.ts`.
  - #67 `ya-rasool-allah-repository-2f795` @ `38571dd5` — commits `node_modules/` plus 4 one-line OpenITI JSON stubs and a `.gitignore` relaxation; obsolete, no unique work.
  - #53 `chore/kids-youtube-blocked-credential-20260924` @ `d0f4f4c5` — `docs/evidence/REMAINING_WORK_REGISTER.md`; the same path exists in `main` with a newer version.
  - #25 `base44/setup-0a1b567e` @ `a19a5490` — 5 JSDoc lines on pre-visual-golden files (one file since removed); superseded by the full rebuild.
  - #1 `codex/review-project-execution-document` @ `77c9d39c` — Sep 23 early institutional-shell draft; head fetched and inspected, most files no longer exist in `main` and its library-honesty intent is covered by `scripts/library-reader-truth.test.ts` and friends. No recoverable unique work.

### 4.5 Working tree (pre-existing, preserved untouched)

- 2 tracked deletions (unstaged, pre-existing): `docs/mihrab-delivery/references/originals/صورة ChatGPT 22 ديسمبر 2026، 03_21_34 ص.webp`, `docs/mihrab-mission/kit/hub.html`.
- 59 untracked entries, ~706.8 MB total: `CSV/`, `EVIDENCE/`, `IMAGE_NETWORK/`, `REFERENCE_LIBRARY/`, `YaRasoolAllah_Historical_Audit_Execution_2026-12-24.zip`, `artifacts/final-visual-review/`, `artifacts/mihrab/*`, `artifacts/rls-verification/`, `assets/pack.css`, `docs/mihrab-delivery/*.rar|zip|webp`, `docs/reports/FINAL-VISUAL-REVIEW-2026-12-28.md`, `docs/visual-transformation.rar`, 23 helper scripts under `scripts/`.
- Disposition: **preserved, not committed, not deleted** — owner/prior-session artifacts. Cleanup requires explicit owner approval.

## 5. Storage recovered

- None. No file or branch was deleted. Only reproducible build output (`dist/`) was regenerated locally by `npm run build`.
- Cleanup candidates awaiting approval: the second worktree (clean, content in `main`), `pr-179-backup` + `origin/backup/feat-seerah-universe-p03-20261215`, and the 59 untracked entries / 2 deletions above.

## 6. Residual risks and open items

- **NOT VERIFIED**: production deployment serving `1c860ae3` (CI deploy steps skipped — no Vercel credentials).
- **BLOCKED / owner decision**: local `npm run lint` fails only because of 23 untracked helper scripts; decide keep (add to ignores / move out of `scripts/`) or delete.
- **BLOCKED / owner decision**: 2 pre-existing tracked deletions in the working tree.
- **Preserved historical material**: 35 local + 31 remote unmerged branches, 65 extra refs, 4 tags, second worktree.
- Pre-existing product/evidence blockers recorded earlier remain out of convergence scope: NVIDIA FLUX blank JPEG, B16 Playwright clock probe, OD-16 RLS divergence, production Supabase untested, and the frozen `/digital-tasbih` internal horizontal clipping finding (32 px at 1440).

## 7. Conclusion

Repository convergence is **VERIFIED**: one canonical checkout on `main`, `LOCAL_MAIN_SHA == ORIGIN_MAIN_SHA` (verified code commit `1c860ae3`, plus docs-only report commits), both required CI checks green on `main`, every branch/worktree/PR accounted for, no unique work lost, nothing destructively cleaned.

Development remains **STOPPED** until the owner reviews this report and explicitly authorizes resumption.
