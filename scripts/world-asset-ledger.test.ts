/**
 * P04 — asset registry + validator contract (technical integrity and scene safety).
 *
 * Proves the real ledger validates clean and that invalid files, bad hashes,
 * unknown scenes, named/prominent people and prophet depiction are rejected.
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
    // 2026-12-17: rights attestation unlocked batches 2 and 3 (15 → 32 → 34
    // static assets); 2026-12-18: +1 religiously sanitized GLB-005 Kaaba
    // derivative (`kaaba-sanctuary`, makkah-fath only) → 35.
    // 2027-01-01: +14 owner-supplied optimized GLBs (quarantine-optimized
    // batch) → 49.
    assert.equal(parsed.ledger!.assets.length, 49);
  });

  it("validates every shipped asset against disk, the runtime manifest and the scene registry", () => {
    const result = validateAssetLedger(ledgerRaw, options);
    assert.deepEqual(result.errors, [], `unexpected validation errors:\n${result.errors.join("\n")}`);
    assert.equal(result.recordCount, 49);
    // W1 (2026-12-20): every ledger asset is placed by a scene, so its
    // lifecycle is accepted (it was candidate while placement was unrecorded).
    // 2027-01-01: +14 optimized GLBs, all accepted and placed.
    assert.deepEqual(result.byLifecycle, { accepted: 49 });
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

  it("rejects a model when visual review does not confirm the no-prophet rule", () => {
    const ledger = cloneLedger();
    ledger.assets[0].religiousSafety = "PROHIBITED_SACRED_DEPICTION";
    const result = validateAssetLedger(ledger, options);
    assert.ok(result.errors.some((error) => /NO_PROPHET_DEPICTION/.test(error)));
    assert.deepEqual(result.blocked, [ledger.assets[0].id]);
  });

  it("allows anonymous ordinary/distant humans and rejects missing identity or prominent framing", () => {
    const ledger = cloneLedger();
    ledger.assets[2].assetClass = "human";
    ledger.assets[2].species = null;
    ledger.assets[2].humanIdentity = "anonymous";
    ledger.assets[2].humanProminence = "distant";
    const allowed = validateAssetLedger(ledger, options);
    assert.ok(!allowed.errors.some((error) => /human assets/.test(error)));

    ledger.assets[2].humanIdentity = undefined;
    const unidentified = validateAssetLedger(ledger, options);
    assert.ok(unidentified.errors.some((error) => /must be anonymous/.test(error)));

    ledger.assets[2].humanIdentity = "anonymous";
    ledger.assets[2].humanProminence = "prominent";
    const prominent = validateAssetLedger(ledger, options);
    assert.ok(prominent.errors.some((error) => /never prominent/.test(error)));

    ledger.assets[0].species = "dragon";
    ledger.assets[1].scenes = ["nope-scene"];
    const unknown = validateAssetLedger(ledger, options);
    assert.ok(unknown.errors.some((error) => /unknown animal species "dragon"/.test(error)));
    assert.ok(unknown.errors.some((error) => /references unknown scene "nope-scene"/.test(error)));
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
