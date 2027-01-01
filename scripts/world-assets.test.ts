/**
 * World assets contract (P0-08 + owner-attested expansion) — verifies the
 * living-world static GLB inventory against the runtime manifest, the
 * canonical ledger, the geometry audit and the Living World Asset Contract
 * (`artifacts/production-audit-20261210/07_*.md` for the seven P0-08 props):
 *
 * 1. the manifest exists and is structurally valid,
 * 2. every shipped file exists, is non-empty, and matches its recorded
 *    SHA-256,
 * 3. every GLB starts with the glTF magic and version 2,
 * 4. animations === 0 and skins === 0 for every asset (static props),
 * 5. every manifest `scenes[]` id exists in WorldSceneRegistry,
 * 6. no path starts with `K:` or `http` (local files only),
 * 7. religious safety explicitly forbids depiction of any prophet,
 * 8. the seven P0-08 props stay in the original 800KB/4MB budget; every
 *    shipped model stays under the 5MB shipping limit and every scene stays
 *    under the 25MB first-payload target (WITNESS_EYE_MASTER... spec §6),
 * 9. triangle counts equal the audited measurements: the seven P0-08 staging
 *    sources from the contract, the screened/owner-attested batches from
 *    docs/evidence/witness-eye-20261216/asset-audit/processing.json.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(repoRoot, "client/public/assets/3d/living-world/manifest.json");

const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
  version: number;
  generatedAt: string;
  source: string;
  assets: Array<{
    id: string;
    file: string;
    sourceFile: string;
    sourceSha256: string;
    sha256: string;
    bytes: number;
    sourceBytes: number;
    triangles: number;
    animations: number;
    skins: number;
    static: boolean;
    religiousSafety: string;
    attribution: string;
    scenes: string[];
  }>;
};

const { WORLD_SCENES } = await import("../client/src/visual-golden/components/seerah/world/WorldSceneRegistry");
import {
  resolveLivingPropLod,
  LIVING_PROP_LOD_THRESHOLDS,
} from "../client/src/visual-golden/components/seerah/world/living-prop-lod";
import type { WorldProfileTier } from "../client/src/visual-golden/components/seerah/world/world-graphics-profile";

/** The seven P0-08 staging props governed by 07_LIVING_WORLD_ASSET_CONTRACT. */
const P0_08_STAGING_IDS = new Set([
  "arabian-horse",
  "horse-foal",
  "camel-dromedary",
  "donkey",
  "goat",
  "sheep",
  "date-palm",
]);

/** Triangle counts measured on the P0-08 staging sources (07 contract, §1). */
const STAGING_TRIANGLES: Record<string, number> = {
  "arabian-horse": 8028,
  "horse-foal": 8264,
  "camel-dromedary": 5923,
  donkey: 4977,
  goat: 9316,
  sheep: 6637,
  "date-palm": 27875,
};

// Screened incoming batch (2026-12-16) and owner-attested imports
// (2026-12-17) were processed with `optimize --simplify true`; the audited
// post-processing triangle counts are the source of truth for those entries.
const processing = JSON.parse(
  readFileSync(join(repoRoot, "docs/evidence/witness-eye-20261216/asset-audit/processing.json"), "utf8"),
) as {
  results: Array<{ id: string; ok: boolean; after?: { triangles?: number } }>;
};
const PROCESSED_TRIANGLES: Record<string, number> = {};
for (const result of processing.results) {
  if (result.ok && typeof result.after?.triangles === "number") {
    PROCESSED_TRIANGLES[result.id] = result.after.triangles;
  }
}
const EXPECTED_TRIANGLES: Record<string, number> = {
  ...STAGING_TRIANGLES,
  ...PROCESSED_TRIANGLES,
  // 2026-12-18: output of scripts/witness-eye/build-kaaba-derivative.mjs
  // (recorded in docs/evidence/witness-eye-20261218/kaaba/kaaba-derivative-build.json).
  "kaaba-sanctuary": 4030,
  // 2027-01-01: owner-supplied optimized batch (quarantine-optimized, integrated
  // after the W1 contract path). Measured on the shipped files.
  "market-optimized": 92360,
  "horse-rearing-optimized": 6669,
  "grass-optimized": 182,
  "tree-optimized": 7253,
  "palm-coconut-optimized": 6267,
  "camel-golden-lowpoly-optimized": 18903,
  "palm-optimized": 4138,
  "palm-large-optimized": 4218,
  "plants-optimized": 1060,
  "pottery-optimized": 709,
  "stones-optimized": 452,
  "tent-optimized": 48165,
  "tree-lowpoly-optimized": 1629,
  "palm-tropical-optimized": 11781,
};

