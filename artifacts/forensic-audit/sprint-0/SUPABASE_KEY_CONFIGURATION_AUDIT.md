# Supabase Key Configuration Audit

**Date:** 2026-12-10
**Scope:** Supabase API keys, application environment-variable usage, and the earlier REST `401`
**Constraint:** no secret value is reproduced in this report.

---

## 1. Sources inspected

| Source | Size / state | Notes |
|---|---|---|
| `K:\all keys.txt` | 3,781 bytes, 150 lines | Copy/paste of the Supabase dashboard Project Settings page |
| `K:\Knoux Projects\YaRasoolAllah\all keys.txt` | 0 bytes | Decoy; ignored |
| `_worktrees\supabase-postgres\.env.example` | template | No real values |
| `Base\.env` | 384 bytes | No Supabase key patterns detected; only `PORT` matched the safe-line filter |
| Repository source | — | No `@supabase/supabase-js`, no `createClient()`, no `SUPABASE_SECRET_KEY` / `SUPABASE_ANON_KEY` references |

The dashboard paste contains project metadata, a publishable key, a secret-key row, and JWT signing-key state. It is a human copy, not an API export, and copy truncation is visible.

---

## 2. Observed key formats (values hidden)

| Item | Observed shape | Length | Assessment |
|---|---|---:|---|
| Publishable key | `sb_publishable_` + 31 characters | 46 | Valid modern format shape |
| Secret key | `sb_secret_` + 5 characters | 15 | **Truncated / unusable** |
| Legacy JWT secret | present on the dashboard page | 88-char line in the paste (value not decoded) | Legacy material; not a modern publishable/secret key |
| JWT signing keys | Current: ECC (P-256); Standby: ECC (P-256); Previous: HS256 | 36-char key identifiers | Rotation state visible in the paste |
| Postgres URL | none in the notes file | — | Connection string stored elsewhere (password file) |
| Jina key | none | — | Not present in this file |
| `sk-`, `re_`, `AIza`, `ghp_`, `AKIA`, Twilio SID | none | — | No provider tokens found |

The secret-key row is followed by a 26-character line that does not carry the `sb_secret_` prefix. It is not a complete key and cannot be used as one.

**Conclusion:** the notes file has a usable publishable key and an unusable secret key. The complete secret key must be copied again from the dashboard if a server-side secret key is ever required.

---

## 3. Live REST verification (status and headers only)

Requests were sent to `https://vlecleuquyblgyjzspqj.supabase.co/rest/v1/...` with the key in both `apikey` and `Authorization: Bearer`.

| Key used | Endpoint | Status | Body |
|---|---|---:|---|
| Publishable (46 chars) | `/rest/v1/quran_surahs?select=id&limit=1` | **200** | `[]` |
| Publishable (46 chars) | `/rest/v1/users?select=id&limit=1` | **200** | `[]` |
| Truncated secret (15 chars) | `/rest/v1/quran_surahs?select=id&limit=1` | **401** | `{"message":"Invalid API key","hint":"Double check your API key."}` |

### Diagnosis of the earlier 401

The 401 is **not** an RLS denial, an expired JWT, or an auth-service outage. The PostgREST gateway rejected a syntactically incomplete key. The publishable key authenticates successfully but returns `[]` because every table has RLS enabled with **zero policies** (deny-all for `anon`/`authenticated`).

No write request was attempted. No key was printed.

---

## 4. How the application actually connects

The application does **not** use the Supabase JS client or the publishable/secret API keys. It uses a direct PostgreSQL connection:

| Variable | Required | Used by |
|---|---|---|
| `SUPABASE_DATABASE_URL` | yes in production | `server/db.ts`, `drizzle.config.ts`, `scripts/migrate.mjs`, `scripts/seed-supabase.ts` |
| `SUPABASE_CA_CERT` | yes | same |
| `JWT_SECRET` | yes in production (≥ 32 chars) | application session signing |

`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_PROJECT_REF` are recorded in the migration status document as Vercel Production variables, but **no repository code reads them**. The current Vercel metadata claim is unverified (see `PRODUCTION_RUNTIME_STATUS.md`).

Implication: the truncated secret key does not block the current application design. It only blocks direct admin/REST use of the secret key.

---

## 5. JWT signing-key state

The dashboard paste records:

- "Legacy JWT secret has been migrated to new JWT Signing Keys."
- Current key: `ECC (P-256)`, created roughly 8 hours before the snapshot.
- Standby key: `ECC (P-256)`, created a few seconds before the snapshot.
- Previous key: `HS256`, created and last rotated roughly 8 hours before the snapshot.
- Legacy API keys (`anon` / `service_role` JWTs) remain verifiable until their tokens expire; the dashboard states legacy API keys will be retired in early 2027.

No key rotation was performed by this audit. This is recorded because a future cutover must not assume that a legacy `anon`/`service_role` JWT remains valid indefinitely. The application's own sessions use `JWT_SECRET`, not Supabase-issued JWTs, so Supabase signing-key rotation does not invalidate application logins.

---

## 6. Risks and findings

| ID | Finding | Severity | Status |
|---|---|---|---|
| KEY-1 | Secret key in `K:\all keys.txt` is truncated and cannot be used | Medium (operational) | Open |
| KEY-2 | A publishable key is stored in a plaintext external notes file | Low | Open |
| KEY-3 | Publishable key authenticated but returns no rows because RLS has zero policies | Info / by design | Documented |
| KEY-4 | Supabase default grants give `anon`/`authenticated` full DML on all public tables; safety depends entirely on manually enabled RLS | High if a new environment is provisioned from migrations | Open — needs migration |
| KEY-5 | Legacy JWT signing keys are in a rotation transition; legacy API keys have a 2027 retirement deadline | Info | Track |
| KEY-6 | No code path uses the secret key, so its truncation does not affect the app | Info | Confirmed |

---

## 7. Verdict

- **Publishable key:** valid format and accepted by PostgREST.
- **Secret key in the notes file:** invalid/truncated; the earlier 401 is fully explained.
- **Application key configuration:** coherent — the app uses a CA-verified Postgres URL, not Supabase API keys.
- **Security dependency:** deny-all behaviour depends on manually enabled RLS. This must be encoded in migrations before any new environment is created.
- **Owner action:** if a secret key is needed for administration, copy the complete value from the Supabase dashboard into the approved secret store; never paste it into reports or chat. Do not rotate the Supabase JWT signing keys without first confirming no Supabase-issued tokens are in use.
