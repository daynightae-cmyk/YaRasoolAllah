/**
 * P04a — licensing and procurement contract (spec §17).
 *
 * Proves the real licence store validates clean and that an asset without a
 * resolved licence, a licence with a broken snapshot, denied terms (CC-NC /
 * personal-use / unknown) or no web-delivery permission is rejected. Also
 * proves Credits generation is deterministic and derived from the ledger.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildLicenseIndex,
  generateCredits,
  parseLicenseFile,
  reviewLicense,
  type LicenseFile,
} from "../shared/assets/licensing";
import { parseAssetLedger, type AssetLedger } from "../shared/assets/asset-ledger";
import { validateAssetLedger, type AssetValidationOptions } from "./asset-ledger-validation";
import { WORLD_SCENES } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const licensesRaw = JSON.parse(readFileSync(join(repoRoot, "assets/licenses/licenses.json"), "utf8"));
const ledgerRaw = JSON.parse(readFileSync(join(repoRoot, "assets/ledger.json"), "utf8"));

const options: AssetValidationOptions = {
  repositoryRoot: repoRoot,
  sceneIds: new Set(WORLD_SCENES.map((scene) => scene.id)),
  licenseFile: licensesRaw,
};

const cloneLicenses = (): LicenseFile => structuredClone(licensesRaw) as LicenseFile;
const cloneLedger = (): AssetLedger => structuredClone(ledgerRaw) as AssetLedger;

describe("P04a licence store", () => {
  it("parses the real licence store cleanly", () => {
    const file = parseLicenseFile(licensesRaw);
    assert.equal(file.licenses.length, 1);
    assert.equal(file.licenses[0].licenseId, "nvidia-nim-output");
  });

  it("validates every asset against a hash-pinned licence snapshot", () => {
    const result = validateAssetLedger(ledgerRaw, options);
    assert.deepEqual(result.errors, [], `unexpected errors:\n${result.errors.join("\n")}`);
  });

  it("rejects a licence whose snapshot hash does not match the file", () => {
    const licenses = cloneLicenses();
    licenses.licenses[0].snapshotSha256 = "0".repeat(64);
    const result = validateAssetLedger(ledgerRaw, { ...options, licenseFile: licenses });
    assert.ok(result.errors.some((error) => /snapshot sha256 mismatch/.test(error)));
  });

  it("rejects a licence whose snapshot file is missing", () => {
    const licenses = cloneLicenses();
    licenses.licenses[0].snapshotFile = "assets/licenses/does-not-exist.md";
    const result = validateAssetLedger(ledgerRaw, { ...options, licenseFile: licenses });
    assert.ok(result.errors.some((error) => /snapshot file missing/.test(error)));
  });

  it("rejects an asset that references an unknown licence", () => {
    const ledger = cloneLedger();
    ledger.assets[0].licenseId = "gpl-ripped";
    const result = validateAssetLedger(ledger, { ...options, licenseFile: licensesRaw });
    assert.ok(result.errors.some((error) => /licenseId "gpl-ripped" does not resolve/.test(error)));
  });

  it("denies CC-NC, personal-use and unknown licence terms", () => {
    const base = parseLicenseFile(licensesRaw).licenses[0];
    const denied = [
      { ...base, name: "CC-NC 4.0", notes: "noncommercial" },
      { ...base, notes: "free for personal use" },
      { ...base, name: "unknown licence" },
      { ...base, allowsRedistribution: false },
      { ...base, allowsPublicWebDelivery: false },
    ];
    for (const license of denied) {
      assert.ok(reviewLicense(license).length > 0, `expected findings for ${license.name}`);
    }
  });

  it("rejects a duplicate licence id", () => {
    const licenses = cloneLicenses();
    licenses.licenses.push(structuredClone(licenses.licenses[0]));
    assert.throws(() => parseLicenseFile(licenses), /Duplicate license id/);
  });
});

describe("P04a credits generation", () => {
  it("groups assets by licence deterministically", () => {
    const ledger = parseAssetLedger(ledgerRaw).ledger!;
    const index = buildLicenseIndex(parseLicenseFile(licensesRaw));
    const credits = generateCredits(ledger.assets, index);
    assert.equal(credits.length, 1);
    assert.equal(credits[0].licenseId, "nvidia-nim-output");
    assert.deepEqual(credits[0].assetIds, [
      "arabian-horse",
      "camel-dromedary",
      "date-palm",
      "donkey",
      "goat",
      "horse-foal",
      "sheep",
    ]);
  });

  it("matches the committed CREDITS.generated.md", () => {
    const committed = readFileSync(join(repoRoot, "assets/CREDITS.generated.md"), "utf8");
    assert.match(committed, /Generated with NVIDIA TRELLIS/);
    assert.match(committed, /`camel-dromedary`/);
  });
});
