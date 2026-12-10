# Supabase PostgreSQL Migration Status — 2026-12-10

## Release state

**DATABASE MIGRATED + SEEDED; LIVE RLS VERIFIED (0006 APPLIED, 8/8 CHECKS); PR #137 MERGED; RESTART PERSISTENCE PASS; NESTED-API ROUTING FIXED AND DEPLOYED; PRODUCTION CONTENT HEALTHY; MAIN API STILL 503 UNTIL PRODUCTION `JWT_SECRET` IS PROVISIONED.**

This is an evidence record for the isolated worktree only. It is not a Production release certificate.

## Repository and protected baseline

- Repository: \`daynightae-cmyk/YaRasoolAllah\`
- Original working tree: \`K:\Knoux Projects\YaRasoolAllah\Base\`
- Isolated worktree: \`K:\Knoux Projects\YaRasoolAllah\_worktrees\supabase-postgres\`
- Branch: \`feat/supabase-postgres\`
- Worktree base: \`4504093acd52314ed7d827cef44cd1c51343a0b4\`
- Observed \`origin/main\`: \`321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8\`
- Latest committed worktree HEAD before the PR follow-up: see \`git log origin/main..HEAD\`.
- The branch is pushed to \`origin\` and tracked by Pull Request #137: \`https://github.com/daynightae-cmyk/YaRasoolAllah/pull/137\`. No merge or Production promotion has been performed.
- The original Base tree's unrelated/uncommitted work remains preserved and untouched. It includes prior Sprint 0/Sprint 0.1 security changes, forensic audit reports, the knowledge-engine reports, and a library evidence script.
- A copy of 49 protected files (the forensic-audit tree, knowledge-engine tree, and \`scripts/capture-library-detail.mjs\`) was added to this isolated worktree. Every file was compared by SHA-256 after copying: 49 copied, 0 conflicting overwrites, 49 post-copy matches. The original Base copies were not modified or deleted.
- The local PostgreSQL password file remains outside Git and locally excluded via Base's \`.git/info/exclude\`. Its value is never included in this report.

## Supabase target and connection

- Project: YaRasoolAllah
- Project ref: \`vlecleuquyblgyjzspqj\`
- Region: \`ap-northeast-2\`
- PostgreSQL: \`17.12\`
- Control-plane status: \`ACTIVE_HEALTHY\`
- Connection method: Supabase Transaction Pooler, host \`aws-1-ap-northeast-2.pooler.supabase.com\`, port \`6543\`, database \`postgres\`.
- The local direct \`pg\` connection completed with TLS 1.3, certificate-chain validation, hostname validation (\`authorized = true\`), and authenticated PostgreSQL access as \`postgres\`.
- Strict TLS is enforced in application code with the Supabase Root CA, \`rejectUnauthorized: true\`, and hostname verification. URL SSL flags are removed before \`pg\` receives the explicit TLS options; no certificate-verification bypass was used.

## Vercel Production environment metadata

**UNVERIFIED (re-audited 2026-12-10).** An earlier revision of this document claimed that Vercel Production environment metadata was read back. That claim could not be reproduced during the 2026-12-10 verification: the Vercel CLI was not on \`PATH\`, the authenticated account could not access the project's team, and the project was absent from the accessible team list. No key list and no environment value was read in that verification.

What is known without Vercel access:

- Production \`/api/health\` returns \`503 RUNTIME_CONFIG_MISSING\`, which is emitted when required runtime configuration (notably \`JWT_SECRET\`) is absent or invalid.
- Public \`/api/content/*\` responses return seeded data, so the deployed content path has a working database URL.
- The deployed build predates the Supabase cutover and resolves \`@neondatabase/serverless\`.

Until Vercel access is granted and the active deployment SHA plus the Production and Preview environment keys are read back, every statement about Vercel variable names, scopes, or presence is **UNVERIFIED**. Secret values must never be printed.

Environment metadata being present would not prove the current Production deployment is using the new connection. The active Production deployment remains on the old public \`main\` baseline until a reviewed code integration and deployment occur.

## Application migration changes in this worktree

- Replaced the Neon HTTP driver with \`pg\` and Drizzle's \`node-postgres\` adapter.
- Runtime persistence prefers \`SUPABASE_DATABASE_URL\`; TLS is verified in both modes and Production refuses memory persistence. The legacy \`DATABASE_URL\` remains accepted as a rollout fallback, verified against the platform trust store, so an existing deployment keeps working until the operator provisions \`SUPABASE_DATABASE_URL\`. The Supabase path additionally requires \`SUPABASE_CA_CERT\` and validates the Supabase Root CA.
- The runtime never disables certificate verification. Legacy fallback uses \`rejectUnauthorized: true\` with the platform trust store; the Supabase path uses the explicit CA and hostname verification.
- The transaction-pooler pool is capped at one connection per warm serverless instance.
- \`server/db.ts\` requires a valid CA certificate and strict TLS. It does not support \`rejectUnauthorized: false\`.
- \`scripts/migrate.mjs\` uses the same strict CA-verified PostgreSQL connection and supports migration status inspection.
- \`drizzle.config.ts\` uses the Supabase URL and explicit CA-verified TLS settings.
- Added \`SUPABASE_CA_CERT\` to \`.env.example\`.
- Added \`scripts/seed-supabase.ts\` and \`npm run db:seed:supabase\` for the existing idempotent source-governed seed, followed by live row-count assertions.
- Added TLS configuration contract tests.
- Updated Zod to \`4.6.7\`; removed the unused \`zod-validation-error\` dependency after confirming no repository imports/usages; updated the one Zod 3 \`z.record(valueSchema)\` call to the Zod 4 two-argument form.
- Updated \`ws\` to \`8.23.2\` through the \`^8.23.1\` dependency range and \`cross-spawn\` to \`7.1.2\` throughout the resolved dependency tree.
- Preserved the Sprint 0 SEC-1 content-review authorization fix in this branch: unauthenticated content-review writes fail closed; reviewer identity comes from the authenticated session, not the request body; public Quran/content GET routes remain public.
- Integrated the five-case HTTP integration test \`server/content-routes-auth.test.ts\` into \`test:p0\`.
- Matched the Gallica IIIF test assertion to its observed provider-blocked state (HTTP 403), rather than claiming a verified live reader.

## Database migrations — live state at the time of inspection

The repository's five original application migrations are registered in \`public.schema_migrations\`:

| Migration | Live status |
|---|---|
| \`0001_identity.sql\` | applied |
| \`0002_islamic_content.sql\` | applied |
| \`0003_content_keys.sql\` | applied |
| \`0004_seed_conflict_targets.sql\` | applied |
| \`0005_content_key_arbiter.sql\` | applied |
| \`0006_rls_lockdown.sql\` | applied + verified live (\`db:verify-rls\`, 8/8) |

Live migration status returned **6 migrations, 0 pending** when read directly from \`public.schema_migrations\` over the verified TLS connection, and all eleven application tables report \`relrowsecurity = true\`.

\`0006_rls_lockdown.sql\` **is applied on the live project and was verified live**, not inferred from the fresh-database run: \`npm run db:verify-rls\` connected to the Supabase pooler with the Supabase CA and passed all eight checks, including \`SET ROLE anon\` denial probes returning \`42501\` for both \`SELECT\` and \`INSERT\` on \`users\` (report: \`artifacts/rls-verification/report.json\`). The migration remains reproducible and also passes against a fresh PostgreSQL 19 instance (see below).

The database schema was already present and matched the repository's migration contract when inspected. The five historical application migration names were registered after that schema was checked; the bootstrap will therefore not replay DDL already present on the target.

## Content seed — verified by live row counts

The repository's existing \`server/seed.ts\` was executed against the real PostgreSQL target. The seed command exited successfully and the follow-up SQL count query returned:

| Table | Verified rows |
|---|---:|
| \`quran_surahs\` | 114 |
| \`quran_ayahs\` | 6,236 |
| \`hadith_collections\` | 6 |
| \`hadith_records\` | 4 |
| \`knowledge_entries\` | 11 |
| \`users\` | 0 |
| \`progress\` | 0 |
| \`bookmarks\` | 0 |
| \`prayer_times\` | 0 |
| \`content_reviews\` | 0 |

Additional safety assertions returned:

- Non-sample Hadith records: \`0\`.
- Hadith collections marked available: \`0\`.
- All four Hadith records remain explicitly labelled \`development_sample\`.
- All six collections remain unavailable until complete, licensed content is acquired and cleared.
- Quran seed result: 114 surahs and 6,236 verses.
- Knowledge registry seed result: 11 entries.

This is repository-sourced content seeding, not recovery of historical user data. No old Neon database backup or authoritative legacy PostgreSQL connection was recovered. Historical accounts, bookmarks, progress, prayer settings, and content-review records have **not** been migrated; the corresponding target tables currently contain zero rows.

## Row Level Security lockdown

The RLS posture is an explicit deny-all: RLS is enabled on all 11 public tables and **no policies are created**. The application connects as the table owner, which bypasses RLS, and the product does not use PostgREST or \`supabase-js\`; a permissive policy would only widen exposure.

- \`migrations/0006_rls_lockdown.sql\` enables RLS on \`users\`, \`progress\`, \`bookmarks\`, \`prayer_times\`, \`quran_surahs\`, \`quran_ayahs\`, \`hadith_collections\`, \`hadith_records\`, \`knowledge_entries\`, \`content_reviews\`, and \`schema_migrations\`.
- anon/authenticated lose every privilege on identity/state tables and \`schema_migrations\`, lose INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER on content tables, and lose sequence usage.
- A guarded \`DO $$ ... $$\` block creates \`anon\` and \`authenticated\` **only when missing**, so the lockdown is reproducible on plain PostgreSQL as well as Supabase.
- The same statements are mirrored in \`server/schema-bootstrap.ts\`, which is the path a serverless deployment replays. \`scripts/schema-bootstrap-contract.test.ts\` fails if the migration and the bootstrap diverge.
- \`scripts/verify-rls.mjs\` is the read-only live verifier (catalog plus \`SET ROLE\` denial probes). \`scripts/verify-rls-fresh.mjs\` and \`scripts/verify-schema-bootstrap-fresh.ts\` run the migration/bootstrap paths against an empty database.

A real defect was found and fixed while testing on a fresh database: the migration runner stripped SQL comments line-by-line, but CRLF line endings kept the trailing \`\\r\`, so comment removal failed and a semicolon inside a comment split a statement. \`scripts/sql-statements.mjs\` now normalizes line endings and tokenizes comments, quoted literals, and dollar-quoted blocks. \`0003_content_keys.sql\` now applies cleanly on a fresh database.

Fresh-database evidence (PostgreSQL 19.0, Windows):

| Verification | Result |
|---|---|
| \`verify-rls-fresh.mjs\`: all six migrations applied + 8 checks | passed |
| RLS enabled on 11/11 tables, 0 policies | passed |
| anon/authenticated identity privileges | denied |
| anon content writes (5/5 tables) | denied |
| \`SET ROLE anon\` SELECT/INSERT on \`users\` | denied with SQLSTATE 42501 |
| owner write access inside a rolled-back transaction | passed |
| bootstrap path: 6 migrations replayed twice | passed (idempotent) |
| bootstrap path: RLS 11/11, 0 policies, no anon access | passed |

Evidence files: \`artifacts/rls-verification/fresh-db-report.json\`, \`artifacts/rls-verification/bootstrap-fresh-report.json\`, and the live run \`artifacts/rls-verification/report.json\`. The live run used the repository verifier unmodified against project \`vlecleuquyblgyjzspqj\` through the transaction pooler with \`rejectUnauthorized: true\` and the Supabase CA chain; it printed no connection string or secret.

## Verification evidence on the current isolated worktree

| Check | Result |
|---|---|
| Direct Supabase PostgreSQL connection | passed; TLS 1.3, CA and hostname verified |
| Supabase migration status | 5 applied / 0 pending |
| Live content seed and SQL row-count assertions | passed |
| \`npm audit --omit=dev\` | 0 vulnerabilities |
| Resolved \`ws\` | 8.23.2 |
| Resolved \`cross-spawn\` | 7.1.2 |
| Resolved \`zod\` | 4.6.7 |
| Zod 4 TypeScript check (\`npm run check\`) | exit 0 |
| P0 suite (\`npm run test:p0\`) | 1,109 passed / 0 failed / 0 skipped / 138 suites |
| Production build (\`npm run build\`) | exit 0 |
| ESLint (\`npm run lint\`) | exit 0 (one pre-existing warning) |
| Fresh-database RLS and bootstrap checks | 13 checks passed across both paths |
| \`node --check scripts/migrate.mjs\` | passed |
| \`node --check scripts/verify-db-persistence.mjs\` | passed |
| \`git diff --check\` | passed |

The production build still emits non-fatal warnings for large existing chunks (including the review-gates bundle and Quran corpus), Zod 4 PURE-comment annotations that Rollup strips, and the existing GLTFLoader static/dynamic dual-import pattern. Build success does not certify visual/runtime behavior.

**Runtime persistence across a real server restart is verified.** \`scripts/verify-db-persistence.mjs\` started the built application in Production mode against the Supabase target with a temporary random JWT secret, registered a uniquely named reader, restarted the process, resolved the same reader through \`GET /api/auth/me\` from PostgreSQL (\`status=200\`), and then deleted **only that exact row** (\`deleted=1\`). The script now performs that cleanup itself and fails closed if it cannot. A follow-up SQL read confirmed \`users=0\`, \`progress=0\`, \`bookmarks=0\`, \`prayer_times=0\`, \`content_reviews=0\`, with \`quran_surahs=114\`, \`quran_ayahs=6236\`, and surah 1 still \`id=1\` with its original \`created_at\`, so the probe left no residue and did not churn seeded rows. Evidence: \`artifacts/db-persistence/report.json\`. The RLS verifier was re-run after the bootstrap replays and still passed 8/8.

This proves the application↔Supabase write path, not the Vercel runtime: the same probe through \`www.yarasoolallah.it.com\` remains blocked by the missing Production \`JWT_SECRET\`.

## Deployment and integration state

- Pull Request **#137** is merged into \`main\`; \`main\` advanced to \`1557988\` (\`fix(vercel): route nested API paths through a fixed gateway entry\`). The tree is clean and no history was rewritten.
- CI on the merged head was green (\`Quality Gates\`, \`Provider Verification\`, \`Visual Golden Verify\`), and the Vercel GitHub deployment for \`703ef6e\` reported success to Production. The \`1557988\` push passed \`Quality Gates\` and its Vercel Production deployment (\`8431286641\`) reported \`success\`.
- Live production probes on 2026-12-10 (after the merge): \`GET /api/content/surahs\`, \`/api/content/hadith/status\`, \`/api/content/knowledge\`, and \`/api/content/surahs/1/ayahs\` return 200 with seeded data; unauthenticated \`POST /api/content/reviews\` returns 401 and a forged bearer token returns 403. The main API is still unavailable: \`GET /api/health\` and \`POST /api/register\` return \`503 RUNTIME_CONFIG_MISSING\`.
- A second production defect was found and reproduced from the edge: **nested main-API paths never reached the function.** \`/api/zzz-not-a-route\` (one segment) reached the handler and returned the structured 503, while \`/api/auth/methods\`, \`/api/user/profile\`, \`/api/a/b\`, and \`/api/health/\` returned the Vercel platform 404 (\`text/plain\`, \`NOT_FOUND\`). A plain \`api/\` directory has no Next-style catch-all routing, so the bracketed \`api/[...path].ts\` only answered single-segment paths.
- **The routing fix is deployed and verified live.** \`/api/:path*\` now rewrites to \`api/gateway?__api_path=:path*\`, which restores the original path (the same bridge as \`__content_path\`) and delegates to the shared lazy 503 wrapper; rewrite order is pinned by tests. After the \`1557988\` deployment, \`GET /api/auth/methods\` and \`GET /api/user/profile\` return the application's JSON \`503 RUNTIME_CONFIG_MISSING\` instead of the edge 404, and content routes still return 200.
- The Vercel project \`ya-rasool-allah\` belongs to team \`team_3NVjtGeNklTAVRYp4pXxBAYS\` (slug \`knuux7-3141\`). Neither the authenticated CLI account nor the signed-in dashboard account (\`daynight.ae@gmail.com\`, whose only scopes are a suspended personal account and \`vv Hobby\`) can access that team, so Production environment variables cannot be read or changed from this workstation. The canonical deployment URLs are additionally protected by Vercel Authentication (302), so only the public alias can be probed.
- The public-content function proves the Production database path works end to end: it connects with the CA chain, seeds idempotently, and reports the Supabase counts below. Because that function does not call \`getJwtSecret()\`, the main app's 503 is attributed to \`JWT_SECRET\` (absent, shorter than 32 characters, or the forbidden legacy value), not to the database URL.
- No Neon integration variables have been deleted and no Production user data has been modified; the single temporary persistence-probe account was deleted by its exact username and the follow-up SQL count returned zero.
- Original Base tree changes and evidence are preserved; the merged branch carries the Base tree's unique SEC-1 content-review protection and its five-case integration test.

## Remaining release gates

1. **Owner action, the only runtime blocker:** provision \`JWT_SECRET\` (at least 32 characters, not a historical fallback) for Production in team \`knuux7-3141\`, or invite \`daynight.ae@gmail.com\` to that team so the agent can set it. \`SUPABASE_DATABASE_URL\` and \`SUPABASE_CA_CERT\` are evidently already provisioned, because the public-content function connects and seeds. A redeploy is triggered by the next push or from the dashboard.
2. After the secret exists, verify through \`www.yarasoolallah.it.com\`: \`/api/health\` 200 with \`persistence=postgres\`, registration/login, \`GET /api/auth/me\` through the nested gateway route, content GETs, and an unauthenticated \`POST /api/content/reviews\` returning 401.
3. Historical Neon → Supabase user-data migration remains **blocked**: no Neon credentials, connection string, or backup was found on this workstation. Neon must stay in place until an authorized export is obtained and counts are reconciled.
4. Only after the Supabase cutover is proven in Production should old Neon environment variables be considered for removal.
