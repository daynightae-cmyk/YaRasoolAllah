/** Performance budgets preserve every population record while bounding costly detail rigs. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ambientDetailBudget } from "../client/src/visual-golden/components/seerah/world/ambient/AmbientPerformanceBudget";
import { resolveWorldGraphicsProfile } from "../client/src/visual-golden/components/seerah/world/world-graphics-profile";

describe("ambient detail LOD budget", () => {
  it("keeps high quality richest while budgeting detail rigs for touch GPUs", () => {
    assert.equal(ambientDetailBudget("high"), 32);
    assert.equal(ambientDetailBudget("medium"), 18);
    assert.equal(ambientDetailBudget("low"), 8);
    assert.ok(ambientDetailBudget("high") > ambientDetailBudget("medium"));
    assert.ok(ambientDetailBudget("medium") > ambientDetailBudget("low"));
  });

  it("gives tablets a 30fps render budget without reducing the living population", () => {
    for (const [width, height] of [[768, 1024], [1024, 768], [820, 1180], [1180, 820]]) {
      const profile = resolveWorldGraphicsProfile({
        runtimeTier: "balanced",
        coarsePointer: true,
        viewportWidth: width,
        viewportHeight: height,
        hardwareConcurrency: 8,
        deviceMemory: 8,
      });
      assert.equal(profile.tablet, true, `${width}×${height} should use the tablet profile`);
      assert.equal(profile.handheld, false, "tablet is distinct from phone-sized handheld");
      assert.equal(profile.frameIntervalMs, 1000 / 30);
      assert.equal(profile.ambientScale, 1, "do not drop authored human/animal population on tablets");
      assert.equal(profile.shadows, false, "tablet avoids a second full-resolution shadow pass");
      assert.ok(profile.maxPixelRatio <= 1.2);
    }
  });

  it("keeps desktop resolution and phone low-tier classification distinct", () => {
    const desktop = resolveWorldGraphicsProfile({
      runtimeTier: "balanced", coarsePointer: false, viewportWidth: 1440, viewportHeight: 900,
    });
    const phone = resolveWorldGraphicsProfile({
      runtimeTier: "low", coarsePointer: true, viewportWidth: 390, viewportHeight: 844,
      hardwareConcurrency: 4, deviceMemory: 3,
    });
    assert.equal(desktop.tablet, false);
    assert.equal(desktop.maxPixelRatio, 1.25);
    assert.equal(phone.tablet, false);
    assert.equal(phone.handheld, true);
    assert.equal(phone.tier, "low");
    assert.equal(phone.ambientScale, 1, "low device tier must preserve all authored phone-tier life records");
  });

  it("does not couple LOD detail budgets to population caps", () => {
    // The budget changes only which visual representation receives articulated
    // detail; all entities remain present in mid silhouettes or instanced far LOD.
    const source = readFileSync(
      new URL("../client/src/visual-golden/components/seerah/world/ambient/AmbientCrowdManager.ts", import.meta.url),
      "utf8",
    );
    assert.match(source, /entity\.lod = "detail"/);
    assert.match(source, /entity\.lod = "mid"/);
    assert.match(source, /entity\.lod = "far"/);
    assert.match(source, /entity\.qualityEnabled = true;/, "quality tiers must not delete authored ambient entities");
    assert.match(source, /ambientDetailBudget\(quality\)/);
  });
});