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
  // ---- Batch 2 (2026-12-17): owner-declared free/public models, rights gate
  // lifted by the platform owner's explicit declaration (KNOUX). Religious,
  // historical and technical rejections from brief §4 still apply: no imported
  // human figures, no Kaaba-with-dome, no later-era named mosques, no riders,
  // no wrong-biome vegetation, no broken GLB-048.
  { assetId: "GLB-004", id: "oasis-palm-water", src: "20261216102338_39c63702.glb", targetHeight: 9, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.006"] },
  { assetId: "GLB-006", id: "horse-rearing", src: "a_horse_-_rearing_pose_meshy.glb", targetHeight: 2.2, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.004"] },
  { assetId: "GLB-007", id: "rock-singular", src: "alaskan_cliff_rock_8_free.glb", targetHeight: 3.2, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.008"] },
  { assetId: "GLB-009", id: "mud-house-arab", src: "arab_house.glb", targetHeight: 4.2, mudTint: true, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.004"] },
  { assetId: "GLB-012", id: "camel-trio", src: "camel_3d_model.glb", targetHeight: 2.1, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.006"] },
  { assetId: "GLB-013", id: "camel-single", src: "camel__3d_model_free.glb", targetHeight: 2.0, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.006"] },
  { assetId: "GLB-015", id: "horse-chestnut", src: "chestnut_majesty_horse_3d_model_free.glb", targetHeight: 1.7, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.005"] },
  { assetId: "GLB-020", id: "mountain-terrain", src: "free_mountain.glb", targetHeight: 26, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.01"] },
  { assetId: "GLB-021", id: "stylized-grass", src: "free_pack_-_stylized_grass.glb", targetHeight: 0.5, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.004"] },
  { assetId: "GLB-023", id: "camel-golden", src: "golden__desert__camel_3d_model_free.glb", targetHeight: 2.0, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.006"] },
  { assetId: "GLB-024", id: "lion-golden-far", src: "golden_lion_3d_model_free.glb", targetHeight: 1.2, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.006"] },
  { assetId: "GLB-026", id: "horse-piebald", src: "horse_3d_model_free.glb", targetHeight: 1.7, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.005"] },
  { assetId: "GLB-027", id: "horse-brown-standing", src: "horse_free_download.glb", targetHeight: 1.65, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.004"] },
  { assetId: "GLB-028", id: "horse-trot", src: "horse_trot.glb", targetHeight: 1.65, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.004"] },
  { assetId: "GLB-029", id: "mud-house-square", src: "Low Poly Afghanistan House_fbx.glb", targetHeight: 4.0, mudTint: true, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.004"] },
  { assetId: "GLB-030", id: "palm-coconut", src: "low_poly_coconut_palm_tree_3d_model_free.glb", targetHeight: 7, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.004"] },
  { assetId: "GLB-040", id: "pottery-jars", src: "potten.glb", targetHeight: 0.8, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.004"] },
  { assetId: "GLB-044", id: "rugged-mountain", src: "rugged_mountain_landscape.glb", targetHeight: 22, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.01"] },
  { assetId: "GLB-045", id: "stone-piles", src: "stones.glb", targetHeight: 0.9, args: ["--texture-size", "512", "--simplify", "true", "--simplify-error", "0.004"] },
];

/** Rewrite the JSON chunk while preserving the GLB and chunk headers. */
function writeGlbJson(srcFile, outFile, json) {
  const buf = readFileSync(srcFile);
  if (buf.toString("ascii", 0, 4) !== "glTF" || buf.toString("ascii", 16, 20) !== "JSON") {
    throw new Error(`invalid GLB JSON header: ${srcFile}`);
  }
  const jsonLen = buf.readUInt32LE(12);
  const jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
  const padded = Buffer.alloc(Math.ceil(jsonBuf.length / 4) * 4, 0x20);
  jsonBuf.copy(padded);
  const rest = buf.subarray(20 + jsonLen);
  const out = Buffer.alloc(20 + padded.length + rest.length);
  // Bytes 16–19 are the required ASCII "JSON" chunk type. Copying only the
  // 12-byte GLB header zeroes them and produces an unreadable GLB.
  buf.copy(out, 0, 0, 20);
  out.writeUInt32LE(padded.length, 12);
  padded.copy(out, 20);
  rest.copy(out, 20 + padded.length);
  out.writeUInt32LE(out.length, 8);
  writeFileSync(outFile, out);
}

function applyMudTint(file) {
  const buf = readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  for (const mat of json.materials ?? []) {
    mat.pbrMetallicRoughness = {
      ...(mat.pbrMetallicRoughness ?? {}),
      baseColorFactor: [0.66, 0.5, 0.35, 1],
      metallicFactor: 0,
      roughnessFactor: 0.95,
    };
  }
  writeGlbJson(file, file, json);
}

/**
 * Some source GLBs reference external image files that were never uploaded
 * (arab_house.glb → texture.png). Strip those references so optimization can
 * proceed; affected materials fall back to their base colour (mud-tinted).
 */
function stripExternalTextures(srcFile, outFile) {
  const buf = readFileSync(srcFile);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  const badImages = new Set();
  (json.images ?? []).forEach((img, i) => {
    if (img.uri && !img.uri.startsWith("data:")) badImages.add(i);
  });
  if (badImages.size === 0) return false;
  const badTextures = new Set();
  (json.textures ?? []).forEach((tex, i) => {
    if (badImages.has(tex.source)) badTextures.add(i);
  });

  // Remove every material texture reference, including references nested in
  // material extensions, before pruning the texture/image arrays.
  const stripBadTextureRefs = (value) => {
    if (!value || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) {
      if (key.endsWith("Texture") && child && typeof child === "object" && badTextures.has(child.index)) {
        delete value[key];
      } else {
        stripBadTextureRefs(child);
      }
    }
  };
  stripBadTextureRefs(json.materials ?? []);

  const imageRemap = new Map();
  const keptImages = [];
  (json.images ?? []).forEach((img, i) => {
    if (badImages.has(i)) return;
    imageRemap.set(i, keptImages.length);
    keptImages.push(img);
  });
  const keptTextures = (json.textures ?? []).filter((tex, i) => {
    if (badTextures.has(i)) return false;
    if (tex.source !== undefined) tex.source = imageRemap.get(tex.source);
    return true;
  });
  if (keptImages.length > 0) json.images = keptImages;
  else delete json.images;
  if (keptTextures.length > 0) json.textures = keptTextures;
  else delete json.textures;

  writeGlbJson(srcFile, outFile, json);
  return true;
}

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
// Resume: keep prior OK results so batch 2 does not reprocess batch 1.
try {
  const prior = JSON.parse(readFileSync(join(EVID, "processing.json"), "utf8"));
  for (const r of prior.results ?? []) if (r.ok) results.push(r);
} catch { /* first run */ }

for (const job of JOBS) {
  const srcPath = `${SRC}/${job.src}`.replace(/\\/g, "/");
  const outPath = `${OUT_DIR}/${job.id}.glb`;
  if (results.some((r) => r.id === job.id && r.ok)) {
    console.log(`${job.assetId} -> ${job.id} already processed, skipped`);
    continue;
  }
  const before = glbStats(srcPath);
  const outAbs = outPath;
  const t0 = Date.now();
  try {
    let optimizeInput = srcPath;
    const sanitized = `${OUT_DIR}/_sanitized/${job.id}.glb`;
    mkdirSync(`${OUT_DIR}/_sanitized`, { recursive: true });
    if (stripExternalTextures(srcPath, sanitized)) {
      optimizeInput = sanitized;
      console.log(`${job.assetId}: external texture references stripped (missing source images)`);
    }
    const cliArgs = ["--yes", "@gltf-transform/cli@4.5.1", "optimize", optimizeInput, outAbs, "--compress", "meshopt", "--texture-compress", "webp", ...job.args];
    const quoted = cliArgs.map((a) => (/[\s()]/.test(a) ? `"${a}"` : a)).join(" ");
    execSync(`npx ${quoted}`, { stdio: "pipe", timeout: 300000, shell: true });
    if (job.mudTint) applyMudTint(outPath);
    const after = glbStats(outPath);
    const sha256 = createHash("sha256").update(readFileSync(outPath)).digest("hex");
    const sourceSha256 = createHash("sha256").update(readFileSync(srcPath)).digest("hex");
    const entry = { assetId: job.assetId, id: job.id, source: job.src, sourceSha256, targetHeight: job.targetHeight, before, after, sha256, elapsedMs: Date.now() - t0, ok: true, rights: "OWNER_DECLARED_FREE_2026-12-17" };
    results.push(entry);
    console.log(`${job.assetId} -> ${job.id} ${before.bytes}->${after.bytes} bytes, tris ${before.triangles}->${after.triangles}, ms ${entry.elapsedMs}`);
  } catch (error) {
    const entry = { assetId: job.assetId, id: job.id, source: job.src, before, ok: false, error: String(error?.message ?? error).slice(0, 400) };
    results.push(entry);
    console.log(`${job.assetId} FAILED ${entry.error}`);
  }
}
writeFileSync(join(EVID, "processing.json"), JSON.stringify({ generatedAt: new Date().toISOString(), pipeline: "gltf-transform 4.5.1 optimize --compress meshopt --texture-compress webp --texture-size 512", results }, null, 2), "utf8");
