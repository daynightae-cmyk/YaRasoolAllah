# `/kids` — YRA 08 parity & zero-scroll evidence (2026-12-12)

Branch: `feat/kids-yra08-noscroll-20261212`
Base: `6654aa3b972933a1479f4528b939a9595525b297` (`origin/main` at session start)
Implementation HEAD: `3668633112e4648d2b1d58f3b5b746d91762b89d`
Runtime: local dev server `http://127.0.0.1:3010` (Vite + Express; port 3000 was held by an unrelated local project), Arabic, dark theme, Playwright `deviceScaleFactor: 1`, splash ceremony detached and fonts ready before every capture.

## 1. Reference identity (owner authority)

| Item | Value |
|---|---|
| Owner reference | YRA 08 — `YRA_ULTIMATE_MULTIPLATFORM_PACK/YRA_REFERENCE_PACK/01_PRIMARY_UI/08_children.png` |
| SHA-256 | `D4A335439E23B26F24B83219D67EA4FEED7EE6E289A732260C459AD4DCE259DF` |
| Dimensions | 1672×941 |
| Committed CI copy | REF-05 — `docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/kids/REF-05-islamic-kids-world.png` |
| REF-05 SHA-256 | `db6a92410c285efe37b1e65e5ba6510eb75e5b084556d4bece741af967ad8dc2` |
| YRA 08 vs REF-05 | Downscaled MAD 0.0, 100% similarity (different PNG encoding; same composition). Verified 2026-12-12. |
| REF-11 | Kept as `historical`; not deleted, not rendered. |

`layout.json` records both hashes (`reference` = committed REF-05, `ownerAuthority` = YRA 08) so the CI pin stays verifiable while the owner reference is explicit.

## 2. Delivered behaviour

- **Desktop (≥1280px wide and >760px tall):** the measured reference composition is unchanged — 66px top bar, 175px sidebar, canvas `1497×875` at `x=175,y=66`, hero `1139×428`, eight arched portals, four feature cards, five-item dock.
- **Compact stage (`≤1100px` wide or `≤760px` tall):** the hub is **one block, exactly one viewport**. `.canvas` is `height: calc(100svh - 60px - 66px)` — the live 60px top bar above, the live 66px dock below — and `overflow: hidden`. Nothing in the section scrolls.
  - Journey strip: one compact 58px line (avatar, title, measured ring + progress).
  - Eight portals: fixed-height 4×2 grid, `height: clamp(150px, 22vh, 190px)`.
  - Four feature cards: fixed 96px row; `≤720px` becomes a 2×2 grid `height: clamp(118px, 18vh, 154px)` — never a third row. Artwork stays as a full-bleed plate behind a right-hand scrim.
  - On 900–1100px (and short laptops) the portals use the reference's 8×1 row at 96px.
  - Landscape (`≤560px` tall, `≥640px` wide): two-column grid (hero + journey/portals, feature row beneath) that still fills exactly one viewport; the journey strip yields at `≤400px` height.
  - `≤400px` wide: the wordmark yields and the crest + all controls remain.
- **Deeper worlds open from inside the block.** `[data-kids-panel="deep"]` is an in-stage overlay that owns its own scroll; on compact it is a fixed sheet between the top bar and the dock. `scrollPanelTo` moves the panel only — no `scrollIntoView`, and the document/`#main-content` never move. Panel scroll resets on world change; the back control is sticky, visible and clickable; the dock stays hit-testable.
- "Start learning" opens the stories world at its top; "Explore all stories" scrolls inside the panel to the governed shelf.
- ≤640px the Anees companion sits over the hero's tree corner instead of covering the title; in landscape it moves to the hero's top-left.

This supersedes the earlier compromise where the compact hub scrolled inside `#main-content`.

## 3. Measured zero-scroll matrix (real Playwright, 18 viewports)

`verify-oneblock-report.json` — every case waited for `[data-kids-reference="REF-05"]`, splash detach and `document.fonts.ready`.

