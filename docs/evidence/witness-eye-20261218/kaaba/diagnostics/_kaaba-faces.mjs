import { readFileSync } from "node:fs";
const buf = readFileSync("K:/New folder (5)/3d-model.glb");
const jl = buf.readUInt32LE(12);
const j = JSON.parse(buf.subarray(20, 20 + jl).toString("utf8"));
const bin = buf.subarray(20 + jl + 8);
const C = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const N = { SCALAR: 1, VEC2: 2, VEC3: 3 };
function acc(i) {
  const a = j.accessors[i]; const bv = j.bufferViews[a.bufferView];
  return new C[a.componentType](bin.buffer, bin.byteOffset + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), a.count * N[a.type]);
}
const mul = (a, b) => { const c = new Array(16).fill(0); for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + row] * b[col * 4 + k]; c[col * 4 + row] = s; } return c; };
const I = [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const world = new Map();
function walk(i, p) { const n = j.nodes[i]; const w = mul(p, n.matrix ?? I); world.set(i, w); for (const c of n.children ?? []) walk(c, w); }
for (const r of j.scenes[j.scene ?? 0].nodes) walk(r, I);
const tp = (m, x, y, z) => [m[0]*x + m[4]*y + m[8]*z + m[12], m[1]*x + m[5]*y + m[9]*z + m[13], m[2]*x + m[6]*y + m[10]*z + m[14]];
const target = process.argv[2] ?? "Group_003";
const matTarget = process.argv[3] ?? "kabah0001";
for (let ni = 0; ni < j.nodes.length; ni++) {
  const n = j.nodes[ni];
  if (n.name !== target || n.mesh === undefined) continue;
  const m = world.get(ni);
  for (const p of j.meshes[n.mesh].primitives) {
    const mn = j.materials[p.material].name;
    if (mn !== matTarget) continue;
    const pos = acc(p.attributes.POSITION);
    const idx = acc(p.indices);
    const tris = idx.length / 3;
    const planes = new Map();
    for (let t = 0; t < tris; t++) {
      const pts = [0, 1, 2].map((k) => tp(m, pos[idx[t*3+k]*3], pos[idx[t*3+k]*3+1], pos[idx[t*3+k]*3+2]));
      // normal
      const u = pts[1].map((v, i) => v - pts[0][i]);
      const v = pts[2].map((x, i) => x - pts[0][i]);
      const nx = u[1]*v[2]-u[2]*v[1], ny = u[2]*v[0]-u[0]*v[2], nz = u[0]*v[1]-u[1]*v[0];
      const l = Math.hypot(nx, ny, nz) || 1;
      const nn = [nx/l, ny/l, nz/l];
      // dominant axis
      const ax = [Math.abs(nn[0]), Math.abs(nn[1]), Math.abs(nn[2])];
      const dom = ax.indexOf(Math.max(...ax));
      const coord = pts[0][dom];
      const key = `axis${dom}@${coord.toFixed(2)}`;
      const e = planes.get(key) ?? { count: 0, min: [1e9,1e9,1e9], max: [-1e9,-1e9,-1e9] };
      e.count++;
      for (const pt of pts) for (let k = 0; k < 3; k++) { e.min[k] = Math.min(e.min[k], pt[k]); e.max[k] = Math.max(e.max[k], pt[k]); }
      planes.set(key, e);
      console.log(`tri${t} n=[${nn.map((x)=>x.toFixed(1))}] min=[${pts[0].map((x)=>x.toFixed(2))}] max=[${pts[2].map((x)=>x.toFixed(2))}]`);
    }
    console.log("--- planes ---");
    for (const [k, e] of planes) console.log(k, "tris", e.count, "min", e.min.map((x)=>+x.toFixed(2)), "max", e.max.map((x)=>+x.toFixed(2)));
  }
}
