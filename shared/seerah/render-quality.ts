/**
 * Rendering-quality contract (P05, spec §7.3, §26, §27).
 *
 * The Living Seerah World already resolves a *budget* profile from the device
 * (`world-graphics-profile.ts`). P05 adds the *quality* half of the policy:
 * exposure, tonemapping, shadow configuration, fog and the post-processing
 * pipeline — resolved per tier, deterministically, and testable without a GPU.
 *
 * It also encodes the two honesty rules the governing documents demand:
 * - software rasterisers (SwiftShader, llvmpipe, …) are never performance
 *   evidence and their timings are rejected;
 * - a performance target only exists once a named device class has a recorded
 *   measurement, so a target with no measured value is `OPEN` and is never
 *   enforced.
 *
 * Engine-neutral: no Three.js import. Tone-mapping uses the Three.js operator
 * names as opaque strings so the renderer layer can map them 1:1.
 */
import { z } from "zod";

export const RENDER_QUALITY_CONTRACT_VERSION = "1.0.0" as const;

/** Matches `WorldProfileTier` in world-graphics-profile.ts. */
export const RENDER_QUALITY_TIERS = ["low", "balanced", "high"] as const;
export type RenderQualityTier = (typeof RENDER_QUALITY_TIERS)[number];

/** Three.js tone-mapping operator names, as opaque identifiers. */
export const TONE_MAPPING_OPERATORS = [
  "NoToneMapping",
  "LinearToneMapping",
  "ReinhardToneMapping",
  "CineonToneMapping",
  "ACESFilmicToneMapping",
  "AgXToneMapping",
  "NeutralToneMapping",
] as const;
export type ToneMappingOperator = (typeof TONE_MAPPING_OPERATORS)[number];

export const SHADOW_TYPES = ["Basic", "PCF", "PCFSoft", "VSM"] as const;
export type ShadowType = (typeof SHADOW_TYPES)[number];

export interface RenderQualityProfile {
  tier: RenderQualityTier;
  /** Exposure value in EV; the renderer maps it as `2 ** ev`. */
  exposureEV: number;
  toneMapping: ToneMappingOperator;
  shadow: { enabled: boolean; mapSize: number; type: ShadowType };
  fog: { enabled: boolean };
  /** Whether post-processing is used at all on this tier. */
  postFx: { enabled: boolean; effects: readonly string[] };
  anisotropy: number;
  maxTextureSize: number;
  colorSpace: "srgb";
}

/**
 * The canonical quality profile per tier. High tier adds filmic tonemapping,
 * soft shadows and a graded post-FX chain; low tier drops post-FX entirely and
 * keeps an unlit, hard-edged look that stays affordable on a phone.
 */
export function renderQualityProfile(tier: RenderQualityTier): RenderQualityProfile {
  switch (tier) {
    case "high":
      return {
        tier,
        exposureEV: 0,
        toneMapping: "ACESFilmicToneMapping",
        shadow: { enabled: true, mapSize: 2048, type: "PCFSoft" },
        fog: { enabled: true },
        postFx: { enabled: true, effects: ["tone", "vignette"] },
        anisotropy: 8,
        maxTextureSize: 2048,
        colorSpace: "srgb",
      };
    case "balanced":
      return {
        tier,
        exposureEV: 0,
        toneMapping: "ACESFilmicToneMapping",
        shadow: { enabled: true, mapSize: 1024, type: "PCF" },
        fog: { enabled: true },
        postFx: { enabled: false, effects: [] },
        anisotropy: 4,
        maxTextureSize: 1024,
        colorSpace: "srgb",
      };
    case "low":
    default:
      return {
        tier: "low",
        exposureEV: 0,
        toneMapping: "NoToneMapping",
        shadow: { enabled: false, mapSize: 512, type: "PCF" },
        fog: { enabled: true },
        postFx: { enabled: false, effects: [] },
        anisotropy: 1,
        maxTextureSize: 512,
        colorSpace: "srgb",
      };
  }
}

/** Convert an EV value to the multiplier Three.js' `toneMappingExposure` uses. */
export function exposureFromEV(ev: number): number {
  if (!Number.isFinite(ev)) throw new Error("exposure EV must be finite");
  return 2 ** ev;
}

export interface RendererIdentity {
  /** Raw `WEBGL_debug_renderer_info` renderer string (or a safe substitute). */
  rendererString: string;
  vendor?: string;
}

export interface RendererClassification {
  rendererString: string;
  vendor: string;
  software: boolean;
  reason: string;
}

const SOFTWARE_SIGNATURES: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /swiftshader/i, label: "SwiftShader" },
  { pattern: /llvmpipe/i, label: "llvmpipe" },
  { pattern: /softpipe/i, label: "softpipe" },
  { pattern: /software\s*rasterizer/i, label: "software rasterizer" },
  { pattern: /microsoft basic render/i, label: "Microsoft Basic Render Driver" },
  { pattern: /apple software renderer/i, label: "Apple Software Renderer" },
  { pattern: /mesa offscreen/i, label: "Mesa offscreen" },
];

