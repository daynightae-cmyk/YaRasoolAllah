/**
 * World assets contract (P0-08) — verifies the seven living-world GLB props
 * against the manifest, the geometry budget and the Living World Asset
 * Contract (`artifacts/production-audit-20261210/07_*.md`):
 *
 * 1. the manifest exists and is structurally valid,
 * 2. every shipped file exists, is non-empty, and matches its recorded
 *    SHA-256,
 * 3. every GLB starts with the glTF magic and version 2,
 * 4. animations === 0 and skins === 0 for every asset (static props),
 * 5. every manifest `scenes[]` id exists in WorldSceneRegistry,
 * 6. no path starts with `K:` or `http` (local files only),
 * 7. religious safety explicitly forbids depiction of any prophet,
 * 8. the total size stays within the optimization budget,
 * 9. the geometry survived optimization: triangle counts equal the measured
 *    staging source counts recorded in the contract.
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

/** Triangle counts measured on the staging sources (07 contract, §1). */
const SOURCE_TRIANGLES: Record<string, number> = {
  "arabian-horse": 8028,
  "horse-foal": 8264,
  "camel-dromedary": 5923,
  donkey: 4977,
  goat: 9316,
  sheep: 6637,
  "date-palm": 27875,
  // Screened incoming batch (2026-12-16) — processed triangle counts recorded in
  // docs/evidence/witness-eye-20261216/asset-audit/processing.json.
  "bedouin-tent": 5554,
  "camel-dromedary-lowpoly": 14742,
  "black-horse": 14279,
  "oasis-trading-post": 23894,
  "market-stall-carved": 2752,
  "arabian-market": 10968,
  "desert-rock-formation": 3221,
  "market-stall-striped": 7584,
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
    assert.equal(manifest.assets.length, 15);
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

  it("preserves the geometry through optimization (triangle parity with staging)", () => {
    for (const asset of manifest.assets) {
      const file = join(repoRoot, "client/public", asset.file.replace(/^\//, ""));
      const { header } = readGlbJson(file);
      assert.equal(header.triangles, SOURCE_TRIANGLES[asset.id], `${asset.id} triangle drift`);
      assert.equal(asset.triangles, SOURCE_TRIANGLES[asset.id], `${asset.id} manifest triangle drift`);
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

  it("stays within the optimization budget (<= 800KB each, <= 4MB total)", () => {
    let total = 0;
    for (const asset of manifest.assets) {
      assert.ok(asset.bytes <= 800_000, `${asset.id} exceeds the per-asset budget (${asset.bytes})`);
      total += asset.bytes;
    }
    assert.ok(total <= 4_000_000, `total budget exceeded: ${total}`);
  });
});
