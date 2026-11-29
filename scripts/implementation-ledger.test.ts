import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { validateImplementationLedger } from "./implementation-ledger-validation";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ledgerPath = resolve(repositoryRoot, "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/IMPLEMENTATION_LEDGER.json");
const readLedger = () => JSON.parse(readFileSync(ledgerPath, "utf8")) as unknown[];

describe("implementation ledger validation", () => {
  it("validates every current reference, alias and evidence path", () => {
    const result = validateImplementationLedger(readLedger(), repositoryRoot);
    assert.deepEqual(result.errors, []);
    assert.equal(result.recordCount, 71);
    assert.equal(result.canonicalExperienceCount, 54);
    assert.equal(result.aliases, 17);
  });

  it("rejects duplicate IDs, unresolved references without blockers and unknown statuses", () => {
    const ledger = readLedger();
    const first = { ...(ledger[0] as Record<string, unknown>) };
    const unresolved = { ...(ledger[1] as Record<string, unknown>), id: 1, canonical_id: 1 };
    unresolved.status = "NOT_IMPLEMENTED_IN_THIS_HANDOFF";
    unresolved.blocker = null;
    ledger[1] = unresolved;
    ledger.push({ ...first, id: 71, canonical_id: 71, status: "UNKNOWN" });

    const errors = validateImplementationLedger(ledger, repositoryRoot).errors.join("\n");
    assert.match(errors, /record\[1\]\.id 1 is duplicated/);
    assert.match(errors, /blocker is required for unresolved work/);
    assert.match(errors, /status is unknown/);
  });

  it("rejects references that escape the repository", () => {
    const ledger = readLedger();
    ledger[0] = { ...(ledger[0] as Record<string, unknown>), reference: "../outside.png" };
    const result = validateImplementationLedger(ledger, repositoryRoot);
    assert.ok(result.errors.some((error) => error.includes("must stay inside the repository")));
  });
});
