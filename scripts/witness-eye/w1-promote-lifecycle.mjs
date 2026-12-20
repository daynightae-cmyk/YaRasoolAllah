/**
 * W1 — promote ledger lifecycle for assets that scenes actually place.
 *
 *   node scripts/witness-eye/w1-promote-lifecycle.mjs [--write]
 *
 * The canonical ledger is a curated registry: its provenance fields carry
 * information the current generator cannot reproduce, so it is never
 * regenerated wholesale. This script changes exactly one field per entry:
 * `lifecycle` becomes "accepted" when the runtime scene registry places the
 * asset's species (or id) in livingProps/importedProps, and stays "candidate"
 * otherwise. Every other field and its order are preserved byte-for-byte.
 * Without --write it only reports what would change.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const LEDGER = path.join(ROOT, "assets", "ledger.json");
const REGISTRY = path.join(
  ROOT,
  "client/src/visual-golden/components/seerah/world/WorldSceneRegistry.ts",
);
const write = process.argv.includes("--write");

const registrySource = readFileSync(REGISTRY, "utf8");
const placedKinds = new Set([
  ...[...registrySource.matchAll(/kind: "([^"]+)"/g)].map((match) => match[1]),
  ...[...registrySource.matchAll(/assetId: "([^"]+)"/g)].map((match) => match[1]),
]);

const raw = readFileSync(LEDGER, "utf8");
const ledger = JSON.parse(raw);
const changes = [];
for (const asset of ledger.assets) {
  const placed = placedKinds.has(asset.species ?? asset.id) || placedKinds.has(asset.id);
  const next = placed ? "accepted" : "candidate";
  if (asset.lifecycle !== next) {
    changes.push({ id: asset.id, from: asset.lifecycle, to: next });
    if (write) asset.lifecycle = next;
  }
}

console.log(`${changes.length} lifecycle change(s)${write ? " applied" : " (dry run)"}`);
for (const change of changes) console.log(`  ${change.id}: ${change.from} -> ${change.to}`);

if (write && changes.length) {
  // Same serialization as the committed ledger: 2-space JSON + trailing newline.
  writeFileSync(LEDGER, `${JSON.stringify(ledger, null, 2)}\n`, "utf8");
  console.log(`wrote ${path.relative(ROOT, LEDGER)}`);
}
