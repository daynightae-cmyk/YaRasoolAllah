import { readFileSync, writeFileSync } from "node:fs";

const GLB = process.argv[2] ?? "K:/New folder (5)/3d-model.glb";
const buf = readFileSync(GLB);
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
const binStart = 20 + jsonLen + 8;
const bin = buf.subarray(binStart);

const COMPONENT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function accessor(i) {
  const a = json.accessors[i];
  const bv = json.bufferViews[a.bufferView];
  const T = COMPONENT[a.componentType];
  const n = NCOMP[a.type];
  const start = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const stride = bv.byteStride ?? 0;
  const count = a.count;
  if (!stride || stride === n * T.BYTES_PER_ELEMENT) {
    return new T(bin.buffer, bin.byteOffset + start, count * n);
  }
  const out = new T(count * n);
  const dv = new DataView(bin.buffer, bin.byteOffset);
  for (let k = 0; k < count; k++) {
    for (let c = 0; c < n; c++) {
      const o = start + k * stride + c * T.BYTES_PER_ELEMENT;
      out[k * n + c] = T === Float32Array ? dv.getFloat32(o, true) : T === Uint32Array ? dv.getUint32(o, true) : T === Uint16Array ? dv.getUint16(o, true) : dv.getUint8(o);
    }
  }
  return out;
}

function mul(a, b) {
  const c = new Float64Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + row] * b[col * 4 + k];
      c[col * 4 + row] = s;
    }
  }
  return c;
}
const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function nodeMatrix(n) {
  if (n.matrix) return n.matrix;
  return IDENT;
}
function xform(m, v) {
  const [x, y, z] = v;
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

const world = new Map();
function walk(idx, parent) {
  const n = json.nodes[idx];
  const m = mul(parent, nodeMatrix(n));
  world.set(idx, m);
  for (const c of n.children ?? []) walk(c, m);
}
for (const root of json.scenes[json.scene ?? 0].nodes) walk(root, IDENT);

function join(a, b) {
  while (a !== b) {
    if (a < b) { a = parent[a]; b = parent[b]; } else { a = parent[a]; b = parent[b]; }
  }
  return a;
}
let parent;
function find(a) { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; }
function union(a, b) { a = find(a); b = find(b); if (a !== b) parent[b] = a; }

const report = [];
for (let ni = 0; ni < json.nodes.length; ni++) {
  const node = json.nodes[ni];
  if (node.mesh === undefined) continue;
  const mesh = json.meshes[node.mesh];
  const m = world.get(ni);
  for (const prim of mesh.primitives) {
    const pos = accessor(prim.attributes.POSITION);
    const count = json.accessors[prim.attributes.POSITION].count;
    const idx = prim.indices !== undefined ? accessor(prim.indices) : null;
    const triCount = (idx ? idx.length : count) / 3;
    const pts = new Float64Array(count * 3);
    for (let i = 0; i < count; i++) {
      const p = xform(m, [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
      pts[i * 3] = p[0]; pts[i * 3 + 1] = p[1]; pts[i * 3 + 2] = p[2];
    }
    // weld by quantized position
    const keyMap = new Map();
    const rep = new Int32Array(count);
    for (let i = 0; i < count; i++) {
      const k = `${Math.round(pts[i * 3] * 200)},${Math.round(pts[i * 3 + 1] * 200)},${Math.round(pts[i * 3 + 2] * 200)}`;
      let w = keyMap.get(k);
      if (w === undefined) { w = i; keyMap.set(k, w); }
      rep[i] = w;
    }
    parent = new Int32Array(count);
    for (let i = 0; i < count; i++) parent[i] = i;
    const triIdx = (t) => {
      const a = idx ? idx[t * 3] : t * 3;
      const b = idx ? idx[t * 3 + 1] : t * 3 + 1;
      const c = idx ? idx[t * 3 + 2] : t * 3 + 2;
      return [rep[a], rep[b], rep[c]];
    };
    for (let t = 0; t < triCount; t++) {
      const [a, b, c] = triIdx(t);
      union(a, b); union(a, c);
    }
    const comps = new Map();
    for (let t = 0; t < triCount; t++) {
      const [a] = triIdx(t);
      const root = find(a);
      let c = comps.get(root);
      if (!c) { c = { tris: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }; comps.set(root, c); }
      c.tris++;
      for (const vi of triIdx(t)) {
        for (let k = 0; k < 3; k++) {
          const v = pts[vi * 3 + k];
          if (v < c.min[k]) c.min[k] = v;
          if (v > c.max[k]) c.max[k] = v;
        }
      }
    }
    const list = [...comps.values()].map((c) => ({
      tris: c.tris,
      min: c.min.map((v) => +v.toFixed(2)),
      max: c.max.map((v) => +v.toFixed(2)),
      size: c.max.map((v, k) => +(v - c.min[k]).toFixed(2)),
    })).sort((a, b) => b.tris - a.tris);
    report.push({
      node: node.name,
      mesh: mesh.name,
      material: json.materials[prim.material]?.name ?? "?",
      tris: triCount,
      components: list.length,
      top: list.slice(0, 8),
    });
  }
}
writeFileSync("docs/evidence/witness-eye-20261218/kaaba/kaaba-components.json", JSON.stringify(report, null, 2));
for (const r of report) {
  if (!["Group_003", "Group_001", "Group_061", "Group_037", "Group_046", "Group_006", "Group_035", "Group_003"].includes(r.node)) continue;
  if (r.material === "Stone_Vein_Gray" || r.material === "duvartugla" || r.material === "duvar kumas1" || r.material === "kabah0001" || r.material === "Stone_Sandstone_Rectangle" || r.material === "Stone_Brushed_Khaki" || r.material === "Color_002" || r.material === "Color_009") {
    console.log(`\n${r.node} / ${r.material} tris=${r.tris} comps=${r.components}`);
    for (const c of r.top) console.log(`   ${c.tris} tris  [${c.min}]..[${c.max}] size ${c.size}`);
  }
}