/**
 * Classify a GL renderer string. A software rasteriser is flagged so its
 * timings can be refused as device performance evidence (§27).
 */
export function classifyRendererIdentity(identity: RendererIdentity): RendererClassification {
  const rendererString = identity.rendererString ?? "";
  const vendor = identity.vendor ?? "";
  const haystack = `${rendererString} ${vendor}`;
  for (const signature of SOFTWARE_SIGNATURES) {
    if (signature.pattern.test(haystack)) {
      return {
        rendererString,
        vendor,
        software: true,
        reason: `software rasteriser detected: ${signature.label}`,
      };
    }
  }
  return { rendererString, vendor, software: false, reason: "hardware renderer" };
}

export interface PerformanceSample {
  deviceClass: string;
  profile: RenderQualityTier;
  scene: string;
  /** Metric id, e.g. "frame.p50.ms", "frame.p95.ms", "draw.calls.max". */
  metric: string;
  value: number;
  renderer: RendererIdentity;
}

export interface RenderTarget {
  id: string;
  deviceClass: string;
  profile: RenderQualityTier;
  scene: string;
  metric: string;
  /** `null` until a hardware measurement exists — such a target is OPEN. */
  value: number | null;
  /** Absolute tolerance, same unit as `value`. */
  tolerance: number;
  /** `OPEN` targets are never enforced; `ACTIVE` targets are. */
  status: "OPEN" | "ACTIVE";
}

export const renderTargetSchema = z
  .object({
    id: z.string().min(1),
    deviceClass: z.string().min(1),
    profile: z.enum(RENDER_QUALITY_TIERS),
    scene: z.string().min(1),
    metric: z.string().min(1),
    value: z.number().nullable(),
    tolerance: z.number().nonnegative(),
    status: z.enum(["OPEN", "ACTIVE"]),
  })
  .strict()
  .superRefine((target, ctx) => {
    if (target.status === "ACTIVE" && target.value === null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["value"], message: "an ACTIVE target must carry a measured value" });
    }
    if (target.status === "OPEN" && target.value !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["status"], message: "a target with a value must be ACTIVE, not OPEN" });
    }
  });

export interface TargetEvaluation {
  target: RenderTarget;
  outcome: "pass" | "fail" | "skipped-open" | "skipped-no-sample" | "rejected-software";
  measured: number | null;
  detail: string;
}

export interface TargetEvaluationReport {
  evaluations: TargetEvaluation[];
  ok: boolean;
  enforced: number;
  skipped: number;
}

/**
 * Evaluate recorded measurements against targets. Software-rasteriser samples
 * are rejected; OPEN targets are skipped; ACTIVE targets fail outside tolerance.
 */
export function evaluateRenderTargets(
  samples: readonly PerformanceSample[],
  targets: readonly RenderTarget[],
): TargetEvaluationReport {
  const evaluations: TargetEvaluation[] = [];
  for (const target of targets) {
    const matching = samples.filter(
      (sample) =>
        sample.deviceClass === target.deviceClass &&
        sample.profile === target.profile &&
        sample.scene === target.scene &&
        sample.metric === target.metric,
    );
    if (matching.length === 0) {
      evaluations.push({ target, outcome: "skipped-no-sample", measured: null, detail: "no measurement recorded" });
      continue;
    }
    for (const sample of matching) {
      const classification = classifyRendererIdentity(sample.renderer);
      if (classification.software) {
        evaluations.push({ target, outcome: "rejected-software", measured: sample.value, detail: classification.reason });
        continue;
      }
      if (target.status === "OPEN") {
        evaluations.push({ target, outcome: "skipped-open", measured: sample.value, detail: "target is OPEN; not enforced" });
        continue;
      }
      const delta = Math.abs(sample.value - target.value!);
      const pass = delta <= target.tolerance;
      evaluations.push({
        target,
        outcome: pass ? "pass" : "fail",
        measured: sample.value,
        detail: pass ? `within ±${target.tolerance}` : `off by ${delta} (tolerance ${target.tolerance})`,
      });
    }
  }
  const failures = evaluations.filter((evaluation) => evaluation.outcome === "fail" || evaluation.outcome === "rejected-software");
  return {
    evaluations,
    ok: failures.length === 0,
    enforced: evaluations.filter((evaluation) => evaluation.outcome === "pass" || evaluation.outcome === "fail").length,
    skipped: evaluations.filter((evaluation) => evaluation.outcome.startsWith("skipped")).length,
  };
}

/** The post-processing on/off review matrix §7.3 requires capturing. */
export function productionPostFxReviewMatrix(): Array<{ scene: string; profile: RenderQualityTier; postFx: boolean }> {
  const rows: Array<{ scene: string; profile: RenderQualityTier; postFx: boolean }> = [];
  for (const profile of RENDER_QUALITY_TIERS) {
    const enabled = renderQualityProfile(profile).postFx.enabled;
    rows.push({ scene: "badr-valley", profile, postFx: enabled });
    if (enabled) rows.push({ scene: "badr-valley", profile, postFx: false });
  }
  return rows;
}