interface GlbHeader {
  triangles: number;
  animations: number;
  skins: number;
  extensionsRequired: string[];
}

function readGlbJson(file: string): { header: GlbHeader } {
  const buf = readFileSync(file);
  assert.equal(buf.subarray(0, 4).toString("latin1"), "glTF", `${file} must start with the glTF magic`);
  assert.equal(buf.readUInt32LE(4), 2, `${file} must be glTF version 2`);
  // The header's declared total length must match the file exactly and every
  // chunk must be complete: an over-declared length makes three.js reject the
  // container at parse time (this caught the horse-trot header defect).
  assert.equal(buf.readUInt32LE(8), buf.length, `${file} declared length must equal its real size`);
  let chunkOffset = 12;
  while (chunkOffset + 8 <= buf.length) {
    const chunkLength = buf.readUInt32LE(chunkOffset);
    assert.ok(
      chunkOffset + 8 + chunkLength <= buf.length,
      `${file} chunk at ${chunkOffset} overruns the file`,
    );
    chunkOffset += 8 + chunkLength;
  }
  assert.equal(chunkOffset, buf.length, `${file} chunks must cover the whole file`);
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.subarray(16, 20).toString("latin1"), "JSON", `${file} first chunk must be JSON`);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8")) as {
    meshes?: Array<{ primitives?: Array<{ indices?: number; attributes?: { POSITION?: number } }> }>;
    accessors?: Array<{ count?: number }>;
    animations?: unknown[];
    skins?: unknown[];
    extensionsRequired?: string[];
  };
  let triangles = 0;
  for (const mesh of json.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const indices = json.accessors?.[prim.indices ?? -1];
      if (indices?.count) triangles += Math.floor(indices.count / 3);
    }
  }
  return {
    header: {
      triangles,
      animations: (json.animations ?? []).length,
      skins: (json.skins ?? []).length,
      extensionsRequired: json.extensionsRequired ?? [],
    },
  };
}

