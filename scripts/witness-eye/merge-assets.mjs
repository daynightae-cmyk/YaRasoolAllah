/**
 * Merges the 8 processed & audited incoming GLBs into:
 *  - client/public/assets/3d/living-world/manifest.json
 *  - assets/ledger.json
 * Idempotent: replaces entries with the same ids.
 */
import { readFileSync, writeFileSync } from "node:fs";

const proc = JSON.parse(readFileSync("docs/evidence/witness-eye-20261216/asset-audit/processing.json", "utf8"));
const SCENES = {
  "bedouin-tent": ["desert-camp", "badr-valley", "khandaq-trench", "hijrah-road", "tabuk-plain", "arafat-plain"],
  "camel-dromedary-lowpoly": ["desert-camp", "badr-valley", "hijrah-road", "khaybar-oasis", "tabuk-plain", "arafat-plain"],
  "black-horse": ["madinah-walk", "hijrah-road", "tabuk-plain"],
  "oasis-trading-post": ["madinah-walk", "khaybar-oasis", "makkah-fath"],
  "market-stall-carved": ["madinah-walk", "makkah-fath", "makkah-dwellings", "makkah-lanes"],
  "arabian-market": ["madinah-walk"],
  "desert-rock-formation": ["desert-camp", "badr-valley", "uhud-mountain", "hunayn-valley"],
  "market-stall-striped": ["desert-camp", "makkah-fath", "makkah-dwellings", "makkah-lanes"],
};
const NOTES = {
  "bedouin-tent": "GLB-046 tent_01 — striped cloth tent; 20 textures reduced to 15 @512 WebP, 108k→5.5k tris.",
  "camel-dromedary-lowpoly": "GLB-031 low-poly dromedary; 18.9k→14.7k tris; single-hump Hijazi camel.",
  "black-horse": "GLB-025 horse_3d_model; 342k→14.3k tris.",
  "oasis-trading-post": "GLB-036 oasis_trading_post — mud-brick tower with stall; 492k→23.9k tris; artistic generic architecture.",
  "market-stall-carved": "GLB-051 tripo stall with pottery & cloth; 1.99M→2.75k tris.",
  "arabian-market": "GLB-010 arabian_market cluster; 1105 nodes/548 meshes → 36 nodes/meshes; 92k→11k tris.",
  "desert-rock-formation": "GLB-017 desert rock formation; 359k→3.2k tris; generic rock detail, not surveyed geography.",
  "market-stall-striped": "GLB-003 striped market stall with pottery; 1.99M→7.6k tris.",
};

const manifestPath = "client/public/assets/3d/living-world/manifest.json";
const ledgerPath = "assets/ledger.json";
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const ledger = JSON.parse(readFileSync(ledgerPath, "utf8"));
manifest.generatedAt = "2026-12-16T13:45:00Z";
manifest.pipeline = "gltf-transform 4.5.1 optimize --compress meshopt --texture-compress webp --texture-size 512 --simplify true (screened incoming batch appended 2026-12-16)";

for (const item of proc.results) {
  const id = item.id;
  const scenes = SCENES[id];
  if (!scenes) throw new Error("no scenes for " + id);
  const file = `/assets/3d/living-world/incoming/${id}.glb`;
  const manifestEntry = {
    id,
    file,
    sourceFile: `incoming-20261216/${item.src}`,
    sourceSha256: item.sourceSha256,
    sha256: item.sha256,
    bytes: item.bytes,
    sourceBytes: item.before.bytes,
    triangles: item.triangles,
    animations: 0,
    skins: 0,
    static: true,
    targetHeight: item.targetHeight,
    religiousSafety: "NO_PROPHET_DEPICTION",
    attribution: `Owner-attested free model source (${item.assetId}); optimized with gltf-transform 4.5.1`,
    collider: { type: "none" },
    scenes,
    lod: ["full", "mobile"],
    inspection: {
      visual: "PASS",
      technical: "PASS",
      religiousReview: "PASS",
      historicalFit: "PASS",
      evidence: `docs/evidence/witness-eye-20261216/asset-audit/shots/${item.assetId}-a.png`,
      notes: NOTES[id],
    },
  };
  manifest.assets = manifest.assets.filter((a) => a.id !== id);
  manifest.assets.push(manifestEntry);

  const ledgerEntry = {
    id,
    assetClass: item.assetClass,
    lifecycle: "candidate",
    format: "glb",
    file,
    sourceFile: `incoming-20261216/${item.src}`,
    sha256: item.sha256,
    sourceSha256: item.sourceSha256,
    bytes: item.bytes,
    sourceBytes: item.before.bytes,
    triangles: item.triangles,
    animations: 0,
    skins: 0,
    static: true,
    targetHeight: item.targetHeight,
    unitScale: "meters",
    religiousSafety: "NO_PROPHET_DEPICTION",
    attribution: `Owner-attested free model source (${item.assetId}); optimized with gltf-transform 4.5.1`,
    species: item.species ?? null,
    provenance: {
      provider: "owner-provided-free-source (OWNER_ATTESTED 2026-12-16)",
      model: null,
      taskId: null,
      sourceUrl: null,
      acquiredAt: "2026-12-16",
      toolVersions: { "gltf-transform": "4.5.1" },
    },
    derivedFrom: null,
    collider: { type: "none" },
    lod: ["full", "mobile"],
    scenes,
    validation: {
      gltf: "pass",
      checkedAt: "2026-12-16T13:45:00Z",
      notes: `${NOTES[id]} Screened in Phase 2 (docs/evidence/witness-eye-20261216/asset-audit/technical.json, visual.json).`,
    },
  };
  ledger.assets = ledger.assets.filter((a) => a.id !== id);
  ledger.assets.push(ledgerEntry);
}
manifest.assets.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2) + "\n", "utf8");
console.log("manifest assets", manifest.assets.length, "ledger assets", ledger.assets.length, "total bytes", manifest.assets.reduce((a, b) => a + b.bytes, 0));
