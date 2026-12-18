/**
 * Builds the religiously sanitized, self-contained derivative of the
 * owner-supplied Kaaba GLB (`3d-model.glb`, GLB-005).
 *
 * Source is never modified. The derivative:
 *  - keeps only the exterior architectural subset (the real 644-tri solid cube
 *    wall body + roof-edge cornice, plain gold door leaf/panel, roof deck,
 *    marble plinth and the Hijr/Hateem semicircular marble wall + floor);
 *  - drops the embedded calligraphy mesh (BİSMİLLAHİRRAHMA_001), the author
 *    signature mesh (`Vasfi Beyhan Ece_001`), the Black Stone ornament mesh
 *    (`Group_063`), interior columns/lamps, stairs, interior wall linings and
 *    all unrelated fixtures (the source trim bands are interior, inset ~1.1 m
 *    behind the outer shell, so they are not exterior gold bands);
 *  - drops the source's 26-tri `kabah0001` cloth overlay: its faces are
 *    incomplete/misoriented (one exterior face reads as an open bay) and the
 *    solid 644-tri wall body is used instead;
 *  - adds ONE plain, self-authored brushed-gold exterior belt ring around the
 *    extracted outer-shell footprint (no inscription, no calligraphy, no
 *    emblem, no figure);
 *  - replaces the 21 missing external SketchUp textures with 4 embedded,
 *    self-authored procedural PBR textures (no scripture, no inscription, no
 *    figures, no emblem);
 *  - recenters the Kaaba cube on the origin with its plinth at y = 0;
 *  - emits 0 animations, 0 skins, 1 mesh, 4 materials.
 *
 * Usage:
 *   node scripts/witness-eye/build-kaaba-derivative.mjs \
 *     [--source "K:/New folder (5)/3d-model.glb"]
 */
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { dirname } from "node:path";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};
const SOURCE = getArg("source", "K:/New folder (5)/3d-model.glb");
const OUT_GLB = getArg(
  "out",
  "client/public/assets/3d/living-world/landmarks/kaaba-sanctuary.glb",
);
const OUT_EVIDENCE = getArg(
  "evidence",
  "docs/evidence/witness-eye-20261218/kaaba/kaaba-derivative-build.json",
);

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

/* ------------------------------------------------------------------ */
/* GLB parsing                                                         */
/* ------------------------------------------------------------------ */
const srcBuf = readFileSync(SOURCE);
if (srcBuf.subarray(0, 4).toString("latin1") !== "glTF") throw new Error("source is not a GLB");
const jsonLen = srcBuf.readUInt32LE(12);
const json = JSON.parse(srcBuf.subarray(20, 20 + jsonLen).toString("utf8"));
const binChunkStart = 20 + jsonLen;
const binChunkLen = srcBuf.readUInt32LE(binChunkStart);
if (srcBuf.subarray(binChunkStart + 4, binChunkStart + 8).toString("latin1") !== "BIN\0") {
  throw new Error("missing BIN chunk");
}
const srcBin = srcBuf.subarray(binChunkStart + 8, binChunkStart + 8 + binChunkLen);

const COMPONENT = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function readAccessor(index) {
  const acc = json.accessors[index];
  const bv = json.bufferViews[acc.bufferView];
  const T = COMPONENT[acc.componentType];
  const n = NCOMP[acc.type];
  const elemBytes = T.BYTES_PER_ELEMENT;
  const base = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const stride = bv.byteStride || n * elemBytes;
  if (stride === n * elemBytes) {
    return new T(srcBin.buffer, srcBin.byteOffset + base, acc.count * n);
  }
  const dv = new DataView(srcBin.buffer, srcBin.byteOffset + base);
  const out = new T(acc.count * n);
  for (let k = 0; k < acc.count; k++) {
    for (let c = 0; c < n; c++) {
      const o = k * stride + c * elemBytes;
      out[k * n + c] =
        T === Float32Array
          ? dv.getFloat32(o, true)
          : T === Uint32Array
            ? dv.getUint32(o, true)
            : T === Uint16Array
              ? dv.getUint16(o, true)
              : T === Uint8Array
                ? dv.getUint8(o)
                : dv.getInt16(o, true);
    }
  }
  return out;
}

const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mul(a, b) {
  const c = new Array(16).fill(0);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + row] * b[col * 4 + k];
      c[col * 4 + row] = s;
    }
  }
  return c;
}
const nodeLocal = (node) => node.matrix ?? IDENT;
const world = new Map();
function walk(idx, parent) {
  const node = json.nodes[idx];
  const m = mul(parent, nodeLocal(node));
  world.set(idx, m);
  for (const c of node.children ?? []) walk(c, m);
}
for (const root of json.scenes[json.scene ?? 0].nodes) walk(root, IDENT);

