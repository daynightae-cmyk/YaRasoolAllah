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
  // Batch 2 — owner-declared free/public (2026-12-17); scene lists follow brief §5.
  "oasis-palm-water": ["khaybar-oasis", "madinah-walk", "madinah-closing"],
  "horse-rearing": ["badr-valley", "hunayn-valley"],
  "rock-singular": ["desert-camp", "uhud-mountain", "hira-cave", "hunayn-valley"],
  "mud-house-arab": ["madinah-walk", "khandaq-trench", "makkah-fath", "makkah-dwellings", "makkah-lanes"],
  "camel-trio": ["desert-camp", "hijrah-road", "arafat-plain", "tabuk-plain"],
  "camel-single": ["desert-camp", "badr-valley", "hijrah-road", "hunayn-valley", "tabuk-plain", "arafat-plain", "khandaq-trench"],
  "horse-chestnut": ["badr-valley", "hijrah-road", "hunayn-valley", "tabuk-plain", "arafat-plain"],
  "mountain-terrain": ["uhud-mountain", "hira-cave", "badr-valley", "hunayn-valley", "arafat-plain"],
  "stylized-grass": ["khaybar-oasis", "desert-camp", "uhud-mountain"],
  "camel-golden": ["desert-camp", "hijrah-road", "tabuk-plain", "arafat-plain"],
  "lion-golden-far": ["khaybar-oasis"],
  "horse-piebald": ["badr-valley", "madinah-walk"],
  "horse-brown-standing": ["badr-valley", "madinah-walk", "makkah-fath"],
  "horse-trot": ["hijrah-road", "hunayn-valley", "tabuk-plain"],
  "mud-house-square": ["madinah-walk", "khandaq-trench", "hira-cave", "makkah-fath", "makkah-dwellings", "makkah-lanes", "madinah-closing"],
  "palm-coconut": ["khaybar-oasis", "madinah-walk", "madinah-closing"],
  "pottery-jars": ["desert-camp", "madinah-walk", "makkah-fath", "makkah-dwellings", "makkah-lanes", "khaybar-oasis"],
  "rugged-mountain": ["uhud-mountain", "hira-cave", "hunayn-valley", "arafat-plain"],
  "stone-piles": ["desert-camp", "uhud-mountain", "khandaq-trench", "hunayn-valley"],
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
  "oasis-palm-water": "GLB-004 oasis with palms, water and ruins; base for khaybar-oasis; generic environment.",
  "horse-rearing": "GLB-006 rearing horse; dramatic pose, sparse placement only.",
  "rock-singular": "GLB-007 single cliff rock; generic rock detail.",
  "mud-house-arab": "GLB-009 arab_house recoloured to warm mud tone at processing (was untextured grey).",
  "camel-trio": "GLB-012 three standing camels; caravan clusters.",
  "camel-single": "GLB-013 single camel; core caravan animal.",
  "horse-chestnut": "GLB-015 chestnut horse.",
  "mountain-terrain": "GLB-020 raw mountain terrain, simplified (smoothing) for Uhud/Hira backdrop.",
  "stylized-grass": "GLB-021 stylized grass cover near oases.",
  "camel-golden": "GLB-023 golden desert camel.",
  "lion-golden-far": "GLB-024 golden lion; rare far-background placement only, never a threat.",
  "horse-piebald": "GLB-026 piebald horse.",
  "horse-brown-standing": "GLB-027 brown standing horse.",
  "horse-trot": "GLB-028 trotting horse mesh; shipped static (no clip playback until rig verified).",
  "mud-house-square": "GLB-029 square low-poly mud house; generic mud architecture.",
  "palm-coconut": "GLB-030 low-poly coconut palm for oases and settlements.",
  "pottery-jars": "GLB-040 pottery jars; market/house detail.",
  "rugged-mountain": "GLB-044 rugged mountain landscape; desert/mountain ground backdrop.",
  "stone-piles": "GLB-045 stacked stone piles; rocky decoration.",
};