| Viewport | document | `#main-content` | canvas | cards inside canvas | page scroll | horizontal overflow | console errors |
|---|---|---|---|---|---|---|---|
| 1672×941 | 941 / 941 | 941 / 941 | 1497×875 @175,66 | 12 / 12 | none | none | 0 |
| 1440×900 | 900 / 900 | 900 / 900 | 1265×834 | 12 / 12 | none | none | 0 |
| 1366×768 | 768 / 768 | 768 / 768 | 1191×702 | 12 / 12 | none | none | 0 |
| 1280×800 | 800 / 800 | 800 / 800 | 1105×734 | 12 / 12 | none | none | 0 |
| 1280×720 | 720 / 720 | 720 / 720 | 1280×594 | 12 / 12 | none | none | 0 |
| 1024×768 | 768 / 768 | 768 / 768 | 1024×642 | 12 / 12 | none | none | 0 |
| 1024×600 | 600 / 600 | 600 / 600 | 1024×474 | 12 / 12 | none | none | 0 |
| 900×800 | 800 / 800 | 800 / 800 | 900×674 | 12 / 12 | none | none | 0 |
| 834×1112 | 1112 / 1112 | 1112 / 1112 | 834×986 | 12 / 12 | none | none | 0 |
| 812×375 | 375 / 375 | 375 / 375 | 812×249 | 12 / 12 | none | none | 0 |
| 768×1024 | 1024 / 1024 | 1024 / 1024 | 768×898 | 12 / 12 | none | none | 0 |
| 740×360 | 360 / 360 | 360 / 360 | 740×234 | 12 / 12 | none | none | 0 |
| 430×932 | 932 / 932 | 932 / 932 | 430×806 | 12 / 12 | none | none | 0 |
| 390×844 | 844 / 844 | 844 / 844 | 390×718 | 12 / 12 | none | none | 0 |
| 375×667 | 667 / 667 | 667 / 667 | 375×541 | 12 / 12 | none | none | 0 |
| 360×800 | 800 / 800 | 800 / 800 | 360×674 | 12 / 12 | none | none | 0 |
| 320×568 | 568 / 568 | 568 / 568 | 320×442 | 12 / 12 | none | none | 0 |
| 844×390 | 390 / 390 | 390 / 390 | 844×264 | 12 / 12 | none | none | 0 |

All eight portals, all four feature cards and all five dock items remain in the single block at every size. `#main-content` is exactly the viewport; its scroll height is never larger.

## 4. Deep-world behaviour (real clicks, 4 viewports)

Clicked `[data-kids-dock="rank"]`, measured, scrolled the panel to its end, then clicked the visible back control (`verify-oneblock-report.json` → `deep`).

| Viewport | panel rect | panel scroll | document/main scroll | back visible | dock hit-test | after back |
|---|---|---|---|---|---|---|
| 1672×941 | 175,66 1497×875 | 1398 / 875, scrollTop 523 | 0 / 0 | yes | yes | panel hidden, hub restored, 0 scroll |
| 1024×768 | 0,60 1024×642 | 1261 / 641, scrollTop 620 | 0 / 0 | yes | yes | panel hidden, hub restored, 0 scroll |
| 390×844 | 0,60 390×718 | 2008 / 717, scrollTop 1291 | 0 / 0 | yes | yes | panel hidden, hub restored, 0 scroll |
| 844×390 | 0,60 844×264 | 1433 / 263, scrollTop 1170 | 0 / 0 | yes | yes | panel hidden, hub restored, 0 scroll |

`document.documentElement.scrollTop` remained 0 after every panel scroll. The page never moves while a child reads; only the in-block panel does.

## 5. Pixel comparison vs YRA 08 (honest)

Artifacts: `inline/parity-side-by-side-1672.jpg`, `inline/parity-overlay-50-1672.jpg`, `inline/parity-diff-x2.2-1672.jpg`, `parity-pixel-report.json`. The desktop composition is unchanged by the compact-stage work.

- Live capture: `final-1672x941-hub.png` (1672×941, SHA-256 `ea7f438ef5e98936b50ebf4e81a7534fda6b9a2d65c1af122c1baebd5e8394e4`); current equivalent `hub-1672x941.png` has the same geometry (`canvas 1497×875 @175,66`, `hero 1139×428`).
- Global MAE/MAD: **42.17 / 255** over all channels. This is expected: the live surface is a DOM rebuild over clean art tiles and CSS chrome, while YRA 08 is a painted raster. The metric is not a pixel-parity claim.
- Structural regions that reproduce best: hero art band MAD **14.67**; the kids, open book, robot, lantern, title, banner and welcome bubble align with the reference (`inline/crop-hero-kids.jpg`).
- Known deltas, visible and intentional/acknowledged:
  - Journey card: live is a translucent card with measured real progress (0% on a fresh device); the painted reference shows the ambition figure 72%. Live never prints the painted 72%.
  - Sidebar medallion: arched gold frame in live vs circular gem-set medallion in the reference. Same kids art and title.
  - Portal/bottom-card frames and line icons are cleaner CSS/lucide renditions, not painted ornaments.
  - Typography renders with the project's live Cairo/Tajawal stack; the reference's lettering is painted.
