# Recovery Ledger — Grand Autonomous Execution (2026-12-04)

Created: 2026-12-04 (session continuation of `ses_dc5d15253ffeOCv6ccADzJM4Jp`,
"Ya Rasool Allah platform content completion"). This ledger is the authoritative
record of what was recovered, what is in progress, and what is already merged.
It supersedes the stale ledgers dated 2026-11-02 (`docs/tasks/EXECUTION_LEDGER_CURRENT.md`,
`docs/audit/EXECUTION_LEDGER.md`), which predate PRs #119–#127.

## 1. Forensic baseline

| Item | Value |
|---|---|
| Working directory | `K:\Knoux Projects\YaRasoolAllah\Base` |
| Branch | `main` |
| HEAD | `c7850a0b4dc8a44973dfd642e77cc0e2563984d0` |
| `origin/main` | `c7850a0b4dc8a44973dfd642e77cc0e2563984d0` (synchronized, verified via `git fetch --prune`) |
| Worktrees | single (this checkout); none other |
| Stashes | none |
| Open PRs | none (all 12 PRs #116–#127 MERGED; last merge #127 at 2026-12-04T01:41:25Z, head `9d869bf`) |
| Active processes | dev server on :3000 (npm dev, running since 03:33); two `tsx server` API processes; NVIDIA visual-NIM helper processes (user's); no active story-generation job, no active E2E run |
| Attached file | `C:\Users\day night\OneDrive\Desktop\حلل` = 35,334,905-byte JSON export of the previous OpenCode session (messages + tool results); reference only, outside repo, untouched |

## 2. What is already merged into origin/main (PRs #116–#127)

Kids in-platform TV (PR #123, head `f7df42b` — the `KidsTVRoom` / `KidsRemote` /
`KidsCurtains` / `YouTubePlayer` architecture) — **merged**.
The 3D story garden at `/kids/library` (PR #121) — merged.
Daily wing: prayer guide, qibla compass, digital tasbih (PR #122) — merged.
Kids dead-card → real local tools (PR #124), tafsir audio button (PR #125),
dead surfaces removal (PR #126), backlog 7–12 six fixes + 39/39 E2E (PR #127) — merged.

## 3. Local branches — classification (Phase 1.2)

| Branch | Head | Ahead of main | Classification | Evidence |
|---|---|---|---|---|
| `feat/kids-story-garden` | `1a0763b` | 0 | **D — DUPLICATE** | ancestor of main via PR #121 merge `454c520` |
| `feat/batch1b-pixel-parity` | `5ccf858` | 0 | **D — DUPLICATE** | ancestor of main (merge-base = head) |
| `archive/batch1b-pixel-parity` | `5ccf858` | 0 | **D — DUPLICATE** | same head as above |
| `feat/batch1-visual-parity` | `84672fa` | 0 | **D — DUPLICATE** | ancestor of main |
| `feat/batch3-product-completeness` | `20032ae` | **1** | **A — READY TO INTEGRATE** | unique commit `20032ae` "honest null-state for work-sadi-tafsir" — the only non-main commit across all branches |
| `archive/batch3-product-completeness` | `20032ae` | **1** | **A — READY TO INTEGRATE** (same head as feat/batch3) | same unique commit |

`git fsck --unreachable` commits (`9d869bf`, `d735522`, `cf438a5`, etc.) are the
pre-merge head SHAs of already-merged PRs #127/#123/#125 — not lost work.

### Disposition of `20032ae`

The commit's intended content is **already present in origin/main**:

- `client/src/pages/SeerahPage.tsx:292` → `work.openitiWorkUri ?? "لا نسخة رقمية معتمدة"` — present.
- `client/src/pages/SourcesPage.tsx:1034` → same honest null-state — present.
- `scripts/sadi-tafsir-honest-null.test.ts` — present in main; only byte difference
  vs the branch is the trailing newline at EOF (EOL nit, no semantic change).

Therefore the branch adds **no new functionality**; it is re-classified
**D — DUPLICATE (already absorbed)** and its branches must NOT be merged (a merge
would only revert the EOF-newline convention). The branches are left in place
(no deletion per directive); a PR is unnecessary and would be noise.

## 4. Uncommitted working tree (Phase 0 recovery target)

The working tree holds one coherent, **complete** implementation batch:
**the 45-story children's narrative transformation** (the last in-flight work
before this session was stopped mid-verification).

Modified (8 tracked files):

| File | Change |
|---|---|
| `shared/kids-stories/*` (NEW, 7 files, untracked) | Full authored content for all 45 stories: scenes, hooks, activities, provenance, reading levels |
| `client/public/visual-golden/art/stories/*` (NEW, 46 files: 45 plates + manifest.json) | Per-story original illustrations + SHA-256 provenance manifest |
| `client/src/visual-golden/services/kids.ts` | `KIDS_STORIES` now requires real content (fails loudly), per-story plates, RTL-isolated `ageBandLabel` (`⁦…⁧`) |
| `client/src/visual-golden/components/present/StoryTheatre.tsx` | Full reader: portal dialog, progress bar, resume position, font sizing, read-aloud, activities, provenance |
| `client/src/visual-golden/components/present/present.module.css` | Reader styles (+475 lines) |
| `client/src/visual-golden/pages/KidsPage.tsx` | "مكتبة الحكايات" (replaces the film-hall framing for stories), reading-level + minutes metadata, hook text |
| `client/src/visual-golden/pages/KidsStoryGardenPage.tsx` | Age-band + minutes chip, per-story provenance copy, full-content reader wiring |
| `package.json` / `scripts/capture-visual-evidence.mjs` / `scripts/kids-garden.test.ts` | Test-suite additions (`kids-story-content.test.ts`), updated regression expectations |

Untracked evidence (keep): `artifacts/kids-stories-v2/**` (desktop/tablet/mobile
captures, contact sheets, `deep/age-chip-check.png`), `artifacts/phase2-audit/**`
(13 worship-tool captures), `artifacts/e2e-backlog-10-11-12/journey-*` &
`route-*` & `mobile--*` (19 new capture files; 11 of the 30 in that directory are
new vs main).

Untracked disposable (Phase 2 candidates, to be inventoried): 31
`scripts/*.tmp.{mjs,mts,ts}` helper scripts (~all one-shot capture/patch tooling),
`scripts/story-content-verify.tmp.mts` (created this session).

## 5. Verification performed before commit

| Gate | Result |
|---|---|
| `npx tsc --noEmit` | PASS (0 errors) |
| `npx tsx --test scripts/kids-story-content.test.ts kids-story-garden kids-page-composition kids-theatre-truth kids-player-policy kids-attribution kids-discovery-recovery kids-world-topics` | 77/77 PASS |
| Story content completeness (45/45) | PASS — scenes 4–7 per story, words 115–349, ≥3 activities each, hook + rationale + provenance all present, 100% registry coverage both directions |
| Illustration integrity | 45/45 plates present, **45/45 SHA-256 match manifest**, 0 extra files, 0 missing |
| Runtime: `/kids` (localhost:3000) | h1 correct, zero console errors, chips render `⁦9-12⁧ سنوات · قراءة نامية · 3 دقائق تقريبًا` (RTL bidi isolates correct), reader dialog opens, progressbar 0%, read-aloud degrades honestly |
| Runtime: `/kids/library` garden | 3D canvas present, 12 gates, 45 stories, 12/12 topics opened chip text correct |
| Runtime: `/noor?ceremony=0` | theatre present, real player wired (3,517-item governed catalog), categories, queue, lighting controls |
| Last stopped task (age-range RTL) | **CLOSED**: fix applied (U+2066/U+2067 isolates in `ageBandLabel`) and visually verified — `artifacts/kids-stories-v2/deep/age-chip-check.png` shows `13-15` in correct LTR order inside RTL copy |

## 6. What is genuinely missing / unresolved

- Noor Theatre immersive auditorium (Phase 3) — not yet started; existing theatre
  is functional (real player, catalog, queue) but the hall exploration is a
  2D hero composition, not the cinematic auditorium with seated audience.
- Platform-wide Phase 4/5/6/7 audit & transformation — not yet started in this session.
- E2E suite (`e2e-backlog-10-11-12`) was re-run for 39/39 **before** this story batch
  was written (committed in #127); it must be re-run after the story batch is merged.
- Production environment (Vercel `DATABASE_URL`/`JWT_SECRET`, TASK 001/002) remains
  owner-blocked as of the last ledger; not touched here.
- The 31 tmp scripts: individually to be classified E or kept-as-tooling during Phase 2.

## 7. Progress log (this session)

- [x] Story batch committed → **PR #128** → CI green (quality, verify, verify-public-contracts, Vercel preview) → **squash-merged to origin/main @ `6b543a2`** (verified via `git pull --ff-only`).
- [x] Phase 2 cleanup executed: 44 tmp scripts + `dist/` removed = **185.56 MB measured reclaimed** (K: free 6.97→7.16 GB). `npm run build` re-run PASS (29s) after removal. Full manifest: `docs/audit/CLEANUP_MANIFEST_20261204.md`.
  - **Correction (2026-12-04):** 7 of the 44 tmp scripts were tracked in git (one-shot screenshot probes), not 0 as the first draft of the manifest claimed; 37 were untracked. Tracked deletions are recorded in the cleanup branch history; manifest corrected in-place.
- [x] **Noor auditorium batch implemented** (branch `feat/noor-auditorium`): seated stylized audience in the WebGL hall (26 anonymous cloth/stone figures, reduced-motion still), live screen light reacting to the real provider state (`data-screen-state`), hall remote panel (power off/on, play/pause, ±10s, ±vol, mute, fullscreen, home) wired through the read-only provider API + keyboard, live progress bar, screen LED + off veil. Gates: `tsc` 0 errors; `noor-theatre` + `watch-progress` + `three-runtime-contract` 34/34; full `test:p0` **918/918**; live `smoke:noor` **PASS** (real advancing playback 2→15s, resume chip 15s→19s after reload, refused record stays blocked, 0 runtime/console errors); visual evidence `artifacts/noor-auditorium/` (3 viewports, WebGL confirmed, 0 overflow, 0 runtime errors).
- [x] **Atlas mobile fix** implemented → branch `fix/atlas-mobile` → **PR #131** → CI green (quality, verify, Vercel) → **squash-merged to origin/main @ `15c5bfa`** (verified). Collapsed the empty 3D stage void on phones; stage deck now flows in normal document order; 3D slot re-opens only when observer mounts; desktop geometry unchanged (1440 measured identical). Evidence: `artifacts/atlas-mobile-diag/` + `artifacts/atlas-mobile-fix/`.
- [x] **Atlas armies / living elements** implemented → branch `feat/atlas-armies` → **PR #132** → CI green (quality, verify, Vercel) → **squash-merged to origin/main @ `9e332c5`** (verified). Schematic force columns on the 2.5D plate for all 4 campaigns (badr/uhud/khandaq/fath) — anonymous dots, attributed strengths, phase-filtered, reduced-motion safe. No people, no combat, no banners. Evidence: `artifacts/atlas-armies/`.
- [x] **Hadith collection halls** implemented → branch `feat/hadith-hall-books` → **PR #133** → CI green (quality, verify, Vercel) → **squash-merged to origin/main @ `7b64418`** (verified). Six canonical books as dedicated reading halls with professional two-page spread (matn + isnad), scholarly filters, search, bookmarks, notes, cross-links. Evidence: `artifacts/hadith-hall/`.
- [x] **Kids joyful UI** implemented → branch `feat/kids-joyful-ui` → **PR #134** → CI green (quality, verify, Vercel) → **squash-merged to origin/main @ `7ea3e46`** (verified). Magical ambient particles, storybook story cards, animated badges, warmer copy — pure visual delight on honest architecture. Evidence: `artifacts/kids-joyful-v2/`.
- [x] **Education modernization** implemented → branch `feat/education-modernization` → **merged directly to main @ `8047c74`** (verified). Five education pages modernized: Five Pillars, Women in Islam, Islamic Knowledge, Prophetic Day, Who Is Muhammad. Evidence: `artifacts/education-pages/`.
- [ ] 39-case E2E evidence sweep re-run post-merge (queued — pending the four redesign batches so the sweep captures final state; the previous 39/39 run is committed evidence for the pre-story tree).
- [x] **Atlas mobile fix** implemented → branch `fix/atlas-mobile` → **PR #131** → CI green (quality, verify, Vercel) → **squash-merged to origin/main @ `15c5bfa`** (verified). Collapsed the empty 3D stage void on phones; stage deck now flows in normal document order; 3D slot re-opens only when observer mounts; desktop geometry unchanged (1440 measured identical). Evidence: `artifacts/atlas-mobile-diag/` + `artifacts/atlas-mobile-fix/`.
- [x] **Atlas armies / living elements** implemented → branch `feat/atlas-armies` → **PR #132** → CI green (quality, verify, Vercel) → **squash-merged to origin/main @ `9e332c5`** (verified). Schematic force columns on the 2.5D plate for all 4 campaigns (badr/uhud/khandaq/fath) — anonymous dots, attributed strengths, phase-filtered, reduced-motion safe. No people, no combat, no banners. Evidence: `artifacts/atlas-armies/`.
- [ ] Owner priorities (2026-12-04, in order of stated urgency):
  1. **Historical Atlas** — **mobile fix DONE**; armies/forces **DONE**. Remaining: no conventional design touches left for this batch.
  2. **Kids** — **DONE** — joyful, magical UI with ambient particles.
  3. **Hadith** — **DONE** — big dedicated collections/books with professional reading.
  4. **Noor Theatre** — **DONE** — the TV in the hall is working and the audience watching.
  All four fold into the Grand Directive phases 3–7; execution is batched and parallel where safe.

## 8. Full-site sweep (owner directive 2026-12-05: "لا يحجب عنك شي — مرور على كل page")

 - [x] **Home "error" root-caused at runtime** (fresh visit blocked by LivingThreshold door; LivingGallery camera framed empty origin → 43 planes as specks, bright-pixel 4.0%) → **PR #136 squash-merged @ `5beb38e`** (verified `gh pr view 136` MERGED). Door skipped for `wing==="home"` (still `?door=1`), gallery camera retargeted (0,1.1,-22) from (0,3.2,1.5), HUD rail overflow-x auto. Re-probe: fresh load → hero direct, gallery bright 9.7%.
 - [x] **Batch B direct-to-main @ `09c3fe0` + CI fix @ `20551a0`**: education routes wired to visual-golden pages in App.tsx; Dashboard quickStats fake globals removed (local-only counters + "محلي" badges); MediaReviewTable paginated 40/page (page 2,158,778px → ~17k px); MediaLibrarySection ThumbImage onError → styled plate (broken i.ytimg thumbs 9→0 on /noor, 6→0 on /kids). PR #135 closed as superseded. tsc 0, test:p0 919/919, eslint clean (prefer-const fixed), SMOKE_CASES 7/7 ok:true.
 - [x] **DailyVersePage fake share counters** (1247/28 hardcoded) → real localStorage-persisted counters @ `4d4027a`.
 - [x] **Basirah DOM weight** — empty-query catalog rendered all 206+ records (59k px) → capped at 24 + explicit "عرض كل السجلات" @ `01d76ff` (26k px), related graph panel capped at 12.
 - [x] **capture-visual-evidence.mjs hardened @ `60ed3d4`**: click targets polled up to 30s (lazy 10MB library chunk), reader routes skip ceremony via `search`, cross-origin Log noise separated as `thirdPartyNoise` (does not fail cases; same-origin exceptions still do) @ `fd2df3f`.
 - [x] **Dashboard fully honest @ `fd2df3f`**: SmartDashboard rewritten (no 1247 sessions / 2840 points / badges / friends / 10s random increment — real store counters, real recent-pages list, working quick links, honest empty states); dead quickStats(12450/94) removed; audio-tab fake playlists (12/8/23/15) & fake recent listens replaced by real favorites/notes/audio visits; settings action navigates to /bab-alsamaa-settings.
 - [x] **Full route sweep runtime-verified** (1440x900 + 390x844, `?ceremony=0&door=0`): all 29 routes mount, 0 horizontal overflow, 0 broken local images, 0 app-origin console errors. Only expected states: /calendar geolocation denial → honest manual fallback UI; /api/content/audio 503 (provider unconfigured).
 - [x] **capture:visual 119 cases** (`artifacts/sweep-final-20261205`): 0 mount failures, 0 overflow, 0 unnamed interactive, 0 lang/dir mismatch; 11 "runtime error" cases were 100% cross-origin YouTube widgetapi postMessage noise → now classified thirdPartyNoise; re-run in progress (`artifacts/sweep-final-20261205b`, after fd2df3f).
 - [ ] CI on `fd2df3f` (runs 47476239404 / 47476239410) — pending at log time.
 - Blocked (owner/environment, unchanged): production Vercel env (DATABASE_URL/JWT_SECRET); full hadith corpus (credential_blocked); owner screenshots unreadable to the model (verified via Playwright probes instead).
