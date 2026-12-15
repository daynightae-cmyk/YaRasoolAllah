# Living Seerah Universe — Implementation Status Ledger

Owner: Eng. Sadek Elgazar. Repository: `daynightae-cmyk/YaRasoolAllah`.
Canonical baseline commit: `05f00ccac6387e142afa72ab213c14d365450ce0` (main, PRs #168–#171 merged).

Status vocabulary (spec §35): **Implemented** · **Partially implemented** · **Not implemented** ·
**Blocked** · **Requires external assets** · **Requires additional historical verification**.

This ledger records independently executable patches. It does not repeat the closed merge/
reconciliation phase (see `D:\Temp\knox-audit\YRA\2026-12-15\LOCAL-RECONCILIATION\FINAL-LOCAL-RECONCILIATION.md`).

---

## P03a — Stable identities and historical bindings

- **Patch ID:** P03a
- **Status:** **Implemented** (contract, validation and import-graph enforcement shipped and tested;
  the governed-claim corpus for Badr is intentionally minimal and remains `pending` review).
- **Reused existing code:** `shared/seerah/scene-manifest.ts` (P03 manifest schema),
  `client/src/visual-golden/components/seerah/world/scene-manifest-adapter.ts` (P03 adapter),
  `client/src/data/seerah/*` (governed history database), `scene-packages/badr-valley/scene.manifest.json`.
  No existing scene architecture was rewritten.

### Changed / new files

| File | Change |
|---|---|
| `shared/seerah/stable-id.ts` | New. Stable ID grammar + permanence-enforcing registry. |
| `shared/seerah/subject-index.ts` | New. Scene-owned, engine-neutral immutable subject index. |
| `shared/seerah/claim-record.ts` | New. Claim-record schema (§22.2) + render-reference rejection. |
| `shared/seerah/binding-table.ts` | New. Scene-owned binding table schema (§22.4) + resolver (§22.5 findings). |
| `client/src/visual-golden/components/seerah/world/subject-index-adapter.ts` | New. Manifest → subjects (scene side). |
| `scene-packages/badr-valley/bindings/subjects.json` | New. Frozen stable scene-subject index (26 subjects). |
| `scene-packages/badr-valley/bindings/claims.json` | New. Scene-owned claim binding table (4 claims). |
| `scene-packages/badr-valley/history/record.json` | New. Engine-neutral claim records (4 claims, cited). |
| `scripts/generate-scene-subjects.ts` | New. Deterministic subject-index generator. |
| `scripts/seerah-p03a-identity.test.ts` | New. 18-test contract suite incl. import-graph enforcement. |
| `package.json` | Added `test:seerah:identity`, `generate:scene-subjects`; added the suite to `test:p0`. |

### Contracts implemented

- **Immutable stable IDs:** `<category>:<segment>[:<segment>]`; scene subjects are
  `category:sceneId:localId`. The registry is idempotent for identical metadata and rejects
  recycling, repurposing and removal (incl. against a frozen baseline).
- **Claim records with stable subject references (§22.2):** claims reference history subjects
  (`event|person|place|era|source`) by stable ID, cite work-level sources, and are rejected if any
  key indicates a render/scene reference anywhere in the tree.
- **Scene-owned subject binding tables (§22.4):** `claimId -> [scene subject ID]`, parsed strict.
  The resolver joins claims ↔ subjects and emits explicit findings.
- **Unsupported-detail rule (§22.5):** every reviewed claim either resolves to real scene subjects
  or yields a finding (`claim-without-binding`, `unknown-subject`, `subject-wrong-scene`,
  `empty-binding`, `binding-for-unknown-claim`, `unsupported-reference`); unbound scene subjects
  are reported informationally as auto-labelled `artistic-reconstruction`.
- **Import-graph enforcement:** a static walker proves the history layer
  (`client/src/data/seerah/**` + the four `shared/seerah` history modules) reaches neither
  `visual-golden`, `components`, `scene-packages` nor the Three.js renderer.

### Evidence

- Graph verification (pre-change baseline, PASS, 50 nodes / 123 edges / P30 finding):
  `docs/seerah-universe/evidence/P03a/graph-verify.json`
- Contract suite: `scripts/seerah-p03a-identity.test.ts` — 18/18 pass
  (`docs/seerah-universe/evidence/P03a/identity-tests.txt`).
- `npm run test:seerah:identity`; included in the CI `test:p0` gate.

### Remaining dependencies / blockers

- The Badr history record carries four governed claims citing existing
  `client/src/data/seerah` sources; **scholarly review is `pending`**. This is not a blocker for
  P03a (the contract is engine-complete) but must be resolved by the historical-review workflow
  (P29c) before the scene can be called historically verified.
- Scene subject categories currently cover anchor/group/prop/camera. Badr has no `group` or
  `camera` subjects yet (empty populations/camera presets), so those categories are exercised by
  fixtures only.
- P30 remains `REVIEW_REQUIRED` (`P30-NARROWING-TRANSITIVE-001`); unchanged by this patch.

### Owner decisions needed

- Approve the per-scene governed-claim authoring scope (which claims are in scope for Badr) before
  the historical-review workflow signs them off.

---

## P04 — Asset registry and validation

- **Patch ID:** P04
- **Status:** **Implemented** (registry, ledger, headless GLB/validator gates and fixture rejection shipped and tested).
- **Reused existing code:** `client/public/assets/3d/living-world/manifest.json`, `scripts/world-assets.test.ts`, `WorldSceneRegistry` (scene ids), `scene-packages/badr-valley/scene.manifest.json` (living-prop compatibility).

### Changed / new files

| File | Change |
|---|---|
| `shared/assets/asset-ledger.ts` | New. Ledger schema: asset class, lifecycle, rights, religious safety, species taxonomy, shippability. |
| `assets/ledger.json` | New. Canonical ledger for the 7 GLBs (identity, hashes, provenance, validation, scenes, lifecycle). |
| `scripts/generate-asset-ledger.ts` | New. Deterministic ledger generator from the runtime manifest. |
| `scripts/asset-ledger-validation.ts` | New. Headless validator (disk/hash/GLB/extension gates, gate enforcement, manifest cross-check, species+scene compatibility). |
| `scripts/validate-asset-ledger.ts` | New CI CLI (`npm run validate:assets`). |
| `scripts/world-asset-ledger.test.ts` | New. 11-test contract suite incl. invalid/missing/duplicate/unlicensed fixtures. |
| `package.json` / `.github/workflows/quality.yml` | `validate:assets`/`generate:assets` + a Quality Gates step + `test:p0` coverage. |

### Evidence

- `docs/seerah-universe/evidence/P04/asset-ledger-validation.json` (PASS, 7 records, 0 errors, 0 blocked).
- `npm run test:assets` → 20/20 pass across P04 + P04a.
- `npx tsc --noEmit` clean; eslint clean on all new files.

### Blockers / owner decisions

- Real generation task ids are not recorded in-repo → `taskId: null` (honest).
- The seven props are lifecycle `candidate` (static, 0 skins / 0 animations); promotion to `accepted`
  needs human/visual review and the P05a crowd-technique decision.

---

## P04a — Licensing and procurement

- **Patch ID:** P04a
- **Status:** **Implemented** (licence snapshot store, permission flags, attribution, credits generator, blocked-asset reporting, denied-terms enforcement).
- **Reused existing code:** `artifacts/production-audit-20261210/07_LIVING_WORLD_ASSET_CONTRACT.md` §2 (recorded rights clearance) as the licence basis; manifest licence/attribution fields.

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
  `project-clearance-record` with `upstreamLicenseTextAvailable: false`. Per §17 it must be upgraded
  to the exact vendor text when obtained.

### Evidence

- `docs/seerah-universe/evidence/P04a/asset-ledger-tests.txt` → 20/20 pass.
- `npm run validate:assets` incl. the licence store → PASS.

---

## Next eligible patches

Per the computed topological order (`P00 → P01 → P02 → P02a → P03 → P03a → P04 → P04a → P05 → P05a`),
with P03a, P04 and P04a implemented, **P05 (rendering quality)** is the next eligible frontier,
followed by **P05a (crowd animation PoC)** — a hard gate before any P12–P16/P19 production baking.

---

## P05 — Rendering quality

- **Patch ID:** P05
- **Status:** **Partially implemented.** The quality policy (exposure, tonemapping, shadows, fog,
  post-FX), the software-renderer honesty guard, the target protocol and the Three.js adapter are
  implemented and tested. The **hardware rendering baseline, the visual (golden) review and wiring
  the profile into the live renderer are OPEN** — they require a real-GPU device and a human visual
  review.
- **Reused existing code:** `client/src/.../world/world-graphics-profile.ts` (P02 budget profile),
  `WorldAtmosphere.ts` (shadow map size 2048), `three-runtime.ts` (shadow map type), and the P02a
  benchmark/tour harness + `docs/seerah-universe/benchmarks/targets.md`.

### Changed / new files

| File | Change |
|---|---|
| `shared/seerah/render-quality.ts` | New. Per-tier quality profiles, EV exposure math, software-renderer classification, OPEN/ACTIVE target evaluation, post-FX review matrix. |
| `client/src/visual-golden/components/seerah/world/render-quality-adapter.ts` | New. Maps the profile onto Three.js tone mapping / exposure / shadow fields. |
| `docs/seerah-universe/benchmarks/render-targets.json` | New. Machine-readable P05 protocol; OPEN placeholders only. |
| `scripts/seerah-render-quality.test.ts` | New. 11 tests: profile monotonicity, EV math, SwiftShader/llvmpipe rejection, target enforcement, post-FX matrix, Three.js mapping. |
| `package.json` | `test:seerah:render-quality` + `test:p0` coverage. |

### What is proven

- The three quality tiers degrade monotonically (shadow map, anisotropy, texture size, post-FX).
- `exposureFromEV` is exact (`0→1`, `1→2`, `-1→0.5`).
- SwiftShader/llvmpipe/software-rasteriser renderer strings are detected and their timings are
  **rejected** as performance evidence (§27).
- A performance target is only enforced when it is `ACTIVE` **and** has a measured value; the
  committed target file contains only `OPEN` targets, so no software number is ever quoted as a device
  budget.
- The profile maps onto the correct Three.js constants (ACESFilmic + PCFSoft on high; NoToneMapping +
  shadows off on low).

### OPEN / blocked (honest)

- **Hardware rendering baseline:** no real-GPU measurement exists on this host; the P02a table is
  SwiftShader-only and is explicitly not a device baseline. Targets remain `OPEN`
  (`docs/seerah-universe/benchmarks/render-targets.json`).
- **Visual golden review of tonemapping/exposure/post-FX on/off pairs:** requires a GPU browser run;
  the adapter is deliberately **not wired** at call sites yet so the canonical visual gate is not
  perturbed without a reviewed capture.
- **Floating-origin precision test** (§7 targets.md) remains OPEN pending the P05 hardware run.
- The seven props remain `candidate`; P05a (crowd PoC) remains a hard gate before P12–P16/P19.

### Evidence

- `docs/seerah-universe/evidence/P05/render-quality-tests.txt` → 11/11 pass.
- `npm run test:seerah:render-quality`; included in the CI `test:p0` gate.

---

## P05a — Crowd animation PoC (benchmark harness & evidence infrastructure)

- **Patch ID:** P05a
- **Status:** **Infrastructure implemented; real-GPU proof of concept OPEN.** الواجهة الكاملة
  (سجل المرشّحين، مخطط الأدلة، المدقّق، مولّد التقرير، الـ CLI، محرّك التشغيل عبر Playwright، صفحة
  المعيار) مبنية ومختبَرة. لا اختيار لتقنية، ولا قبول، وP12–P16/P19 تبقى مغلقة.
- **Reused existing code:** `shared/seerah/render-quality.ts` (حارس الرسم البرمجي)، اتفاقيات
  Playwright/الأدلة من P02a، `docs/seerah-universe/benchmarks/targets.md`، سياسة "لا PASS مزيّف".

### Changed / new files

| File | Change |
|---|---|
| `shared/seerah/crowd-candidates.ts` | New. سجل المرشّحين T1–T5 (هوية ثابتة، إعداد بإصدار، حمل عمل، قابلية إعادة، قيود حقيقية، وسم `BENCHMARK-FIXTURE`). |
| `shared/seerah/crowd-evidence.ts` | New. مخطط الأدلة (campaign/candidate/device/workload/run/samples/aggregates/curve/finding/decision) + المدقّق + مدقّق قرار التقنية. |
| `shared/seerah/crowd-report.ts` | New. مولّد التقرير الحتمي (Markdown + summary). |
| `scripts/crowd-bench/hashing.ts` | New. مصدر بايت-التجزئة للإعداد (canonical JSON + SHA-256). |
| `scripts/crowd-bench/aggregate.ts` | New. تجميع الملفات الخام إلى حملة + منحنيات السعة. |
| `scripts/crowd-bench/cli.ts` | New. أوامر: candidates / validate-config / prepare / collect / validate / report / missing. |
| `scripts/crowd-bench/run.ts` | New. محرّك التشغيل (Playwright) — يسجّل ملفات الأدلة الخام لكل تشغيل. |
| `client/crowd-bench.html` + `client/.../crowd-bench/*` | New. صفحة المعيار المستقلة + رِج `SkinnedMesh` إجرائي + تقنية T1 + واجهة `window.__seerahCrowdBench`. |
| `scripts/crowd-bench-harness.test.ts` | New. 20 اختباراً. |
| `package.json` | New scripts: `crowd:*` + `test:seerah:crowd`، مُضاف إلى بوابة `test:p0`. |

### ما تم إثباته (VERIFIED)

- سجل المرشّحين: 5 مرشّحين، هويّة ثابتة، تجزئات إعداد حتمية، `minRuns ≥ 5`.
- المدقّق: الحالات الأربع كاملة، بما فيها **رفض الرسم البرمجي** (SwiftShader/llvmpipe →
  `BLOCKED_HARDWARE`) و**حارس العيّنات الاصطناعية** (`synthetic: true` لا يصل أبداً إلى `VALID`).
- مولّد التقرير: حتمي؛ لا يخفي التشغيلات الفاشلة/البرمجية؛ لا يقبل بلا قرار مؤيَّد.
- محرّك التشغيل: **اختبار وظيفي كامل على SwiftShader** (T1، 3 مستويات سكان، 120 عيّنة/تشغيل، 0 أخطاء
  console)، والحملة التشخيصية تُحلّ إلى `BLOCKED_HARDWARE / NOT_ACCEPTED`. الأدلة: `P05a/diagnostic/`.
- الاختبارات: 20/20 (`scripts/crowd-bench-harness.test.ts`).

### OPEN / محجوب (بصراحة)

- **تنفيذ على GPU حقيقي** لكل مرشّح على كل فئة جهاز — الطريق الوحيد إلى `VALID_EVIDENCE`.
- **تنفيذ التقنيات T2 (VAT) وT3 (bone-texture) وT4 (WebGPU) وT5 (transform-feedback):** مسجّلة
  وفق §40.2 لكن **غير مُنفَّذة**؛ لا يُسجَّل لها دليل بعد.
- **قرار التقنية `ADR-P05a-001` يبقى OPEN** (هيكل في `P05a/adr-P05a-001.json`).
- متطلبات تصدير الأصول لـ P12–P16 تُشتق فقط بعد القرار.

### Evidence

- `docs/seerah-universe/evidence/P05a/README.md` (المعمار + المخطط + دليل تشغيل GPU).
- `docs/seerah-universe/evidence/P05a/diagnostic/` (حملة تشخيصية + تقرير).
- `docs/seerah-universe/evidence/P05a/adr-P05a-001.json` (سجل القرار OPEN).

---

## Next eligible patches

مع إنجاز P03a/P04/P04a، وP05 جزئياً، ودعم P05a (البنية التحتية) — الخطوة الوحيدة المتبقية لـ P05a
هي **جلسة قياس على GPU حقيقي** تُنتج `VALID_EVIDENCE` ثم تسجّل `ADR-P05a-001`. تبقى P12–P16/P19
مغلقة حتى ذلك الحين، وP05 (خط الأساس المادي/المراجعة البصرية) يبقى OPEN.
