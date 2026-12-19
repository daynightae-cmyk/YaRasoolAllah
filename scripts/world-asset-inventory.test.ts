/**
 * W1 (2026-12-19) — living-world inventory contract.
 *
 * Runs the W1 inventory builder (scripts/witness-eye/inventory-living-world.ts)
 * against the live repo and enforces:
 *
 * 1. three-way sync: every shipped GLB on disk matches the runtime manifest
 *    and the canonical ledger by SHA-256, bytes, path and scene assignments;
 * 2. TECH_VALID and VISUAL_FIT are separate verdicts and every shipped asset
 *    carries both (a manifest entry is never counted as usage or as a review);
 * 3. the only files on disk outside the manifest are the two documented
 *    `incoming/_sanitized/` staging copies;
 * 4. GLB-048 (the truncated, technically invalid model) is absent from the
 *    shipped inventory by hash, filename and path;
 * 5. the placement matrix: every asset is placed in at least one scene, every
 *    placement is declared, and every declared pair is placed or explicitly
 *    owned by a later unit with a reason.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { buildLivingWorldInventory } from "./witness-eye/inventory-living-world";

const GLB_048_SHA = "5f6375aabcac769f1754ae0b16f44b84dee23083ce0e715d9126fc53f6ba9176";

describe("W1 living-world inventory contract", () => {
  const inventory = buildLivingWorldInventory();

  it("keeps manifest, ledger and disk in three-way sync", () => {
    assert.deepEqual(inventory.anomalies.missingFiles, [], "every manifest file must exist on disk");
    assert.deepEqual(inventory.anomalies.hashDrift, [], "every shipped file must match its recorded SHA-256");
    assert.deepEqual(inventory.anomalies.bytesDrift, [], "every shipped file must match its recorded byte size");
    assert.deepEqual(inventory.anomalies.ledgerDrift, [], "ledger and manifest must not drift");
  });

  it("covers all 35 shipped assets with separate TECH_VALID and VISUAL_FIT verdicts", () => {
    assert.equal(inventory.assets.length, 35);
    assert.equal(inventory.totals.shippedAssets, 35);
    for (const asset of inventory.assets) {
      // W1 runtime quarantine: horse-trot's GLB container over-declares its
      // header length by 164 bytes and the exact three.js walk throws
      // RangeError. It is the only TECH_INVALID asset and carries evidence +
      // an owner decision path; every other asset must be TECH_VALID.
      if (asset.id === "horse-trot") {
        assert.equal(asset.techValid, "TECH_INVALID");
        assert.equal(asset.quarantined, true);
        assert.equal(asset.tech.checks.threeJsContainerWalk, false);
        assert.ok(asset.tech.notes.some((note) => note.includes("container walk fails")));
      } else {
        assert.equal(asset.techValid, "TECH_VALID", `${asset.id} must be technically valid`);
        assert.equal(asset.quarantined, false);
        assert.equal(asset.tech.checks.threeJsContainerWalk, true, `${asset.id} must survive the three.js container walk`);
      }
      // VISUAL_FIT is an INDEPENDENT verdict: horse-trot passed the December
      // visual audit and stays visually fitted even though it is tech-invalid.
      assert.equal(asset.visualFitVerdict, "VISUAL_FIT", `${asset.id} must carry a visual-fit verdict from dated evidence`);
      assert.equal(asset.ledgerPresent, true);
      assert.equal(asset.ledgerSync, true);
      assert.equal(asset.hashMatch, true);
      assert.equal(asset.bytesMatch, true);
      assert.ok(typeof asset.tech.valid === "boolean");
      assert.ok(["PASS", "FAIL", "NOT_REVIEWED"].includes(asset.visualFit.status));
      assert.ok(asset.visualFit.evidence.length > 0, `${asset.id} visualFit must cite evidence`);
    }
    assert.deepEqual(inventory.anomalies.techInvalid, ["horse-trot"]);
    assert.deepEqual(inventory.anomalies.quarantined, ["horse-trot"]);
    assert.deepEqual(inventory.anomalies.quarantinedButPlaced, []);
    assert.deepEqual(inventory.anomalies.visualNotReviewed, []);
    assert.equal(inventory.totals.quarantinedAssets, 1);
  });

  it("classifies exactly the two _sanitized staging copies and no unknown files", () => {
    const staging = inventory.files
      .filter((f) => f.classification === "staging-copy")
      .map((f) => f.path)
      .sort();
    assert.deepEqual(staging, [
      "incoming/_sanitized/mud-house-arab.glb",
      "incoming/_sanitized/mud-house-square.glb",
    ]);
    assert.deepEqual(inventory.anomalies.unknownFiles, [], "no unexplained GLB may sit in the asset tree");
    assert.equal(inventory.totals.glbFilesOnDisk, 37, "35 shipped + 2 staging copies");
  });

  it("excludes GLB-048 from the shipped inventory by hash, filename and path", () => {
    for (const asset of inventory.assets) {
      assert.notEqual(asset.recordedSha256, GLB_048_SHA, `${asset.id} must not be the quarantined GLB-048`);
      assert.doesNotMatch(asset.file, /3865b36c/, `${asset.id} must not reference the quarantined filename`);
    }
    for (const file of inventory.files) {
      assert.notEqual(file.sha256, GLB_048_SHA, `${file.path} must not be the quarantined GLB-048 bytes`);
      assert.doesNotMatch(file.path, /3865b36c/);
    }
  });

  it("places every valid asset somewhere declared and owns every remaining declared pair", () => {
    let placed = 0;
    let awaiting = 0;
    let skipped = 0;
    let quarantined = 0;
    for (const row of inventory.placementMatrix) {
      assert.ok(row.pairs.length > 0, `${row.id} must declare at least one scene`);
      const asset = inventory.assets.find((a) => a.id === row.id);
      if (asset?.quarantined) {
        assert.equal(row.placedScenes.length, 0, `${row.id} is quarantined and must have zero placements`);
      } else {
        assert.ok(row.placedScenes.length >= 1, `${row.id} must have at least one real runtime placement`);
      }
      for (const sceneId of row.placedScenes) {
        assert.ok(row.declaredScenes.includes(sceneId), `${row.id} placed in undeclared scene ${sceneId}`);
      }
      for (const pair of row.pairs) {
        if (pair.status === "placed") placed += 1;
        else if (pair.status === "awaiting") {
          awaiting += 1;
          assert.ok(pair.reason, `${row.id}@${pair.scene} awaiting must carry a reason`);
        } else if (pair.status === "quarantined") {
          quarantined += 1;
          assert.ok(pair.reason, `${row.id}@${pair.scene} quarantined must carry a reason`);
        } else {
          skipped += 1;
          assert.ok(pair.reason, `${row.id}@${pair.scene} skipped must carry a reason`);
        }
      }
    }
    assert.equal(placed, inventory.totals.placedPairs);
    assert.equal(placed + awaiting + skipped + quarantined, inventory.totals.declaredPairs);
    assert.deepEqual(inventory.anomalies.unplacedAssets, []);
    assert.deepEqual(inventory.anomalies.undeclaredPlacements, []);
    // W1 baseline: 52 new placements registered on top of the 69 pre-existing
    // (55 authored minus the 3 withheld horse-trot placements).
    // W3 (2026-12-19): +5 — the four W3-owned mud-house pairs placed in
    // makkah-dwellings and makkah-lanes (connected neighborhoods), plus the
    // north-west market stall serving the new quarter.
    // W4–W11 (2026-12-19): +14 — every remaining awaiting manifest pair placed
    // across makkah-fath (1), desert-camp (1), uhud-mountain (2), madinah-walk
    // (2), madinah-closing (1), khandaq-trench (2) and badr-valley (5 livestock).
    // The matrix now has 128 placed pairs, 4 documented skips (Uhud mountains,
    // hira-cave mud house, badr-valley mountain-terrain) and 3 quarantined
    // horse-trot pairs; zero awaiting.
    assert.equal(inventory.totals.placementsRegistered, 140, "the W4–W11 placement baseline is 126 + 14");
  });

  it("keeps the sanitized Kaaba derivative scoped to makkah-fath in the matrix", () => {
    const kaaba = inventory.assets.find((a) => a.id === "kaaba-sanctuary");
    assert.ok(kaaba);
    assert.deepEqual(kaaba!.declaredScenes, ["makkah-fath"]);
    assert.deepEqual(kaaba!.placedScenes, ["makkah-fath"]);
  });
});

describe("W1 download-gate failure isolation (horse-trot contamination fix)", () => {
  it("lets queued loads run when a sibling load rejects", async () => {
    const { gateConcurrent, MAX_CONCURRENT_LOADS } = await import(
      "../client/src/visual-golden/services/world-assets"
    );
    assert.equal(MAX_CONCURRENT_LOADS, 2);
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    let ran = 0;
    const results = await Promise.allSettled([
      gateConcurrent(async () => {
        ran += 1;
        await sleep(5);
        throw new Error("bad asset (horse-trot style RangeError)");
      }),
      gateConcurrent(async () => {
        ran += 1;
        await sleep(10);
        return "b";
      }),
      gateConcurrent(async () => {
        ran += 1;
        await sleep(10);
        return "c";
      }),
      gateConcurrent(async () => {
        ran += 1;
        await sleep(10);
        return "d";
      }),
    ]);
    assert.equal(results[0].status, "rejected");
    // The pre-fix gate propagated the sibling rejection into every queued
    // load (they "failed" without ever fetching). Each must now complete.
    assert.equal(results[1].status, "fulfilled");
    assert.equal(results[2].status, "fulfilled");
    assert.equal(results[3].status, "fulfilled");
    assert.equal(ran, 4, "all four tasks must actually run");
  });
});