describe("living-world asset manifest", () => {
  it("is valid, versioned and sourced from staging", () => {
    assert.equal(manifest.version, 1);
    assert.equal(manifest.source, "world-experience-staging");
    // Seven P0-08 staging props + 27 screened/owner-attested imports: 15 -> 32
    // under the 2026-12-17 owner provenance attestation, then 32 -> 34 when
    // the two owner-attested mud houses were wired in, then 34 -> 35 with the
    // religiously sanitized GLB-005 Kaaba derivative (`kaaba-sanctuary`,
    // makkah-fath only). 2027-01-01: +14 owner-supplied optimized GLBs
    // (quarantine-optimized batch) -> 49.
    assert.equal(manifest.assets.length, 49);
    assert.equal(new Set(manifest.assets.map((asset) => asset.id)).size, 49, "asset ids must be unique");
    const kaaba = manifest.assets.find((asset) => asset.id === "kaaba-sanctuary");
    assert.ok(kaaba, "the sanitized kaaba-sanctuary derivative must ship");
    assert.deepEqual(kaaba!.scenes, ["makkah-fath"]);
    for (const asset of manifest.assets) {
      assert.match(asset.file, /^\/assets\/3d\/living-world\//, "local file path only");
      assert.doesNotMatch(asset.file, /^(K:|http)/, "no drive letter or external URL");
      assert.ok(asset.sha256, "sha256 is mandatory");
    }
  });

  it("every shipped file exists, matches its sha256 and its declared size", () => {
    for (const asset of manifest.assets) {
      const file = join(repoRoot, "client/public", asset.file.replace(/^\//, ""));
      assert.ok(existsSync(file), `${asset.file} must exist in the repo`);
      const bytes = statSync(file).size;
      assert.equal(bytes, asset.bytes, `${asset.file} size drift: manifest says ${asset.bytes}, disk says ${bytes}`);
      assert.equal(createHash("sha256").update(readFileSync(file)).digest("hex"), asset.sha256, `${asset.file} sha256 mismatch`);
      assert.ok(bytes > 0);
    }
  });

  it("every GLB is a valid glTF 2.0 container that parses", () => {
    for (const asset of manifest.assets) {
      const file = join(repoRoot, "client/public", asset.file.replace(/^\//, ""));
      assert.doesNotThrow(() => readGlbJson(file), `${asset.file} must parse`);
    }
  });

  it("keeps every asset static: 0 animations, 0 skins", () => {
    for (const asset of manifest.assets) {
      assert.equal(asset.animations, 0, `${asset.id} must not claim animations`);
      assert.equal(asset.skins, 0, `${asset.id} must not claim skins`);
      assert.equal(asset.static, true);
      const file = join(repoRoot, "client/public", asset.file.replace(/^\//, ""));
      const { header } = readGlbJson(file);
      assert.equal(header.animations, 0, `${asset.file} contains animation clips`);
      assert.equal(header.skins, 0, `${asset.file} contains skins`);
    }
  });

  it("matches the audited triangle counts (staging contract + processing audit)", () => {
    const manifestIds = manifest.assets.map((asset) => asset.id).sort();
    const auditedIds = Object.keys(EXPECTED_TRIANGLES).sort();
    assert.deepEqual(manifestIds, auditedIds, "every shipped asset must have exactly one audited triangle count");
    for (const asset of manifest.assets) {
      const expected = EXPECTED_TRIANGLES[asset.id];
      const file = join(repoRoot, "client/public", asset.file.replace(/^\//, ""));
      const { header } = readGlbJson(file);
      assert.equal(header.triangles, expected, `${asset.id} triangle drift`);
      assert.equal(asset.triangles, expected, `${asset.id} manifest triangle drift`);
    }
  });

  it("only uses mesh extensions Three.js ships decoders for", () => {
    const allowed = new Set(["EXT_meshopt_compression", "EXT_texture_webp", "KHR_mesh_quantization"]);
    for (const asset of manifest.assets) {
      const file = join(repoRoot, "client/public", asset.file.replace(/^\//, ""));
      for (const extension of readGlbJson(file).header.extensionsRequired) {
        assert.ok(allowed.has(extension), `${asset.id} requires unknown extension ${extension}`);
      }
    }
  });

  it("references only registered world scenes", () => {
    const ids = new Set(WORLD_SCENES.map((scene) => scene.id));
    for (const asset of manifest.assets) {
      assert.ok(asset.scenes.length > 0, `${asset.id} must be placed in at least one scene`);
      for (const sceneId of asset.scenes) {
        assert.ok(ids.has(sceneId), `${asset.id} references unknown scene ${sceneId}`);
      }
    }
  });

  it("carries the no-prophet scene-safety policy", () => {
    for (const asset of manifest.assets) {
      assert.equal(asset.religiousSafety, "NO_PROPHET_DEPICTION");
      assert.match(asset.attribution, /NVIDIA TRELLIS|Owner-attested/);
    }
  });

  it("keeps the P0-08 seven staged props within the original budget (<= 800KB each, <= 4MB total)", () => {
    const staged = manifest.assets.filter((asset) => P0_08_STAGING_IDS.has(asset.id));
    assert.equal(staged.length, P0_08_STAGING_IDS.size, "all seven P0-08 staging props must ship");
    let total = 0;
    for (const asset of staged) {
      assert.ok(asset.bytes <= 800_000, `${asset.id} exceeds the P0-08 per-asset budget (${asset.bytes})`);
      total += asset.bytes;
    }
    assert.ok(total <= 4_000_000, `P0-08 total budget exceeded: ${total}`);
  });

  it("keeps every asset under the 5MB shipping limit and every scene payload under 25MB", () => {
    // The P0-08 800KB/4MB budget governs only the seven staging props above.
    // WITNESS_EYE_MASTER_LIVING_SEERAH_WORLD_SPEC_20261216 §6 sets the wider
    // limits for the expanded inventory: models above 5MB ship only with
    // compression and LOD, and first scene payloads stay under 25MB. The
    // owner-attested set (2026-12-17) is lazily loaded per scene, so both
    // bounds apply per asset and per scene payload (assets' declared bytes).
    let total = 0;
    for (const asset of manifest.assets) {
      assert.ok(asset.bytes <= 5_000_000, `${asset.id} exceeds the 5MB shipping limit (${asset.bytes})`);
      total += asset.bytes;
    }
    // 2027-01-01: +14 optimized GLBs; the rebuilt market/palm images were
    // re-compressed to WebP 512px, landing the total at 36,528,508 bytes.
    assert.equal(total, 36_528_508, "expanded inventory total drift (49 shipped assets)");
    const sceneIds = new Set(WORLD_SCENES.map((scene) => scene.id));
    for (const sceneId of sceneIds) {
      const payload = manifest.assets
        .filter((asset) => asset.scenes.includes(sceneId))
        .reduce((sum, asset) => sum + asset.bytes, 0);
      assert.ok(payload <= 25_000_000, `${sceneId} scene payload exceeds 25MB (${payload})`);
    }
  });
});
// ---------------------------------------------------------------------------
// W1 (2026-12-19) — placement reconciliation + distance LOD.
//
// The manifest lists scene assignments; the registry is what actually renders.
// This contract closes the gap in both directions:
//   1. every shipped asset has at least one REAL runtime placement,
//   2. every runtime placement is inside the asset's declared scenes,
//   3. the sanitized Kaaba derivative stays runtime-scoped to makkah-fath
//      (the PR#177 merge contamination that pasted it into 12 other scenes
//      is removed and can never return silently),
//   4. hira-cave keeps natural rock detail only (no structures, no symbols),
//   5. the W1 placements stay off roads, anchors, landmarks and edges
//      (existing authored props keep their own phase-reviewed geometry; the
//      full-scene audit is informational in the W1 inventory evidence),
//   6. runtime-quarantined assets (TECH_INVALID) carry ZERO placements until
//      an owner-approved resolution re-pins them.
// ---------------------------------------------------------------------------

/**
 * W2 (2026-12-20): the horse-trot quarantine is resolved. Its GLB container
 * over-declared the header length by 164 bytes while both chunks were already
 * complete, so the verified 4-byte header patch was applied, the file was
 * re-pinned in the manifest and ledger, and its three scene placements were
 * restored. The container-consistency assertions in readGlbJson now guard
 * against the defect returning.
 */
const RUNTIME_QUARANTINED_ASSETS = new Set<string>([]);

/** The W1 placements added by the unit (ids are stable registry data). */
const W1_PLACEMENT_IDS = new Set([
  "lp-camp-house-arab", "lp-camp-house-square", "lp-camp-camel-golden", "lp-camp-camel-trio",
  "lp-camp-pottery", "lp-camp-rock-singular", "lp-camp-stone-piles", "lp-camp-grass",
  "lp-uhud-rock-singular", "lp-uhud-stone-piles", "lp-uhud-grass",
  "lp-khandaq-camel-single", "lp-khandaq-stone-piles",
  "lp-madinah-horse-brown", "lp-madinah-horse-piebald", "lp-madinah-oasis-palm-water",
  "lp-madinah-palm-coconut", "lp-madinah-pottery",
  "lp-hijrah-camel-single", "lp-hijrah-camel-golden", "lp-hijrah-camel-trio",
  "lp-hijrah-horse-chestnut",
  "lp-khaybar-lion-far", "lp-khaybar-oasis-palm-water", "lp-khaybar-palm-coconut",
  "lp-khaybar-pottery", "lp-khaybar-grass",
  "lp-hunayn-camel-single", "lp-hunayn-horse-chestnut", "lp-hunayn-horse-rearing",
  "lp-hunayn-mountain-terrain", "lp-hunayn-rock-singular",
  "lp-hunayn-rugged-mountain", "lp-hunayn-stone-piles",
  "lp-tabuk-camel-golden", "lp-tabuk-camel-single", "lp-tabuk-camel-trio",
  "lp-tabuk-horse-chestnut",
  "lp-fath-pottery", "lp-dwellings-pottery", "lp-lanes-pottery",
  "lp-arafat-camel-golden", "lp-arafat-camel-single", "lp-arafat-camel-trio",
  "lp-arafat-horse-chestnut", "lp-arafat-mountain-terrain", "lp-arafat-rugged-mountain",
  "lp-closing-oasis-palm-water", "lp-closing-palm-coconut",
  "lp-hira-rock-singular", "lp-hira-mountain-terrain", "lp-hira-rugged-mountain",
]);

/**
 * W3 (2026-12-19) placements — the Makkah neighborhood GLB anchors. They are
 * held to the same distance rules as the W1 entries (the full W3 QA, including
 * structure footprint overlaps, lives in scripts/witness-eye/w3-placement-qa.ts
 * with its evidence in docs/evidence/world-living-20261219/w3/).
 */
const W3_PLACEMENT_IDS = new Set([
  "lp-dwellings-house-arab", "lp-dwellings-house-square", "lp-dwellings-stall-nw",
  "lp-lanes-house-arab", "lp-lanes-house-square",
]);

/**
 * W4–W11 (2026-12-19) placements — the remaining manifest-declared GLB pairs
 * closed across seven scenes. Same distance rules; full QA (including the new
 * residential structure footprints in madinah-closing and khandaq-trench)
 * lives in scripts/witness-eye/w4-w11-placement-qa.ts with its evidence in
 * docs/evidence/world-living-20261219/w4-w11/.
 */
const W4_PLACEMENT_IDS = new Set([
  "lp-fath-horse-brown",
  "lp-camp-camel-single",
  "lp-madinah-house-arab", "lp-madinah-house-square",
  "lp-closing-house-square",
  "lp-uhud-house-arab", "lp-uhud-house-square",
  "lp-khandaq-house-arab", "lp-khandaq-house-square",
  "lp-badr-camel-single", "lp-badr-horse-brown", "lp-badr-horse-chestnut",
  "lp-badr-horse-piebald", "lp-badr-horse-rearing",
]);

/**
 * Documented landmark exemptions (recorded in the W1 inventory evidence):
 * the oasis-edge palm+water cluster intentionally sits INSIDE the palm-grove
 * area it expands.
 */
const LANDMARK_EXEMPTIONS = new Set([
  "khaybar-oasis|lp-khaybar-oasis-palm-water|palm-grove",
]);

const BOUNDS_MARGIN_M = 8;
const ANCHOR_MARGIN_M = 2.5;
const LANDMARK_MARGIN_M = 2.5;
const PROP_SPACING_M = 5;
const ROAD_MARGIN_M = 2.5;
const DEFAULT_ROAD_WIDTH_M = 4.2;
const FOOTPATH_WIDTH_M = 2;

/** Minimal structural view of a registered scene for the reconciliation. */
interface ReconciledScene {
  id: string;
  bounds: { width: number; depth: number };
  paths: Array<Array<[number, number]> | { points: Array<[number, number]>; width?: number; kind?: string }>;
  landmarks: Array<{ id: string; kind: string; position: { x: number; z: number }; radius?: number }>;
  exits: Array<{ id: string; position: { x: number; z: number }; radius?: number }>;
  interactions: Array<{ id: string; position: { x: number; z: number }; radius?: number }>;
  livingProps: Array<{ id: string; kind: string; position: { x: number; z: number } }>;
}

interface FlatPlacement {
  scene: ReconciledScene;
  id: string;
  kind: string;
  x: number;
  z: number;
}

function reconcileScenes(): ReconciledScene[] {
  return WORLD_SCENES.map((scene) => {
    const config = scene as unknown as Partial<ReconciledScene>;
    return {
      id: config.id ?? "",
      bounds: config.bounds ?? { width: 0, depth: 0 },
      paths: (config.paths ?? []) as ReconciledScene["paths"],
      landmarks: config.landmarks ?? [],
      exits: config.exits ?? [],
      interactions: config.interactions ?? [],
      livingProps: config.livingProps ?? [],
    };
  });
}

function flattenPlacements(scenes: ReconciledScene[]): FlatPlacement[] {
  return scenes.flatMap((scene) =>
    scene.livingProps.map((lp) => ({ scene, id: lp.id, kind: lp.kind, x: lp.position.x, z: lp.position.z })),
  );
}

function distToSegment2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 === 0) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function distToPolyline2D(px: number, pz: number, points: Array<[number, number]>): number {
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i += 1) {
    best = Math.min(best, distToSegment2D(px, pz, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]));
  }
  return best;
}

describe("W1 placement reconciliation", () => {
  const scenes = reconcileScenes();
  const placements = flattenPlacements(scenes);

  it("places every shipped asset in at least one scene, only inside declared scenes", () => {
    for (const asset of manifest.assets) {
      const placed = placements.filter((p) => p.kind === asset.id);
      if (RUNTIME_QUARANTINED_ASSETS.has(asset.id)) {
        // A TECH_INVALID asset must never be placed: it cannot render, and a
        // placement would fail the scene settle/tour gates.
        assert.equal(placed.length, 0, `${asset.id} is runtime-quarantined and must carry zero placements`);
        continue;
      }
      assert.ok(placed.length > 0, `${asset.id} must have at least one real runtime placement (manifest entries alone are not usage)`);
      for (const p of placed) {
        assert.ok(
          asset.scenes.includes(p.scene.id),
          `${asset.id} is placed in ${p.scene.id} (${p.id}) but the manifest does not declare that scene`,
        );
      }
    }
  });

  it("keeps kaaba-sanctuary runtime-scoped to makkah-fath only", () => {
    const sceneIds = [...new Set(placements.filter((p) => p.kind === "kaaba-sanctuary").map((p) => p.scene.id))];
    assert.deepEqual(sceneIds, ["makkah-fath"], "the sanitized Kaaba derivative must never reappear in other scenes");
  });

  it("keeps hira-cave to natural rock detail only (no structures, no symbols)", () => {
    const hira = scenes.find((scene) => scene.id === "hira-cave");
    assert.ok(hira, "hira-cave scene must exist");
    assert.ok(hira.livingProps.length > 0, "hira-cave must carry its declared natural rock detail");
    const allowed = new Set(["rock-singular", "mountain-terrain", "rugged-mountain"]);
    for (const lp of hira.livingProps) {
      assert.ok(allowed.has(lp.kind), `hira-cave living prop ${lp.id} (${lp.kind}) must be natural detail only`);
    }
  });

  it("uses globally unique placement ids and accounts for all 55 W1 entries", () => {
    const seen = new Set<string>();
    for (const p of placements) {
      const key = `${p.scene.id}/${p.id}`;
      assert.ok(!seen.has(key), `duplicate placement id ${key}`);
      seen.add(key);
    }
    assert.equal(W1_PLACEMENT_IDS.size, 52, "the W1 placement ledger is fixed at 52 entries (55 authored minus 3 withheld horse-trot placements)");
    const placedIds = new Set(placements.map((p) => p.id));
    for (const id of W1_PLACEMENT_IDS) {
      assert.ok(placedIds.has(id), `W1 placement ${id} is missing from the scene registry`);
    }
  });

  it("keeps every W1/W3 placement off roads, anchors, landmarks, props and scene edges", () => {
    for (const scene of scenes) {
      const halfWidth = scene.bounds.width / 2;
      const halfDepth = scene.bounds.depth / 2;
      for (const lp of scene.livingProps) {
        if (!W1_PLACEMENT_IDS.has(lp.id) && !W3_PLACEMENT_IDS.has(lp.id) && !W4_PLACEMENT_IDS.has(lp.id)) continue;
        const where = `${scene.id}/${lp.id}`;
        const x = lp.position.x;
        const z = lp.position.z;

        assert.ok(
          Math.abs(x) <= halfWidth - BOUNDS_MARGIN_M && Math.abs(z) <= halfDepth - BOUNDS_MARGIN_M,
          `${where} violates the ${BOUNDS_MARGIN_M}m bounds margin`,
        );

        for (const path of scene.paths) {
          const points = Array.isArray(path) ? path : (path.points ?? []);
          const width = Array.isArray(path)
            ? DEFAULT_ROAD_WIDTH_M
            : (path.width ?? (path.kind === "footpath" ? FOOTPATH_WIDTH_M : DEFAULT_ROAD_WIDTH_M));
          const need = width / 2 + ROAD_MARGIN_M;
          const distance = distToPolyline2D(x, z, points);
          assert.ok(distance >= need, `${where} is ${distance.toFixed(2)}m from a road (needs >= ${need.toFixed(2)}m)`);
        }

        for (const anchor of [...scene.exits, ...scene.interactions]) {
          const distance = Math.hypot(x - anchor.position.x, z - anchor.position.z);
          const need = (anchor.radius ?? 3) + ANCHOR_MARGIN_M;
          assert.ok(distance >= need, `${where} is ${distance.toFixed(2)}m from anchor ${anchor.id} (needs >= ${need.toFixed(2)}m)`);
        }

        for (const landmark of scene.landmarks) {
          if (LANDMARK_EXEMPTIONS.has(`${scene.id}|${lp.id}|${landmark.kind}`)) continue;
          const distance = Math.hypot(x - landmark.position.x, z - landmark.position.z);
          const need = (landmark.radius ?? 3) + LANDMARK_MARGIN_M;
          assert.ok(
            distance >= need,
            `${where} is ${distance.toFixed(2)}m from landmark ${landmark.id} (${landmark.kind}) and needs >= ${need.toFixed(2)}m`,
          );
        }

        for (const other of scene.livingProps) {
          if (other.id === lp.id) continue;
          const distance = Math.hypot(x - other.position.x, z - other.position.z);
          assert.ok(distance >= PROP_SPACING_M, `${where} is ${distance.toFixed(2)}m from sibling ${other.id} (needs >= ${PROP_SPACING_M}m)`);
        }
      }
    }
  });
});

describe("living-prop distance LOD (W1)", () => {
  const tiers: WorldProfileTier[] = ["low", "balanced", "high"];

  it("orders the distance thresholds low < balanced < high", () => {
    assert.ok(LIVING_PROP_LOD_THRESHOLDS.low.far < LIVING_PROP_LOD_THRESHOLDS.balanced.far);
    assert.ok(LIVING_PROP_LOD_THRESHOLDS.balanced.far < LIVING_PROP_LOD_THRESHOLDS.high.far);
    assert.ok(LIVING_PROP_LOD_THRESHOLDS.low.mid < LIVING_PROP_LOD_THRESHOLDS.balanced.mid);
    assert.ok(LIVING_PROP_LOD_THRESHOLDS.balanced.mid < LIVING_PROP_LOD_THRESHOLDS.high.mid);
    for (const tier of tiers) {
      assert.ok(LIVING_PROP_LOD_THRESHOLDS[tier].mid < LIVING_PROP_LOD_THRESHOLDS[tier].far);
    }
  });

  it("culls beyond the far threshold and de-shadows beyond the mid threshold", () => {
    for (const tier of tiers) {
      const { far, mid } = LIVING_PROP_LOD_THRESHOLDS[tier];
      assert.deepEqual(resolveLivingPropLod(mid, tier), { visible: true, castShadow: true }, `${tier}@mid keeps shadows`);
      assert.deepEqual(resolveLivingPropLod(mid + 0.5, tier), { visible: true, castShadow: false }, `${tier}@mid+ stops shadows but stays visible`);
      assert.deepEqual(resolveLivingPropLod(far, tier), { visible: true, castShadow: false }, `${tier}@far is still rendered`);
      assert.deepEqual(resolveLivingPropLod(far + 0.5, tier), { visible: false, castShadow: false }, `${tier}@far+ is culled`);
    }
  });

  it("is monotonic: visibility and shadows never increase with distance", () => {
    for (const tier of tiers) {
      let lastVisible = true;
      let lastShadow = true;
      for (let d = 0; d <= 220; d += 1) {
        const state = resolveLivingPropLod(d, tier);
        assert.ok(lastVisible || !state.visible, `${tier}: visibility reappeared at ${d}m`);
        assert.ok(lastShadow || !state.castShadow, `${tier}: shadows reappeared at ${d}m`);
        lastVisible = state.visible;
        lastShadow = state.castShadow;
      }
    }
  });

  it("never hides props at the camera or on non-finite distance", () => {
    for (const tier of tiers) {
      for (const d of [0, -10, NaN, Infinity, -Infinity]) {
        const state = resolveLivingPropLod(d, tier);
        assert.equal(state.visible, true, `${tier}@${d} must stay visible`);
        assert.equal(state.castShadow, true, `${tier}@${d} must keep shadows`);
      }
    }
  });
});