function det3(m) {
  return (
    m[0] * (m[5] * m[10] - m[6] * m[9]) -
    m[4] * (m[1] * m[10] - m[2] * m[9]) +
    m[8] * (m[1] * m[6] - m[2] * m[5])
  );
}
function normalMatrix(m) {
  // inverse-transpose of upper 3x3
  const a00 = m[0], a01 = m[4], a02 = m[8];
  const a10 = m[1], a11 = m[5], a12 = m[9];
  const a20 = m[2], a21 = m[6], a22 = m[10];
  const b01 = a22 * a11 - a12 * a21;
  const b11 = -a22 * a10 + a12 * a20;
  const b21 = a21 * a10 - a11 * a20;
  const det = a00 * b01 + a01 * b11 + a02 * b21;
  if (!det) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const inv = 1 / det;
  // inverse matrix (column-major 3x3) then transpose = row/col swap
  const i00 = b01 * inv;
  const i01 = (-a22 * a01 + a02 * a21) * inv;
  const i02 = (a12 * a01 - a02 * a11) * inv;
  const i10 = b11 * inv;
  const i11 = (a22 * a00 - a02 * a20) * inv;
  const i12 = (-a12 * a00 + a02 * a10) * inv;
  const i20 = b21 * inv;
  const i21 = (-a21 * a00 + a01 * a20) * inv;
  const i22 = (a11 * a00 - a01 * a10) * inv;
  return [i00, i10, i20, i01, i11, i21, i02, i12, i22];
}
function transformPoint(m, x, y, z) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}
function transformNormal(nm, x, y, z) {
  const nx = nm[0] * x + nm[3] * y + nm[6] * z;
  const ny = nm[1] * x + nm[4] * y + nm[7] * z;
  const nz = nm[2] * x + nm[5] * y + nm[8] * z;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

/* ------------------------------------------------------------------ */
/* Selection rules — sanitized architectural subset only               */
/* ------------------------------------------------------------------ */
const CUBE_CENTER = { x: 1.205, z: 2.89 }; // source cube footprint centre

/**
 * Component predicates receive the source-space bounding box.
 *
 * Note verified by the diagnostic renders + component audit (2026-12-18):
 * the source SketchUp interior (inset ~1.1 m behind the outer cloth shell)
 * carries the cloth lining, trim bands, ceiling and fixtures. None of those
 * interior pieces is part of the exterior silhouette, so they are dropped
 * rather than re-labelled as exterior gold bands. The single exterior gold
 * band is a plain, self-authored reconstruction ring generated below (no
 * inscription, no calligraphy).
 */
const RULES = [
  // --- Exterior kiswa shell ---------------------------------------------
  // The source's 26-tri `kabah0001` cloth overlay has one misoriented/missing
  // face (verified in-world 2026-12-18: the west face read as an open bay).
  // The real 644-tri `duvartugla` wall body is the complete solid cube, so it
  // is kept as the exterior body and receives the black kiswa-cloth material.
  {
    node: "Group_003",
    material: "duvartugla",
    target: "kiswa-cloth",
    component: (b) => b.size[0] > 12 && b.size[2] > 13 && b.max[1] > 9,
    label: "outer wall body (solid cube)",
  },
  { node: "Group_003", material: "Color_009", target: "kiswa-cloth", label: "roof-edge cloth cornice" },
  // --- Gold door (from the source model; plain panels, no inscription) ---
  { node: "Group_006", material: "Pano01", target: "gold-band", label: "door leaf" },
  { node: "Group_006", material: "kabah0000", target: "gold-band", label: "door panel overlay" },
  { node: "Group_003", material: "Stone_Tile_Squares", target: "marble-base", label: "door threshold" },
  // --- Marble plinth, steps, Hateem wall + floor ------------------------
  { node: "Group_001", material: "Stone_Vein_Gray", target: "marble-base", label: "plinth slab" },
  { node: "Group_001", material: "duvartugla", target: "marble-base", label: "plinth top sheet" },
  { node: "Group_001", material: "<Concrete walk>", target: "marble-base", label: "plinth steps" },
  {
    node: "Group_003",
    material: "Stone_Vein_Gray",
    target: "marble-base",
    component: (b) => b.max[1] <= 1.2 && b.size[0] > 10 && b.size[2] > 8,
    label: "Hateem semicircular wall",
  },
  {
    node: "Group_003",
    material: "duvartugla",
    target: "marble-base",
    component: (b) => b.min[1] <= 0.01 && b.max[1] <= 0.05 && b.size[0] > 9,
    label: "Hateem floor slab",
  },
  // --- Roof -------------------------------------------------------------
  { node: "Group_003", material: "Color_002", target: "roof-stone", label: "roof panels" },
  { node: "Group_003", material: "<Concrete walk>", target: "roof-stone", label: "roof deck" },
  { node: "Group_037", material: "Wood_Grain_Light", target: "roof-stone", label: "roof rim/beams" },
];

/* ------------------------------------------------------------------ */
/* Extract + filter components                                          */
/* ------------------------------------------------------------------ */
function buildComponents(positions, triIndices) {
  const count = positions.length / 3;
  const parent = new Int32Array(count);
  for (let i = 0; i < count; i++) parent[i] = i;
  const find = (a) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  const union = (a, b) => {
    a = find(a);
    b = find(b);
    if (a !== b) parent[b] = a;
  };
  const keyMap = new Map();
  const rep = new Int32Array(count);
  // weld by world position to bridge UV/normal seams
  const weld = new Map();
  for (let i = 0; i < count; i++) {
    const k = `${Math.round(positions[i * 3] * 200)},${Math.round(positions[i * 3 + 1] * 200)},${Math.round(positions[i * 3 + 2] * 200)}`;
    let w = keyMap.get(k);
    if (w === undefined) {
      w = i;
      keyMap.set(k, w);
    }
    rep[i] = w;
  }
  void weld;
  const triCount = triIndices.length / 3;
  for (let t = 0; t < triCount; t++) {
    const a = rep[triIndices[t * 3]];
    const b = rep[triIndices[t * 3 + 1]];
    const c = rep[triIndices[t * 3 + 2]];
    union(a, b);
    union(a, c);
  }
  const roots = new Int32Array(triCount);
  const boxes = new Map();
  for (let t = 0; t < triCount; t++) {
    const r = find(rep[triIndices[t * 3]]);
    roots[t] = r;
    let box = boxes.get(r);
    if (!box) {
      box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], tris: 0 };
      boxes.set(r, box);
    }
    box.tris++;
    for (let k = 0; k < 3; k++) {
      const vi = triIndices[t * 3 + k];
      for (let c = 0; c < 3; c++) {
        const v = positions[vi * 3 + c];
        if (v < box.min[c]) box.min[c] = v;
        if (v > box.max[c]) box.max[c] = v;
      }
    }
  }
  for (const box of boxes.values()) {
    box.size = box.max.map((v, i) => v - box.min[i]);
  }
  return { roots, boxes };
}

