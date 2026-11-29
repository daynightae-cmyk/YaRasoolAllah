import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validateImplementationLedger } from "./implementation-ledger-validation";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ledgerPath = resolve(
  repositoryRoot,
  process.argv[2] ?? "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/IMPLEMENTATION_LEDGER.json",
);

try {
  const ledger = JSON.parse(readFileSync(ledgerPath, "utf8")) as unknown;
  const result = validateImplementationLedger(ledger, repositoryRoot);
  if (result.errors.length > 0) {
    for (const error of result.errors) console.error(`INVALID: ${error}`);
    process.exitCode = 1;
  } else {
    console.log(`Implementation ledger valid: ${result.recordCount} reference records.`);
    console.log(`Canonical experiences: ${result.canonicalExperienceCount}; aliases: ${result.aliases}.`);
    console.log(`Statuses: ${JSON.stringify(result.statusCounts)}.`);
    console.log("Reference paths, evidence fields, status blockers, IDs and canonical links are consistent.");
  }
} catch (error) {
  console.error(`Unable to read implementation ledger: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
