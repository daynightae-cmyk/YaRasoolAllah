# RECOVERY.md — Phase 0 reconciliation — 2026-12-14

Session worktree: `C:\Users\day night\.local\share\opencode\worktree\ad877c\crisp-forest`
Canonical repo root (main worktree): `K:\Knoux Projects\YaRasoolAllah\Base`

## 1) Git inventory (commands + results, 2026-12-14)

- `git rev-parse main origin/main` → both `1e2bf5f61a381ef9a4ebff837869d990644fcae1` ✅ (main == origin/main, `rev-list --left-right --count main...origin/main` = `0 0`)
- main worktree `K:\Knoux Projects\YaRasoolAllah\_worktrees\main-verification-20261213` → clean, on `main` ✅
- `git stash list` → empty ✅
- HEAD at session start: detached `687ea4fc` (= `origin/feat/ingestion-engine-20261213`), clean tree ✅
- Worktrees (8): Base (feat/ingestion-engine-20261213), crisp-forest + gentle-otter (detached 687ea4fc), audit-recovery, green-production, ingestion-mainline, main-verification-20261213 (main), public-pages, seerah-inline-mainline. None dirty with unique uncommitted source work; Base has untracked artifacts/docs only (evidence, not code).
- PRs: one OPEN — **#147** `feat/ingestion-engine-mainline-20261213` → main, CI green (verify-public-contracts, quality, Visual Golden Verify SUCCESS; Vercel preview SUCCESS), commit message documents external blocker (Jina 402; migration 0008 not applied to Supabase prod). All other PRs merged or closed.
- Branches not merged into main were content-compared (`git cherry` / file checks):
  - `feat/ingestion-engine-20261213` (687ea4fc): pushed to origin, no PR; ingestion-engine content is the same work preserved on PR #147 branch (cffa988d) → **preserved, no loss**; seerah commits already in main via #144.
  - `recovery/batch3-honest-tafsir-20261130`: `git cherry` shows `-` (patch-equivalent already in main; `scripts/sadi-tafsir-honest-null.test.ts` exists on main) ✅
  - `feat/seerah-inline-station-mainline-20261213`: fully behind main (empty cherry) ✅
  - All other recovery/rescue/fix branches: their unique work was merged through PRs #122–#146 (verified in PR list); remaining deltas are docs/evidence snapshots.

## 2) Prior sessions evidence

No session-list tool available in this runtime; used `git reflog`, `K:\KNOUX_AGENT_HANDOFF_20261121\audit-20261213\` (AUDIT-REPORT-20261213.md, OWNER-DIRECTIVE-V4-AUTONOMOUS.md) and `artifacts/production-audit-20261210/` on main as the last two sessions' record.

## 3) Secrets hygiene

- `.env` (untracked, ignored) keys only: NVIDIA_API_KEY, NVIDIA_BASE_URL, NVIDIA_CHAT_MODEL, JWT_SECRET, ALLOW_EPHEMERAL_PERSISTENCE, PORT. Not committed, not pushed.
- `git grep "PRIVATE KEY"` on main / 687ea4fc / cffa988d → only a forensic-audit markdown mentioning the string; **no private keys tracked**.
- `run-migrate.ps1` / `run-seed.ps1` on PR #147 embed the **public** Supabase Root 2021 CA PEM (needed for fail-closed TLS) — public cert, not a secret.
- `.gitignore` covers `.env*`, `*PostgreSQL*.txt`, `*كلمة*.txt`, `*.pem` (hardened in #143).

## 4) Production state (measured 2026-12-14, see PROD_EVIDENCE.md)

- GitHub deployment record: `1e2bf5f61` → **Production** deployment created 2026-12-13T17:02:14Z (via `gh api .../deployments`). Vercel commit status on that SHA: `success` (+ one `pending` duplicate entry).
- Live probes on `https://www.yarasoolallah.it.com`: all SPA routes 200 ✅, but **all `/api/content/*` → HTTP 500 `FUNCTION_INVOCATION_FAILED`** ❌ (P0, root-caused and fixed in this branch — see REPORT.md).

## 5) Decision

- PR #147 left OPEN as the named, recoverable preservation of the ingestion-engine work (CI green; prod DB migration is an operator action). Not merged here because its commit message itself marks the Supabase migration as unverified against prod.
- New integration branch: `feat/production-parity-20261214` from `origin/main` (1e2bf5f6). All new work lands here → PR → CI → merge.
