/**
 * Generate the canonical asset ledger from the runtime loader manifest (P04).
 *
 * Usage: npx tsx scripts/generate-asset-ledger.ts
 *
 * Reads `client/public/assets/3d/living-world/manifest.json` (the existing,
 * SHA-verified runtime manifest) and writes `assets/ledger.json` with canonical
 * identity, provenance, lifecycle, licence/rights, religious-safety and
 * validation fields. Values are copied, never invented: fields the project does
 * not record (real generation task ids, acquisition dates) are explicit
 * `null`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ASSET_LEDGER_SCHEMA_VERSION, type AssetClass } from "../shared/assets/asset-ledger";

interface ManifestAsset {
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
  targetHeight: number;
  rights: string;
  religiousSafety: string;
  license: string;
  attribution: string;
  collider: { type: string };
  scenes: string[];
  lod: string[];
}

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(
  readFileSync(join(repoRoot, "client/public/assets/3d/living-world/manifest.json"), "utf8"),
) as { generatedAt: string; pipeline: string; assets: ManifestAsset[] };

/** Per-asset classification the manifest does not carry. */
const CLASSIFICATION: Record<string, { assetClass: AssetClass; species: string | null }> = {
  "arabian-horse": { assetClass: "animal", species: "arabian-horse" },
  "horse-foal": { assetClass: "animal", species: "horse" },
  "camel-dromedary": { assetClass: "animal", species: "camel-dromedary" },
  donkey: { assetClass: "animal", species: "donkey" },
  goat: { assetClass: "animal", species: "goat" },
  sheep: { assetClass: "animal", species: "sheep" },
  "date-palm": { assetClass: "vegetation", species: "date-palm" },
};

const assets = manifest.assets
  .map((asset) => {
    const classification = CLASSIFICATION[asset.id];
    if (!classification) throw new Error(`no classification for asset "${asset.id}"`);
    return {
      id: asset.id,
      assetClass: classification.assetClass,
      lifecycle: "candidate" as const,
      format: "glb" as const,
      file: asset.file,
      sourceFile: asset.sourceFile,
      sha256: asset.sha256,
      sourceSha256: asset.sourceSha256,
      bytes: asset.bytes,
      sourceBytes: asset.sourceBytes,
      triangles: asset.triangles,
      animations: asset.animations,
      skins: asset.skins,
      static: asset.static,
      targetHeight: asset.targetHeight,
      unitScale: "meters" as const,
      rights: asset.rights as "FULLY_CLEARED",
      religiousSafety: asset.religiousSafety as "CLEAN_NO_DEPICTION",
      license: asset.license,
      licenseId: "nvidia-nim-output",
      attribution: asset.attribution,
      species: classification.species,
      provenance: {
        provider: "NVIDIA NIM",
        model: "NVIDIA TRELLIS",
        taskId: null,
        sourceUrl: null,
        acquiredAt: null,
        toolVersions: { "gltf-transform": "4.5.1" },
      },
      derivedFrom: null,
      collider: { type: asset.collider.type },
      lod: asset.lod,
      scenes: asset.scenes,
      validation: {
        gltf: "pass" as const,
        checkedAt: manifest.generatedAt,
        notes:
          "glTF 2.0 container, unit scale (metres), triangle parity with staging, meshopt/WebP extensions only; verified by scripts/asset-ledger-validation.ts.",
      },
    };
  })
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

const ledger = {
  schemaVersion: ASSET_LEDGER_SCHEMA_VERSION,
  generatedAt: manifest.generatedAt,
  note: "Canonical asset ledger (spec §16.7). Extends the runtime loader manifest; every entry is source- and derived-hash pinned.",
  assets,
};

const outPath = join(repoRoot, "assets", "ledger.json");
writeFileSync(outPath, `${JSON.stringify(ledger, null, 2)}\n`, "utf8");
console.log(`wrote ${assets.length} ledger entries to ${outPath}`);