/** material name -> { positions:number[], normals:number[], uvs:number[], indices:number[] } */
const buckets = new Map();
const keptLedger = [];
const droppedLedger = [];

for (const rule of RULES) {
  const nodeEntries = [];
  for (let ni = 0; ni < json.nodes.length; ni++) {
    const node = json.nodes[ni];
    if (node.name !== rule.node || node.mesh === undefined) continue;
    nodeEntries.push({ ni, node });
  }
  let matchedAny = false;
  for (const { ni, node } of nodeEntries) {
    const mesh = json.meshes[node.mesh];
    for (const prim of mesh.primitives) {
      const materialName = json.materials[prim.material]?.name;
      if (materialName !== rule.material) continue;
      const rawPos = readAccessor(prim.attributes.POSITION);
      const rawNrm = prim.attributes.NORMAL !== undefined ? readAccessor(prim.attributes.NORMAL) : null;
      const rawUv = prim.attributes.TEXCOORD_0 !== undefined ? readAccessor(prim.attributes.TEXCOORD_0) : null;
      const rawIdx = prim.indices !== undefined ? readAccessor(prim.indices) : null;
      const vCount = rawPos.length / 3;
      const idx = rawIdx ? Array.from(rawIdx) : Array.from({ length: vCount }, (_, i) => i);
      const triCount = idx.length / 3;
      const wm = world.get(ni);
      const nm = normalMatrix(wm);
      const flip = det3(wm) < 0;

      // transform positions & normals to world space
      const worldPos = new Float64Array(vCount * 3);
      const worldNrm = new Float64Array(vCount * 3);
      const worldUv = new Float64Array(vCount * 2);
      for (let i = 0; i < vCount; i++) {
        const p = transformPoint(wm, rawPos[i * 3], rawPos[i * 3 + 1], rawPos[i * 3 + 2]);
        worldPos[i * 3] = p[0];
        worldPos[i * 3 + 1] = p[1];
        worldPos[i * 3 + 2] = p[2];
        const n = rawNrm ? transformNormal(nm, rawNrm[i * 3], rawNrm[i * 3 + 1], rawNrm[i * 3 + 2]) : [0, 1, 0];
        worldNrm[i * 3] = n[0];
        worldNrm[i * 3 + 1] = n[1];
        worldNrm[i * 3 + 2] = n[2];
        if (rawUv) {
          worldUv[i * 2] = rawUv[i * 2];
          worldUv[i * 2 + 1] = rawUv[i * 2 + 1];
        }
      }

      let selectTri = () => true;
      let selectedBoxes = [];
      if (rule.component) {
        const { roots, boxes } = buildComponents(worldPos, idx);
        const compMask = new Map();
        for (const [root, box] of boxes) {
          const keep = rule.component(box);
          compMask.set(root, keep);
          if (keep) selectedBoxes.push({ tris: box.tris, min: box.min.map((v) => +v.toFixed(2)), max: box.max.map((v) => +v.toFixed(2)) });
        }
        selectTri = (t) => compMask.get(roots[t]) === true;
      }

      const bucket = buckets.get(rule.target) ?? { positions: [], normals: [], uvs: [], indices: [] };
      buckets.set(rule.target, bucket);
      const baseVertex = bucket.positions.length / 3;
      const remap = new Map();
      let keptTris = 0;
      const offsetPoint = (x, y, z) => {
        if (!rule.radialOffset) return [x, y, z];
        const dx = x - CUBE_CENTER.x;
        const dz = z - CUBE_CENTER.z;
        const len = Math.hypot(dx, dz) || 1;
        return [x + (dx / len) * rule.radialOffset, y, z + (dz / len) * rule.radialOffset];
      };
      for (let t = 0; t < triCount; t++) {
        if (!selectTri(t)) continue;
        const tri = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]];
        if (flip) [tri[1], tri[2]] = [tri[2], tri[1]];
        for (const vi of tri) {
          let mapped = remap.get(vi);
          if (mapped === undefined) {
            mapped = baseVertex + remap.size;
            remap.set(vi, mapped);
            const p = offsetPoint(worldPos[vi * 3], worldPos[vi * 3 + 1], worldPos[vi * 3 + 2]);
            bucket.positions.push(p[0], p[1], p[2]);
            bucket.normals.push(worldNrm[vi * 3], worldNrm[vi * 3 + 1], worldNrm[vi * 3 + 2]);
            bucket.uvs.push(worldUv[vi * 2], worldUv[vi * 2 + 1]);
          }
          bucket.indices.push(mapped);
        }
        keptTris++;
      }
      if (keptTris > 0) {
        matchedAny = true;
        keptLedger.push({
          node: rule.node,
          sourceMaterial: rule.material,
          targetMaterial: rule.target,
          label: rule.label ?? rule.target,
          sourcePrimitiveTriangles: triCount,
          keptTriangles: keptTris,
          radialOffset: rule.radialOffset ?? null,
          components: selectedBoxes.length ? selectedBoxes : null,
        });
      } else {
        droppedLedger.push({ node: rule.node, sourceMaterial: rule.material, reason: "no component matched predicate" });
      }
    }
  }
  if (!matchedAny) droppedLedger.push({ node: rule.node, sourceMaterial: rule.material, reason: "rule matched 0 kept triangles" });
}

