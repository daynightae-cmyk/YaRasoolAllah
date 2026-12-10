# Supabase PostgreSQL Migration Status — 2026-12-10

## Release state

**DATABASE MIGRATED + SEEDED; APPLICATION RESTART-PERSISTENCE VERIFICATION PENDING; NOT DEPLOYED.**

This is an evidence record for the isolated worktree only. It is not a Production release certificate.

## Repository and protected baseline

- Repository: \`daynightae-cmyk/YaRasoolAllah\`
- Original working tree: \`K:\Knoux Projects\YaRasoolAllah\Base\`
- Isolated worktree: \`K:\Knoux Projects\YaRasoolAllah\_worktrees\supabase-postgres\`
- Branch: \`feat/supabase-postgres\`
- Worktree base: \`4504093acd52314ed7d827cef44cd1c51343a0b4\`
- Observed \`origin/main\`: \`321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8\`
- Latest committed worktree HEAD before this uncommitted follow-up: \`c14cdc6126cbfd8234bfc31e890b1030b23f9f52\`
- The branch contains five commits ahead of the currently observed \`origin/main\` ancestry. No push, PR, merge, or deployment has been performed.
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

## Database migrations — verified against the live Supabase project

The repository's five application migrations are registered in \`public.schema_migrations\`:

| Migration | Live status |
|---|---|
| \`0001_identity.sql\` | applied |
| \`0002_islamic_content.sql\` | applied |
| \`0003_content_keys.sql\` | applied |
| \`0004_seed_conflict_targets.sql\` | applied |
| \`0005_content_key_arbiter.sql\` | applied |

Live migration status returned **5 migrations, 0 pending**.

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
| P0 suite (\`npm run test:p0\`) | 1,103 passed / 0 failed / 0 skipped / 138 suites |
| Production build (\`npm run build\`) | exit 0 |
| \`node --check scripts/migrate.mjs\` | passed |
| \`node --check scripts/verify-db-persistence.mjs\` | passed |
| \`git diff --check\` | passed |

The production build still emits non-fatal warnings for large existing chunks (including the review-gates bundle and Quran corpus), Zod 4 PURE-comment annotations that Rollup strips, and the existing GLTFLoader static/dynamic dual-import pattern. Build success does not certify visual/runtime behavior.

**Runtime persistence across a real server restart is still pending the approved \`scripts/verify-db-persistence.mjs\` run.** That verification starts the built application in Production mode with a temporary random JWT secret, registers a uniquely named temporary user, restarts the application, checks that \`/api/auth/me\` still resolves that user from PostgreSQL, and then deletes only that exact temporary test user. Do not record PASS until the process output and cleanup result have been read.

## Deployment and integration state

- No Git push.
- No Pull Request created.
- No merge into \`main\`.
- No Vercel Production deployment triggered.
- No production application runtime verification.
- No deletion of Neon integration variables.
- Original Base tree changes and evidence are still preserved.
- The new feature branch includes the Base tree's unique SEC-1 content-review protection and five-case integration test, but still needs an ancestry-aware integration review because it is based on local \`main\` ancestry that is three commits ahead of public \`origin/main\`.
- The production site therefore remains on its existing deployment until code is safely integrated, CI is run on the final PR/commit, and Vercel deployment is deliberately verified.

## Remaining release gates

1. Read the result of the approved live account-persistence/restart verification and confirm its uniquely named temporary user was deleted.
2. Reconcile the feature branch's five-commit ancestry with GitHub without losing the three local commits absent from \`origin/main\`.
3. Preserve and include the remaining unique Base Sprint 0/Sprint 0.1 work; do not replace or reset the original Base tree.
4. Review the final combined diff, then run the required CI checks on the exact commit intended for the PR.
5. Open a reviewable PR; do not merge or deploy until the final ancestry, code review, CI, and owner approval are satisfied.
6. After a reviewed deployment, verify Production \`/api/health\`, real authentication, content GET endpoints, seeding/row counts, and durable account persistence in deployed runtime.
7. Only after the Supabase cutover is proven in Production should old Neon environment variables be considered for removal.
