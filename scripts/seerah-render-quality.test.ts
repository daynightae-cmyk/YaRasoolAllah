/**
 * P05 — rendering-quality contract (spec §7.3, §27).
 *
 * Contract-tests the quality profiles, exposure math, the software-rasteriser
 * guard and the target protocol, and validates the committed render-targets
 * file. No GPU is required; hardware numbers remain OPEN by design.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  RENDER_QUALITY_TIERS,
  classifyRendererIdentity,
  evaluateRenderTargets,
  exposureFromEV,
  productionPostFxReviewMatrix,
  renderQualityProfile,
  renderTargetSchema,
  type PerformanceSample,
  type RenderTarget,
} from "../shared/seerah/render-quality";
import {
  applyWorldQualityProfile,
  worldRendererQualitySettings,
} from "../client/src/visual-golden/components/seerah/world/render-quality-adapter";
import * as THREE from "three";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const renderTargetsFile = JSON.parse(
  readFileSync(join(repoRoot, "docs/seerah-universe/benchmarks/render-targets.json"), "utf8"),
) as { targets: unknown[] };

describe("P05 render quality profiles", () => {
  it("degrades monotonically from high to low", () => {
    const high = renderQualityProfile("high");
    const balanced = renderQualityProfile("balanced");
    const low = renderQualityProfile("low");
    assert.ok(high.shadow.mapSize >= balanced.shadow.mapSize);
    assert.ok(balanced.shadow.mapSize >= low.shadow.mapSize);
    assert.ok(high.anisotropy >= balanced.anisotropy);
    assert.ok(balanced.anisotropy >= low.anisotropy);
    assert.ok(high.maxTextureSize >= balanced.maxTextureSize);
    assert.ok(balanced.maxTextureSize >= low.maxTextureSize);
    assert.equal(low.postFx.enabled, false);
    assert.equal(low.shadow.enabled, false);
    assert.equal(high.postFx.enabled, true);
    assert.equal(high.toneMapping, "ACESFilmicToneMapping");
    assert.equal(low.toneMapping, "NoToneMapping");
    for (const tier of RENDER_QUALITY_TIERS) {
      assert.equal(renderQualityProfile(tier).tier, tier);
      assert.ok(Number.isFinite(renderQualityProfile(tier).exposureEV));
      assert.equal(renderQualityProfile(tier).colorSpace, "srgb");
    }
  });

  it("maps exposure EV to the renderer multiplier", () => {
    assert.equal(exposureFromEV(0), 1);
    assert.equal(exposureFromEV(1), 2);
    assert.equal(exposureFromEV(-1), 0.5);
    assert.throws(() => exposureFromEV(Number.NaN));
  });
});

describe("P05 software-renderer guard", () => {
  it("flags SwiftShader/llvmpipe and accepts hardware", () => {
    assert.equal(classifyRendererIdentity({ rendererString: "ANGLE (Google, Vulkan, SwiftShader)" }).software, true);
    assert.equal(classifyRendererIdentity({ rendererString: "llvmpipe (LLVM 15.0)" }).software, true);
    assert.equal(classifyRendererIdentity({ rendererString: "Apple M2 Pro" }).software, false);
    assert.equal(classifyRendererIdentity({ rendererString: "NVIDIA GeForce RTX 4070" }).software, false);
  });
});

describe("P05 render target protocol", () => {
  const target = (overrides: Partial<RenderTarget> = {}): RenderTarget => ({
    id: "t",
    deviceClass: "desktop-high",
    profile: "high",
    scene: "badr-valley",
    metric: "frame.p95.ms",
    value: 16.7,
    tolerance: 1,
    status: "ACTIVE",
    ...overrides,
  });
  const sample = (overrides: Partial<PerformanceSample> = {}): PerformanceSample => ({
    deviceClass: "desktop-high",
    profile: "high",
    scene: "badr-valley",
    metric: "frame.p95.ms",
    value: 16.9,
    renderer: { rendererString: "NVIDIA GeForce RTX 4070" },
    ...overrides,
  });

  it("enforces an ACTIVE target within tolerance and fails outside it", () => {
    const pass = evaluateRenderTargets([sample()], [target()]);
    assert.equal(pass.ok, true);
    assert.equal(pass.evaluations[0].outcome, "pass");

    const fail = evaluateRenderTargets([sample({ value: 24 })], [target()]);
    assert.equal(fail.ok, false);
    assert.equal(fail.evaluations[0].outcome, "fail");
  });

  it("rejects a software-rasteriser sample as performance evidence", () => {
    const report = evaluateRenderTargets(
      [sample({ renderer: { rendererString: "ANGLE (SwiftShader)" } })],
      [target()],
    );
    assert.equal(report.ok, false);
    assert.equal(report.evaluations[0].outcome, "rejected-software");
  });

  it("never enforces an OPEN target and skips a missing measurement", () => {
    const open = evaluateRenderTargets([sample()], [target({ status: "OPEN", value: null })]);
    assert.equal(open.ok, true);
    assert.equal(open.evaluations[0].outcome, "skipped-open");

    const none = evaluateRenderTargets([], [target()]);
    assert.equal(none.ok, true);
    assert.equal(none.evaluations[0].outcome, "skipped-no-sample");
  });

  it("requires an ACTIVE target to carry a value and an OPEN target to be valueless", () => {
    assert.equal(renderTargetSchema.safeParse(target()).success, true);
    assert.equal(renderTargetSchema.safeParse(target({ value: null })).success, false);
    assert.equal(renderTargetSchema.safeParse(target({ status: "OPEN", value: 1 })).success, false);
    assert.equal(renderTargetSchema.safeParse(target({ status: "OPEN", value: null })).success, true);
  });

  it("validates the committed render-targets file is protocol-safe", () => {
    assert.ok(renderTargetsFile.targets.length > 0);
    for (const raw of renderTargetsFile.targets) {
      const parsed = renderTargetSchema.safeParse(raw);
      assert.equal(parsed.success, true, `invalid target: ${JSON.stringify(raw)}`);
      assert.equal((parsed.data as RenderTarget).status, "OPEN", "no target may be ACTIVE before a hardware baseline exists");
    }
  });
});

describe("P05 post-FX review matrix", () => {
  it("captures an on/off pair wherever post-FX is enabled", () => {
    const matrix = productionPostFxReviewMatrix();
    assert.ok(matrix.some((row) => row.postFx === true));
    assert.ok(matrix.some((row) => row.postFx === false));
    // The high tier must pair its enabled capture with a disabled one.
    const high = matrix.filter((row) => row.profile === "high");
    assert.deepEqual(
      high.map((row) => row.postFx).sort(),
      [false, true],
    );
  });
});

describe("P05 three.js adapter", () => {
  it("maps the profile onto concrete Three.js renderer settings", () => {
    const high = worldRendererQualitySettings(renderQualityProfile("high"));
    assert.equal(high.toneMapping, THREE.ACESFilmicToneMapping);
    assert.equal(high.toneMappingExposure, 1);
    assert.equal(high.shadowMapEnabled, true);
    assert.equal(high.shadowMapType, THREE.PCFSoftShadowMap);

    const low = worldRendererQualitySettings(renderQualityProfile("low"));
    assert.equal(low.toneMapping, THREE.NoToneMapping);
    assert.equal(low.shadowMapEnabled, false);
  });

  it("applies the profile to a live renderer object", () => {
    const renderer = {
      toneMapping: THREE.NoToneMapping as THREE.ToneMapping,
      toneMappingExposure: 1,
      shadowMap: { enabled: false, type: THREE.PCFShadowMap as THREE.ShadowMapType },
    };
    const applied = applyWorldQualityProfile(renderer, "high");
    assert.equal(renderer.toneMapping, THREE.ACESFilmicToneMapping);
    assert.equal(renderer.shadowMap.enabled, true);
    assert.equal(renderer.shadowMap.type, THREE.PCFSoftShadowMap);
    assert.equal(applied.toneMappingExposure, 1);
  });
});
