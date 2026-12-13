# Kids Arabic-first library — evidence (2026-12-12)

Branch: `feat/kids-yra08-noscroll-20261212`
Base commit: `314df380`
`main` / `origin/main` at capture time: `6654aa3b` (equal)
Scope: `/kids` → «عالم الأطفال» → «ابدأ التعلم» → `#kids-tv-room`

No merge and no deployment were performed for this slice. PR #140 remains the review surface.

## What changed

- Arabic is the default language of the library. The language switch is
  `العربية 49` / `English اختياري 602` / `الكل 651`; the English shelf is only
  reachable through that explicit control.
- 31 hand-curated Arabic entries sit in front of the catalogue with real
  provider titles, thumbnails, channels, durations, Arabic descriptions and the
  exact original watch URL. They were verified on 2026-12-12 with two live
  probes: `youtube.com/oembed` for title/author/thumbnail and the watch page for
  `playableInEmbed` + `approxDurationMs`. See
  `artifacts/yra-kids-arabic-probe.json` and `-2.json`.
- The TV opens on the first verified Arabic entry
  (`uJZfzr5pBig`, «كرتون السيرة النبوية (١): عام الفيل»), never on an English
  one. Changing the language filter never interrupts the video already playing.
- Every compact card and the now-playing panel carry the publisher, the exact
  source link and this attribution:
  `© حقوق النشر محفوظة لأصحاب المحتوى والجهة الناشرة. يُعرض الفيديو من مصدره الأصلي.`
- Starter shelf picks three different topics instead of three retellings of the
  same story; the cards were re-laid out so title/publisher/credit cannot
  overlap the thumbnail at 3-col, 2-col and 1-col.
- One source correction: the discovery ledger tags One4kids' English nasheed
  `Jv6tcUDR2oU` («Ramadan Will Be Here Soon») as `ar`. A narrow, documented
  language override in `catalog-derive.ts` moves it to the optional English
  shelf without rewriting the ledger or the generated source data.

## Catalogue (generated)

`npx tsx scripts/build-kids-video-catalog.ts` → **651 videos · 5 channel videos**

| Measure | Value |
| --- | --- |
| Total playable | 651 |
| Arabic pool | 49 |
| English pool (optional) | 602 |
| Hand-curated Arabic | 31 |
| Arabic source channels | 20 |
| Arabic topics | 8 |
| English source channels | 3 |
| Duplicate provider ids | 0 |
| Missing required metadata | 0 |

Curated Arabic topics: seerah 1, quran 9, worship 3, adhkar 4, manners 8,
nasheed 4, family 2. The only seerah entry is the pre-birth Year of the
Elephant episode; the birth/life dramatisations are excluded.

## Playback evidence

`evidence/capture.json` was produced by a real Chromium run at 1497×875,
1024×768 and 390×844. It records:

- `SMDEeb5qhBc` («قصة أصحاب الفيل», BelarabyApps) selected from the starter
  shelf; the now-playing title matches the selected card in all three viewports
  (`selectionReflectedInNowPlaying: true`).
- `data-player-active="true"`, `data-live="true"`, no `errorState`, iframe host
  `https://www.youtube-nocookie.com`, zero console/page errors.
- No autoplay before the user click (`playerActive: false`, `live: false`).
- No horizontal overflow in the panel or the document (0 px) at every viewport.
- Every rendered video card and every starter card has the copyright line.

The iframe's `src` attribute keeps the **first** video id because the official
YouTube IFrame API cues subsequent videos inside the same frame with
`cueVideoById` / `loadVideoById`; it does not replace the frame. The player's
own overlay in `desktop-played.jpg` shows the selected video
(«قصة أصحاب الفيل … BelarabyApps», 3:35), and the now-playing metadata matches
the selected card. The screenshot is the authoritative frame-level check.

## Religious safety

`religious-safety.ts` contains 41 real, provider-verified exclusions. The
runtime gate blocks:

- the whole `prophets` topic;
- the `IQRA CARTOON` publisher;
- the named animated prophet films (IQRA and One4kids);
- the Prophet's birth/life seerah dramatisations by id (`g0MbAeDpbIY`,
  `nkDXOiMvOlE`).

The generated catalogue contains none of the 41 ids, no `prophets` topic, and
no IQRA publisher. Discovery ledgers and the generated source data remain
intact; the gate is applied before dedup and is reversible.

## Gates on the final code

| Gate | Result |
| --- | --- |
| `npm run check` | exit 0 |
| `npm run lint` | 0 errors, 1 pre-existing warning in `scripts/capture-library-parity.mjs` |
| `npm run build` | exit 0 |
| `npm run test:p0` | 1169 / 1169 pass |
| targeted kids suites | 48 / 48 pass |
| `npm run validate:sources` | PASS |
| `npm run review:seerah` | checklist written; human sign-off still 0 / 206 |

Gate logs are in `evidence/gates/`.

## Screenshots

Final runtime frames (compressed JPGs; raw PNGs are untracked):

- Desktop: `desktop-room.jpg`, `desktop-library.jpg`, `desktop-toolbar.jpg`,
  `desktop-nowplaying.jpg`, `desktop-played.jpg`, `desktop-english.jpg`,
  `desktop-starter-shelf.jpg`
- Tablet: `tablet-room.jpg`, `tablet-library.jpg`, `tablet-nowplaying.jpg`,
  `tablet-english.jpg`
- Mobile: `mobile-room.jpg`, `mobile-library.jpg`, `mobile-nowplaying.jpg`,
  `mobile-played.jpg`, `mobile-english.jpg`

The rendered card counts in the capture (46 Arabic, 61 English) are the
windowed rows, not the pool sizes; the language pills report 49 / 602 / 651.

## Unverified / owner decisions

- Production Vercel proof still needs the exact project/team, READY deployment,
  source SHA and production aliases; no `.vercel/project.json` or token is
  present in this checkout.
- Frame-level non-depiction verification of long seerah/prophet cartoons is not
  possible without video download tooling; the exclusion ledger is based on
  published titles, artwork, publisher patterns and the explicit birth/life
  ids.
- Seerah scholarly sign-off remains 0 / 206 (unchanged by this slice).
- Owner decision still requested for the English legacy prophet cartoons
  documented in `KIDS_RELIGIOUS_SAFETY_BLOCKED`: keep them excluded, replace
  them, or apply a publisher-level decision.
- GitHub PAT exposure rotation still requires owner action.