/* ------------------------------------------------------------------ */
/* Plain gold band — self-authored reconstruction trim                 */
/* ------------------------------------------------------------------ */
/* The source model's trim bands sit ~1.1 m inside the outer cloth wall
 * (interior wall lining), so they are excluded with the interior. To keep
 * the exterior readable as the Kaaba without inventing scripture or
 * embedding an unverified texture, the builder adds ONE plain brushed-gold
 * belt ring around the outer-shell footprint it just extracted. The ring is
 * plain gold geometry: no inscription, no calligraphy, no emblem, no figure. */
const BAND_Y0 = 7.0;
const BAND_Y1 = 7.44;
const BAND_OFFSET = 0.03;
const baseCorners = (() => {
  const pts = new Map();
  for (let ni = 0; ni < json.nodes.length; ni++) {
    const node = json.nodes[ni];
    if (node.name !== "Group_003" || node.mesh === undefined) continue;
    const wm = world.get(ni);
    for (const prim of json.meshes[node.mesh].primitives) {
      if (json.materials[prim.material]?.name !== "kabah0001") continue;
      const pos = readAccessor(prim.attributes.POSITION);
      const idx = prim.indices !== undefined ? readAccessor(prim.indices) : null;
      const used = new Set(idx ? Array.from(idx) : Array.from({ length: pos.length / 3 }, (_, k) => k));
      for (const vi of used) {
        const p = transformPoint(wm, pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2]);
        if (Math.abs(p[1]) < 0.05) pts.set(`${p[0].toFixed(2)},${p[2].toFixed(2)}`, [p[0], p[2]]);
      }
    }
  }
  const list = [...pts.values()];
  if (list.length !== 4) throw new Error(`expected 4 outer-shell corners, found ${list.length}`);
  const cx = list.reduce((s, p) => s + p[0], 0) / 4;
  const cz = list.reduce((s, p) => s + p[1], 0) / 4;
  return list.sort((a, b) => Math.atan2(a[1] - cz, a[0] - cx) - Math.atan2(b[1] - cz, b[0] - cx));
})();
{
  const n = baseCorners.length;
  const edgeNormals = baseCorners.map((p, i) => {
    const q = baseCorners[(i + 1) % n];
    const ex = q[0] - p[0];
    const ez = q[1] - p[1];
    const len = Math.hypot(ex, ez);
    let nx = ez / len;
    let nz = -ex / len;
    const mx = (p[0] + q[0]) / 2 - CUBE_CENTER.x;
    const mz = (p[1] + q[1]) / 2 - CUBE_CENTER.z;
    if (nx * mx + nz * mz < 0) {
      nx = -nx;
      nz = -nz;
    }
    return { nx, nz };
  });
  const offsetCorners = baseCorners.map((p, i) => {
    const nPrev = edgeNormals[(i - 1 + n) % n];
    const nNext = edgeNormals[i];
    const denom = 1 + nPrev.nx * nNext.nx + nPrev.nz * nNext.nz;
    const k = BAND_OFFSET / denom;
    return [p[0] + (nPrev.nx + nNext.nx) * k, p[1] + (nPrev.nz + nNext.nz) * k];
  });
  const bucket = buckets.get("gold-band") ?? { positions: [], normals: [], uvs: [], indices: [] };
  buckets.set("gold-band", bucket);
  let bandTris = 0;
  for (let i = 0; i < n; i++) {
    const a = offsetCorners[i];
    const b = offsetCorners[(i + 1) % n];
    const { nx, nz } = edgeNormals[i];
    const edgeLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const base = bucket.positions.length / 3;
    bucket.positions.push(
      a[0], BAND_Y0, a[1],
      b[0], BAND_Y0, b[1],
      b[0], BAND_Y1, b[1],
      a[0], BAND_Y1, a[1],
    );
    bucket.normals.push(nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz);
    const vMax = (BAND_Y1 - BAND_Y0) / 0.8;
    bucket.uvs.push(0, 0, edgeLen / 0.8, 0, edgeLen / 0.8, vMax, 0, vMax);
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    // Normal of triangle (a0, b0, b1) = (dx,0,dz) x (dx,dy,dz) = (-dz*dy, 0, dx*dy)
    const outward = -dz * nx + dx * nz >= 0;
    if (outward) bucket.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else bucket.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    bandTris += 2;
  }
  const allBandPts = [];
  for (const c of offsetCorners) {
    allBandPts.push([c[0], BAND_Y0, c[1]], [c[0], BAND_Y1, c[1]]);
  }
  const bandMin = [Infinity, Infinity, Infinity];
  const bandMax = [-Infinity, -Infinity, -Infinity];
  for (const p of allBandPts) {
    for (let c = 0; c < 3; c++) {
      bandMin[c] = Math.min(bandMin[c], p[c]);
      bandMax[c] = Math.max(bandMax[c], p[c]);
    }
  }
  keptLedger.push({
    node: "(generated reconstruction trim)",
    sourceMaterial: null,
    targetMaterial: "gold-band",
    label: "plain gold Hizam-style exterior belt (self-authored; no inscription/emblem)",
    sourcePrimitiveTriangles: 0,
    keptTriangles: bandTris,
    radialOffset: BAND_OFFSET,
    components: [{ tris: bandTris, min: bandMin.map((v) => +v.toFixed(2)), max: bandMax.map((v) => +v.toFixed(2)) }],
  });
}

