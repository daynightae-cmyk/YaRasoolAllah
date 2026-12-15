/**
 * Generate the in-app Credits content and report blocked assets (P04a, §17).
 *
 * Usage: npx tsx scripts/generate-credits.ts
 *
 * Writes `assets/CREDITS.generated.md` from the ledger + licence store, and
 * prints blocked assets (rights/religious-safety/lifecycle). Exit is non-zero
 * when blocked assets exist so CI surfaces them.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { blockedAssets, parseAssetLedger } from "../shared/assets/asset-ledger";
import { buildLicenseIndex, generateCredits, parseLicenseFile } from "../shared/assets/licensing";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const parsed = parseAssetLedger(JSON.parse(readFileSync(join(repoRoot, "assets/ledger.json"), "utf8")));
if (!parsed.ledger) {
  console.error(JSON.stringify({ status: "FAILED", errors: parsed.errors }, null, 2));
  process.exit(1);
}
const ledger = parsed.ledger;
const licenseFile = parseLicenseFile(JSON.parse(readFileSync(join(repoRoot, "assets/licenses/licenses.json"), "utf8")));
const index = buildLicenseIndex(licenseFile);
const credits = generateCredits(ledger.assets, index);
const blocked = blockedAssets(ledger);

const lines: string[] = [
  "# Credits",
  "",
  "Generated from `assets/ledger.json` and `assets/licenses/licenses.json` by `scripts/generate-credits.ts`.",
  "Do not edit by hand.",
  "",
];
for (const credit of credits) {
  const record = index.get(credit.licenseId);
  lines.push(`## ${record ? record.name : credit.licenseId}`);
  lines.push("");
  lines.push(`- Licence: \`${credit.licenseId}\`${record?.url ? ` (${record.url})` : ""}`);
  lines.push(`- Attribution: ${credit.attributionText}`);
  lines.push(`- Assets: ${credit.assetIds.map((id) => `\`${id}\``).join(", ")}`);
  lines.push("");
}

writeFileSync(join(repoRoot, "assets/CREDITS.generated.md"), `${lines.join("\n")}`, "utf8");

console.log(JSON.stringify({ status: blocked.length ? "BLOCKED_ASSETS_PRESENT" : "PASS", credits: credits.length, blocked }, null, 2));
if (blocked.length > 0) process.exitCode = 1;
