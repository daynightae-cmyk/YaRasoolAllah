# Final Evidence Index

**Date:** 2026-12-10
**Worktree:** `K:\Knoux Projects\YaRasoolAllah\_worktrees\supabase-postgres`
**Branch / HEAD:** `feat/supabase-postgres` / `c14cdc6126cbfd8234bfc31e890b1030b23f9f52`
**Status legend:** PASS · FAIL · BLOCKED · PARTIAL · NOT STARTED · UNVERIFIED

---

## 1. Sprint 0.1 deliverables (this set)

| # | Report | Status | Core evidence |
|---|---|---|---|
| 1 | `SPRINT_0_1_FINAL_RECONCILIATION.md` | PARTIAL | Prior claims reconciled against Git, files, tests, DB, HTTP |
| 2 | `SUPABASE_CUTOVER_VERIFICATION.md` | PASS (DB) / NOT STARTED (deploy) | TLS 1.3, 5 migrations, live counts |
| 3 | `SUPABASE_KEY_CONFIGURATION_AUDIT.md` | PASS (diagnosis) | Publishable valid; secret truncated; 401 explained |
| 4 | `RUNTIME_PERSISTENCE_VERIFICATION.md` | BLOCKED | No production test write without owner approval |
| 5 | `GITLEAKS_HISTORY_VERIFICATION.md` | PARTIAL | 202 raw → 37 positions → 17 contents; 1 low-risk CI literal in history |
| 6 | `ZOD4_AND_DEPENDENCY_FINAL_STATUS.md` | PASS | Zod 4.6.7, audit 0, all gates pass |
| 7 | `SEC1_INTEGRATION_VERIFICATION.md` | IMPLEMENTED + TESTED / NOT COMMITTED | 5/5 HTTP tests; Production still vulnerable by inspection |
| 8 | `GIT_AND_WORKTREE_PRESERVATION.md` | PASS | 49/49 SHA-256; no destructive operation |
| 9 | `PRODUCTION_RUNTIME_STATUS.md` | FAIL | `/api/health` 503; content 200; Supabase not deployed |
| 10 | `FINAL_EVIDENCE_INDEX.md` | — | This file |

No pre-existing report was overwritten. The 11 earlier reports (`DEPENDENCY_SECURITY_REPORT.md`, `EVIDENCE_INDEX.md`, `KNOWLEDGE_ENGINE_REVIEW.md`, `PRODUCTION_READINESS_REASSESSMENT.md`, `REPOSITORY_RECOVERY_REPORT.md`, `SECRET_FORENSICS_REPORT.md`, `SECURITY_REMEDIATION_REPORT.md`, `SESSION_RECOVERY_AND_RECONCILIATION.md`, `SPRINT_0_1_REPORT.md`, `SPRINT_0_REPORT.md`, `ZOD_V4_MIGRATION_PLAN.md`) remain in place.

---

## 2. Verification command log

| Command | Result | Status |
|---|---|---|
| `npm run check` | exit 0 | PASS |
| `npm run test:p0` | 1103 tests / 138 suites / 1103 pass / 0 fail / 0 skipped / 42.19 s | PASS |
| `npm run build` | Vite `✓ built in 36.31 s`; esbuild bundle 3.6 MB | PASS |
| `npm audit --omit=dev` | `found 0 vulnerabilities` | PASS |
| `git diff --check` | exit 0 (CRLF warnings only) | PASS |
| `gitleaks version` | `8.30.1` | PASS |
| Full-history Gitleaks scan | 620 commits / ~2.73 GB / 4m01s / 202 findings | PASS (scan), PARTIAL (triage residual) |
| Working-tree Gitleaks scan | 11 hits, 0 true positives | PASS |
| Supabase TLS probe | TLS 1.3 / AES-256-GCM-SHA384 / CA + hostname verified | PASS |
| Supabase migration probe | 5 applied / 0 pending | PASS |
| Supabase live counts | 114 / 6,236 / 6 / 4 / 11 / 0 users | PASS |
| Supabase RLS probe | 11/11 RLS enabled, 0 policies | PASS (fail-closed) |
| REST publishable probe | 200, `[]` (RLS deny-all) | PASS |
| REST truncated-secret probe | 401 `Invalid API key` | PASS (diagnosis) |
| Production `/api/health` | 503 `RUNTIME_CONFIG_MISSING` | FAIL |
| Production content endpoints | 200 (surahs / hadith / knowledge) | PASS |
| Vercel metadata read | CLI unavailable / team unauthorized | BLOCKED |
| Runtime persistence test | Not executed | BLOCKED |

---

## 3. External evidence files

All paths are outside the repository and were not committed.