/* ------------------------------------------------------------------ */
/* Recenter on the Kaaba cube footprint, plinth at y = 0              */
/* ------------------------------------------------------------------ */
let minY = Infinity;
for (const b of buckets.values()) {
  for (let i = 1; i < b.positions.length; i += 3) minY = Math.min(minY, b.positions[i]);
}
if (!Number.isFinite(minY)) throw new Error("no geometry selected");
const shiftX = -CUBE_CENTER.x;
const shiftY = -minY;
const shiftZ = -CUBE_CENTER.z;
const bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
for (const b of buckets.values()) {
  for (let i = 0; i < b.positions.length; i += 3) {
    b.positions[i] += shiftX;
    b.positions[i + 1] += shiftY;
    b.positions[i + 2] += shiftZ;
    for (let c = 0; c < 3; c++) {
      const v = b.positions[i + c];
      if (v < bounds.min[c]) bounds.min[c] = v;
      if (v > bounds.max[c]) bounds.max[c] = v;
    }
  }
}
const center = bounds.min.map((v, i) => (v + bounds.max[i]) / 2);
const size = bounds.max.map((v, i) => v - bounds.min[i]);

/* ------------------------------------------------------------------ */
/* Procedural embedded textures (self-authored, no scripture/figures)  */
/* ------------------------------------------------------------------ */
function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, "latin1");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])) >>> 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function encodePng(width, height, rgb) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0;
    for (let x = 0; x < width * 3; x++) raw[y * (1 + width * 3) + 1 + x] = rgb[y * width * 3 + x];
  }
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function clamp(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}
const TEX_SIZE = 128;
function makeTexture(kind) {
  const S = TEX_SIZE;
  const rgb = new Uint8Array(S * S * 3);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let r, g, b;
      const n = hash2(x, y) - 0.5;
      if (kind === "kiswa-cloth") {
        // near-black woven cloth: subtle warp/weft variation + faint gold thread flecks
        const warp = ((x % 4) === 0 ? 5 : 0) + ((y % 4) === 0 ? 3 : 0);
        const weave = ((x >> 1) + (y >> 1)) % 2 === 0 ? 2.5 : -2.5;
        const v = 16 + warp + weave + n * 4;
        r = v;
        g = v;
        b = v + 1;
      } else if (kind === "gold-band") {
        const brushed = Math.sin((y + Math.sin(x * 0.12) * 1.2) * 0.9) * 6 + ((y % 3) === 0 ? 4 : 0);
        const v = n * 8 + brushed;
        r = 190 + v;
        g = 148 + v * 0.86;
        b = 58 + v * 0.42;
      } else if (kind === "marble-base") {
        const veinArg = x * 0.055 + Math.sin(y * 0.045) * 2.4 + y * 0.02;
        const vein = Math.pow(Math.abs(Math.sin(veinArg)), 10) * 16;
        const cloud = Math.sin(x * 0.07 + y * 0.03) * 4 + n * 5;
        const base = 223 + cloud - vein;
        r = base;
        g = base - 5;
        b = base - 16;
      } else {
        // roof-stone / warm timber deck
        const grain = Math.sin((y + Math.sin(x * 0.09) * 2) * 0.6) * 5 + n * 6;
        r = 196 + grain;
        g = 183 + grain * 0.94;
        b = 158 + grain * 0.82;
      }
      const o = (y * S + x) * 3;
      rgb[o] = clamp(r);
      rgb[o + 1] = clamp(g);
      rgb[o + 2] = clamp(b);
    }
  }
  return encodePng(S, S, rgb);
}

