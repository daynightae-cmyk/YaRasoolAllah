# Master Execution Ledger — TRAE takeover (2026-12-06)

Status vocabulary (per mission §21): NOT_INSPECTED · INSPECTED · DEFECT_CONFIRMED ·
IN_PROGRESS · IMPLEMENTED · LOCALLY_VERIFIED · CI_VERIFIED · INTEGRATED ·
PRODUCTION_VERIFIED · BLOCKED.

This ledger records what the TRAE takeover actually inspected and verified. It
does not upgrade a requirement to VERIFIED without evidence in this session.

## A. Recovery & ownership

| ID | Area | Requirement | Status | Evidence |
| --- | --- | --- | --- | --- |
| R1 | Handoff | Read `HANDOFF_TRAE.md` + supporting evidence | LOCALLY_VERIFIED | file read; 52-entry snapshot matches |
| R2 | Working tree | 41 modified + 11 untracked entries preserved | LOCALLY_VERIFIED | `git status` = 52 at handoff; 53 after R12 fix |
| R3 | Remote | `HEAD == main == origin/main == 587ddee` at start | LOCALLY_VERIFIED | `git rev-parse`, `git ls-remote` |
| R4 | Ownership | No concurrent agent editing tree | LOCALLY_VERIFIED | tree stable across session; handoff is sole owner |

## B. CI repair

| ID | Area | Requirement | Status | Evidence |
| --- | --- | --- | --- | --- |
| C1 | Lint | 4 browser-global ESLint errors fixed | LOCALLY_VERIFIED | `npm run lint` exit 0 |
| C2 | Typecheck | `npm run check` clean | LOCALLY_VERIFIED | exit 0 |
| C3 | Atlas deep link | `?place=` selects linked station, not first | LOCALLY_VERIFIED | `?place=غار ثور` → `node-5-7` live |
| C4 | Visual Golden | full 44-case suite | LOCALLY_VERIFIED | `ok:true, captured:44` ×2 (final dist) |
| C5 | P0 suite | full `test:p0` | LOCALLY_VERIFIED | 1048/1048 ×2 |
| C6 | CI on origin | Quality Gates + Visual Golden green on pushed SHA | BLOCKED (pending push) | see §F |

## C. Product / routes

| ID | Area | Requirement | Status | Evidence |
| --- | --- | --- | --- | --- |
| P1 | Routing | ~50 declared routes render without error boundary | LOCALLY_VERIFIED | browser sweep (3 batches) |
| P2 | Aliases | `/media-theater`→`/noor`, `/al-mufti-al-mubeen` and `/ai-assistant`→`/basirah`, `/home`→`/`, `/login`→`/access`, `/daily-reminders`→`/daily` | LOCALLY_VERIFIED | sweep |
| P3 | Library reader | real two-leaf reading chamber | LOCALLY_VERIFIED | `readingChamber {ok,hasRights,hasFormat}` |
| P4 | Noor playback | provider element + refusal gates | LOCALLY_VERIFIED | real youtube-nocookie embed; blocked sample stays blocked |
| P5 | Noor 3D projection | video visible on auditorium screen + explore continuation | INSPECTED | not re-captured this session (see NOOR doc) |
| P6 | Seerah URL | canonicalisation is page-owned, not world | LOCALLY_VERIFIED | plain load → canonical URL in ~700ms; source 188-199 |
| P7 | Seerah mobile | play-to-enter + touch + reduced motion | LOCALLY_VERIFIED | harness PASS; see SEERAH doc |
| P8 | Quran/tafsir/hadith/sources | render + governance | INSPECTED | routes render; governance validators pass |

## D. Validators

| ID | Command | Status | Result |
| --- | --- | --- | --- |
| V1 | `validate:sources` | LOCALLY_VERIFIED | PASS — 21 sources, 13 rights, 12 providers, 59 works, 150 versions, 45 children adaptations |
| V2 | `validate:implementation-ledger` | LOCALLY_VERIFIED | PASS — 71 reference records |
| V3 | `review:seerah` | LOCALLY_VERIFIED | 206 records; 0/206 human-signed; 1527 tech verified, 459 open |
| V4 | `validate:kids-youtube` | LOCALLY_VERIFIED | PASS — 2 publishers |
| V5 | `test:mushaf` | LOCALLY_VERIFIED | 5/5 |
| V6 | `npm run build` | LOCALLY_VERIFIED | exit 0, Vite ~33s, `dist/index.js` 3.5 MB |

## E. Fixes made this session