- Verdict: **composition, information architecture, geometry and hero identity match the owner reference; chrome/ornament and painted texture do not claim pixel identity.** No screenshot is used as the page background; the composition test enforces this.

## 6. Verification assets

- `hub-<viewport>.png` — 18-viewport zero-scroll matrix (raw, untracked).
- `deep-<viewport>.png`, `deep-<viewport>-scrolled.png` — in-block deep worlds and back-to-hub.
- `verify-oneblock-report.json` — the matrix + deep measurements above.
- `oneblock-report.json` — earlier 13-viewport hub pass, consistent results.
- `gates/` — full quality-gate logs.
- `inline/` — 5.28MB compressed JPEG set committed with this note (`hub-1672x941.jpg`, `hub-1440x900.jpg`, `hub-1024x768.jpg`, `hub-1024x600.jpg`, `hub-768x1024.jpg`, `hub-390x844.jpg`, `hub-320x568.jpg`, `hub-844x390.jpg`, `deep-1672x941.jpg`, `deep-390x844.jpg`, `deep-844x390.jpg`, parity crops).
- Raw evidence: 161 PNGs / 148.4MB in this folder, intentionally untracked. The local `.gitignore` keeps them out of Git while allowing the lightweight set above.

## 7. Quality gates

| Gate | Result | Log |
|---|---|---|
| `npm run check` | **PASS** (tsc, exit 0) | `gates/check.txt` |
| `npm run test:p0` | **PASS** — 1168 tests, 146 suites, 0 fail (includes the new one-block assertion) | `gates/test-p0.txt` |
| `npm run build` | **PASS** — vite + server bundle, exit 0 (existing chunk-size advisory only) | `gates/build.txt` |
| `npm run lint` | **PASS** — 0 errors, 1 pre-existing warning in `scripts/capture-library-parity.mjs` (unused `MANIFEST`, untouched by this branch) | `gates/lint.txt` |
| `npm run validate:sources` | **PASS** — 21 sources, 13 rights records, 12 provider resources, 59 works, 150 digital versions, 20 provider policies, 45 children adaptations, 0 rights-cleared audiobooks, 0 cleared media assets | `gates/validate-sources.txt` |
| `npm run review:seerah` | **RUNS CLEAN, scholarliness remains open** — 206 records, human review 0/206; technical 1527 verified, 459 open, 47 records with open non-human items | `gates/review-seerah.txt` |

## 8. Git & PR state

- Implementation commit: `3668633112e4648d2b1d58f3b5b746d91762b89d` — `fix(kids): keep the YRA 08 hub one viewport with zero scroll` (`KidsWorldScene.module.css`, `scripts/kids-page-composition.test.ts`).
- Previous slice: `d82e0ba03ef0f202c30c5afd466ad383d8a979a7` — in-stage worlds, panel-only scrolling, reference parity.
- Evidence commit: `51cc265ba6e3ba9c25be6ee67c2ac14d0004dbac`; diff-hygiene commit `728f17e358299825f2af612b43299c0cd43bcbd1`.
- Branch `feat/kids-yra08-noscroll-20261212` is pushed to `origin`; **PR #140** is open against `main` (head `728f17e3`, mergeable): https://github.com/daynightae-cmyk/YaRasoolAllah/pull/140
- Base `main` and `origin/main` remain `6654aa3b972933a1479f4528b939a9595525b297`. **No merge, no production deploy.**

## 9. CI & preview

- GitHub Actions `quality` — **PASS** (3m48s): https://github.com/daynightae-cmyk/YaRasoolAllah/actions/runs/48891041532
- GitHub Actions `verify` — **PASS** (3m43s): https://github.com/daynightae-cmyk/YaRasoolAllah/actions/runs/48891041467
- Vercel preview deployment for head `728f17e3` completed (`dpl_5LX4c7X9U8io8DqBLf5ZHrafYtXy`, team `knuux7-3141`, project `ya-rasool-allah`). This is a **preview**, not production proof.
- Preview runtime re-check was attempted and is **not claimed**: deployment protection returned `403` and third-party requests failed, so the `/kids` surface never reached `REF-05` in that context. Local Playwright evidence above remains the verified runtime evidence.
- Production `ya-rasool-allah.vercel.app` still serves the old build; production READY state, source SHA and aliases are not verified (no Vercel token/project link in the repo).

## 10. Not claimed

- No merge, no production deployment, no production SHA proof. Production is still the old deployment until the owner approves a release.
- The live page is not claimed to be pixel-identical to YRA 08; the measured differences are documented in section 5.
- Seerah sign-off, media rights, production Vercel project proof and PAT rotation remain owner-level blockers outside this visual slice.
