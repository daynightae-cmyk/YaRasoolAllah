# Production DB persistence — enablement runbook

Status: **BLOCKED — NO AUTHORIZED PROJECT-SPECIFIC PRODUCTION CONNECTION
AVAILABLE.** This is not a defect and not faked: there is no `DATABASE_URL` /
`JWT_SECRET` in any authorized channel (no `.env`, no process env, no local
Postgres, no Docker), so durable persistence cannot be exercised here. Production
**keeps failing closed**. This runbook makes enablement a one-command path the
moment the owner supplies the connection; it changes nothing by itself.

## 1. Verified current behaviour (evidence)

| Fact | Command | Result |
| --- | --- | --- |
| Production fails closed without config | `NODE_ENV=production node dist/index.js` | **exit 1**, `Error: DATABASE_URL is required in production. Ephemeral persistence is allowed only for an explicit CI smoke run.` |
| Migrator refuses without config | `node scripts/migrate.mjs --status` | **exit 2**, `migrate: DATABASE_URL is not set. Set it to your Postgres connection string (Neon/Supabase/etc.)…` |
| Serverless entry returns secret-free 503 | `server/vercel-main-api.test.ts` | `503 RUNTIME_CONFIG_MISSING` |
| Persistence verifier, no config | `node scripts/verify-db-persistence.mjs` | **exit 0**, `BLOCKED`, `artifacts/db-persistence/report.json` |

## 2. What the owner supplies

Set these as **environment variables on the host** (preferred). Do not paste them
into chat and do not commit them.

| Variable | Requirement |
| --- | --- |
| `DATABASE_URL` | Postgres connection string (Neon / Supabase / RDS / self-hosted), e.g. `postgres://user:pass@host/db?sslmode=require` |
| `JWT_SECRET` | **≥ 32 characters**; must not be one of the forbidden fallbacks (`secret`, `changeme`, `ya-rasool-allah-secret-key`) — see `server/env.ts` |
| `SESSION_SECRET` | optional, for session signing |

The app reads `process.env` directly (`server/env.ts`); there is no dotenv load in
the server, so real environment variables are the intended channel.

### 2.1 Security finding — bare `.env` is not gitignored

`.gitignore` currently ignores `.env.*` and keeps `!.env.example`, but **not a
bare `.env`** (`git check-ignore .env` → not ignored). Until that is fixed, do
**not** put secrets in a bare `.env` inside the repo: use host env vars. (Child
task: add `.env` to `.gitignore`.) Secrets are never read from GitHub via `gh`
and never committed.

## 3. Enable (once the connection exists)

```bash
# 1. schema — apply migrations to the target database
npm run db:migrate
npm run db:migrate:status

# 2. run production (now boots instead of failing closed)
npm run start           # NODE_ENV=production node dist/index.js

# 3. prove persistence survives a restart
node scripts/verify-db-persistence.mjs   # -> "verify:db-persistence" alias
```

`verify-db-persistence.mjs` starts the production server with the env, checks
`/api/health` reports `persistence: "postgres"`, registers a reader via
`POST /api/register`, **restarts** the server, and asserts `GET /api/auth/me`
still resolves that reader. A pass is the only thing that upgrades this from
BLOCKED; the harness prints `BLOCKED` and exits 0 when no config is present, so
it never fabricates success.

## 4. Acceptance

Persistence is **PRODUCTION_VERIFIED** only when, with a real `DATABASE_URL`:

- `npm run db:migrate:status` reports up-to-date;
- `GET /api/health` → `persistence: "postgres"`;
- `node scripts/verify-db-persistence.mjs` → `PASS` with a reader that survives a
  restart (`artifacts/db-persistence/report.json` `status: "pass"`).

## 5. Status

| Item | Status |
| --- | --- |
| Fail-closed behaviour | VERIFIED (exit 1 throw · migrate exit 2 · 503) |
| Enablement path (env → migrate → start → verify) | DOCUMENTED, harness added |
| Durable persistence | **BLOCKED — no authorized connection** |
| `.env` gitignore gap | KNOWN — child task |
