# Supabase PostgreSQL Cutover Verification

**Date:** 2026-12-10
**Scope:** Live Supabase project + isolated worktree `feat/supabase-postgres`
**Production deployment:** not performed; this report does not certify a release.

---

## 1. Target identity

| Item | Verified value |
|---|---|
| Project | YaRasoolAllah |
| Project ref | `vlecleuquyblgyjzspqj` |
| Region | `ap-northeast-2` (Seoul) |
| PostgreSQL | `17.12` (aarch64-unknown-linux-gnu) |
| Database | `postgres` |
| Connection | Supabase Transaction Pooler |
| Host | `aws-1-ap-northeast-2.pooler.supabase.com` |
| Port | `6543` |
| Server time (probe) | `2026-12-10T01:15:11.242Z` |
| Server timezone | `UTC` |

The password was read from the local excluded file only; it is not stored in the repository and is not reproduced in this report.

---

## 2. TLS verification (client-side, not inferred)

The probe used `pg` with `ssl: { ca, rejectUnauthorized: true }`. It read the properties of the actual connected socket, not a configuration guess.

| Check | Evidence | Status |
|---|---|---|
| Socket encrypted | `client.connection.stream.encrypted === true` | PASS |
| Protocol | `TLSv1.3` | PASS |
| Cipher | `TLS_AES_256_GCM_SHA384` | PASS |
| Peer certificate CN | `*.pooler.supabase.com` | PASS |
| Peer certificate issuer | `Supabase Intermediate 2021 CA` | PASS |
| Peer certificate validity | `Mar 11 15:56:33 2030 GMT` | PASS |
| CA verification | `rejectUnauthorized: true`, Supabase Root CA 2021 | PASS |
| Authenticated role | `postgres` | PASS |
| Superuser | `false` | INFO |

The repository has a dedicated TLS contract test (`scripts/db-connection-contract.test.ts`) that rejects:
- a missing CA,
- a malformed/non-CA PEM,
- a URL containing `sslmode`, `sslrootcert`, `sslcert`, `sslkey`, or `sslpassword`,
- any attempt to disable certificate verification.

`server/db.ts` parses the URL, strips SSL query flags, validates the CA with `X509Certificate`, and passes explicit `ssl` options. `drizzle.config.ts` and `scripts/migrate.mjs` use the same contract.

---

## 3. Migrations

`public.schema_migrations` contains exactly 5 rows, all applied:

| Migration | Applied at (UTC) |
|---|---|
| `0001_identity.sql` | 2026-12-09T19:46:57.627Z |
| `0002_islamic_content.sql` | 2026-12-09T19:46:57.627Z |
| `0003_content_keys.sql` | 2026-12-09T19:46:57.627Z |
| `0004_seed_conflict_targets.sql` | 2026-12-09T19:46:57.627Z |
| `0005_content_key_arbiter.sql` | 2026-12-09T19:46:57.627Z |

**5 applied / 0 pending.** The identical timestamp indicates registration in a single batch after the schema was already present; it is not evidence of five sequential DDL executions.

Repository migration files match those names exactly (`migrations\0001_identity.sql` … `0005_content_key_arbiter.sql`).

---

## 4. Seed and data counts (live SQL, not a script claim)

| Table | Rows |
|---|---:|
| `users` | 0 |
| `progress` | 0 |
| `bookmarks` | 0 |
| `prayer_times` | 0 |
| `quran_surahs` | 114 |
| `quran_ayahs` | 6,236 |
| `hadith_collections` | 6 |
| `hadith_records` | 4 |
| `knowledge_entries` | 11 |
| `content_reviews` | 0 |

Safety assertions:

| Assertion | Value | Verdict |
|---|---:|---|
| Non-sample Hadith records | 0 | PASS |
| Available Hadith collections | 0 | PASS |
| All Hadith records labelled `development_sample` | yes (non-sample = 0) | PASS |
| Quran completeness | 114 surahs / 6,236 ayahs | PASS |

`scripts/seed-supabase.ts` is idempotent, calls `ensureDatabaseSchema()` + `seedDatabase(storage)`, then re-queries the live database and fails hard unless:
- surahs = 114 and ayahs = 6,236,
- hadith collections = 6 and records ≥ 1,
- knowledge entries ≥ 1,
- non-sample hadith records = 0,
- available collections = 0.

The live values match all assertions.

**Historical user data was not migrated.** The target user tables are empty. No old Neon backup or authoritative legacy connection was recovered in this work.

---

## 5. RLS, policies, and grants (live introspection)

All 11 tables in `public` were inspected through `pg_class`:

