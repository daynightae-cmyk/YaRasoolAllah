# Quran Provider and Reader Verification

Audit date: 2026-12-06. Independent re-run of `scripts/smoke-quran-study.mjs`
plus direct provider probes. This document separates *what the reader does*
from *what the provider returns*.

## 1. Browser harness result

`node scripts/smoke-quran-study.mjs` → **20/20 PASS**, evidence in
`artifacts/quran-study/results.json`.

| Check | Measured detail |
| --- | --- |
| Deep link opens the requested surah | `/quran?surah=112&ayah=1` → `data-surah=112` |
| Requested ayah is selected | ayah 1 |
| Al-Ikhlas renders its verses | 4 verses (verified Tanzil text) |
| Reader names the surah and verse count | «سورة الإخلاص» |
| Selecting a verse moves the reading | «الآية 3 من 4» |
| Study panel states the translation/tafsir situation | **real translation text** (see §3) |
| Study panel never blank | 345 characters |
| Independent QuranEnc layer offered separately | separate select |
| Local corpus search | «الرحمن» → 138 sidebar buttons, opens surah 55 |
| Reading controls really change reading | 26.4px → 27.72px; 100% → 105% |
| Bookmark stored with its real key | `["112:2"]` |
| Bookmark survives reload | 1 saved control, «العلامات المحفوظة: 1» |
| Recitation surface | real stream `https://cdn.mp3quran.net/audio/ibrahim-akhdar/r1/112.mp3` |
| Desktop viewport overflow | none (`> clientWidth` measured, asserted with `!`) |
| Phone viewport overflow | none |
| Phone reading box | 364×833 |
| Runtime/console errors | none first-party |

The harness was hardened in this audit: its overflow fields were inverted
(`desktopOverflow = … <= …`), so "no overflow" was recorded as `true` for a
variable named `Overflow`. They are now measured with `>` and asserted with
`!`, and `scripts/overflow-evidence-contract.test.ts` locks the rule.

## 2. Provider reachability (direct, this host)

| Provider | Probe | Result |
| --- | --- | --- |
| AlQuran Cloud | `HEAD https://api.alquran.cloud/v1/surah/112` | 200 |
| QuranEnc | `GET https://quranenc.com/api/v1/translation/sura/arabic_moyassar/112` | 200 (2,545 bytes) |
| Tanzil metadata | `HEAD https://tanzil.net/res/text/metadata/quran-data.js` | 200 |
| MP3Quran CDN | `HEAD https://cdn.mp3quran.net/audio/ibrahim-akhdar/r1/112.mp3` | 200 |
| Sunnah.com API | `GET https://api.sunnah.com/v1/collections` | 403 (credential-gated) |

The previous session recorded the translation/tafsir providers as unreachable
**from that environment**. They are reachable from this one. Both states are
honest; the UI must accept either, which it does.

## 3. Application proxy results (what the reader actually receives)

| Route | Status | Payload (verified shape) |
| --- | --- | --- |
| `/api/content/quran/translations?surah=112&language=en` | 200 | `source: "AlQuran Cloud / Islamic Network"`, `edition: "en.sahih"`, translator Saheeh International, `rightsUrl` present |
| `/api/content/quran/tafsir?surah=112` | 200 | `source: "QuranEnc.com"`, `edition: "arabic_moyassar"`, `version: null`, `lastUpdate: null` (honest null), attribution + `rightsUrl` |
| `/api/content/audio/reciters?sura=112` | 200 | `source: "MP3Quran.net"`, `availability: "provider_streaming_cleared"`, reciter streams filtered to `*.mp3quran.net` |
| `/api/content/hadith/status` | 200 | `scope: "local_development_samples"`, `localSampleCount: 4`, `fullCorpusAvailable: false`, blocker recorded |

The study panel in the browser therefore showed:

```text
الترجمة: He neither begets nor is born,
Translation: Saheeh International via AlQuran Cloud · en.sahih English
```

— real provider text with real attribution, not fabricated and not a local
paraphrase.

## 4. Honest-boundary behaviour (the failure path)

`scripts/provider-wait-contract.test.ts` proves the failure path with a stub
fetch:

| Case | Result |
| --- | --- |
| Provider never answers | rejects with `ProviderTimeoutError` after the bound |
| Reader leaves the surface | stays an abort, never reported as a provider failure |
| Real answer | passes through unchanged |
| Provider error body | message surfaced (`المصدر غير متاح.`) |
| Call-site scan | all five provider services import `apiUrl` and call `fetchProviderJson`; none calls `fetch` directly |

The QuranEnc cache only stores settled requests, so a failed call is evicted
and retryable — a hang can no longer leave a permanent spinner.

## 5. What is proven vs not proven

**Proven:** the reader renders the bundled Tanzil text; the study panel shows
real provider translation and tafsir on this host; the recitation carries a
real cleared MP3Quran stream; bookmarks persist; search, zoom, mobile layout
and the page-turn corner are correct; failures are bounded and explicit.

**Not proven / not claimed:** that every provider is permanently available, or
that production (where the main API is gated by missing configuration) serves
these routes. Production status is documented in
`docs/audit/SECURITY_AND_DEPLOYMENT_READINESS.md`.

## 6. Regression locks added in this audit

- `scripts/overflow-evidence-contract.test.ts` — prevents the inverted
  overflow fields from returning to the Quran harness.
- The existing `scripts/provider-wait-contract.test.ts`,
  `scripts/quran-tafsir.test.ts`, `scripts/quran-translations.test.ts`,
  `scripts/quranenc-translations.test.ts` remain in `test:p0`.