import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseAssetLedger } from "../shared/assets/asset-ledger";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const parsed = parseAssetLedger(JSON.parse(readFileSync(join(repoRoot, "assets/ledger.json"), "utf8")));
if (!parsed.ledger) {
  console.error(JSON.stringify({ status: "FAILED", errors: parsed.errors }, null, 2));
  process.exit(1);
}
const attributed = parsed.ledger.assets
  .filter((asset) => asset.attribution.trim().length > 0)
  .sort((a, b) => a.id.localeCompare(b.id));
const lines = [
  "# Asset source notes",
  "",
  "Generated from assets/ledger.json by scripts/generate-credits.ts.",
  "",
  ...attributed.map((asset) => "- " + asset.id + ": " + asset.attribution),
  "",
];
writeFileSync(join(repoRoot, "assets/CREDITS.generated.md"), lines.join("\n"), "utf8");
console.log(JSON.stringify({ status: "PASS", attributedAssets: attributed.length }, null, 2));
