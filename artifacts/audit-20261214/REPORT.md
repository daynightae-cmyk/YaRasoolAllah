# REPORT.md — Production audit + fix — 2026-12-14 (session branch feat/production-parity-20261214)

## What was found (Phase 0 + A)

1. **P0 production outage**: every `/api/content/*` on `https://www.yarasoolallah.it.com` returned **HTTP 500 `FUNCTION_INVOCATION_FAILED`** (probed 2026-12-14; SPA routes all 200). Root cause reproduced locally: `api/public.ts` built the Express app at module scope → `server/storage.ts` evaluates `createStorage()` → `getPersistenceMode()` **throws in production when no database URL is configured** → module-load crash on the Vercel function.
2. Reconciliation: `main == origin/main == 1e2bf5f6`, clean; no stashes; 8 worktrees inventoried; unique unmerged work = ingestion engine, preserved on open **PR #147** (CI green) + pushed branch `feat/ingestion-engine-20261213`; all other branches content-accounted (cherry/PR cross-check). Details: RECOVERY.md.
3. Secrets: no private keys tracked; `.env` ignored; only a forensic doc mentions "PRIVATE KEY"; PR #147 embeds only the public Supabase Root CA. Old leaked GitHub PAT → EXT-3 (owner rotation).
4. External blockers recorded: BLOCKERS.md (EXT-1 Vercel token/logs, EXT-2 Supabase env + migration 0008, EXT-3 PAT rotation, EXT-4 Jina 402, EXT-5 kids video registry).

## What was changed (the fix)

- `server/env.ts`: new non-throwing `resolvePersistenceMode()`; fail-closed `getPersistenceMode()`/`assertRuntimeConfig()` untouched for the main API (auth/user data still fail closed at startup).
- `server/storage.ts` / `server/seed.ts` / `server/schema-bootstrap.ts`: use the non-throwing resolver → importing them can never crash a serverless cold start.
- `api/public.ts`: app + idempotent seed resolved **lazily inside the handler**; startup failures return a structured, secret-free **503** (`RUNTIME_CONFIG_MISSING` / `CONTENT_SEED_FAILED`) instead of an opaque 500; when no DB is configured the bundled governed content is seeded in memory and `/api/content/status` reports `persistence: "memory"` honestly; Postgres mode still applies DDL first; request errors are caught (no more unhandled → FUNCTION_INVOCATION_FAILED).
- `server/content-status.ts`: status payload now includes `persistence`.
- `server/public-route-contract.ts`: normalized `./content-status.ts` → `./content-status.js` import.
- `server/public-function-resilience.test.ts` (new, added to `test:p0`): simulates the exact Vercel cold start (NODE_ENV=production, no DB env) and asserts module load + **200 JSON** + 114 surahs / 6236 ayahs / `persistence: "memory"` + 404 on traversal.

## Verification (all real, this session)

| Gate | Command | Result |
|------|---------|--------|
| typecheck | `npx tsc` | exit 0 ✅ |
| lint (changed files) | `npx eslint api/public.ts server/env.ts server/storage.ts server/seed.ts server/schema-bootstrap.ts server/content-status.ts server/public-route-contract.ts server/public-function-resilience.test.ts` | exit 0 ✅ |
| unit/contract | `npx tsx --test` (7 files incl. new resilience test) | 29/29 pass ✅ |
| **full P0 suite** | `npm run test:p0` | **1179 pass / 0 fail** ✅ |
| build | `npm run build` | vite + esbuild OK ✅ (pre-existing chunk-size warnings only) |
| dev-server content API (branch, PORT=3100) | curl `/api/content/status` · `/quran/surahs` · `/hadith/status` · `/audio/reciters?sura=1` | **200 JSON each**; status = `persistence:"memory"`, quran 114/6236 `complete:true`; surahs = 114 rows; reciters = full MP3Quran list ✅ |
| browser E2E smoke (Playwright, dev server) | 11 wings × {1672×941, 390×844} | **22/22 HTTP 200, 0 console errors**; 1 failed request on /quran (external provider asset) — see shots/report.json; post-entrance captures for home/seerah/kids ✅ |
| visual parity | `shots/01-home-entered-1672x941.png` vs `artifacts/visual-references/approved/01_home_living_seerah.png` | composition matches reference identity: RTL sidebar (14 wings), topbar with Ctrl+K search, gold-on-emerald hero, 9 door cards with data-derived counts, discover rail ✅ (DOM-level parity; pixel-diff not claimed) |
| PR CI | PR #149 @ 5be5943f | quality ✅, Visual Golden Verify ✅, verify-public-contracts ✅, Vercel preview comments ✅ |

Evidence files: `artifacts/audit-20261214/` (RECOVERY.md, BLOCKERS.md, PROD_EVIDENCE.md, shots/*.png, shots/report.json).

## Production after merge (verified 2026-12-14)

- PR #149 merged (squash) → `origin/main` = **`14cd3224`**; local main fast-forwarded to the same SHA (clean main worktree); Vercel Production deployment created for `14cd3224` at 2026-12-13T23:06:41Z, commit status `success`.
- Prod smoke: `node scripts/prod-content-probe.mjs` → **4/4 PASS**; 19/19 routes 200 incl. all `/api/content/*`; status reports `persistence:"postgres"`, quran 114/6236 `complete:true`. **P0 closed in production.** Details: PROD_EVIDENCE.md.

## Honest gaps / UNVERIFIED

- Vercel READY/SHA verified via GitHub deployment records + HTTP probes only (no VERCEL_TOKEN — EXT-1); Vercel dashboard env values not directly inspectable. The 200 + `persistence:"postgres"` response is the runtime proof that the DB env is configured and reachable.
- If the Vercel production env actually lacks `SUPABASE_DATABASE_URL`, prod will now serve the bundled governed content in memory (200, `persistence:"memory"`) instead of 500 — intended behavior; wiring real Postgres remains EXT-2.
- Vercel preview deployments are SSO-protected, so the PR preview API could not be probed directly.
- 11-wing pixel-level diff vs references at 1440×900 was not re-measured this session (CI `visual-golden-verify` is green); mobile 390×844 shots captured, no horizontal overflow asserted by CI composition tests.
- Kids section: 3 playable game boards + 5 local tools + coloring/quiz studios exist with progress persistence (locked by `scripts/kids-games.test.ts`); the prompt's five specific game titles map onto these governed activities — no fake counters added.
- `review-gates` chunk 805 kB gzip (pre-existing P1, unchanged by this branch).
