# Evidence — Production Probes (2026-12-11T19:03Z)

**Target:** `https://www.yarasoolallah.it.com`
**Method:** `Invoke-WebRequest -SkipHttpErrorCheck`, read-only GETs, no auth
cookies, no write operations. No secrets were printed.
**Caveat:** exact deployment source SHA cannot be re-verified in this session:
there is no `.vercel/project.json` and no `VERCEL_TOKEN` in the environment.
The deployment identity below is therefore `BLOCKED_VERIFICATION`, not PASS.

## 1. Probe matrix

| Route | Status | Bytes | Observed payload (abridged) |
|---|---|---|---|
| `/api/health` | 200 | 113 | `{"ok":true,"service":"ya-rasool-allah","persistence":"postgres","auth":"jwt-hs256","demoEndpoints":"quarantined"}` |
| `/api/auth/methods` | 200 | 177 | `password=true`, `passkey.enabled=true` (`rpID=yarasoolallah.it.com`), `biometric.enabled=true`, `google.enabled=false`, `phone.enabled=false`, `smsProvider="none"` |
| `/api/content/surahs` | 200 | 24,508 | 114 surahs, `source:"tanzil"` |
| `/api/content/surahs/1/ayahs` | 200 | 1,540 | Arabic `textAr` present; `translationEn:null`; `createdAt 2026-12-09T23:56:47Z` |
| `/api/content/hadith/collections` | 200 | 3,475 | 6 collections (Bukhari `totalHadithCount=7563`, …) |
| `/api/content/hadith/status` | 200 | 913 | `scope="local_development_samples"`, `collectionCount=6`, `localSampleCount=4`, `fullCorpusAvailable=false`, blocker `credentials_rights_editorial_review` |
| `/api/content/hadith/search?q=mercy` | 200 | 2 | `[]` |
| `/api/content/hadith/search?q=الله` | 200 | 4,224 | results from the 4 local samples only |
| `/api/content/library/search?q=history` | **503 → 200** | 108 → 1,390 | first call at 19:03Z returned 503; retry at ~19:04Z returned metadata-only Open Library results |
| `/api/content/library/search?q=تاريخ` | 200 | 1,604 | metadata-only results |
| `/api/content/library/search` (no q) | 400 | 75 | query validation error |
| `/api/content/knowledge` | 200 | 12,345 | 11 entries |
| `/api/auth/google/start` | 501 | 157 | `configured:false`; message names `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `KNOUX_GOOGLE_OAUTH_CLIENT_PATH` |
| `/api/daily-verse` (legacy) | 410 | 127 | `{"status":"quarantined","code":"DEMO_ENDPOINT_REMOVED"}` |
| `/sitemap.xml` | 200 | 3,798 | valid `<urlset>` with production URLs |
| `/robots.txt` | 200 | 78 | `Allow: /` + sitemap line |
| `/` | HEAD 200 | — | `Server: Vercel`, `Strict-Transport-Security: max-age=63072000`, `X-Vercel-Cache: HIT`, `X-Vercel-Id: bom1::ttlfd-1797015811995-87ca0a1d4dfa` |

## 2. Interpretation (strict)

- **Verified:** the production app is serving, Postgres persistence is selected,
  Quran 114/6,236 is readable through the app→storage→Postgres path, and the
  honest hadith limitation is exposed by the API itself.
- **Verified:** Google and phone sign-in are disabled in production and the
  API says so. The UI must not imply otherwise.
- **Observed:** one intermittent 503 on library search under first-touch load,
  recovered on immediate retry. Root cause not established; candidates are
  cold-start DB pool acquisition or upstream Open Library timeout. Do not call
  it fixed and do not call it an outage.
- **Not verified:** exact deployment source SHA, Vercel team/project identity,
  alias ownership, runtime logs, DB migration ledger.
- **Not verified:** hadith full-corpus search (API proves it is not available),
  seerah scholarly signoff (0/206), IIIF providers (no fresh probe), media
  rights (0 cleared assets).