const MATERIAL_DEFS = [
  {
    id: "kiswa-cloth",
    name: "KiswaCloth_Procedural",
    texture: "kiswa-cloth",
    roughness: 0.92,
    metallic: 0.0,
    label: "plain black woven cloth skin — no inscription, no emblem",
  },
  {
    id: "gold-band",
    name: "GoldBand_Procedural",
    texture: "gold-band",
    roughness: 0.36,
    metallic: 0.35,
    label: "plain brushed gold trim / belt / door panels — no inscription",
  },
  {
    id: "marble-base",
    name: "MarbleBase_Procedural",
    texture: "marble-base",
    roughness: 0.78,
    metallic: 0.0,
    label: "pale marble plinth, Hateem wall and court floor",
  },
  {
    id: "roof-stone",
    name: "RoofStone_Procedural",
    texture: "roof-stone",
    roughness: 0.86,
    metallic: 0.0,
    label: "plain warm stone/timber roof deck",
  },
];

/* ------------------------------------------------------------------ */
/* Weld + write GLB                                                    */
/* ------------------------------------------------------------------ */
const binParts = [];
let binOffset = 0;
const bufferViews = [];
const accessors = [];
const images = [];
const textures = [];
const materials = [];
const meshPrimitives = [];

function pushBufferView(bytes, target) {
  const pad = (4 - (binOffset % 4)) % 4;
  if (pad) {
    binParts.push(Buffer.alloc(pad));
    binOffset += pad;
  }
  const offset = binOffset;
  binParts.push(Buffer.from(bytes));
  binOffset += bytes.length;
  const view = { buffer: 0, byteOffset: offset, byteLength: bytes.length };
  if (target) view.target = target;
  bufferViews.push(view);
  return bufferViews.length - 1;
}

// Textures + materials
for (let i = 0; i < MATERIAL_DEFS.length; i++) {
  const def = MATERIAL_DEFS[i];
  const png = makeTexture(def.texture);
  const viewIdx = pushBufferView(png);
  images.push({ bufferView: viewIdx, mimeType: "image/png", name: def.name });
  textures.push({ source: i, sampler: 0 });
  materials.push({
    name: def.name,
    doubleSided: true,
    pbrMetallicRoughness: {
      baseColorTexture: { index: i },
      metallicFactor: def.metallic,
      roughnessFactor: def.roughness,
    },
  });
}