| Table | RLS enabled | FORCE RLS | Owner |
|---|---|---|---|
| `bookmarks` | true | false | `postgres` |
| `content_reviews` | true | false | `postgres` |
| `hadith_collections` | true | false | `postgres` |
| `hadith_records` | true | false | `postgres` |
| `knowledge_entries` | true | false | `postgres` |
| `prayer_times` | true | false | `postgres` |
| `progress` | true | false | `postgres` |
| `quran_ayahs` | true | false | `postgres` |
| `quran_surahs` | true | false | `postgres` |
| `schema_migrations` | true | false | `postgres` |
| `users` | true | false | `postgres` |

**`pg_policies` returned 0 rows for every schema.**

`information_schema.role_table_grants` shows `anon` and `authenticated` hold `DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE` on every public table. These are Supabase's default grants, not application-specific grants.

### Interpretation

- Because RLS is enabled and no policies exist, PostgREST requests under `anon` or `authenticated` are **deny-all**. This is fail-closed.
- The application connects as `postgres`, which owns every table. With `relforcerowsecurity = false`, the owner bypasses RLS. The successful live counts (114 surahs / 6,236 ayahs) while connected as `postgres` confirm this empirically.
- `schema_migrations` also has RLS enabled. This is unnecessary but harmless because only the owner accesses it.

### Reproducibility gap (important)

No repository file contains `ENABLE ROW LEVEL SECURITY`, `CREATE POLICY`, `GRANT`, or `REVOKE`. The live RLS state was applied outside the migration chain.

Consequence: a fresh environment provisioned only from `migrations\*.sql` would have **RLS disabled** while Supabase's default grants still give `anon`/`authenticated` full DML. Public PostgREST access would then be open.

Current production is safe because RLS is already enabled manually. This must be fixed by a reviewed migration (Sprint 1), not by weakening anything now.

---

## 6. Application cutover changes in the worktree

| File | Change |
|---|---|
| `server/db.ts` | Neon HTTP driver replaced with `pg.Pool`; strict CA TLS; URL SSL flags stripped; single pool per warm function |
| `drizzle.config.ts` | Supabase URL + explicit CA TLS |
| `scripts/migrate.mjs` | Strict CA-verified migration connection and status mode |
| `.env.example` | `SUPABASE_CA_CERT` added |
| `scripts/seed-supabase.ts` | Idempotent seed + live count assertions |
| `server/quranenc-translations.ts` | Zod 4 `z.record(keySchema, valueSchema)` |
| `server/content-routes.ts` / `create-public-content-app.ts` | SEC-1 fail-closed review writes |
| `server/env.ts` | `SUPABASE_DATABASE_URL` required in production; explicit CI smoke exception |
| `scripts/db-connection-contract.test.ts` | TLS contract tests |
| `server/content-routes-auth.test.ts` | 5 SEC-1 HTTP integration tests |

**Committed locally:** `034d00a` (base `pg` driver switch, still using `sslmode=require`), `c14cdc6` (docs/evidence). The strict CA verification in `server/db.ts` / `drizzle.config.ts` / `scripts/migrate.mjs`, the Zod 4 upgrade, SEC-1, the seed script, the TLS contract tests, and the workflow secret fix are **uncommitted working-tree changes**. Neither commit is pushed or deployed.

---

## 7. Cutover checklist

| Step | Status | Evidence |
|---|---|---|
| Supabase project healthy | PASS | PostgreSQL 17.12 reachable |
| DNS/TLS to pooler | PASS | TLS 1.3 + CA + hostname |
| Schema present | PASS | 5 migrations registered |
| Content seeded | PASS | Live counts match |
| RLS enabled on all tables | PASS (live) | `pg_class` 11/11 |
| RLS reproducible from repo | FAIL | No RLS SQL in migrations |
| App code uses `pg` + CA | IMPLEMENTED | `server/db.ts` |
| App code tested | PASS | tsc + 1103 tests + build |
| Secrets configured in Vercel | UNVERIFIED | Current CLI access blocked |
| Supabase code deployed | NOT STARTED | Production runs `321ff6f`-era code |
| Runtime health on Supabase | BLOCKED | Needs deployment |
| Persistence across restart | BLOCKED | Needs owner approval |
| Historical user data migrated | UNVERIFIED | Target tables empty |

---

## 8. Verdict

- **Database cutover:** PASS — the live Supabase PostgreSQL target is reachable over verified TLS, migrations are registered, and the seeded content matches the repository contract.
- **Application cutover:** NOT STARTED in Production. The code is committed locally and passes all gates, but it is 5 commits ahead of `origin/main` and has not been deployed.
- **Security posture:** fail-closed today (RLS on, zero policies), but **not reproducible from the repository**. This is the highest-priority Sprint 1 database finding.
- **Data migration:** UNVERIFIED. No evidence that any historical user, bookmark, progress, prayer, or review row was moved from Neon.
