/**
 * W1 — real GLB inventory: every audited asset with its pinned SHA-256, its
 * technical and visual verdict kept separate, and whether a scene actually
 * places it at runtime.
 *
 *   node scripts/witness-eye/w1-asset-inventory.mjs
 *
 * Joins the audit population matrix (the only table that maps GLB-NNN ids to
 * their processed runtime files) with the canonical ledger and the runtime
 * scene registry. A manifest entry alone is never counted as usage: an asset
 * is "placed" only when a scene's livingProps/importedProps references it.
 * Writes docs/evidence/world-living-20261219/w1-inventory/.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (relative) => readFileSync(path.join(ROOT, relative), "utf8");
const readJson = (relative) => JSON.parse(read(relative));

const OUT_DIR = path.join(ROOT, "docs", "evidence", "world-living-20261219", "w1-inventory");
mkdirSync(OUT_DIR, { recursive: true });

const ledger = readJson("assets/ledger.json");
const technical = readJson("docs/evidence/witness-eye-20261216/asset-audit/technical.json");
const visual = readJson("docs/evidence/witness-eye-20261216/asset-audit/visual.json");

/** Minimal RFC-4180 parser for the audit matrix (quoted fields may hold commas). */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }
  const [header, ...data] = rows;
  return data
    .filter((cells) => cells.length === header.length && cells.some((cell) => cell !== ""))
    .map((cells) => Object.fromEntries(header.map((name, index) => [name, cells[index]])));
}

const matrix = parseCsv(
  read("docs/evidence/witness-eye-20261216/asset-audit/WITNESS_EYE_ASSET_POPULATION_MATRIX_UPDATED.csv").replace(
    /^\uFEFF/,
    "",
  ),
);

const techById = new Map(technical.results.map((entry) => [entry.assetId, entry]));
const visualById = new Map(Object.values(visual.results).map((entry) => [entry.assetId, entry]));

// --- real usage: which kinds are placed by a scene? ---------------------------
const registrySource = read("client/src/visual-golden/components/seerah/world/WorldSceneRegistry.ts");
const placedKinds = new Map(); // kind -> Set(scene)
const sceneMatches = [...registrySource.matchAll(/^\s{2}id: "([^"]+)"/gm)];
for (let i = 0; i < sceneMatches.length; i += 1) {
  const from = sceneMatches[i].index;
  const to = i + 1 < sceneMatches.length ? sceneMatches[i + 1].index : registrySource.length;
  const block = registrySource.slice(from, to);
  if (!/livingProps|importedProps/.test(block)) continue;
  const add = (kind) => {
    if (!placedKinds.has(kind)) placedKinds.set(kind, new Set());
    placedKinds.get(kind).add(sceneMatches[i][1]);
  };
  for (const match of block.matchAll(/kind: "([^"]+)"/g)) add(match[1]);
  for (const match of block.matchAll(/assetId: "([^"]+)"/g)) add(match[1]);
}

// Ledger id -> runtime file; the matrix's `processing` column carries the same
// final path, which is the reliable join key.
const ledgerByFile = new Map(ledger.assets.map((asset) => [asset.file, asset]));

const rows = matrix.map((entry) => {
  const tech = techById.get(entry.asset_id) ?? null;
  const vis = visualById.get(entry.asset_id) ?? null;
  const processedPath = entry.processing.match(/\/assets\/[^\s,)]+/)?.[0] ?? null;
  const ledgerAsset = processedPath ? ledgerByFile.get(processedPath) ?? null : null;
  const key = ledgerAsset?.species ?? ledgerAsset?.id ?? null;
  const placedIn = key ? [...(placedKinds.get(key) ?? placedKinds.get(ledgerAsset.id) ?? new Set())] : [];
  return {
    auditId: entry.asset_id,
    filename: entry.filename,
    sha256: entry.sha256,
    bytes: Number(entry.bytes),
    finalDecision: entry.final_decision,
    integrationStatus: entry.integration_status,
    targetScenes: entry.target_scenes ? entry.target_scenes.split(",").filter(Boolean) : [],
    processedFile: processedPath,
    ledgerId: ledgerAsset?.id ?? null,
    lifecycle: ledgerAsset?.lifecycle ?? null,
    techParse: tech ? tech.parse : null,
    techError: tech?.error ?? null,
    triangles: tech?.triangleCount ?? null,
    visualOk: vis ? vis.ok === true : null,
    visualError: vis?.error ?? null,
    placedInScenes: placedIn,
    used: placedIn.length > 0,
  };
});

const summary = {
  schemaVersion: "1.0.0",
  kind: "w1-glb-inventory",
  sources: {
    matrix: "docs/evidence/witness-eye-20261216/asset-audit/WITNESS_EYE_ASSET_POPULATION_MATRIX_UPDATED.csv",
    technical: "docs/evidence/witness-eye-20261216/asset-audit/technical.json",
    visual: "docs/evidence/witness-eye-20261216/asset-audit/visual.json",
    ledger: "assets/ledger.json",
    registry: "client/src/visual-golden/components/seerah/world/WorldSceneRegistry.ts",
  },
  totals: {
    audited: rows.length,
    integrated: rows.filter((row) => row.integrationStatus === "integrated").length,
    notIntegrated: rows.filter((row) => row.integrationStatus !== "integrated").length,
    techValid: rows.filter((row) => row.techParse === "OK").length,
    techInvalid: rows.filter((row) => row.techParse === "FAIL").length,
    visualFit: rows.filter((row) => row.visualOk === true).length,
    visualFailed: rows.filter((row) => row.visualOk === false).length,
    placedInScenes: rows.filter((row) => row.used).length,
    integratedButUnplaced: rows.filter((row) => row.integrationStatus === "integrated" && !row.used).length,
    ledgerLifecycleCandidate: ledger.assets.filter((asset) => asset.lifecycle === "candidate").length,
  },
  knownInvalid: rows
    .filter((row) => row.techParse === "FAIL" || row.visualOk === false)
    .map((row) => ({ auditId: row.auditId, filename: row.filename, techError: row.techError, visualError: row.visualError })),
  assets: rows,
  generatedAt: new Date().toISOString(),
};

writeFileSync(path.join(OUT_DIR, "w1-inventory.json"), `${JSON.stringify(summary, null, 2)}\n`);

console.log("W1 inventory written to docs/evidence/world-living-20261219/w1-inventory/w1-inventory.json");
console.log(JSON.stringify(summary.totals, null, 2));
console.log("known invalid:", JSON.stringify(summary.knownInvalid, null, 2));