// Geometry per material
for (const def of MATERIAL_DEFS) {
  const bucket = buckets.get(def.id);
  if (!bucket) continue;
  // weld identical (pos, normal, uv) tuples
  const weld = new Map();
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const oldToNew = new Int32Array(bucket.positions.length / 3);
  for (let i = 0; i < oldToNew.length; i++) {
    const p = [bucket.positions[i * 3], bucket.positions[i * 3 + 1], bucket.positions[i * 3 + 2]];
    const n = [bucket.normals[i * 3], bucket.normals[i * 3 + 1], bucket.normals[i * 3 + 2]];
    const uv = [bucket.uvs[i * 2], bucket.uvs[i * 2 + 1]];
    const key = `${p.map((v) => v.toFixed(4)).join(",")}|${n.map((v) => v.toFixed(3)).join(",")}|${uv.map((v) => v.toFixed(4)).join(",")}`;
    let mapped = weld.get(key);
    if (mapped === undefined) {
      mapped = positions.length / 3;
      weld.set(key, mapped);
      positions.push(...p);
      normals.push(...n);
      uvs.push(...uv);
    }
    oldToNew[i] = mapped;
  }
  for (const idx of bucket.indices) indices.push(oldToNew[idx]);

  const posF = new Float32Array(positions);
  const nrmF = new Float32Array(normals);
  const uvF = new Float32Array(uvs);
  const idxU = new Uint32Array(indices);

  const minP = [Infinity, Infinity, Infinity];
  const maxP = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < posF.length; i += 3) {
    for (let c = 0; c < 3; c++) {
      const v = posF[i + c];
      if (v < minP[c]) minP[c] = v;
      if (v > maxP[c]) maxP[c] = v;
    }
  }
  const posView = pushBufferView(Buffer.from(posF.buffer, posF.byteOffset, posF.byteLength), 34962);
  const nrmView = pushBufferView(Buffer.from(nrmF.buffer, nrmF.byteOffset, nrmF.byteLength), 34962);
  const uvView = pushBufferView(Buffer.from(uvF.buffer, uvF.byteOffset, uvF.byteLength), 34962);
  const idxView = pushBufferView(Buffer.from(idxU.buffer, idxU.byteOffset, idxU.byteLength), 34963);

  const posAcc = accessors.push({
    bufferView: posView,
    componentType: 5126,
    count: posF.length / 3,
    type: "VEC3",
    min: minP.map((v) => +v.toFixed(5)),
    max: maxP.map((v) => +v.toFixed(5)),
  }) - 1;
  const nrmAcc = accessors.push({
    bufferView: nrmView,
    componentType: 5126,
    count: nrmF.length / 3,
    type: "VEC3",
  }) - 1;
  const uvAcc = accessors.push({
    bufferView: uvView,
    componentType: 5126,
    count: uvF.length / 2,
    type: "VEC2",
  }) - 1;
  const idxAcc = accessors.push({
    bufferView: idxView,
    componentType: 5125,
    count: idxU.length,
    type: "SCALAR",
  }) - 1;

  meshPrimitives.push({
    attributes: { POSITION: posAcc, NORMAL: nrmAcc, TEXCOORD_0: uvAcc },
    indices: idxAcc,
    material: MATERIAL_DEFS.findIndex((d) => d.id === def.id),
    mode: 4,
  });
}

const totalTris = meshPrimitives.reduce((n, p) => n + accessors[p.indices].count / 3, 0);
const outJson = {
  asset: {
    version: "2.0",
    generator: "KNOUX witness-eye kaaba derivative builder (sanitized from owner-supplied 3d-model.glb)",
    copyright: "Owner-supplied source asset; sanitized derivative built for YaRasoolAllah Living Seerah World",
    extras: {
      sourceSha256: sha256(srcBuf),
      sourceFile: "3d-model.glb",
      sourceAssetId: "GLB-005",
      derivativePolicy:
        "architectural reconstruction only; no calligraphy/inscription geometry, no author signature, no Black Stone ornament, no figures, no animations, no skins; embedded self-authored procedural textures; one self-authored plain gold band (no inscription/emblem)",
    },
  },
  scene: 0,
  scenes: [{ name: "Scene", nodes: [0] }],
  nodes: [{ name: "kaaba-sanctuary-reconstruction", mesh: 0 }],
  meshes: [{ name: "kaaba-sanctuary-mesh", primitives: meshPrimitives }],
  materials,
  textures,
  images,
  samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
  accessors,
  bufferViews,
  buffers: [{ byteLength: binOffset }],
};

// pad JSON to 4 bytes with spaces
let jsonStr = JSON.stringify(outJson);
while (Buffer.byteLength(jsonStr) % 4 !== 0) jsonStr += " ";
const jsonBuf = Buffer.from(jsonStr, "utf8");
const binBuf = Buffer.concat(binParts);
const totalLen = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
const header = Buffer.alloc(12);
header.write("glTF", 0, "latin1");
header.writeUInt32LE(2, 4);
header.writeUInt32LE(totalLen, 8);
const jsonHeader = Buffer.alloc(8);
jsonHeader.writeUInt32LE(jsonBuf.length, 0);
jsonHeader.write("JSON", 4, "latin1");
const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(binBuf.length, 0);
binHeader.write("BIN\0", 4, "latin1");
const outBuf = Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuf]);

mkdirSync(dirname(OUT_GLB), { recursive: true });
writeFileSync(OUT_GLB, outBuf);