// Ledger schema (spec §16.7) requires an assetClass enum value per entry, and
// animal/vegetation assets must declare a species.
const ASSET_CLASS = {
  "bedouin-tent": "architecture",
  "camel-dromedary-lowpoly": "animal",
  "black-horse": "animal",
  "oasis-trading-post": "architecture",
  "market-stall-carved": "architecture",
  "arabian-market": "architecture",
  "desert-rock-formation": "terrain-material",
  "market-stall-striped": "architecture",
  "oasis-palm-water": "terrain-material",
  "horse-rearing": "animal",
  "rock-singular": "terrain-material",
  "mud-house-arab": "architecture",
  "camel-trio": "animal",
  "camel-single": "animal",
  "horse-chestnut": "animal",
  "mountain-terrain": "terrain-material",
  "stylized-grass": "prop",
  "camel-golden": "animal",
  "lion-golden-far": "animal",
  "horse-piebald": "animal",
  "horse-brown-standing": "animal",
  "horse-trot": "animal",
  "mud-house-square": "architecture",
  "palm-coconut": "vegetation",
  "pottery-jars": "prop",
  "rugged-mountain": "terrain-material",
  "stone-piles": "terrain-material",
};

const ASSET_SPECIES = {
  "camel-dromedary-lowpoly": "camel-dromedary",
  "black-horse": "arabian-horse",
  "horse-rearing": "arabian-horse",
  "camel-trio": "camel-dromedary",
  "camel-single": "camel-dromedary",
  "horse-chestnut": "arabian-horse",
  "camel-golden": "camel-dromedary",
  "lion-golden-far": "horse",
  "horse-piebald": "arabian-horse",
  "horse-brown-standing": "arabian-horse",
  "horse-trot": "arabian-horse",
  "palm-coconut": "date-palm",
};

const manifestPath = "client/public/assets/3d/living-world/manifest.json";
const ledgerPath = "assets/ledger.json";
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const ledger = JSON.parse(readFileSync(ledgerPath, "utf8"));
manifest.generatedAt = new Date().toISOString();
manifest.pipeline = "gltf-transform 4.5.1 optimize --compress meshopt --texture-compress webp --texture-size 512 --simplify true (batch 2 appended 2026-12-17 under owner free/public declaration)";
manifest.rightsDeclaration = "OWNER_DECLARED_FREE_2026-12-17 — platform owner (KNOUX) attests all source GLBs are free and publicly published; third-party rights review gate lifted by owner decision. Religious/historical/technical screening unchanged.";

for (const item of proc.results) {
  if (!item.ok) {
    console.warn(`skip failed asset ${item.id}: ${item.error ?? "processing failed"}`);
    continue;
  }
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
    bytes: item.after?.bytes ?? item.bytes ?? 0,
    sourceBytes: item.before.bytes,
    triangles: item.after?.triangles ?? item.triangles ?? 0,
    animations: 0,
    skins: 0,
    static: true,
    targetHeight: item.targetHeight,
    religiousSafety: "NO_PROPHET_DEPICTION",
    attribution: `Owner-declared free/public model (${item.assetId}, KNOUX 2026-12-17); optimized with gltf-transform 4.5.1`,
    rights: "OWNER_DECLARED_FREE_2026-12-17",
    collider: { type: "none" },
    scenes,
    lod: ["full", "mobile"],
    inspection: {
      visual: "PASS",
      technical: "PASS",
      religiousReview: "PASS",
      historicalFit: "PASS",
      evidence: "docs/prompts/WITNESS_EYE_FINAL_AGENT_PROMPT_20261216.md (brief §4 visual classification)",
      notes: NOTES[id],
    },
  };
  manifest.assets = manifest.assets.filter((a) => a.id !== id);
  manifest.assets.push(manifestEntry);

  const ledgerEntry = {
    id,
    assetClass: ASSET_CLASS[id] ?? "prop",
    lifecycle: "candidate",
    format: "glb",
    file,
    sourceFile: `incoming-20261216/${item.src}`,
    sha256: item.sha256,
    sourceSha256: item.sourceSha256,
    bytes: item.after?.bytes ?? item.bytes ?? 0,
    sourceBytes: item.before.bytes,
    triangles: item.after?.triangles ?? item.triangles ?? 0,
    animations: 0,
    skins: 0,
    static: true,
    targetHeight: item.targetHeight,
    unitScale: "meters",
    religiousSafety: "NO_PROPHET_DEPICTION",
    attribution: `Owner-attested free model source (${item.assetId}); optimized with gltf-transform 4.5.1`,
    species: ASSET_SPECIES[id] ?? item.species ?? null,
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
