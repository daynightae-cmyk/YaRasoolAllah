# Runtime Persistence Verification

**Date:** 2026-12-10
**Target:** Production Supabase PostgreSQL (`vlecleuquyblgyjzspqj`)
**Status:** **BLOCKED** — no write was performed.
**Claim `SUPABASE_RUNTIME_PERSISTENCE=PASS`:** **must not be made.**

---

## 1. What must be proven

A database connection being live is not the same as runtime persistence. The required proof is:

1. The production server starts with `SUPABASE_DATABASE_URL`, `SUPABASE_CA_CERT`, and `JWT_SECRET`.
2. A reader account is created through the real HTTP API.
3. The server process is stopped and restarted.
4. The same account can still authenticate and read its data after the restart.
5. The account row exists in `public.users` and is not held in memory.

Only that sequence proves the cutover replaced memory persistence with durable PostgreSQL persistence.

---

## 2. Harness reviewed

`scripts/verify-db-persistence.mjs` implements the sequence:

- refuses to run without `SUPABASE_DATABASE_URL` and `JWT_SECRET`;
- writes `artifacts/db-persistence/report.json`;
- starts `dist/index.js` with `NODE_ENV=production` on a dedicated port (`VERIFY_PORT`, default 3210);
- waits for `/api/health`;
- registers a reader, restarts the server, and asserts the same reader resolves;
- records only "present"/"absent" for secrets — never values.

The harness is fail-closed: absent configuration produces `status: "blocked"` and exit code 0. It never fabricates a pass.

Historical artifact: `artifacts/db-persistence/report.json` (2026-12-06) records a blocked run with the pre-cutover variable names (`DATABASE_URL/JWT_SECRET`). It is retained as history and was not overwritten.

---

## 3. Why it is blocked

Running the harness against the real target would **create a new user row in Production Supabase**, then restart a production-mode server. That is a production write and requires explicit owner approval.

| Precondition | State |
|---|---|
| Owner approval to create/delete a test account in Production | **NOT GRANTED** |
| Test account creation | **NOT PERFORMED** |
| Test account deletion plan | Defined but not executed |
| Production write of any kind | **NONE** |

The live database confirms the current state: `public.users = 0`, `public.progress = 0`, `public.bookmarks = 0`, `public.content_reviews = 0`. No test row exists.

---

## 4. What the current evidence does and does not prove

| Claim | Evidence | Verdict |
|---|---|---|
| Database is reachable over verified TLS | Client-side TLS 1.3 + CA + hostname | PASS |
| Schema exists | 5 registered migrations | PASS |
| Content is seeded | Live SQL counts (114 / 6,236 / 6 / 4 / 11) | PASS |
| Server can start against Supabase in production mode | Not executed with live credentials in a production-mode process | **UNVERIFIED** |
| Account survives a server restart | Not executed | **BLOCKED** |
| Memory persistence is no longer used in Production | Deployed code is still the Neon-era build; health returns 503 | **FAIL in Production / not testable until deployment** |

The public content endpoint returning 200 does **not** prove user persistence. It only proves that a public content path is readable.

---

## 5. Exact procedure once approved

```powershell
cd "K:\Knoux Projects\YaRasoolAllah\_worktrees\supabase-postgres"
$env:NODE_ENV = "production"
$env:SUPABASE_DATABASE_URL = "<from approved secret store>"
$env:SUPABASE_CA_CERT = Get-Content "$env:LOCALAPPDATA\KNOUX\YaRasoolAllah\certs\prod-ca-2021.crt" -Raw
$env:JWT_SECRET = "<approved test signing secret, >=32 chars>"
node scripts/verify-db-persistence.mjs
```

Expected evidence on success:
- `artifacts/db-persistence/report.json` with `status: "passed"`;
- every step `ok: true`;
- the created user id present in `public.users` before and after restart;
- a cleanup record proving the test row was deleted.

Acceptance criteria:
- no secret value in the report;
- no reuse of a real user account;
- test account clearly named (for example `persistence-probe-<timestamp>`);
- deletion verified with a `SELECT count(*)` returning to the pre-test value.

---

## 6. Risks of running without approval

- Creates a real row in the Production `users` table.
- May trigger unique-constraint or username-normalization behaviour on live data.
- Leaves an orphan account if the process crashes between create and cleanup.
- Could be mistaken for a real registration in audit logs.

Because of these risks, the test remains blocked until the owner explicitly approves the write and the cleanup window.

---

## 7. Verdict

**BLOCKED.** The database layer is verified; runtime restart persistence is not. No production test account was created. The correct status line is:

> `SUPABASE_RUNTIME_PERSISTENCE = BLOCKED (owner approval required for a Production test write)`

This must not be upgraded to PASS based on connectivity, migrations, or seed counts.
