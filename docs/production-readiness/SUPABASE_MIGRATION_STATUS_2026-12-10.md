# Supabase PostgreSQL Migration Status — 2026-12-10

## State

**PARTIAL — application driver migration implemented and locally verified; live database connection and Production cutover remain blocked on the Supabase database password.**

This record is for the isolated worktree only. It is not a production release certificate.

## Protected baseline

- Repository: daynightae-cmyk/YaRasoolAllah
- Worktree: K:\Knoux Projects\YaRasoolAllah\_worktrees\supabase-postgres
- Branch: feat/supabase-postgres
- Base commit: 4504093acd52314ed7d827cef44cd1c51343a0b4
- origin/main observed at inspection: 321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8
- The original Base working tree's pre-existing tracked and untracked changes were left untouched. They include separate content-route authentication changes and audit/recovery artifacts. This branch does not silently absorb or replace that work.

## Supabase project

- Project: YaRasoolAllah
- Ref: vlecleuquyblgyjzspqj
- Region: ap-northeast-2
- PostgreSQL: 17.12
- Control-plane status: ACTIVE_HEALTHY
- Ten expected application tables exist in public: users, progress, bookmarks, prayer_times, quran_surahs, quran_ayahs, hadith_collections, hadith_records, knowledge_entries, content_reviews.
- Those ten application tables were observed with zero rows.
- Supabase migration history includes application migrations 0001_identity through 0005_content_key_arbiter, plus security and duplicate-index cleanup entries.

## Credential/source investigation

- Vercel Production has SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_PROJECT_REF, and an existing sensitive JWT_SECRET.
- Vercel does not have SUPABASE_DATABASE_URL.
- Legacy Neon environment entries are integration-store secrets that were not readable as connection strings through the authorized Vercel API.
- The currently connected Neon project discovered through the available connector is a newly created empty project with no public application tables; it is not proven to be the former live data source.
- The local repository .env, process/user/machine environment, and scanned repository text/config files contain no usable DATABASE_URL, POSTGRES_URL, or SUPABASE_DATABASE_URL.
- No old PostgreSQL connection string or legacy database backup was recovered from the authorized sources checked.
- The Supabase dashboard does not reveal an existing database password after project creation. The available Supabase SQL tool denied the attempted password reset statement. No password was changed, and no SUPABASE_DATABASE_URL secret was added to Vercel.

## Code changes in this worktree

- Replaced the Neon HTTP driver with pg + Drizzle's node-postgres adapter.
- Runtime and migration configuration now use SUPABASE_DATABASE_URL.
- Vercel/serverless runtime pool is capped at one connection per warm instance and expects SSL in the URI.
- Reworked runtime schema bootstrap to use a pg client with one transaction per idempotent migration and rollback on failure.
- Reworked scripts/migrate.mjs to use pg, report migration status, and never print connection credentials.
- Updated the example environment file, persistence checks, relevant tests, and the content-management copy.
- Matched the one stale IIIF assertion in this branch to the already-existing Base working-tree correction (provider_blocked, upstream 403). The original Base file was not modified.

## Content seeding contract

server/seed.ts is the existing bundled source for application-managed content. On a successful database boot, it seeds:
- 114 Quran surahs and 6,236 Uthmani verses from the bundled, checksum-governed Tanzil corpus.
- Six Hadith collection registry entries and explicitly labelled development samples; it does not claim a full licensed Hadith corpus.
- The existing source-attributed Islamic knowledge registry.

This seed is idempotent. It does not recover or migrate historical user accounts, bookmarks, progress, or prior production records from an unavailable legacy database.

## Verification on the isolated branch

- npm run check: exit 0.
- npm run test:p0: 1,098 tests, 1,098 passed, 0 failed, 138 suites.
- npx tsx --test scripts/schema-bootstrap-contract.test.ts scripts/env-gitignore.test.ts: 9 passed, 0 failed. The separate server/content-routes-auth.test.ts file and its auth changes remain only in the original Base tree and were not part of this branch test run.
- npm run build: exit 0. Vite transformed 2,502 modules; esbuild emitted dist/index.js.
- git diff --check: exit 0. Only Git's LF-to-CRLF notices appeared.
- Build warnings remain for large generated chunks (including the review-gates chunk) and a Three.js module imported both dynamically and statically. These are not hidden by the successful build.

## Remaining blockers / release gates

1. Reset the Supabase database password through the official Supabase Dashboard.
2. Put the exact Transaction Pooler connection URI copied from that project's Connect dialog into Vercel as a sensitive Production-only SUPABASE_DATABASE_URL value. Do not paste the password into chat or commit it.
3. Verify a real TCP/TLS PostgreSQL connection from the deployed runtime, not merely a control-plane SQL query.
4. Run scripts/verify-db-persistence.mjs against the configured runtime and prove an account survives a process restart.
5. Verify production /api/health, auth routes, content API seeding, and row counts. Do not remove old Neon variables until the Supabase cutover is proven.
6. Review and integrate the separate, preserved Base security/auth changes before any deployment. This isolated branch is based on the committed baseline and is not a production-ready replacement for the dirty Base tree.
7. No push, PR, Production deployment, password rotation, or new schema migration was performed by this worktree.

## Next safe action

After the database password is reset in Supabase, add the exact Transaction Pooler URI to Vercel Production as SUPABASE_DATABASE_URL. Then the application connection can be verified and the cutover sequence can continue without exposing the credential in chat.

## Follow-up verification — 2026-12-10

- Vercel project ya-rasool-allah now has SUPABASE_DATABASE_URL stored as a sensitive Production-only environment variable. Vercel metadata read-back confirmed key ID FsfaWuW0IW5bysGa, type sensitive, target production. The value was not read back or logged.
- The value was assembled from the local password file and the exact Transaction Pooler host/port/username shown in Supabase Connect. Reserved characters were URL-encoded.
- TCP reachability from the workstation to aws-1-ap-northeast-2.pooler.supabase.com:6543 passed.
- A real pg TLS handshake from the workstation failed with SELF_SIGNED_CERT_IN_CHAIN, including when Node was started with --use-system-ca. This occurs before database authentication; password correctness is therefore not yet proven.
- No insecure TLS bypass was used. No database queries were completed through this local pg connection, no seed was run, and no application deployment was triggered.
- The local password file was not tracked. Because it was not ignored initially, its exact path was added to the original Base repository's local .git/info/exclude. The file was kept in place and is now absent from git status.
- Next gate: obtain the Supabase production root CA certificate from Database Settings → SSL Configuration, configure strict certificate verification (verify-full with that CA), then repeat the pg connection test. Only after that should the production app code be deployed and the account-persistence restart test be run.
