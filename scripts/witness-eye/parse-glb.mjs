/**
 * Witness Eye — technical GLB audit (read-only) for the 54 incoming assets.
 * Parses the GLB container + JSON chunk directly (no mutation of the source).
 * Usage: node scripts/witness-eye/parse-glb.mjs
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const SRC = "K:/New folder (5)";
const OUT = "docs/evidence/witness-eye-20261216/asset-audit";
mkdirSync(OUT, { recursive: true });

// Stable ordering: the matrix CSV defines GLB-001..GLB-054.
const csv = readFileSync(
  "K:/Knoux Projects/YaRasoolAllah/WITNESS_EYE_DELIVERABLES_20261216/WITNESS_EYE_ASSET_POPULATION_MATRIX_20261216.csv",
  "utf8",
);
const rows = [];
{
  // Minimal CSV row split that respects quoted fields.
  const lines = csv.split(/\r?\n/);
  const parseLine = (line) => {
    const out = [];
    let cur = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"') {
          if (line[i + 1] === '"') { cur += '"'; i++; } else quoted = false;
        } else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  };
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    const cols = parseLine(line);
    if (cols[0] === "INCOMING_GLB") rows.push({ assetId: cols[1], filename: cols[2], sha256: cols[3] });
  }
}

function parseGlb(buffer) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67) throw new Error("Invalid GLB magic");
  const version = view.getUint32(4, true);
  const declaredLength = view.getUint32(8, true);
  let offset = 12;
  let json = null;
  let binLength = 0;
  while (offset + 8 <= buffer.byteLength) {
    const chunkLength = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + chunkLength > buffer.byteLength) throw new Error("Truncated GLB chunk");
    if (chunkType === 0x4e4f534a) {
      json = JSON.parse(new TextDecoder("utf-8").decode(buffer.subarray(start, start + chunkLength)));
    } else if (chunkType === 0x004e4942) {
      binLength = chunkLength;
    }
    offset = start + chunkLength;
  }
  if (!json) throw new Error("Missing JSON chunk");
  return { version, declaredLength, json, binLength };
}

const results = [];
for (const row of rows) {
  const path = join(SRC, row.filename);
  const record = {
    assetId: row.assetId,
    filename: row.filename,
    expectedSha256: row.sha256,
    bytes: null,
    sha256: null,
    parse: "OK",
    error: null,
  };
  try {
    const stat = statSync(path);
    const buffer = readFileSync(path);
    record.bytes = stat.size;
    record.sha256 = createHash("sha256").update(buffer).digest("hex");
    record.shaMatchesMatrix = record.sha256 === row.sha256;
    const { version, json, binLength, declaredLength } = parseGlb(buffer);
    record.gltfVersion = version;
    record.declaredLengthMatches = declaredLength === buffer.byteLength;
    record.binChunkBytes = binLength;
    record.generator = json.asset?.generator ?? null;
    record.copyright = json.asset?.copyright ?? null;
    record.extensionsUsed = json.extensionsUsed ?? [];
    record.extensionsRequired = json.extensionsRequired ?? [];
    const accessors = json.accessors ?? [];
    const bufferViews = json.bufferViews ?? [];
    const meshes = json.meshes ?? [];
    let triangles = 0;
    let vertices = 0;
    let primitives = 0;
    const modes = new Set();
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const mesh of meshes) {
      for (const prim of mesh.primitives ?? []) {
        primitives++;
        const mode = prim.mode ?? 4;
        modes.add(mode);
        const posIdx = prim.attributes?.POSITION;
        if (posIdx !== undefined) {
          const acc = accessors[posIdx];
          vertices += acc?.count ?? 0;
          if (acc?.min?.length === 3 && acc?.max?.length === 3) {
            for (let i = 0; i < 3; i++) {
              min[i] = Math.min(min[i], acc.min[i]);
              max[i] = Math.max(max[i], acc.max[i]);
            }
          }
        }
        const indexAcc = prim.indices !== undefined ? accessors[prim.indices] : null;
        const count = indexAcc ? indexAcc.count : accessors[posIdx]?.count ?? 0;
        if (mode === 4) triangles += Math.floor(count / 3);
        else if (mode === 5 || mode === 6) triangles += Math.max(0, count - 2);
      }
    }
    record.nodes = json.nodes?.length ?? 0;
    record.meshes = meshes.length;
    record.primitives = primitives;
    record.triangleCount = triangles;
    record.vertexCount = vertices;
    record.primitiveModes = [...modes];
    record.materials = json.materials?.length ?? 0;
    record.materialNames = (json.materials ?? []).slice(0, 12).map((m) => m.name).filter(Boolean);
    record.textures = json.textures?.length ?? 0;
    record.images = (json.images ?? []).map((img, i) => {
      const bv = img.bufferView !== undefined ? bufferViews[img.bufferView] : null;
      return { index: i, mimeType: img.mimeType ?? null, name: img.name ?? null, bytes: bv?.byteLength ?? null, uri: img.uri ? String(img.uri).slice(0, 60) : null };
    });
    record.imageBytesTotal = record.images.reduce((a, b) => a + (b.bytes ?? 0), 0);
    record.animations = (json.animations ?? []).map((a) => {
      let duration = 0;
      let tracks = 0;
      for (const s of a.samplers ?? []) {
        const input = accessors[s.input];
        if (input?.max?.[0] !== undefined) duration = Math.max(duration, input.max[0]);
        tracks++;
      }
      return { name: a.name ?? null, channels: a.channels?.length ?? 0, samplers: tracks, durationSec: Number(duration.toFixed(3)) };
    });
    record.skins = (json.skins ?? []).map((s) => ({ name: s.name ?? null, joints: s.joints?.length ?? 0 }));
    record.skinCount = record.skins.length;
    record.animationCount = record.animations.length;
    record.scenes = json.scenes?.length ?? 0;
    record.nodeNamesSample = (json.nodes ?? []).slice(0, 16).map((n) => n.name).filter(Boolean);
    record.boundsLocal = Number.isFinite(min[0]) ? { min: min.map((n) => Number(n.toFixed(3))), max: max.map((n) => Number(n.toFixed(3))), size: max.map((n, i) => Number((n - min[i]).toFixed(3))) } : null;
    record.cameras = json.cameras?.length ?? 0;
    record.lightsExt = Boolean(json.extensions?.KHR_lights_punctual);
  } catch (error) {
    record.parse = "FAIL";
    record.error = String(error?.message ?? error);
  }
  results.push(record);
  console.log(`${record.assetId} ${record.parse} ${record.filename} tris=${record.triangleCount ?? "-"} anim=${record.animationCount ?? "-"} skins=${record.skinCount ?? "-"} ${record.error ?? ""}`);
}
writeFileSync(join(OUT, "technical.json"), JSON.stringify({ generatedAt: new Date().toISOString(), count: results.length, results }, null, 2), "utf8");
console.log("written", join(OUT, "technical.json"));
