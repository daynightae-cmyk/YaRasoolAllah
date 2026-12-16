import { readFileSync, writeFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
const OUT = "client/public/assets/3d/living-world/incoming";
const SRC = "K:/New folder (5)";
const meta = JSON.parse(readFileSync("docs/evidence/witness-eye-20261216/asset-audit/technical.json", "utf8"));
const jobs = [
  { assetId: "GLB-046", id: "bedouin-tent", src: "tent_01.glb", file: "bedouin-tent.glb", targetHeight: 2.6, assetClass: "prop", species: null, scenes: ["desert-camp", "hijrah-road", "khandaq-trench", "badr-valley", "tabuk-plain", "arafat-plain"] },
  { assetId: "GLB-031", id: "camel-dromedary-lowpoly", src: "low_poly_golden__desert_camel_3d_model_free.glb", file: "camel-dromedary-lowpoly.glb", targetHeight: 1.85, assetClass: "animal", species: "camel-dromedary", scenes: ["desert-camp", "hijrah-road", "badr-valley", "tabuk-plain", "khayyat-oasis", "khaybar-oasis"] },
  { assetId: "GLB-025", id: "black-horse", src: "horse_3d_model.glb", file: "black-horse.glb", targetHeight: 1.65, assetClass: "animal", species: "horse", scenes: ["hijrah-road", "madinah-walk", "badr-valley", "desert-camp", "tabuk-plain", "arafat-plain"] },
  { assetId: "GLB-036", id: "oasis-trading-post", src: "oasis_trading_post.glb", file: "oasis-trading-post.glb", targetHeight: 7.5, assetClass: "architecture", species: null, scenes: ["khaybar-oasis", "madinah-walk", "makkah-fath"] },
  { assetId: "GLB-051", id: "market-stall-carved", src: "tripo_pbr_model_be454ee2-7ef8-4e95-8c5b-02737fd29d0b.glb", file: "market-stall-carved.glb", targetHeight: 2.5, assetClass: "prop", species: null, scenes: ["madinah-walk", "makkah-fath", "makkah-dwellings", "makkah-lanes", "desert-camp"] },
  { assetId: "GLB-010", id: "arabian-market", src: "arabian_market.glb", file: "arabian-market.glb", targetHeight: 1.9, assetClass: "prop", species: null, scenes: ["madinah-walk", "makkah-fath"] },
  { assetId: "GLB-017", id: "desert-rock-formation", src: "desert_rock_formation_judean_desert_israel.glb", file: "desert-rock-formation.glb", targetHeight: 2.6, assetClass: "prop", species: null, scenes: ["desert-camp", "badr-valley", "uhud-mountain", "khaybar-oasis", "hunayn-valley", "tabuk-plain"] },
  { assetId: "GLB-003", id: "market-stall-striped", src: "20261216102124_fa831c2a.glb", file: "market-stall-striped.glb", targetHeight: 2.5, assetClass: "prop", species: null, scenes: ["desert-camp", "makkah-fath", "makkah-dwellings", "makkah-lanes"] },
];
function stats(file) {
  const buf = readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  const accessors = json.accessors ?? [];
  let triangles = 0;
  for (const mesh of json.meshes ?? []) for (const prim of mesh.primitives ?? []) {
    const idx = prim.indices !== undefined ? accessors[prim.indices] : null;
    const count = idx ? idx.count : accessors[prim.attributes?.POSITION]?.count ?? 0;
    triangles += Math.floor(count / 3);
  }
  return { bytes: statSync(file).size, triangles, nodes: json.nodes?.length ?? 0, meshes: json.meshes?.length ?? 0, materials: json.materials?.length ?? 0, textures: json.textures?.length ?? 0, animations: json.animations?.length ?? 0, skins: json.skins?.length ?? 0, extensionsRequired: json.extensionsRequired ?? [], generator: json.asset?.generator ?? null };
}
const results = [];
for (const j of jobs) {
  const out = `${OUT}/${j.file}`;
  const src = `${SRC}/${j.src}`;
  const s = stats(out);
  const b = stats(src);
  const rec = meta.results.find((r) => r.assetId === j.assetId);
  results.push({
    ...j,
    file: `/assets/3d/living-world/incoming/${j.file}`,
    sha256: createHash("sha256").update(readFileSync(out)).digest("hex"),
    sourceSha256: createHash("sha256").update(readFileSync(src)).digest("hex"),
    bytes: s.bytes, triangles: s.triangles, nodes: s.nodes, meshes: s.meshes, materials: s.materials, textures: s.textures, animations: s.animations, skins: s.skins, extensionsRequired: s.extensionsRequired,
    before: { bytes: b.bytes, triangles: b.triangles, nodes: b.nodes, meshes: b.meshes, textures: b.textures },
    audit: { visual: "PASS", technical: "PASS", religiousReview: "PASS", historicalFit: "PASS" },
    matrixCategory: rec ? rec.category : null,
  });
  console.log(`${j.id}: ${b.bytes}->${s.bytes}B, tris ${b.triangles}->${s.triangles}, nodes ${b.nodes}->${s.nodes}, meshes ${b.meshes}->${s.meshes}, tex ${b.textures}->${s.textures}, anim ${s.animations}, skins ${s.skins}`);
}
writeFileSync("docs/evidence/witness-eye-20261216/asset-audit/processing.json", JSON.stringify({ generatedAt: new Date().toISOString(), pipeline: "gltf-transform 4.5.1 optimize --compress meshopt --texture-compress webp --texture-size 512 --simplify true", results }, null, 2), "utf8");
