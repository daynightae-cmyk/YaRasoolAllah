# مكتبة الصوت — Audio Library Specification (P5)

**Status:** IMPLEMENTED (provider streaming) / BLOCKED (DB-backed `mh_*` library awaiting `SUPABASE_DATABASE_URL` + `SUPABASE_CA_CERT` and per-source rights review).
**Owner directive:** «لا تعلن نجاح ما لم تثبته بدليل» — every claim below is tied to code and tests.

## 1. Sources and rights

| Source | Permission state | Product behavior |
| --- | --- | --- |
| MP3Quran.net API v3 | `provider_streaming_cleared` — provider-hosted stream, no re-hosting; rights URL `https://www.mp3quran.net/ar/privacy` | Live `/api/content/audio/reciters?sura=N` (extends, never duplicates, `server/mp3quran-catalog.ts`). Attribution `MP3Quran.net` always visible. |
| Quran Foundation | First candidate for `written_permission`; no re-hosting, offline download only on user request, ≤1 week retention, attribution, no redistribution, no model training | Not yet ingested; awaiting written permission evidence. |
| `mh_recitation_sources` / `mh_recitations` / `mh_recitation_tracks` (`migrations/0019_mihrab_core.sql`) | Deny-all RLS; `CHECK` forbids `stream_allowed`/`embed_allowed`/`offline_allowed` unless `permission IN ('terms_allow','written_permission')` with evidence + `checked_on` + `attribution` | Schema ready; seed and `/api/content/audio/library` pending DB URL + rights review. |

The importer never changes `permission`. No external audio bytes are re-hosted. Recitation audio is kept separate from procedural WorldAudio SFX (`assets/audio-ledger.json`).

## 2. Preferred reciter

Sheikh **Fares Abbad** (فارس عباد), Hafs, is the default preferred reciter (`client/src/visual-golden/services/quran-recitation.ts`: `DEFAULT_RECITER_NAME_AR`, `FARES_ABBAD_*`, `findFaresAbbadReciter`, `pickReciter`). No sleep-adhkār recording is attributed to him — none is verified.

## 3. Player contract

- States: `idle | loading | playing | paused | offline | error`; no autoplay.
- Reciter, source and riwaya attribution always visible; broken link → explicit message, never silence.
- Controls: play/pause, next/prev, surah selection, repeat, volume, A–B loop and playback-speed preservation where supported, sleep timer with `GainNode` fade, Media Session.
- Offline/retry states surfaced through `role="alert"` and «إعادة المحاولة».
- Self-embed only for `embed_allowed=true` at `/embed/recitation/{recitationId}/{surah}` with `frame-ancestors`; iframe `sandbox="allow-scripts allow-same-origin allow-presentation"` + «استمع في المصدر» fallback.

## 4. Pending DB-backed endpoint (registered inside `registerContentRoutes`)

`GET /api/content/audio/library` will return only `permission IN ('terms_allow','written_permission')` sources, with their recitations and surah availability. No «تحت المراجعة» or «قريبًا» screens: unapproved sources are simply absent.

## 5. Evidence

- `scripts/mp3quran-stream.test.ts`, `scripts/quran-audio-failure-states.test.ts`, `scripts/audio-page-composition.test.ts`, `scripts/audio-studio-3d.test.ts` — 39/39 pass.
- Fabricated `Math.random()` surah data removed from `client/src/components/QuranAudio/SurahList.tsx` and `AudioPlayer.tsx`; replaced with `@shared/quranChapters` (the single verified source of truth).
- Fabricated like/download/popularity counters removed from `client/src/components/SurahList.tsx`.
