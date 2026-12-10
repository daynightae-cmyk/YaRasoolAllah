# Production Runtime Status

**Date:** 2026-12-10
**Production host:** `https://www.yarasoolallah.it.com` (alias: `https://ya-rasool-allah.vercel.app`)
**Status:** **FAIL** — the main API is unavailable (`503 RUNTIME_CONFIG_MISSING`). Supabase code is not deployed.

---

## 1. Deployed code baseline

`origin/main` is `321ff6f0fa597d51a26548b9f5cc6cbc0f48a4e8`. The worktree is 5 commits ahead.

Evidence that Production still runs the pre-Supabase baseline:

| Check | Deployed `321ff6f` | Worktree `c14cdc6` |
|---|---|---|
| Database driver | `@neondatabase/serverless ^0.10.4` | `pg ^8.23.1` |
| Zod | `^3.24.2` | `^4.6.7` |
| `drizzle-zod` | `^0.7.0` | `0.7.0` |
| `server/db.ts` | Neon HTTP | `pg.Pool` + strict CA |
| Runtime variable name | `DATABASE_URL` | `SUPABASE_DATABASE_URL` |
| SEC-1 review auth | vulnerable (no-op auth, body `reviewerId`) | fixed in working tree only |

The active deployment's commit SHA could not be read back from Vercel (see Section 4). The package and source evidence above is from the last observed `origin/main` baseline and matches the observed runtime behaviour.

---

## 2. HTTP probes (read-only)

| Endpoint | Status | Bytes | Body evidence |
|---|---:|---:|---|
| `GET /api/health` | **503** | 166 | `{"status":"unavailable","code":"RUNTIME_CONFIG_MISSING",...}` |
| `GET /api/content/surahs` | 200 | 24,512 | Starts with `[{"id":1,"number":1,"nameAr":"الفاتحة",...}]` |
| `GET /api/content/hadith/collections` | 200 | 3,475 | Six collections, e.g. `bukhari`, `totalHadithCount:7563` |
| `GET /api/content/knowledge` | 200 | 12,349 | Knowledge registry entries |
| `GET /api/content/reviews?type=surah&id=1` | 200 | 2 | `[]` |
| `GET /api/content/hadith` (wrong path) | 404 | 269 | Structured `API_ROUTE_NOT_FOUND` |
| `GET /api/content/knowledge-entries` (wrong path) | 404 | 291 | Structured `API_ROUTE_NOT_FOUND` |

The custom domain `www.yarasoolallah.it.com` returns the same 503 on `/api/health` and the same 200 on `/api/content/surahs`.

No write request was sent. No authentication attempt was made.

---

## 3. Interpretation

The 503 and the 200s are consistent, not contradictory:

1. `api/public.ts` serves `/api/content/*` through a separate public content app and seeds an idempotent content store.
2. In the deployed `server/env.ts`, `getPersistenceMode()` returns `"postgres"` when `DATABASE_URL` is present; in production it throws when it is absent.
3. Content returns real seeded data. Under Vercel's default `NODE_ENV=production`, that means a working `DATABASE_URL` is present; the provider cannot be confirmed without Vercel access, but the deployed dependency set and project history point to Neon.
4. The main API wrapper separately calls `getJwtSecret()`. `JWT_SECRET` is absent or invalid (less than 32 characters), so the wrapper returns `RUNTIME_CONFIG_MISSING` for every main-API request.

Consequences:

- Public content is readable.
- Login, registration, bookmarks, progress, prayer settings, and review writes through the main API are **down**.
- `content_reviews` returns `[]`.
- Production is not using Supabase.

### SEC-1 exposure

The deployed `create-public-content-app.ts` registers content routes with the default no-op authenticator, and the review route trusts `req.body.reviewerId`. The public content function is independent of `JWT_SECRET`. Therefore the 503 on the main API does not close the unauthenticated review-write path. This is reported as **OPEN by inspection**; no exploit was attempted. See `SEC1_INTEGRATION_VERIFICATION.md`.

---

## 4. Vercel metadata access — BLOCKED

| Attempt | Result |
|---|---|
| `vercel` on `PATH` in this shell | Not installed (`The term 'vercel' is not recognized`) |
| Earlier CLI session | Authenticated as `daynightae-cmyk` |
| Team `team_3NVjtGeNklTAVRYp4pXxBAYS` | "Not authorized" |
| Project `ya-rasool-allah` in accessible teams | Not found |
| Active deployment SHA | **UNVERIFIED** |
| Production env values | **NOT READ** |

The claim in `docs/production-readiness/SUPABASE_MIGRATION_STATUS_2026-12-10.md` that Production `SUPABASE_*` metadata was read back is therefore **not reproducible in the current environment** and is treated as unverified.

No attempt was made to bypass team authorization or to read decrypted values.

---

## 5. Production readiness matrix

| Area | Status | Evidence |
|---|---|---|
| Public content reads | PASS | 200 with real data |
| Main API health | FAIL | 503 `RUNTIME_CONFIG_MISSING` |
| Authentication | FAIL | `JWT_SECRET` missing; main API 503 |
| Durable user persistence | FAIL / BLOCKED | No main API; no restart test |
| Supabase runtime | NOT STARTED | Neon-era build deployed |
| SEC-1 authorization | OPEN (by inspection) | Deployed code unfixed |
| Supabase env metadata | UNVERIFIED | Vercel access blocked |
| Neon env vars | PRESERVED | Not deleted |
| Deployment performed in this task | NO | — |

---

## 6. What would change the status

To move Production to a verified Supabase runtime:

1. Commit the working-tree cutover (driver, TLS, SEC-1, tests, workflows).
2. Push and open a reviewed PR into `main`.
3. Confirm Vercel Production has `SUPABASE_DATABASE_URL`, `SUPABASE_CA_CERT`, and a ≥32-character `JWT_SECRET`.
4. Deploy the reviewed commit.
5. Re-probe `/api/health` until it returns 200 with a Postgres persistence indicator.
6. Run the approved persistence test (separate owner approval).
7. Keep Neon variables until step 6 passes.

None of steps 1–6 was performed.

---

## 7. Verdict

**Production runtime = FAIL.** Public content works; the main API, authentication, and durable persistence do not. The Supabase cutover exists only in the isolated worktree and has not been deployed.