| File | Bytes | SHA-256 |
|---|---:|---|
| `D:\Temp\opencode\gitleaks\gitleaks_8.30.1_windows_x64.zip` | 8,438,883 | `d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e` |
| `D:\Temp\opencode\gitleaks\gitleaks.exe` | 22,575,104 | `17157e2ee8b76fc8b1d8bee607a250e34b8a8023c8bc81822d4b5ee4d78fcb7c` |
| `D:\Temp\opencode\gitleaks\gitleaks_8.30.1_checksums.txt` | 999 | `061476c21adaf5441516f96f185c1a4706a83cd6329b9b38762271b3d4a52fae` |
| `D:\Temp\opencode\gitleaks\history.json` | 231,578 | `0867ce0aad5b6c2494b2293d05cf17953bb5855a2572092d50fd4f07356b997d` |
| `D:\Temp\opencode\gitleaks\unique_hits_sanitized.txt` | 48,801 | `a890eb3ffc6da3665b3427d6a7f78511819b774b4bea44e92ec76bbf2ec0367a` |
| `D:\Temp\opencode\gitleaks_final_classification.json` | 1,301 | `e99841fb940f0decf900377f628d7a28d005bf67b2149a0a3a993f754f990c79` |
| `D:\Temp\opencode\inventory\base_protected_inventory.csv` | 6,313 | `760febc0c09d3d61970e5d889b4a6d9301cb5e6c88fb6994c35692d7a19a33de` |
| `D:\Temp\opencode\inventory\wt_protected_inventory.csv` | 6,313 | `760febc0c09d3d61970e5d889b4a6d9301cb5e6c88fb6994c35692d7a19a33de` |
| `D:\Temp\opencode\supabase_readonly_probe.json` | 4,767 | `80948341e6d0c367d78939411544eba29ecd9d6b19134ee2fa0a9d0446624023` |
| `D:\Temp\opencode\supabase_tls_probe.json` | 2,435 | `6837dd94246a4e2876529de433ad28730d8aa0c5fd951b33b27e3a71679d1c50` |
| `D:\Temp\opencode\rest_probe_results.json` | 447 | `ee9bbfa85300cdb9f04b5ad12c0cde4c1cf9c91b7e7bc1d1f003b83da22e70e1` |
| `D:\Temp\opencode\production_probe_final.json` | 917 | `9f442760c53625dcaca4c80a6ded2236f0553a78384356c9ba8a94ffbfcaf477` |
| `D:\Temp\opencode\key_format_validation.json` | 1,053 | `d71f928f2afcaf0dedf0ddbef53950fcdaa7fe6e3b4acad9c789ddc829d87279` |
| `D:\Temp\opencode\session_a_extract.txt` (redacted) | 567,780 | `bd34939e851dab3e458dc7ce842e6624ac8e4ddcdbbb11190ac01216b8fa1709` |
| `D:\Temp\opencode\session_b_extract.txt` | 85,868 | `3b8509c726b1853ba21d5137d1bd8f0502885c70836aba4921adc6e23001ae32` |

Note on the Gitleaks hashes: `d29144…` is the **release archive** checksum from the published `checksums.txt`. The extracted `gitleaks.exe` has its own hash (`17157e2e…`). The archive checksum is the verification link; the executable is not Authenticode-signed.

---

## 4. Repository evidence locations

| Evidence | Location |
|---|---|
| Supabase migration status | `docs/production-readiness/SUPABASE_MIGRATION_STATUS_2026-12-10.md` |
| TLS/DB contract tests | `scripts/db-connection-contract.test.ts` |
| Seed + live assertions | `scripts/seed-supabase.ts` |
| Persistence harness | `scripts/verify-db-persistence.mjs` |
| SEC-1 tests | `server/content-routes-auth.test.ts` |
| SEC-1 implementation | `server/content-routes.ts`, `server/create-public-content-app.ts` |
| Zod 4 fix | `server/quranenc-translations.ts` |
| Neon → Supabase driver | `server/db.ts`, `drizzle.config.ts`, `scripts/migrate.mjs` |
| Workflow secret remediation | `.github/workflows/quality.yml`, `.github/workflows/visual-golden-verify.yml` |
| Protected artifact hashes | `D:\Temp\opencode\inventory\*.csv` |
| Historical blocked persistence run | `artifacts/db-persistence/report.json` (2026-12-06, old variable names) |

---

## 5. What is not proven

- Active Vercel deployment SHA.
- Vercel Production environment values.
- Runtime persistence across restart.
- Neon → Supabase historical user-data migration.
- Production deployment of any Supabase code.
- SSL/TLS of the **deployed** application (only the direct DB probe was tested).
- Gitleaks coverage of non-Git copies (external notes, OpenCode DB, local extracts).

These are explicitly **BLOCKED** or **UNVERIFIED**, not PASS.

---

## 6. Bottom line

The isolated worktree is technically healthy: type-check, 1,103 tests, build, dependency audit, TLS contract, database migrations, and seed counts all pass. The remaining gaps are not code-quality gaps; they are integration and authorization gaps:

1. **SEC-1 is not committed or deployed** — Production remains open by inspection.
2. **The Supabase cutover is not deployed** — Production still runs the Neon/Zod 3 baseline.
3. **Production main API is down** — `503 RUNTIME_CONFIG_MISSING`.
4. **RLS is enabled but not reproducible** — no RLS/policy SQL in migrations.
5. **Persistence and Vercel metadata are blocked** — owner approval / access required.