const evidence = {
  generatedAt: new Date().toISOString(),
  source: {
    path: SOURCE,
    bytes: srcBuf.length,
    sha256: sha256(srcBuf),
    triangles: 127175,
    nodes: json.nodes.length,
    meshes: json.meshes.length,
    materials: json.materials.length,
    images: json.images?.length ?? 0,
    animations: json.animations?.length ?? 0,
    skins: json.skins?.length ?? 0,
  },
  derivative: {
    path: OUT_GLB,
    bytes: statSync(OUT_GLB).size,
    sha256: sha256(outBuf),
    triangles: totalTris,
    nodes: 1,
    meshes: 1,
    primitives: meshPrimitives.length,
    materials: materials.length,
    images: images.length,
    externalUris: 0,
    animations: 0,
    skins: 0,
    bounds: { min: bounds.min.map((v) => +v.toFixed(4)), max: bounds.max.map((v) => +v.toFixed(4)) },
    size: size.map((v) => +v.toFixed(4)),
    center: center.map((v) => +v.toFixed(4)),
    recenterShift: { x: +shiftX.toFixed(4), y: +shiftY.toFixed(4), z: +shiftZ.toFixed(4) },
  },
  excludedSourceContent: {
    explicitRemovedNodes: [
      { name: "BİSMİLLAHİRRAHMA_001", reason: "unverified calligraphy/inscription geometry (1740 tris); never embedded" },
      { name: "Vasfi Beyhan Ece_001", reason: "author signature mesh (3046 tris, zero-size); never embedded" },
      { name: "Group_063", reason: "Hacerulesved2 Black Stone ornament mesh (8972 tris); unverified relic depiction removed" },
      { name: "Group_061", reason: "interior upper wall lining (duvarkumas1 96 tris + duvartugla 6 tris; inset ~1.1 m behind the outer cloth shell); not exterior" },
      { name: "Group_003 / Stone_Sandstone_Rectangle", reason: "interior wall shell component inset ~1.1 m behind the outer cloth shell (506 tris); hidden" },
      { name: "Group_003 / Stone_Brushed_Khaki interior trim", reason: "three component bands (788+573+502 tris) are inset interior lining (z starts -2.04, inside shell z -4.32); not exterior gold bands" },
      { name: "Group_003 / [Stone_Brushed_Khaki]1", reason: "interior door backing frame (103 tris) sitting behind the door leaf; hidden" },
      { name: "Group_003 / kabah0001 cloth overlay", reason: "26-tri source cloth shell with incomplete/misoriented faces (one exterior face reads as an open bay in the live world); replaced by the complete 644-tri duvartugla wall body, which is the real solid cube geometry" },
      { name: "Group_003 / duvartugla small ornaments", reason: "108 tris of small interior/door-frame ornaments outside the selected full-cube wall component; hidden or unverified detail" },
      { name: "Group_046", reason: "interior ceiling sheet under the roof deck (160 tris); hidden" },
      { name: "Group_037 / Stone_Vein_Gray", reason: "tiny roof fixture pins (10 tris); unverified detail" },
      { name: "Group_003 / Fencing_Chain_Link + Material #47 + duvarkumas1", reason: "loose interior/roof membrane and railing pieces; unverified detail" },
      { name: "Group_069/068/067/066/065", reason: "small interior fixtures; unverified" },
      { name: "Group_033..Group_007, columns, capitals, bases, Group_035", reason: "interior columns/lamps/stairs; not visible, removed to cut 127k tris to architectural subset" },
      { name: "Group_001 / skp_front_default (58 studs) + kapı1 + <Concrete walk> residual", reason: "plinth floor studs (1317 tris), hidden door backing (2 tris) and residual walk strips (48 tris); omitted as unverified/duplicated detail" },
    ],
    generatedTrim: {
      part: "plain gold Hizam-style exterior belt",
      reason:
        "Self-authored reconstruction addition (8 tris) around the real extracted outer-shell footprint; the source model's own trim layers are interior. Plain brushed gold with no inscription, no calligraphy, no emblem and no figure.",
      yRangeSource: [BAND_Y0, BAND_Y1],
      outwardOffset: BAND_OFFSET,
    },
    texturePolicy:
      "all 21 external SketchUp texture URIs were missing from the source delivery and were not fetched; replaced with 4 embedded self-authored procedural textures (no scripture, no inscription, no figure, no emblem)",
    sourceVerification:
      "Source GLB-005 (3d-model.glb) SHA-256 f865eda4fb369d18505a521f1eb76d8cde8f9223c35c1d55fecc8c101f76553e inspected 2026-12-18: 57 nodes/56 meshes, 127,175 tris, 29 materials, 21 missing external texture URIs, 0 animations, 0 skins; generator ImageToStl.com. Calligraphy mesh, author signature, Black Stone ornament and interior sets excluded before build.",
  },
  materials: MATERIAL_DEFS.map((d) => ({ name: d.name, roughness: d.roughness, metallic: d.metallic, label: d.label })),
  keptParts: keptLedger,
  unmatchedRules: droppedLedger,
  fixtureLabelsAtRuntime: "normalize to targetHeight from manifest; static; 0 animations; 0 skins",
};
mkdirSync(dirname(OUT_EVIDENCE), { recursive: true });
writeFileSync(OUT_EVIDENCE, JSON.stringify(evidence, null, 2));

console.log(
  JSON.stringify({
    out: OUT_GLB,
    bytes: evidence.derivative.bytes,
    sha256: evidence.derivative.sha256,
    triangles: totalTris,
    primitives: meshPrimitives.length,
    bounds: evidence.derivative.bounds,
    size: evidence.derivative.size,
    center: evidence.derivative.center,
    kept: keptLedger.length,
    unmatched: droppedLedger.length,
  }),
);