| ID | File | Change |
| --- | --- | --- |
| F1 | `LivingSeerahWorld.tsx` | publish settled entry pose once so reduced-motion scenes expose an auditable position |
| F2 | `smoke-seerah-play-to-enter.mjs` | require non-empty finite numeric pose; wait for it instead of reading early |
| F3 | (carried) `AtlasPage.tsx`, `SplashCeremony.tsx`, harnesses, contract tests | recovered from OpenCode handoff, re-verified |

## F. Delivery / git

| ID | Requirement | Status |
| --- | --- | --- |
| G1 | committed logical groups | see MASTER_RECOVERY_REPORT |
| G2 | pushed to origin/main | see report |
| G3 | CI green on final SHA | see report |
| G4 | local main == origin/main | see report |

## G. Honest blockers (not converted to success)

- **B1 Production runtime config**: no `DATABASE_URL`/`JWT_SECRET` in any
  authorized channel (no `.env`, no env vars, no GitHub repo/Environment
  secrets, no Vercel/Replit CLI, no local Postgres/Docker). Verified instead:
  auth lifecycle works end-to-end over HTTP (register→bearer `me`/`profile`,
  tamper rejected, 401/409 paths), production **fails closed** without
  `DATABASE_URL` (`node dist/index.js` throws "DATABASE_URL is required in
  production"), and the serverless entry returns structured
  `503 RUNTIME_CONFIG_MISSING`. Not faked with ephemeral persistence. Durable
  persistence requires the operator to supply the secrets.
- **B1b Minor**: `/api/auth/me` lists a duplicated `passkey` provider for a new
  user (identity store) — follow-up fix, non-blocking.
- **B2 Human scholarly review**: `review:seerah` shows 0/206 records
  human-signed. This is a content-governance gate requiring named human
  reviewers; it cannot be fabricated by an agent.
- **B3 3D auditorium projection capture**: not re-captured this session (P5).
- **B4 Large visual/asset transformation items** (§8, §12, §13 of the master
  brief: full 3D model/army/animal overhaul, per-scene story artwork) are not
  claimed; they require art-asset production and dedicated captures beyond this
  takeover. Existing implementations were not destroyed.

---

## H. Continuation session (2026-12-06 — "Autonomous Continuation")

Baseline on entry: `HEAD == main == origin/main == remote == 355fce04cc81…`,
working tree clean, CI green (Quality Gates `47669072226`, Visual Golden
`47669072233`). This session is the single writer of the Base worktree.

### H.A — Verified in this session

| ID | Area | Requirement | Status | Evidence |
| --- | --- | --- | --- | --- |
| S1 | Auth (`/api/auth/me`) | A reader with two passkey credentials saw «مفتاح المرور · مفتاح المرور» (the linked-methods list repeated one row per credential) — **B1b resolved**. | LOCALLY_VERIFIED | `server/auth-routes.ts` returns a de-duplicated provider set; new behavioural test in `server/auth-access.test.ts` ("linked providers are a distinct set, never one row per credential": two passkey identities → `["passkey"]`); `test:p0` **1049/1049** |
| S2 | Noor **P5** | The provider program stays composited **on the 3D auditorium screen** and the same node survives Explore Hall (no remount ⇒ playback cannot restart). | LOCALLY_VERIFIED | `scripts/smoke-noor-projection.mjs` **exit 0**; `artifacts/noor-projection/report.json` — explore `{ framePresent, sameNode, display:"block", visibility:"visible", roomView:"explore" }`, projected rect `468.8/280.6/312/113.2`, `threeState:"running"`, `runtimeErrors: []`; screenshots `noor-interactive.jpg`, `noor-explore-projection.jpg` |
| S3 | Kids (C6) | All 45 authored stories carry a distinct artwork plate with recorded provenance. | LOCALLY_VERIFIED | `client/public/visual-golden/art/stories/manifest.json` — 45 plates, each with `sha256`, `direction`, `sceneAr`, `depiction: no_people`; 45 distinct `.jpg` files |
| S4 | Repo gates | This tree passes the CI-parity gates. | LOCALLY_VERIFIED | `lint` 0 · `test:p0` **1049/1049** · `build` 0 (`dist/index.js` 3.5 MB, Vite 29.05s) · `validate:sources` PASS · `validate:implementation-ledger` PASS (71 records) · `review:seerah` 0/206 human-signed · `validate:kids-youtube` PASS · `test:mushaf` 5/5 |

### H.B — Outstanding, actionable (agent-doable)

| ID | Area | What remains | Status |
| --- | --- | --- | --- |
| A1 | **Al-Aws** | **Delivered.** A dedicated `/seerah/aws` page composes the tribe only from governed records: the people whose relation/note names الأوس (سعد بن معاذ «سيد الأوس»), the brother tribe الخزرج (سعد بن عبادة), and the events that name them or list them (بيعة العقبة، بنو قريظة، وفاة سعد بن معاذ، …) with their cited sources and places. It adds no genealogy, lineage or dates and states the record's silence explicitly. Contract test 9/9; runtime smoke PASS. See §H.D. | LOCALLY_VERIFIED · CI_VERIFIED |
| A2 | Books (C5) | Real editions/gating/pagination as previously recorded (58 readable of 9,129; gating test-locked). | LOCALLY_VERIFIED (prior) |
| A3 | 3D worlds (C7) | **Every Seerah chapter and every documented Ghazwah now has a first-person walkable world** (7→15 scenes, derived from the governed terrain + ghazawat records). Army/cavalry/anatomical-animal fidelity still needs **licensed rigged assets** (no in-repo meshes; procedural cannot be honest at that fidelity; FLUX/TRELLIS output is `internal evaluation only` and cannot ship). Integration is specified in `3D_ASSET_INTEGRATION_CONTRACT.md` (art direction + drop layout + manifest/rights gate); licensed-pack sourcing options with licences verified at source are in `LICENSED_ASSET_SOURCING_PROPOSAL.md`. See §H.E/§H.F. | DELIVERED (coverage) · LOCALLY_VERIFIED · CI_VERIFIED |
| A4 | Per-scene children's artwork | Stories are **full multi-scene narratives**; governed gap is **45 stories · 234 scenes · 45 cover plates · 0 scene plates** (`kids-artwork-coverage.ts`, locked 4/4). The **reader + manifest plumbing is DELIVERED** (fail-safe: `story-scene-plates.ts`, `manifest.scenePlates`, opt-in reader). Producing the 234 plates is **asset production / authoring**. See §H.G. **Pilot package** (`KIDS_PILOT_ACQUISITION_PACKAGE.md`): 5 plates for `adaptation-seerah-first-revelation`; the ingest tool now emits **manifest-ready** entries (`altAr`/`sceneAr`, fail-closed) and the reader is verified unchanged (`test:p0` 1085/1085 · reader smoke 21/21). | IMPLEMENTED (plumbing) · OUTSTANDING (assets; pilot BLOCKED — no artwork) |
| A5 | Visual-reference + full responsive/RTL/dark-light sweep | **Structural sweep done** (TRAE slice): `FULL_PLATFORM_VISUAL_AUDIT.md` + `scripts/capture-visual-matrix.mjs` — 80 runtime cells (360–1920 × dark/light × RTL/LTR), 0 overflow, 0 hydration failures; reference registry 30 (20 implemented / 10 reference-only). **Pixel-parity delivered** as a coarse signal + side-by-side composites: `VISUAL_REFERENCE_PARITY_AUDIT.md` + `scripts/capture-visual-parity.mjs` — 12 routes vs approved refs, deterministic capture (see §J). The 10 reference-only concept targets remain **asset production**. | LOCALLY_VERIFIED · CI_VERIFIED (parity); 10 targets OUTSTANDING (asset) |

### H.C — External blockers (not agent-fixable)

| ID | Blocker | Status |
| --- | --- | --- |
| B1 | **Production database persistence.** No authorized `DATABASE_URL`/`JWT_SECRET` channel exists: no `.env` (only `.env.example`), no process env, no GitHub repo/Environment secret or variable, no Vercel/Replit CLI auth, no local Postgres/Docker. The owner's ChatGPT→Replit connector is **not exposed to this harness**, and the in-app browser session is **not signed into Replit** (`/dashboard` → 404, sign-in gate). Production keeps failing closed (`RUNTIME_CONFIG_MISSING`). The owner has ruled that no authorized channel exists. Enablement path documented in `DB_PERSISTENCE_ENABLEMENT.md` + `scripts/verify-db-persistence.mjs` (fail-closed branch verified: exit 0, BLOCKED); bare `.env` is not gitignored (child task). | **BLOCKED** — do not ask the owner again · enablement ready |
| B2 | **Human scholarly sign-off.** `review:seerah` = 0/206 human-signed (101 events · 58 people · 32 places · 15 sources). Reviewer protocol + exact sign-off format in `SEERAH_REVIEWER_PROTOCOL.md`; the fail-safe sign-off intake is buildable now (child). Closing a record requires a named human reviewer, role, date and decision — never an agent. | **BLOCKED** (named humans) · SPEC written |

### H.D — Al-Aws delivery (continuation batch)

- **Route:** `/seerah/aws` — a canonical visual path with an Arabic-only
  language declaration, cross-linked from the Seerah database page and the
  Seerah explore rail.
- **Data:** `client/src/visual-golden/services/seerah-aws.ts` derives everything
  from `@/data/seerah`; a fail-closed `auditSeerahAws()` returns `[]`. The
  service mints no record literal — it only selects and groups existing records.
- **Tests:** `scripts/seerah-aws-contract.test.ts` — 9/9; `npm run test:p0` —
  **1058/1058**; repo-wide `npm run lint` 0; `npm run build` 0 (Vite 52.53 s,
  `dist/index.js` 3.5 MB).
- **Runtime:** `scripts/smoke-seerah-aws.mjs` against the dev build on `:4331`
  — **PASS**: 1 Al-Aws leader (سعد بن معاذ), 1 brother-tribe leader
  (سعد بن عبادة), 12 linked events, 6 governed sources, 7 places, every event
  deep-links into `/seerah/database?event=`, honest-null rendered, no error
  boundary, no horizontal overflow, 0 runtime errors. Evidence:
  `artifacts/seerah-aws/` (`report.json`, `seerah-aws.jpg`).
- **CI on feature commit `671d302`:** Quality Gates `47687356443` success ·
  Visual Golden Verify `47687356429` success.
- **Honesty:** the page states that the database keeps no reconstructed tribal
  genealogy, no invented lineage and no invented dates; where the record is
  silent the page says so rather than filling it in.

### H.E — 3D historical worlds + artwork feasibility (continuation batch)

- **Walkable worlds 7 → 15.** `WorldSceneRegistry` gains a shared
  `buildWalkableWorld` builder plus `buildGhazawatWorld`/`buildChapterWorld`
  that derive each new scene from the governed `seerah-terrain` (+
  `seerah-ghazawat` for battles). It adds `khaybar-oasis`, `hunayn-valley`,
  `tabuk-plain`, `makkah-fath` and the chapter worlds `makkah-dwellings`,
  `makkah-lanes`, `arafat-plain`, `madinah-closing`, with desert-camp gates and
  travel arrivals in `WorldTravel`. Every Seerah chapter and every documented
  Ghazwah now has a walkable world.
- **Verified:** `seerah-world-contract`, `seerah-world-roads` (roads sit on the
  terrain they were built from), `world-environment-contract`,
  `world-viewpoints`, `world-vitality-contract`, `seerah-play-to-enter` —
  **83/83**; repo-wide `lint` 0; `build` 0; `test:p0` re-run below.
- **Coverage inventory (governed):** `services/seerah-world-coverage.ts` +
  `services/kids-artwork-coverage.ts`, locked by
  `scripts/coverage-inventory.test.ts` (4/4). Report:
  `docs/production-readiness/3D_WORLDS_AND_ART_FEASIBILITY.md`.
- **Children's artwork:** stories carry multi-scene narratives; **0** per-scene
  plates exist. Recorded as an asset-production gap, not fabricated.
- **Honesty:** new scenes disclose artistic reconstruction; no armies, combat,
  gore or sacred depiction; army/animal fidelity marked as a licensed-asset
  dependency.

### H.F — 3D asset ingestion path (fail-safe, licensed-pack ready)

- **Empty governed manifest:** `client/public/visual-golden/models/manifest.json`
  = `{ "schemaVersion": 1, "generatedWith": "licensed pack ingestion", "packs": [] }`.
- **Fail-safe loader:** `client/src/visual-golden/services/model-assets.ts` —
  `validateModelsManifest` applies the §5 gate per entry
  (`rightsState === "licensed_for_in_app_display"`, a valid `sha256`, a shippable
  `subjectClass` ∈ {animal, cloth, prop}, `depiction: "no_people"`, and pack
  `license`/`licenseUrl`/`attribution`/`source`); `resolveAsset(worldId,
  subjectClass)` and `loadModelsManifest` return `null` on an empty or invalid
  manifest. The procedural worlds are unchanged while the manifest is empty.
- **Opt-in only:** `WORLD_MODEL_ASSET_OPT_IN` is empty, so no world accepts any
  asset yet — every world keeps its procedural path.
- **Governance:** rider/cavalry figures are OFF (no subject class; owner ruling
  required); no sacred/companion depiction, no combat/gore.
- **Tests:** `scripts/model-assets.test.ts` (**8/8**) lock the boundary — empty ⇒
  `null`; invalid entries ignored (missing `sha256`, wrong rights state,
  unshippable subject, `depiction` ≠ `no_people`, missing license); a valid entry
  resolves only with a per-world opt-in and is loaded **once** + instanced with
  shared geometry, from a tiny locally-authored test fixture (test data only).
  `coverage-inventory.test.ts` stays **4/4**; the 15 walkable-world counts are
  unchanged.
- **Honesty:** no asset/mesh/license fabricated; FLUX/TRELLIS stays non-shippable;
  integration becomes a **data-only change** when a licensed pack lands.

### H.G — Per-scene children's artwork plumbing (fail-safe, commission ready)

- **Manifest extended:** `client/public/visual-golden/art/stories/manifest.json`
  gains `"scenePlates": []` (empty; the 45 cover `plates` are unchanged).
- **Resolver:** `services/story-scene-plates.ts` validates each entry (`sha256`
  64-hex, `bytes`, integer `sceneIndex`, a real `direction`,
  `depiction === "no_people"`) and exposes `resolveScenePlate(adaptationId,
  sceneIndex)`. A missing/malformed entry or a missing file ⇒ `null`
  (fail-closed). The shipped plates are read from the governed manifest.
- **Reader (opt-in):** `components/present/StoryTheatre.tsx` renders the current
  scene's plate only when one resolves; otherwise it renders today's
  `StoryStage` — **no DOM/layout change while `scenePlates` is empty**.
- **Coverage:** `kidsArtworkCoverage().scenePlates` now derives from the valid
  shipped plates (still `0`); `coverage-inventory.test.ts` stays **4/4**.
- **Tests:** `scripts/story-scene-plates.test.ts` (**7/7**) — empty ⇒ `null` for
  every story/scene; malformed entries ignored; a valid entry resolves for its
  own scene index only; the reader stays opt-in with the `StoryStage` fallback;
  no binary plate ships.
- **Honesty:** no plate fabricated; FLUX/TRELLIS stays non-shippable; wiring the
  234 commissioned plates becomes a **data-only change**.

### H.H — Seerah scholarly sign-off intake (fail-safe; reviewers pending)

- **Empty governed store:** `artifacts/seerah/review-signoffs.json` =
  `{ "version": "1", "signoffs": [] }` (ships empty).
- **Builder:** `buildSeerahReviewChecklist(signoffStore)` merges valid rows
  (gate ∈ {scholarly, edition}; non-empty `reviewer`/`reviewerRole`; valid ISO
  `reviewedAt`; `decision` ∈ approve | approve_with_notes | request_changes |
  reject). `approve`/`approve_with_notes` fill the record's `humanReview`, close
  the matching checklist item and set `reviewStatus` (`scholarly_reviewed` /
  `edition_reviewed` / `reviewed`); `request_changes`/`reject` record a visible
  rejection but keep the gate **open**. Invalid rows are ignored (fail-closed).
  `summary.humanReview.signed` counts records with the **scholarly** gate closed.
- **No auto-approval, no agent sign-off** (`autoApproval === false`); nothing is
  signed by an agent.
- **Unchanged while empty:** `npm run review:seerah` prints
  `Human review signed: 0 / required 206`; `review-checklist.json` and
  `review-checklist-summary.md` stay **byte-identical**.
- **Tests:** `scripts/seerah-signoffs.test.ts` (6) + the existing lock
  `seerah-review-checklist.test.ts` (8) — **14/14**. Fixed a latent aliasing bug
  on the way: the human/edition checklist items are shared module constants, so
  closing one now **replaces it per record** instead of mutating the shared
  object.

---

## I. TRAE slice — visual-reference + responsive/RTL/dark-light audit (worktree `audit/visual-responsive`)

Executed in a **separate git worktree** off `b47e562` to avoid concurrent writes
with the Base continuation agent.

| ID | Item | Evidence | Status |
| --- | --- | --- | --- |
| I1 | Reference registry | 30 unique refs (20 implemented, 10 reference-only); 12 curated PNGs | INSPECTED |
| I2 | Typography | 3 stacks; rendered body = `Tajawal, Inter, sans-serif`; Google-Fonts `@import` (external dep) | LOCALLY_VERIFIED |
| I3 | Theme dark/light hydration | 80/80 cells | LOCALLY_VERIFIED |
| I4 | Direction RTL/LTR hydration | 80/80 cells | LOCALLY_VERIFIED |
| I5 | Responsive 360–1920, 0 overflow | `artifacts/visual-audit/report.json` (80 cells) | LOCALLY_VERIFIED |
| I6 | `<h1>` on `/library`, `/seerah` | Second `<h1>` = section-entrance overlay (`SectionEntry3D`), transient + `aria-hidden` page behind it — not a defect | INSPECTED (not a defect) |
| I7 | Pixel-parity vs approved references | 12/12 comparisons (coarse signal) — see §J | LOCALLY_VERIFIED (coarse) |
| I8 | 10 reference-only concept targets | Register with completion meaning — see §J | OUTSTANDING (art-asset) |

Report: `docs/production-readiness/FULL_PLATFORM_VISUAL_AUDIT.md`.
Harness: `scripts/capture-visual-matrix.mjs`. Evidence: `artifacts/visual-audit/`.

### J. Reference parity — slice 2 (settled capture)

Report: `docs/production-readiness/VISUAL_REFERENCE_PARITY_AUDIT.md`.
Reference-only register: `docs/production-readiness/REFERENCE_ONLY_TARGETS.md`.
Harness: `scripts/capture-visual-parity.mjs`. Evidence: `artifacts/visual-parity/`
(`report.json` canonical, `report.as-loaded.json` pre-settle forensics, 12
`*-compare.jpg` composites).

| ID | Item | Evidence | Status |
| --- | --- | --- | --- |
| J1 | 12-reference parity harness (route↔reference map, 1672×941, settle wait) | 12/12 compared, `ok:true` | LOCALLY_VERIFIED |
| J2 | High-parity routes reproduce their target composition | `home-compare.jpg` (left/right near-identical); quran/noor/hadith/atlas 77–82 % sim | LOCALLY_VERIFIED |
| J3 | Low-`histMatch` routes explained honestly | dark immersive surfaces (`SeerahChapterStage` doorway, `/sources`, `/relationships`) vs warm illustration references — a design-language difference, no defect | LOCALLY_VERIFIED |
| J4 | Capture-timing forensics | Repeat captures revealed real run-to-run variance (`kids` bright↔dark, `noor` occasional dark) → numbers are timing-sensitive; harness hardened to a stability settle (see J9); reported as coarse signals + composites, never pass/fail | LOCALLY_VERIFIED |
| J5 | Pixel-exact parity claim | **not made** — references are design targets | by design |
| J6 | 10 reference-only concept targets | `REFERENCE_ONLY_TARGETS.md` | OUTSTANDING (art-asset production) |
| J7 | CI on slice commit | Quality Gates `47690948938` success · Visual Golden Verify `47690948786` success (SHA `97ede5c`) | CI_VERIFIED |
| J8 | Independent re-verification of integrated `main` | In `ya-visual-audit` worktree at `0fab69c`: `lint` 0 · `check` 0 · `test:p0` **1058/1058** · `build` 0 (Vite 30.27 s, `dist/index.js` 3.52 MB) · `validate:sources` 0 · `validate:implementation-ledger` 0 · `validate:kids-youtube` 0 · `review:seerah` 0 · `test:mushaf` 0 | LOCALLY_VERIFIED |
| J9 | Harness determinism | `capture-visual-parity.mjs` captures only when two consecutive frames agree within 3/255; two independent repeat runs identical (`kids` 103,106,100 · `noor` 66,77,79), all four `/seerah` captures agree; as-loaded forensics kept in `report.as-loaded.json` | LOCALLY_VERIFIED |
| J10 | CI on final parity slice (`29e00ce`) | Quality Gates `47709534756` success · Visual Golden Verify `47709534753` success; independent gate re-run lint/check/`test:p0` 1062/build all 0 | CI_VERIFIED |
| J11 | Reconciliation to current `main` + independent Hadith boundary check | Ledgers + `FINAL_PRODUCTION_READINESS_REPORT.md` reconciled to `c3487e5` (15 walkable worlds, parity delivered, blockers unchanged; `c3487e5` CI Quality Gates `47710845529` · Visual Golden `47710845505` green). Independent HTTP check `/api/content/hadith/status` → `collectionCount:6`, `localSampleCount:4`, `fullCorpusAvailable:false`, `fullCorpusBlocker:credentials_rights_editorial_review` (Sunnah.com `credential_blocked`, Dorar `external_reference_only`) — six canonical collections present, full corpus honestly rights-gated | LOCALLY_VERIFIED · CI_VERIFIED |

## K. v0.4 takeover — post-merge verification of P02 (2026-12-15)

Recovery/verification pass on the canonical worktree
`_worktrees/main-verification-20261213` at `d9bd62fe` (merge of PR #162). No new
feature work was started; this section records only what was rebuilt, served,
exercised and measured on the merged SHA. External evidence root:
`D:\Temp\opencode\seerah-v04-forensics\` (forensic inventory + cleanup ledger);
runtime evidence under `D:\Temp\opencode\seerah-v04-postmerge\` and
`D:\Temp\opencode\seerah-v04-visual-phone\`.

| ID | Item | Requirement | Status | Evidence |
| --- | --- | --- | --- | --- |
| K1 | Canonical state | local `main` == `origin/main` == `d9bd62fe`, upstream `+0 -0`, worktree clean | INTEGRATED | `git status --porcelain=v2 --branch`; `git ls-remote origin refs/heads/main` |
| K2 | PR #162 integrity | MERGED, merge commit `d9bd62fe`, head `403f3b93`; `quality`, `verify`, `verify-public-contracts`, Vercel Preview Comments all SUCCESS | CI_VERIFIED | `gh pr view 162 --json statusCheckRollup` |
| K3 | Production record | deployment `8557290939`, sha `d9bd62fe`, environment `Production`, state `success`, `2026-12-15T04:33:13Z`; live alias `/api/health` HTTP 200 with `persistence:"postgres"` | PRODUCTION_VERIFIED (deployment record; alias does not expose deployment id) | GitHub Deployments API + live request |
| K4 | Build on merged SHA | `npm run build` exit 0 in 77.2 s, `dist/index.js` 3,793,489 B; worktree clean after build | LOCALLY_VERIFIED | build log |
| K5 | P02 runtime verifier on merged SHA | `scripts/verify-seerah-universe-p02.mjs` exit 0, **20/20 checks**, 0 console errors, 0 failed requests, 194.8 s | LOCALLY_VERIFIED | `seerah-v04-postmerge\report.json` sha256 `19A034D8E95C522DA83F1B44280191CD4302E095814E070621F26FE0BD700B48` |
| K6 | Desktop visual 1440×900 | Badr entry + after-walk + Uhud dock travel render the authored 3D world (palms, tents, terrain, mountain/sky); dock `data-visual="universe-mode-scene"`, scene `badr-valley` | LOCALLY_VERIFIED | `00-badr-entry.png` sha256 `C002F0A0A67243F4518878223A6CB96FC1165BE14B049ADC1823B2688BB2EF14`; `02-uhud-after-dock-travel.png` sha256 `A60FE4A9B62BC8D5B365FBE6C44F63E5B697A5B600D073B3C254021BBCE0B6DA` |
| K7 | Phone matrix 390×844 | Badr ready with no horizontal overflow and 0 errors; `/hadith` renders; `/seerah/world` legacy still renders; `/seerah/universe` without `universe=1` redirects to `/seerah/world` (opt-in by design) | LOCALLY_VERIFIED | `seerah-v04-visual-phone\visual-report.json` (5 cases, all `ok:true`, 0 console/page errors, 0 failed requests) |
| K8 | Resource recovery | 2,220,418,312 B over 123,188 files of regenerable `node_modules`+`dist` removed from 3 inactive worktrees; no tracked file touched; K: 3.02 → 5.42 GB free | LOCALLY_VERIFIED | `CLEANUP_LEDGER.md` C-02/C-04/C-05 |
| K9 | Unique-work preservation | `Base` @ `687ea4fc` untouched (6 modified + 27 untracked entries): bundle `safety.bundle` sha256 `62CB2FE3191B46F32AAE6EA8B34BFF759700B8B8872008AAA805FAC7F72870E6`, 525-item manifest (330,708,912 B) hashed outside the repo | INSPECTED · PRESERVED — merge BLOCKED pending owner review | `seerah-evidence\...\GIT_PRESERVATION.json`, `PRESERVATION_MANIFEST.json` |
| K10 | Open limitations | floating-origin rebase never exercised live (80.27 m displacement < 4096 m threshold, `rebases:0`); no local `.vercel/project.json` or CLI; 30+ older branches with unique patches preserved on `origin` but unmerged | OPEN / BLOCKED | `FORENSIC_INVENTORY.md` §7–8 |

Forensics: the first preview server and verifier run were killed by an OpenCode
host restart after writing `01-badr-after-walk.png` but before `report.json`. The
server was restarted from the same `d9bd62fe` and the full run repeated; no partial
output was counted as a pass. WebGL ran on SwiftShader in this environment, and the
same run's lifecycle/disposal assertions passed, so the earlier SwiftShader
ambiguity is closed by evidence rather than assumption.

## L. v0.4 takeover — P02a deterministic tour + benchmark harness (2026-12-15)

P02a was delivered from `cd61d55f` on branch
`feat/seerah-universe-p02a-tour-harness-20261215` and merged as
`ddb77f5480cdc8848d3acb99076e8a6ea6d325c1` (PR #164, merged
`2026-12-15T07:26:43Z`). Scope is tooling, protocol and evidence only: no scene,
content, database, RLS or migration change. Runtime evidence lives outside the
repository under `D:\Temp\opencode\seerah-p02a-evidence\`.

| ID | Item | Requirement | Status | Evidence |
| --- | --- | --- | --- | --- |
| L1 | PR #164 | MERGED at `ddb77f54`, head `8de0624f`; 9 files, +1,532/−0; `quality` 4m16s PASS, `verify` 3m59s PASS, `verify-public-contracts` 1m7s PASS, new `tour` 4m31s PASS, Vercel preview PASS | CI_VERIFIED | `gh pr checks 164` |
| L2 | Local main invariant | `HEAD == origin/main == ddb77f54`, upstream `+0 -0`, main worktree clean after `git pull --ff-only` | VERIFIED | `git status --porcelain=v2 --branch`; `git rev-parse HEAD origin/main` |
| L3 | Tour runner | Fixed route `/seerah/universe?universe=1&scene=badr-valley&view=entry&diag=1`; fixed ENU teleport `(-80,0)`; station travel to `desert-camp`; dock travel to `uhud-mountain`; exit. Fixed `1440×900`, DPR 1, `ar`, `Asia/Riyadh`, dark; SwiftShader; writes `tour.json` + 5 PNGs through CDP | IMPLEMENTED | `scripts/seerah-universe-tour.mjs` |
| L4 | Local two-run reproducibility | 2 runs × **15/15** checks, 0 console errors, 0 failed requests, comparison **0 differences**, 135.1 s total (≈ 68 s/run); stable values: teleport travelled `93.53 m`, max `80.273 m`; disposals `58/58` + `65/65`; `residualGeometries 0`; `residualTextures 1`; `clean:false`; final disposed | LOCALLY_VERIFIED | `seerah-p02a-evidence\tour-prod-3\verification.json`, `run-1/`, `run-2/` |
| L5 | CI two-run reproducibility | `Seerah Universe Tour & Benchmark` PASS in 4m31s: both runs **15/15**, 0 errors, **0 differences**, 64.9 s wrapper; benchmark measured on the same job | CI_VERIFIED | run `49487294176` job `152345041502` |
| L6 | Benchmark baseline (local) | 120 frames after 30 warm-up: p50 `716.7`/`716.6 ms`, p95 `783.3`/`800.0`, p99 `833.3`/`833.3`; draw calls `456/458` and `455/458`; triangles `362,373`/`363,245`; geometries `132`; textures `17`; programs `31`; heap `39.6 MB` flat; 0 errors; durations 152.4/147.0 s | MEASUREMENT ONLY — no target asserted | `bench-prod-3\bench.json`, `bench-prod-4\bench.json` |
| L7 | Benchmark on CI | same protocol: p50 `683.3 ms`, p95 `716.7`, p99 `733.4`; draw `455/458`; triangles `362,373`/`363,245`; 0 errors | MEASUREMENT ONLY — host differs from local baseline | run `49487294176` benchmark step log |
| L8 | Quality gates | `npm run test:seerah:tour` **12/12**; targeted eslint exit 0; `npm run lint` 0 errors (1 pre-existing warning in `scripts/capture-library-parity.mjs`); `npm run check` exit 0; `npm run build` exit 0 in 32.24 s | LOCALLY_VERIFIED | command logs this session |
| L9 | Defects fixed during P02a | `round` undefined inside `page.evaluate`; `browser.close()` hang under SwiftShader (15 s race + explicit exit); entry origin/geo publication race now awaited; bench `renderer.getSize()` TypeError (`THREE.Vector2` required); verify wrapper summary lost `report.passed` | IMPLEMENTED | commit `8de0624f` |
| L10 | Open limitations | no FPS/memory target asserted; SwiftShader numbers are harness baselines, not device performance; floating-origin rebase still unexercised (`rebases:0`, 80.273 m < 4096 m); CI workflow is non-required and path-filtered | OPEN | `docs/seerah-universe/benchmarks/targets.md` |
| L11 | Production | Vercel deployment records `8560271255` (sha `ddb77f54`, success `2026-12-15T07:28:52Z`) and `8560396628` (sha `d46f0a05`, success `2026-12-15T07:35:35Z`); live smoke HTTP 200, `phase:"ready"`, scene `badr-valley`, 2 canvases, 0 console/page errors, 0 failed requests, 26.5 s; `/api/health` 200 `persistence:"postgres"` | PRODUCTION_VERIFIED (deployment record; alias→deployment id not locally provable) | Deployments API; `seerah-p02a-evidence\prod-smoke\smoke.json`, `prod-universe-1440.png` |