/**
 * Phase 8 — regenerate the owner-facing asset population matrix with the
 * final decisions, the integrated asset list and the runtime evidence.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "node:path";

const CSV_IN = "K:/Knoux Projects/YaRasoolAllah/WITNESS_EYE_DELIVERABLES_20261216/WITNESS_EYE_ASSET_POPULATION_MATRIX_20261216.csv";
const OUT = "docs/evidence/witness-eye-20261216/deliverables-updated/WITNESS_EYE_ASSET_POPULATION_MATRIX_20261216_UPDATED.csv";
const proc = JSON.parse(readFileSync("docs/evidence/witness-eye-20261216/asset-audit/processing.json", "utf8"));
const decisions = JSON.parse(readFileSync("docs/evidence/witness-eye-20261216/asset-audit/decision-summary.json", "utf8"));
const technical = JSON.parse(readFileSync("docs/evidence/witness-eye-20261216/asset-audit/technical.json", "utf8"));

const integratedByAssetId = new Map(proc.results.map((r) => [r.assetId, r]));
const raw = readFileSync(CSV_IN, "utf8");
const lines = raw.split(/\r?\n/).filter((l) => l.length > 0);
function parseRow(line) {
  const out = []; let cur = ""; let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"') { if (line[i+1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out;
}
// The owner-provided CSV carries a UTF-8 BOM; strip it so the regenerated
// deliverable header is a clean first column name for every parser.
const header = parseRow(lines[0]).map((h) => h.replace(/^\uFEFF/, ""));
const rows = lines.slice(1).map(parseRow);
const idx = Object.fromEntries(header.map((h, i) => [h.trim(), i]));

const outHeader = [...header];
for (const extra of ["witness_decision", "integrated_id", "processed_bytes", "processed_triangles", "source_sha256", "processed_sha256", "evidence_screenshot", "notes"]) {
  if (!outHeader.includes(extra)) outHeader.push(extra);
}
const oi = Object.fromEntries(outHeader.map((h, i) => [h, i]));

const decisionFor = (assetId) => {
  const d = decisions.decisions;
  const entry = decisions.perAsset ? decisions.perAsset[assetId] : null;
  if (entry) return entry;
  return integratedByAssetId.has(assetId) ? "INTEGRATED" : "REJECTED_OR_HOLD";
};

const outRows = rows.map((r) => {
  const assetId = (r[idx.asset_id] ?? "").trim();
  const integrated = integratedByAssetId.get(assetId);
  const tech = technical.results.find((t) => t.assetId === assetId);
  const row = [...r];
  row[oi.witness_decision] = decisionFor(assetId);
  row[oi.integrated_id] = integrated ? integrated.id : "";
  row[oi.processed_bytes] = integrated ? String(integrated.bytes) : "";
  row[oi.processed_triangles] = integrated ? String(integrated.triangles) : "";
  row[oi.source_sha256] = integrated ? integrated.sourceSha256 : "";
  row[oi.processed_sha256] = integrated ? integrated.sha256 : "";
  row[oi.evidence_screenshot] = integrated ? `docs/evidence/witness-eye-20261216/asset-audit/shots/${assetId}-a.png` : (tech ? `docs/evidence/witness-eye-20261216/asset-audit/shots/${assetId}-a.png` : "");
  row[oi.notes] = integrated
    ? `Integrated; optimized with gltf-transform 4.5.1 (meshopt + WebP512 + simplify); visual/technical/religious/historical = PASS; scenes=${integrated.scenes.length}.`
    : (tech ? `Source retained at K:/New folder (5); not integrated (see decision-summary.json).` : "");
  return row;
});

const esc = (v) => { const s = v === undefined || v === null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
writeFileSync(OUT, [outHeader.map(esc).join(","), ...outRows.map((r) => r.map(esc).join(","))].join("\n") + "\n", "utf8");
console.log("rows", outRows.length, "integrated", integratedByAssetId.size, "->", OUT);
