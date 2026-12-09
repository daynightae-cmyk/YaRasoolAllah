# Hadith phase reference-parity evidence — 2026-12-09

**Route:** `/hadith` · **Reference:** `04_hadith_hall` (approved) · **Verdict:** `artifacts/reference-parity/hadith/verdict.md`

## What changed since last checkpoint

1. **Gate art tiles from the approved reference.** `HadithWisdomHall.tsx` now renders each gate tile as an art tile (`<span class="gateArt">`) cropped from `04_hadith_hall.png`, over which the live Arabic + English copy sits. The art is never the whole reference and never carries a caption — per the composition contract.
   - Files added: `client/public/hadith/ref/gate-{collections,narrators,verification,isnad,themes,compare}.jpg` (crops at 172×154 from reference coordinates x = 332–1624, y = 306–460).
   - CSS: `gateArt` uses `background-size: 100% auto`, `background-position: top center`, plus a `mask-image` gradient so the tile fades into the dark hall below the copy.
2. **Correct served count copy.** `HadithPage.tsx` now quotes `٣٤٬١٥٣ حديثًا` (served total, 6 collections) instead of the raw edition card count `٣٤٬٥٣٢`; integrity test asserts this.
3. **Production static-handler fix.** `server/vite.ts`: `express.static(distPath, { redirect: false })` so public asset folders (`/kids`, `/hadith`) no longer 301-redirect bare SPA routes to `/kids/`/hadith/`, stranding deep links. Guarded by `scripts/public-shell-routes.test.ts`.
4. **Lint globals for Playwright helpers.** `eslint.config.js` enrolls `globals.browser` for `capture-kids-parity.mjs`, `capture-hadith-parity.mjs`, `verify-kids-interactions.mjs` (their `page.evaluate` callbacks run `document`/`window` in Chromium).

## Verification performed

- `npx tsc --noEmit` — pass.
- `npm run lint` — pass (no errors).
- `npm run build` — pass (Vite + esbuild).
- Targeted hadith tests (8 suites, 42 tests) — pass, including the new served-count assertion in `scripts/hadith-corpus-integrity.test.ts`.
- Production smoke on `http://127.0.0.1:3100` (`CI=true ALLOW_EPHEMERAL_PERSISTENCE=1`):
  - `/kids` → 200, `/hadith` → 200 (no 301 redirect from asset-folder collision).
  - `/hadith`: hall + shelf mount, scope boundary text present, 6 gates, no console errors, `scrollW === viewportW`.
- Real-browser captures via `scripts/capture-hadith-parity.mjs 03 http://127.0.0.1:3100` — 5 viewports + metrics written to `artifacts/reference-parity/hadith/`.

## Git state

- Branch: `main` (= `origin/main` = `6bb9190`).
- Working tree dirty with all Hadith-phase work: `.gitignore`, `InstitutionShell.tsx`, `HadithPage.tsx/.module.css`, `HadithCorpusShelf.tsx/.module.css`, `hadith-corpus.ts`, `HadithWisdomHall.tsx/.module.css`, `WingStart.tsx`, `package.json`, tests, `server/vite.ts`, `eslint.config.js`, `scripts/public-shell-routes.test.ts`, new corpus assets (`client/public/data/hadith/`, `client/public/hadith/`), new components/services/builder/capture scripts, `artifacts/reference-parity/hadith/`.
- Nothing committed or pushed yet for this phase.

## Next

- Commit everything and `git push origin main`; keep `main` green; record any blocker in `docs/evidence/BLOCKERS_20261209.md`.
- Then proceed to handoff plan phases: Library/Archive next.
