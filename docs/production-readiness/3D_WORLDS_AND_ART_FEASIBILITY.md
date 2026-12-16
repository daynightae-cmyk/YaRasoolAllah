# 3D Worlds & Children's Artwork — Delivery + Feasibility Inventory

> Batch: source-backed 3D historical worlds, then per-scene children's artwork,
> with a feasibility inventory for the remainder. Every value below is derived
> from a registry by `client/src/visual-golden/services/seerah-world-coverage.ts`
> and `…/kids-artwork-coverage.ts`, and locked by
> `scripts/coverage-inventory.test.ts`. No fact, genealogy, date or asset is
> invented.

## 1. 3D historical worlds — delivered this batch

The living Seerah world grew from **7 to 15** walkable scenes. Eight environments
that had a governed terrain scene but **no walkable world** now have one, each
derived (not duplicated) from the existing governed records — four documented
Ghazawat and four non-battle chapters:

| Scene id | Environment | Source of every value |
| --- | --- | --- |
| `khaybar-oasis` | غزوة خيبر | palette/seed/disclosure/nodes from `seerah-terrain.ts`; title from `seerah-ghazawat.ts` |
| `hunayn-valley` | غزوة حنين | same |
| `tabuk-plain` | غزوة تبوك | same |
| `makkah-fath` | فتح مكة | same |
| `makkah-dwellings` | المولد والنشأة | palette/seed/nodes/disclosure from the chapter terrain scene; title from it |
| `makkah-lanes` | الدعوة السرية | same |
| `arafat-plain` | حجة الوداع | same |
| `madinah-closing` | المرض الأخير | same |

A factory (`buildGhazawatWorld`) reads the terrain scene's sky/fog/ground/rock/sun
palette, its seed, its observer-node labels/notes (wired to the governed database
event) and its disclosure, and arranges a walkable environment from them. The
reconstruction label is made explicit (`بيئة ثلاثية الأبعاد تفسيرية — …`) and each
scene carries the canonical `chapterId`/`eventId`. Nothing is minted.

### Coverage (derived)

| Family | Count | Walkable world | Terrain scene | Ghazawat scene |
| --- | --- | --- | --- | --- |
| Seerah chapters | 8 | **8** | 8 | — |
| Documented Ghazawat | 7 | **7** | 7 | 7 |

Every Seerah chapter and every documented Ghazwah now has a first-person walkable
world, on top of its terrain observer scene. Terrain and walkable worlds are contract-verified by
`seerah-world-contract`, `seerah-world-roads` (roads on their built ground),
`world-environment-contract`, `world-viewpoints` and `world-vitality-contract`
(all green).

## 2. Children's stories — artwork gap (recorded, not filled)

The stories are **not** single summaries: `shared/kids-stories/types.ts` gives
every story a full multi-scene narrative (`scenes: KidsStoryScene[]`). The gap is
per-scene **artwork**:

| Metric | Value | Note |
| --- | --- | --- |
| Stories | 45 | full multi-scene bodies |
| Scenes (total) | > 45 | each story has several scenes |
| Cover plates | 45 | one `illustration` per story |
| Dedicated per-scene plates | **0** | the gap |
| Scenes missing their own plate | = scenes | each scene currently reuses the story's single plate |

**Disposition:** producing one plate per scene is **asset production** (~150+
plates) against the existing `art/stories/manifest.json` contract
(`artId`/`file`/`altAr`/`direction`/`sceneAr`/`sha256`/`bytes`), and needs a small
reader/manifest change to consume per-scene plates. It cannot be fabricated here
and is recorded as an authoring/asset decision.

## 3. Feasibility inventory

| Item | Governed source available? | Buildable now / needs local model inspection / needs authoring decision |
| --- | --- | --- |
| Walkable world for khaybar / hunayn / tabuk / mecca-conquest | Yes — `seerah-terrain.ts` + `seerah-ghazawat.ts` | **Built** |
| Walkable world for the 4 non-battle chapters (birth, secret-dawah, farewell-hajj, prophet-death) | Yes — chapter terrain scenes exist with palettes + nodes | **Built** |
| 3D animals / cloth / props (rigged horse & camel, drape, tack) | Ingestion path **now in place** — empty governed `models/manifest.json` + fail-safe loader + per-world opt-in | **Local models available** — inspect the user's staged horse, camel and animal GLBs; verify geometry, rigs and clips before scene integration |
| 3D rider / cavalry figures | No (and governance-gated) | **Governance-gated OFF** — owner ruling required; only distance-only silhouettes could ever be enabled |
| Sacred-content figures | N/A | **Prohibited** — never depict the Prophet ﷺ, other prophets or companions |
| Per-scene children's plates (234) | Text scenes exist; art does not | **Needs artwork production / authoring** — the manifest + reader plumbing is now delivered (fail-safe), so wiring is a **data-only** change |
| Real readable editions / gating (Books) | Yes — governed OpenITI registry | Buildable now (prior batch: 58 readable of 9,129, test-locked) |
| Human scholarly sign-off (206 Seerah records) | No — requires named humans | **External blocker** |
| Production DB persistence | No — no authorized channel | **External blocker** (fail-closed) |

## 4. What remains honestly open

- The **animal/cloth/prop** fidelity the brief asks for is a local-model inspection and integration task,
  not a procedural one; the current worlds remain stylized/abstract and disclose
  it. The **fail-safe ingestion path** now exists (empty governed
  `models/manifest.json` + `services/model-assets.ts` + per-world opt-in), so
  integration proceeds after the staged models pass technical and visual inspection. Rider/
  cavalry figures stay governance-gated OFF.
- **Per-scene children's plates** (asset production) — the gap is now a precise,
  tested number instead of a claim.
- Production DB persistence and human scholarly sign-off stay **BLOCKED**.
