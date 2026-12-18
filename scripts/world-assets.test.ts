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
    // makkah-fath only).
    assert.equal(manifest.assets.length, 35);
    assert.equal(new Set(manifest.assets.map((asset) => asset.id)).size, 35, "asset ids must be unique");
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
    assert.equal(total, 13_537_100, "expanded inventory total drift (35 shipped assets)");
    const sceneIds = new Set(WORLD_SCENES.map((scene) => scene.id));
    for (const sceneId of sceneIds) {
      const payload = manifest.assets
        .filter((asset) => asset.scenes.includes(sceneId))
        .reduce((sum, asset) => sum + asset.bytes, 0);
      assert.ok(payload <= 25_000_000, `${sceneId} scene payload exceeds 25MB (${payload})`);
    }
  });
});
