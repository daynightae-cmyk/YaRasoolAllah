#!/usr/bin/env node
/**
 * Reconcile the implementation ledger's "batch1b measured comparison" rows with
 * the machine-readable comparison report.
 *
 * The ledger must only ever cite a measured number that exists in
 * artifacts/visual-evidence/comparison-report.json. Earlier hand-written
 * reconciliation could emit literal `undefined` for a row whose reference had
 * both a viewport capture (size-mismatch) and a reference-dimension capture.
 * This tool regenerates every batch1b line from the report, always choosing a
 * comparison made at the reference's own dimensions, and never invents a
 * verdict when no such comparison exists.
 *
 * Usage:
 *   node scripts/reconcile-implementation-ledger.mjs [report.json] [ledger.json]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const reportPath = resolve(
  repositoryRoot,
  process.argv[2] ?? "artifacts/visual-evidence/comparison-report.json",
);
const ledgerPath = resolve(
  repositoryRoot,
  process.argv[3] ?? "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/IMPLEMENTATION_LEDGER.json",
);

const PREFIX = "2026-11-30 batch1b measured reference comparison";

const report = JSON.parse(readFileSync(reportPath, "utf8"));
const records = JSON.parse(readFileSync(ledgerPath, "utf8"));
if (!Array.isArray(records)) throw new Error("ledger root must be an array");

/** referencePath -> comparisons measured at the reference's own dimensions */
const sameDimension = new Map();
for (const captureCase of report.cases ?? []) {
  for (const comparison of captureCase.comparisons ?? []) {
    if (comparison.sizeMismatch !== false) continue;
    if (!comparison.referencePath) continue;
    const list = sameDimension.get(comparison.referencePath) ?? [];
    list.push({ caseName: captureCase.name, ...comparison });
    sameDimension.set(comparison.referencePath, list);
  }
}

function referenceLabel(path) {
  const base = path.split("/").pop() ?? path;
  const match = base.match(/^(REF-\d+|\d{2})/);
  return match ? match[1] : base.replace(/\.png$/i, "");
}

function formatComparison(record, comparison) {
  const { width, height } = comparison;
  const numbers =
    `meanAbsDiff=${comparison.meanAbsDiff}, rmse=${comparison.rmse}, ` +
    `maxDiff=${comparison.maxDiff}, withinTolerancePct=${comparison.withinTolerancePct}, ` +
    `tolerance=${comparison.tolerance}, verdict=${comparison.verdict}`;
  return (
    `${PREFIX} (${comparison.caseName}, capture ${width}x${height}): against ${record.reference} ` +
    `-> ${numbers}. Capture artifact: artifacts/visual-evidence/${comparison.caseName}.png. ` +
    `Machine-readable result: artifacts/visual-evidence/comparison-report.json.`
  );
}

function formatBlocker(record, comparison) {
  const label = referenceLabel(record.reference);
  const prefixIndex = typeof record.blocker === "string" ? record.blocker.indexOf("Reference parity for") : -1;
  const prefix = prefixIndex > 0 ? record.blocker.slice(0, prefixIndex) : "";
  const numbers =
    `deterministic pixel-diff at the reference's own dimensions (${comparison.width}x${comparison.height}) ` +
    `gives meanAbsDiff=${comparison.meanAbsDiff}, rmse=${comparison.rmse}, ` +
    `maxDiff=${comparison.maxDiff}, withinTolerancePct=${comparison.withinTolerancePct}, ` +
    `tolerance=${comparison.tolerance}, verdict=${comparison.verdict}`;
  return (
    `${prefix}Reference parity for ${label} (${record.route}) is now MEASURED and NOT achieved: ${numbers}. ` +
    `The repository's match criterion is meanAbsDiff < 2, so this is a measured miss, not an unmeasured gap. ` +
    `No visual parity is claimed.`
  );
}

let rewritten = 0;
let unresolved = 0;
for (const record of records) {
  if (!Array.isArray(record.evidence)) continue;
  const hasBatch1b = record.evidence.some(
    (line) => typeof line === "string" && line.startsWith(PREFIX),
  );
  if (!hasBatch1b) continue;

  const candidates = sameDimension.get(record.reference) ?? [];
  if (candidates.length === 0) {
    record.evidence = record.evidence.filter(
      (line) => !(typeof line === "string" && line.startsWith(PREFIX)),
    );
    record.evidence.push(
      `${PREFIX}: no capture at this reference's own dimensions exists in ` +
        `artifacts/visual-evidence/comparison-report.json, so no pixel verdict is claimed for ` +
        `${record.reference}.`,
    );
    unresolved += 1;
    continue;
  }

  const best = candidates.reduce((a, b) => (b.meanAbsDiff < a.meanAbsDiff ? b : a));
  const firstIndex = record.evidence.findIndex(
    (line) => typeof line === "string" && line.startsWith(PREFIX),
  );
  record.evidence = record.evidence.filter(
    (line, index) =>
      !(typeof line === "string" && line.startsWith(PREFIX)) || index === firstIndex,
  );
  record.evidence[firstIndex] = formatComparison(record, best);
  record.blocker = formatBlocker(record, best);
  rewritten += 1;
}

const serialized = `${JSON.stringify(records, null, 2)}\n`;
if (serialized.includes("undefined")) {
  throw new Error("refusing to write a ledger containing the literal token 'undefined'");
}
writeFileSync(ledgerPath, serialized);
console.log(
  `Ledger reconciled: ${rewritten} row(s) regenerated from measured comparisons, ` +
    `${unresolved} row(s) marked as having no reference-dimension capture.`,
);
console.log(`Report: ${reportPath}`);
console.log(`Ledger: ${ledgerPath}`);
