/**
 * P04 — asset registry + validator contract (spec §16.7/§16.8, §17, §44).
 *
 * Proves the real ledger validates clean and that a deliberately invalid,
 * missing, duplicate, unlicensed, mis-species or scene-incompatible asset is
 * rejected by the appropriate gate.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { blockedAssets, isShippable, parseAssetLedger, type AssetLedger } from "../shared/assets/asset-ledger";
import { validateAssetLedger, type AssetValidationOptions } from "./asset-ledger-validation";
import { WORLD_SCENES } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const ledgerRaw = JSON.parse(readFileSync(join(repoRoot, "assets/ledger.json"), "utf8"));

const badrManifest = JSON.parse(
  readFileSync(join(repoRoot, "scene-packages/badr-valley/scene.manifest.json"), "utf8"),
) as { id: string; runtime: { three: { livingProps: Array<{ kind: string }> } } };

const options: AssetValidationOptions = {
  repositoryRoot: repoRoot,
  sceneIds: new Set(WORLD_SCENES.map((scene) => scene.id)),
  scenePackages: [
    { sceneId: badrManifest.id, livingPropKinds: badrManifest.runtime.three.livingProps.map((prop) => prop.kind) },
  ],
};

function cloneLedger(): AssetLedger {
  return structuredClone(ledgerRaw) as AssetLedger;
}

const firstAssetId = (ledgerRaw as AssetLedger).assets[0].id;

describe("P04 asset ledger", () => {
  it("parses the real ledger cleanly", () => {
    const parsed = parseAssetLedger(ledgerRaw);
    assert.deepEqual(parsed.errors, []);
    assert.ok(parsed.ledger);
    assert.equal(parsed.ledger!.assets.length, 7);
  });

  it("validates every shipped asset against disk, the runtime manifest and the scene registry", () => {
    const result = validateAssetLedger(ledgerRaw, options);
    assert.deepEqual(result.errors, [], `unexpected validation errors:\n${result.errors.join("\n")}`);
    assert.equal(result.recordCount, 7);
    assert.deepEqual(result.byLifecycle, { candidate: 7 });
    assert.deepEqual(result.blocked, []);
  });

  it("rejects a duplicate asset id", () => {
    const ledger = cloneLedger();
    ledger.assets.push(structuredClone(ledger.assets[0]));
    const result = validateAssetLedger(ledger, options);
    assert.ok(result.errors.some((error) => /is duplicated/.test(error)));
  });

  it("rejects a missing asset file", () => {
    const ledger = cloneLedger();
    ledger.assets[0].file = "/assets/3d/living-world/does-not-exist.glb";
    const result = validateAssetLedger(ledger, options);
    assert.ok(result.errors.some((error) => /is missing on disk/.test(error)));
  });

  it("rejects a tampered sha256 and a size drift", () => {
    const ledger = cloneLedger();
    ledger.assets[0].sha256 = "0".repeat(64);
    ledger.assets[1].bytes = ledger.assets[1].bytes + 1;
    const result = validateAssetLedger(ledger, options);
    assert.ok(result.errors.some((error) => /sha256 mismatch/.test(error)));
    assert.ok(result.errors.some((error) => /byte size drift/.test(error)));
  });

  it("rejects an unlicensed asset (no FULLY_CLEARED rights)", () => {
    const ledger = cloneLedger();
    ledger.assets[0].rights = "PENDING_CLARIFICATION";
    const result = validateAssetLedger(ledger, options);
    assert.ok(result.errors.some((error) => /only FULLY_CLEARED assets may ship/.test(error)));
    assert.deepEqual(result.blocked, [ledger.assets[0].id]);
  });

  it("rejects an unknown species, an unknown scene and a human-class asset", () => {
    const ledger = cloneLedger();
    ledger.assets[0].species = "dragon";
    ledger.assets[1].scenes = ["nope-scene"];
    ledger.assets[2].assetClass = "human";
    const result = validateAssetLedger(ledger, options);
    assert.ok(result.errors.some((error) => /unknown animal species "dragon"/.test(error)));
    assert.ok(result.errors.some((error) => /references unknown scene "nope-scene"/.test(error)));
    assert.ok(result.errors.some((error) => /human assets must not depict people/.test(error)));
  });

  it("rejects an accepted asset that failed glTF validation and an unresolved derivation", () => {
    const ledger = cloneLedger();
    ledger.assets[0].lifecycle = "accepted";
    ledger.assets[0].validation.gltf = "unchecked";
    ledger.assets[1].derivedFrom = "ghost-asset";
    const result = validateAssetLedger(ledger, options);
    assert.ok(result.errors.some((error) => /accepted requires a passing glTF validation/.test(error)));
    assert.ok(result.errors.some((error) => /derivedFrom "ghost-asset" does not resolve/.test(error)));
  });

  it("rejects a scene whose living prop is not backed by a ledger asset", () => {
    const result = validateAssetLedger(ledgerRaw, {
      ...options,
      scenePackages: [{ sceneId: badrManifest.id, livingPropKinds: ["camel-dromedary", "unicorn"] }],
    });
    assert.ok(result.errors.some((error) => /living prop "unicorn" is not backed/.test(error)));
  });

  it("surfaces schema errors for a malformed ledger without throwing", () => {
    const result = validateAssetLedger({ schemaVersion: "9.9.9", generatedAt: "x", assets: [] }, options);
    assert.ok(result.errors.length > 0);
    assert.equal(result.recordCount, 0);
  });

  it("reports lifecycle and shippability consistently", () => {
    const ledger = cloneLedger();
    assert.ok(ledger.assets.every((asset) => isShippable(asset)));
    ledger.assets[0].lifecycle = "rejected";
    assert.equal(isShippable(ledger.assets[0]), false);
    assert.deepEqual(blockedAssets(ledger).map((asset) => asset.id), [firstAssetId]);
  });
});
