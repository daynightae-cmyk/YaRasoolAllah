/**
 * Witness Eye — process the ACCEPTED incoming GLBs with gltf-transform.
 * Originals in K:/New folder (5) are read-only; outputs go to
 * client/public/assets/3d/living-world/incoming/<id>.glb.
 * Writes docs/evidence/witness-eye-20261216/asset-audit/processing.json
 */
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const SRC = "K:/New folder (5)";
const OUT_DIR = "client/public/assets/3d/living-world/incoming";
const EVID = "docs/evidence/witness-eye-20261216/asset-audit";
mkdirSync(OUT_DIR, { recursive: true });

const JOBS = [
  { assetId: "GLB-046", id: "bedouin-tent", src: "tent_01.glb", targetHeight: 2.6, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.002"] },
  { assetId: "GLB-031", id: "camel-dromedary-lowpoly", src: "low_poly_golden__desert_camel_3d_model_free.glb", targetHeight: 1.85, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.001"] },
  { assetId: "GLB-025", id: "black-horse", src: "horse_3d_model.glb", targetHeight: 1.65, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.004"] },
  { assetId: "GLB-036", id: "oasis-trading-post", src: "oasis_trading_post.glb", targetHeight: 7.5, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.006"] },
  { assetId: "GLB-051", id: "market-stall-carved", src: "tripo_pbr_model_be454ee2-7ef8-4e95-8c5b-02737fd29d0b.glb", targetHeight: 2.5, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.02"] },
  { assetId: "GLB-010", id: "arabian-market", src: "arabian_market.glb", targetHeight: 1.9, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.004"] },
  { assetId: "GLB-017", id: "desert-rock-formation", src: "desert_rock_formation_judean_desert_israel.glb", targetHeight: 2.6, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.01"] },
  { assetId: "GLB-003", id: "market-stall-striped", src: "20261216102124_fa831c2a.glb", targetHeight: 2.5, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.02"] },
];

function glbStats(file) {
  const buf = readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  const accessors = json.accessors ?? [];
  let triangles = 0;
  for (const mesh of json.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const idx = prim.indices !== undefined ? accessors[prim.indices] : null;
      const count = idx ? idx.count : accessors[prim.attributes?.POSITION]?.count ?? 0;
      triangles += Math.floor(count / 3);
    }
  }
  return {
    bytes: statSync(file).size,
    triangles,
    nodes: json.nodes?.length ?? 0,
    meshes: json.meshes?.length ?? 0,
    materials: json.materials?.length ?? 0,
    textures: json.textures?.length ?? 0,
    animations: json.animations?.length ?? 0,
    skins: json.skins?.length ?? 0,
    extensionsRequired: json.extensionsRequired ?? [],
  };
}

const results = [];
for (const job of JOBS) {
  const srcPath = `${SRC}/${job.src}`.replace(/\\/g, "/");
  const outPath = `${OUT_DIR}/${job.id}.glb`;
  const before = glbStats(srcPath);
  const outAbs = outPath;
  const t0 = Date.now();
  try {
    const cliArgs = ["--yes", "@gltf-transform/cli@4.5.1", "optimize", srcPath, outAbs, "--compress", "meshopt", "--texture-compress", "webp", ...job.args];
    const quoted = cliArgs.map((a) => (/[\s()]/.test(a) ? `"${a}"` : a)).join(" ");
    execSync(`npx ${quoted}`, { stdio: "pipe", timeout: 300000, shell: true });
    const after = glbStats(outPath);
    const sha256 = createHash("sha256").update(readFileSync(outPath)).digest("hex");
    const sourceSha256 = createHash("sha256").update(readFileSync(srcPath)).digest("hex");
    const entry = { assetId: job.assetId, id: job.id, source: job.src, sourceSha256, targetHeight: job.targetHeight, before, after, sha256, elapsedMs: Date.now() - t0, ok: true };
    results.push(entry);
    console.log(`${job.assetId} -> ${job.id} ${before.bytes}->${after.bytes} bytes, tris ${before.triangles}->${after.triangles}, ms ${entry.elapsedMs}`);
  } catch (error) {
    const entry = { assetId: job.assetId, id: job.id, source: job.src, before, ok: false, error: String(error?.message ?? error).slice(0, 400) };
    results.push(entry);
    console.log(`${job.assetId} FAILED ${entry.error}`);
  }
}
writeFileSync(join(EVID, "processing.json"), JSON.stringify({ generatedAt: new Date().toISOString(), pipeline: "gltf-transform 4.5.1 optimize --compress meshopt --texture-compress webp --texture-size 512", results }, null, 2), "utf8");
