# Living Seerah Universe — Implementation Status Ledger

Owner: Eng. Sadek Elgazar. Repository: `daynightae-cmyk/YaRasoolAllah`.
Canonical baseline commit: `05f00ccac6387e142afa72ab213c14d365450ce0` (main, PRs #168–#171 merged).

Status vocabulary (spec §35): **Implemented** · **Partially implemented** · **Not implemented** ·
**Blocked** · **Requires external assets** · **Requires additional historical verification**.

This ledger records independently executable patches. It does not repeat the closed merge/
reconciliation phase (see `D:\Temp\knox-audit\YRA\2026-12-15\LOCAL-RECONCILIATION\FINAL-LOCAL-RECONCILIATION.md`).

> P03a is recorded in the sibling PR `feat/p03a-stable-identities-20261215`. The two records are
> reconciled on merge; this file is written to be merged into one ledger.

---

## P04 — Asset registry and validation

- **Patch ID:** P04
- **Status:** **Implemented** (registry, ledger, headless GLB/validator gates and fixture rejection
  shipped and tested). The seven existing static props are `candidate`, not `accepted` (human
  review + P05a pending).
- **Reused existing code:** `client/public/assets/3d/living-world/manifest.json` (runtime loader
  manifest), `scripts/world-assets.test.ts`, `client/src/visual-golden/components/seerah/world/WorldSceneRegistry`
  (scene ids), `scene-packages/badr-valley/scene.manifest.json` (living-prop compatibility).

### Changed / new files

| File | Change |
|---|---|
| `shared/assets/asset-ledger.ts` | New. Ledger schema, asset classes/lifecycle/rights/religious-safety, species taxonomy, shippability rules. |
| `assets/ledger.json` | New. Canonical ledger for the 7 GLBs (identity, hashes, provenance, validation, scenes, lifecycle). |
| `scripts/generate-asset-ledger.ts` | New. Deterministic ledger generator from the runtime manifest. |
| `scripts/asset-ledger-validation.ts` | New. Headless validator: disk/hash/GLB/extension checks, gate enforcement, manifest cross-check, species+scene compatibility. |
| `scripts/validate-asset-ledger.ts` | New CI CLI (`npm run validate:assets`). |
| `scripts/world-asset-ledger.test.ts` | New. 11-test contract suite incl. invalid/missing/duplicate/unlicensed fixtures. |
| `package.json` / `.github/workflows/quality.yml` | Added `validate:assets`/`generate:assets` and a Quality Gates step + `test:p0` coverage. |

### Gates implemented

Canonical identity; source + derived SHA-256 and byte parity; provenance (provider/model/taskId/
toolVersions, explicit `null` where unrecorded); glTF 2.0 container + triangle/animation/skin parity;
unit scale (metres); allowed mesh extensions; licence + religious-safety states; species taxonomy
(animal vs plant); scene compatibility (declared scenes resolve; Badr living props must be backed);
derived-asset lineage (`derivedFrom` resolves); lifecycle gating (`accepted` requires a passing
validation). Duplicate/missing/tampered/unlicensed/mis-species assets are rejected.

### Evidence

- `docs/seerah-universe/evidence/P04/asset-ledger-validation.json` (PASS, 7 records, 0 errors).
- `npm run test:assets` → 20/20 pass across P04 + P04a.

### Blockers / owner decisions

- Real generation task ids are not recorded in-repo → `taskId: null` (honest, not fabricated).
- The seven props are `candidate`; promotion to `accepted` needs human/visual review and the P05a
  crowd-technique decision (they are static, zero-skin/zero-animation props).

---

## P04a — Licensing and procurement

- **Patch ID:** P04a
- **Status:** **Implemented** (licence snapshot store, permission flags, attribution, credits
  generator, blocked-asset reporting, denied-terms enforcement).
- **Reused existing code:** `artifacts/production-audit-20261210/07_LIVING_WORLD_ASSET_CONTRACT.md`
  §2 (recorded rights clearance) as the licence basis; existing manifest licence/attribution fields.

### Changed / new files

| File | Change |
|---|---|
| `shared/assets/licensing.ts` | New. Licence-record schema, deny-list, review findings, deterministic Credits generator. |
| `assets/licenses/licenses.json` | New. Licence snapshot store (1 record: `nvidia-nim-output`). |
| `assets/licenses/nvidia-nim-output.snapshot.md` | New. Hash-pinned clearance-record snapshot. |
| `assets/CREDITS.generated.md` | New. Generated Credits content. |
| `scripts/generate-credits.ts` | New. Credits + blocked-asset report (`npm run generate:credits`). |
| `scripts/world-asset-licensing.test.ts` | New. 9-test suite (snapshot hash, denied terms, unknown licence, credits). |

### Honest limitations

- The upstream NVIDIA licence **text** is not present in-repo; the snapshot is a
  `project-clearance-record` and `upstreamLicenseTextAvailable: false`. Per §17 this must be
  upgraded to the exact vendor text when obtained.
- Attribution is required and surfaced through the generated Credits view.

### Evidence

- `npm run test:assets` (P04a block) → pass; `assets/CREDITS.generated.md` committed.
- `npm run validate:assets` incl. licence store → PASS.

---

## Next eligible patches

With P03a and P04/P04a implemented, **P05 (rendering quality)** is the next eligible frontier,
followed by **P05a (crowd animation PoC)** — a hard gate before any P12–P16/P19 production baking.
