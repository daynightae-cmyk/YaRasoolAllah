# Security and Deployment Readiness

Audit date: 2026-12-06. Secrets are never printed in this document.

## 1. The `JWT_SECRET` warning in the development log

Observed on the local server:

```text
[auth] JWT_SECRET is missing; using an ephemeral development secret.
       Tokens will not survive restart.
```

**Verdict: a truthful development-only fallback, not a production gap in the
code path.** `server/env.ts`:

| Condition | Behaviour |
| --- | --- |
| `JWT_SECRET` is one of the historical fallbacks (`ya-rasool-allah-secret-key`, `secret`, `changeme`) | throws — *forbidden* |
| `JWT_SECRET` length ≥ 32 | accepted |
| shorter/missing **and** `NODE_ENV === "production"` | **throws**: "JWT_SECRET is required in production and must be at least 32 characters." |
| shorter/missing **and** not production | one ephemeral 48-byte secret per process + the warning above |

Persistence follows the same rule: `DATABASE_URL` is required in production;
ephemeral memory persistence is allowed only for an explicit CI smoke
(`CI=true` + `ALLOW_EPHEMERAL_PERSISTENCE=1`). `assertRuntimeConfig()` calls both
at boot.

## 2. Production API behaviour without configuration

`server/vercel-main-api.ts` wraps the main app so a missing runtime
configuration does not become an opaque 500:

- first failure logs the reason to the function log;
- every request receives `503` with
  `{"status":"unavailable","code":"RUNTIME_CONFIG_MISSING","message":"…"}`;
- the body is **secret-free** — `server/vercel-main-api.test.ts` asserts that
  the serialized response does not contain `JWT_SECRET`.

Live probe: `https://www.yarasoolallah.it.com/api/health` → **503**. That is the
documented gate working, not a crash.

## 3. CORS and the native shell

- `server/native-shell-cors.ts` holds an explicit origin allowlist
  (`https://localhost`, `http://localhost`, `capacitor://localhost`,
  `yra://institution`), no `*`, no credentials
  (`scripts/native-api-origin.test.ts`).
- The public content app (`server/create-public-content-app.ts`) mounts the
  same policy, so a native shell cannot be allowed by one surface and blocked
  by the other.
- `client/src/lib/api-origin.ts` keeps web same-origin and only redirects the
  local WebView origins to the canonical institution host
  (`https://www.yarasoolallah.it.com`), never the CORS-less apex.

## 4. Client-side provider calls

All provider-backed reads go through one bounded helper
(`client/src/visual-golden/services/provider-fetch.ts`, 12 s). It converts only
its own timeout into `ProviderTimeoutError`; a caller abort stays an abort, so
leaving a surface cannot be reported as a provider failure. Locked
behaviourally in `scripts/provider-wait-contract.test.ts`, including a call-site
scan that fails if a service bypasses the helper or the native-aware `apiUrl`.

## 5. Deployment reality (independent probe)

| URL | Status | Meaning |
| --- | --- | --- |
| `https://yarasoolallah.it.com` | `308` | apex → `www` |
| `https://www.yarasoolallah.it.com` | `200` (2,526-byte shell) | static client served |
| `https://www.yarasoolallah.it.com/api/health` | `503` | main API gated by missing production config |
| `https://www.yarasoolallah.it.com/api/content/hadith/status` | `200` (913 bytes) | governed public-content API live |

Provider reachability from this host (20 s timeout):

| Provider | Result |
| --- | --- |
| `api.alquran.cloud` | 200 |
| `quranenc.com` | 200 (2.5 KB payload) |
| `tanzil.net` (metadata) | 200 |
| `cdn.mp3quran.net` | 200 |
| `api.sunnah.com` | 403 (credential-gated) |
| `github.com` / `raw.githubusercontent.com` | 200 |

The application proxy returned real content this run:

| Route | Result |
| --- | --- |
| `/api/content/quran/translations?surah=112&language=en` | 200, `en.sahih` (Saheeh International via AlQuran Cloud) with `rightsUrl` |
| `/api/content/quran/tafsir?surah=112` | 200, QuranEnc `arabic_moyassar`, `version: null` stated honestly |
| `/api/content/audio/reciters?sura=112` | 200, MP3Quran, `availability: provider_streaming_cleared` |
| `/api/content/hadith/status` | 200, `fullCorpusAvailable: false`, blocker recorded |

**Interpretation:** the previous session's "providers unreachable" was true for
that environment, not for this one. Both states are honest; the UI must accept
either, which the study panel now does (real material or the stated boundary).

## 6. CI

Three workflows exist: `Quality Gates`, `Visual Golden Verify`,
`provider-verification.yml`. At the start of this audit, the two gates were
**red** on the pushed `2ca4764`/`587ddee` and green on `bf26b9d`. Both causes
were reproduced and fixed in this audit (see
`docs/audit/ATLAS_OVERFLOW_ROOT_CAUSE.md` §3–4 and
`docs/audit/FINAL_PRODUCTION_READINESS_REPORT.md`). The workflow definitions
themselves are unchanged.

## 7. What is NOT claimed

- **No production deployment was performed** by this audit. The owner's
  authorization covers repository integration, not provisioning production
  secrets or triggering Vercel deployments.
- The Vercel project scope was not reachable from this CLI in earlier sessions;
  deployment is proven here by **asset content and live behaviour**, not by a
  deployment SHA.
- Production `DATABASE_URL`/`JWT_SECRET` remain **unset**. Until an operator
  sets them, the main API must keep answering the explicit 503; that is the
  designed, honest state.
- No secret value was read, printed, or committed during this audit.