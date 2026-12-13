# PROD_EVIDENCE.md — live production probes — 2026-12-14

Origin probed: `https://www.yarasoolallah.it.com` (curl.exe, 2026-12-14 ~21:31 GMT server Date header).

## Before this branch (main @ 1e2bf5f6, Production deployment 8516081844)

| Route | Status |
|-------|--------|
| `/` `/about` `/privacy` `/sources` `/kids` `/seerah` `/library` `/atlas` `/relationships` `/daily` `/audio` `/who-is-muhammad` `/quran` `/sunnah` `/hadith` `/tafsir` `/quran-audio` `/seerah/world` `/seerah/database` `/kids/library` | **200** ✅ |
| `/sitemap.xml` `/robots.txt` | **200** ✅ |
| `/api/content/status` | **500** ❌ `X-Vercel-Error: FUNCTION_INVOCATION_FAILED`, body `A server error has occurred` |
| `/api/content/hadith/status` | **500** ❌ same |
| `/api/content/quran/surahs` | **500** ❌ same |
| `/api/content/audio/reciters` | **500** ❌ same |

Root cause (reproduced locally): `api/public.ts` built the Express app at module scope; importing `server/storage.ts` evaluates `createStorage()` → `getPersistenceMode()`, which **throws in production when no database URL is configured**. Module-load throw → Vercel `FUNCTION_INVOCATION_FAILED` on every `/api/content/*` request.
Local repro before fix: `NODE_ENV=production` + empty `SUPABASE_DATABASE_URL`/`DATABASE_URL`/`JWT_SECRET` → `import('./api/public.ts')` → `MODULE_LOAD_THROWS: SUPABASE_DATABASE_URL is required in production...`.

## Fix in this branch (feat/production-parity-20261214)

- `server/env.ts`: new non-throwing `resolvePersistenceMode()`; fail-closed `getPersistenceMode()`/`assertRuntimeConfig()` unchanged for the main API.
- `server/storage.ts`, `server/seed.ts`, `server/schema-bootstrap.ts`: use the non-throwing resolver → module import can never crash a cold start.
- `api/public.ts`: lazy app + lazy idempotent seed inside the handler; structured secret-free 503 (`RUNTIME_CONFIG_MISSING` / `CONTENT_SEED_FAILED`) instead of opaque 500; Postgres mode still bootstraps DDL first; no-DB mode seeds bundled governed content in memory and reports `persistence: "memory"` on `/api/content/status`.
- `server/content-status.ts`: status payload now includes honest `persistence` field.
- `server/public-route-contract.ts`: normalized `./content-status.ts` import to `.js` like every sibling.
- New regression test `server/public-function-resilience.test.ts` (added to `test:p0`): simulates the Vercel cold start (production, no DB env) and asserts 200 JSON + 114 surahs / 6236 ayahs / `persistence: "memory"`.

## Local verification (this branch)

- `npx tsc` → exit 0 ✅
- `npx eslint` on all changed files → exit 0 ✅
- `npx tsx --test server/public-function-resilience.test.ts server/public-route-contract.test.ts server/security-http.test.ts scripts/schema-bootstrap-contract.test.ts scripts/sql-statements.test.ts server/vercel-main-api.test.ts server/public-content-cors.test.ts` → **29 pass / 0 fail** ✅
- `npm run build` → see REPORT.md (result appended after run)

## Local end-to-end on this branch (dev server PORT=3100, 2026-12-14)

| Route | Result |
|-------|--------|
| `/api/content/status` | 200 JSON — `persistence:"memory"`, quran 114 surahs / 6236 ayahs `complete:true`, hadith honest local-samples status |
| `/api/content/quran/surahs` | 200 JSON — 114 rows, Tanzil source + license URL |
| `/api/content/hadith/status` | 200 JSON — `fullCorpusAvailable:false`, blocker `credentials_rights_editorial_review` (honest) |
| `/api/content/audio/reciters?sura=1` | 200 JSON — full MP3Quran reciter list with riwayat labels + attribution |

Browser smoke (Playwright chromium, dev server): 11 wings × {1672×941, 390×844} → 22/22 HTTP 200, **0 console errors** (shots/report.json + shots/*.png). Post-entrance captures: 01-home-entered, 05-seerah-entered, 11-kids-entered.

## AFTER merge — production @ main `14cd3224` (measured 2026-12-14 ~23:14 GMT)

- GitHub deployment record: `14cd32241` → **Production**, created 2026-12-13T23:06:41Z (`gh api .../deployments`); Vercel commit status on that SHA: `success`.
- `node scripts/prod-content-probe.mjs` → **4/4 PASS**: `/api/content/status` 200, `/api/content/quran/surahs` 200 (114 items), `/api/content/hadith/status` 200, `/api/content/audio/reciters?sura=1` 200.
- Full route table on `https://www.yarasoolallah.it.com`: `/ /sources /quran /hadith /seerah /atlas /seerah/database /relationships /kids /library /who-is-muhammad /daily /audio /api/content/status /api/content/quran/surahs /api/content/hadith/status /api/content/audio/reciters?sura=1 /sitemap.xml /robots.txt` → **19/19 HTTP 200**.
- `/api/content/status` body on prod: `{"scope":"governed_public_content","persistence":"postgres","quran":{"source":"tanzil","surahCount":114,"ayahCount":6236,"complete":true},"hadith":{"scope":"local_development_samples","fullCorpusAvailable":false,...},"audio":{"provider":"MP3Quran.net",...}}` — i.e. the fix runs against the **real configured Postgres** in production (not the memory fallback), and the governed Quran corpus is complete.

Before → after: `/api/content/*` 500 FUNCTION_INVOCATION_FAILED → **200 with real data** on the same origin.
