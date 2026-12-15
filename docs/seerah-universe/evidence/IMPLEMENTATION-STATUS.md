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

## Next eligible patches

Per the computed topological order (`P00 → P01 → P02 → P02a → P03 → P03a → P04 → P04a → P05 → P05a`),
with P03a now implemented, **P04 (asset registry + validator)** is the next eligible frontier and is
being executed next. P05a (crowd PoC) remains a hard gate before any P12–P16/P19 production baking.
