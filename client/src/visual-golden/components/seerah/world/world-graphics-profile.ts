/**
 * World graphics profile — the Living Seerah World's own quality policy.
 *
 * The shared Three.js runtime resolves a general device tier. The world needs
 * more than that: a phone-sized viewport running a real-time scene has to
 * trade pixels, geometry, particles and texture size for a frame rate the
 * traveller can feel. That trade is resolved HERE, from the viewport shape
 * and the device's own signals — and it never reaches outside the world.
 *
 * The rules are deliberately boring and testable:
 *
 * - A desktop keeps exactly the tier the runtime resolved.
 * - A tablet is not treated as a phone: its touch-first short edge selects a
 *   separate 30fps/decorative budget while keeping the full living population.
 * - A phone-sized viewport gets a reduced budget, and a phone that reports
 *   enough cores and memory keeps a "balanced" profile instead of "low".
 */

export type WorldProfileTier = "low" | "balanced" | "high";

export interface WorldProfileInputs {
  /** The tier the shared runtime resolved for this device. */
  runtimeTier: WorldProfileTier;
  /** True when the primary pointer is coarse (a touch-first device). */
  coarsePointer: boolean;
  /** Viewport width in CSS pixels. */
  viewportWidth: number;
  /** Viewport height in CSS pixels. */
  viewportHeight: number;
  /** Logical CPU cores reported by the browser. */
  hardwareConcurrency?: number;
  /** Device memory in gigabytes, when the browser reports it. */
  deviceMemory?: number;
  /** The visitor asked for data saving. */
  saveData?: boolean;
  /** The visitor asked for reduced motion. */
  reducedMotion?: boolean;
}

export interface WorldGraphicsProfile {
  /** The tier the world's own subsystems build against. */
  tier: WorldProfileTier;
  /** Upper bound for the renderer pixel ratio. */
  maxPixelRatio: number;
  /** Whether the scene casts shadows at all. */
  shadows: boolean;
  /** Multiplier on decorative geometry counts (rocks, tufts, scrub). */
  detailScale: number;
  /** Multiplier on particle counts (dust, stars, vitality). */
  particleScale: number;
  /** Multiplier on ambient population counts. */
  ambientScale: number;
  /** Multiplier on procedural texture sizes. */
  textureScale: number;
  /** Minimum frame interval in milliseconds. */
  frameIntervalMs: number;
  /** True when the profile was resolved for a phone-sized viewport. */
  handheld: boolean;
  /** True when the primary input is touch-first and the viewport is tablet-sized. */
  tablet: boolean;
  /** Human-readable reasons, published as diagnostics. */
  reasons: string[];
}

/** The short edge below which a touch viewport is treated as a phone. */
export const PHONE_SHORT_EDGE_PX = 500;
/** The long edge below which a touch viewport is treated as a phone. */
export const PHONE_LONG_EDGE_PX = 1000;

/**
 * Is this viewport phone-sized? The short edge is the decisive one: a phone
 * in portrait is ~390-430px wide and in landscape ~390-430px tall, while a
 * tablet keeps a 700px+ short edge in every orientation.
 */
export function isPhoneViewport(
  viewportWidth: number,
  viewportHeight: number,
  coarsePointer: boolean,
): boolean {
  if (!coarsePointer) return false;
  const shortEdge = Math.min(viewportWidth, viewportHeight);
  const longEdge = Math.max(viewportWidth, viewportHeight);
  return (
    shortEdge > 0 &&
    shortEdge <= PHONE_SHORT_EDGE_PX &&
    longEdge <= PHONE_LONG_EDGE_PX
  );
}

/** Touch-first tablet viewport (short edge 501–1100 CSS px). */
export function isTabletViewport(
  viewportWidth: number,
  viewportHeight: number,
  coarsePointer: boolean,
): boolean {
  if (!coarsePointer) return false;
  const shortEdge = Math.min(viewportWidth, viewportHeight);
  const longEdge = Math.max(viewportWidth, viewportHeight);
  return shortEdge > PHONE_SHORT_EDGE_PX && shortEdge <= 1100 && longEdge <= 1800;
}

/**
 * Resolve the world's graphics profile.
 *
 * Pure, so the policy can be contract-tested without a WebGL context and
 * without a browser.
 */
export function resolveWorldGraphicsProfile(
  inputs: WorldProfileInputs,
): WorldGraphicsProfile {
  const reasons: string[] = [];
  const handheld = isPhoneViewport(
    inputs.viewportWidth,
    inputs.viewportHeight,
    inputs.coarsePointer,
  );
  const tablet = !handheld && isTabletViewport(
    inputs.viewportWidth,
    inputs.viewportHeight,
    inputs.coarsePointer,
  );

  // Tablets keep the runtime-selected content tier, but use a deliberate
  // frame/pixel/decorative budget. A tablet must not inherit the desktop 1.25×
  // DPR + 45/60fps target merely because its short edge misses the phone cutoff.
  // Core world population remains at full count; only decorative detail and
  // particle work is scaled down.
  if (tablet) {
    const tier = inputs.runtimeTier;
    reasons.push(`touch-first tablet viewport — runtime content tier ${tier}`);
    return {
      tier,
      maxPixelRatio: tier === "high" ? 1.2 : 1,
      shadows: false,
      detailScale: tier === "low" ? 0.6 : 0.82,
      particleScale: 0.72,
      ambientScale: 1,
      textureScale: 0.82,
      frameIntervalMs: 1000 / 30,
      handheld: false,
      tablet: true,
      reasons,
    };
  }

  // A desktop keeps the runtime's own decision untouched.
  if (!handheld) {
    const tier = inputs.runtimeTier;
    reasons.push(`viewport is not phone-sized — runtime tier ${tier}`);
    return {
      tier,
      maxPixelRatio: tier === "high" ? 1.5 : tier === "low" ? 1 : 1.25,
      shadows: tier === "high",
      detailScale: 1,
      particleScale: 1,
      ambientScale: 1,
      textureScale: 1,
      frameIntervalMs: tier === "high" ? 1000 / 60 : tier === "low" ? 1000 / 30 : 1000 / 45,
      handheld: false,
      tablet: false,
      reasons,
    };
  }

  reasons.push("phone-sized touch viewport");

  const cores = inputs.hardwareConcurrency ?? 4;
  const memory = inputs.deviceMemory ?? 4;
  const capablePhone = cores >= 8 && memory >= 6;
  const forcedLow =
    inputs.saveData === true ||
    inputs.reducedMotion === true ||
    cores <= 4 ||
    memory <= 3 ||
    inputs.runtimeTier === "low";

  if (capablePhone && !forcedLow) {
    reasons.push(`capable phone (${cores} cores, ${memory} GB)`);
    return {
      tier: "balanced",
      maxPixelRatio: 1.25,
      shadows: false,
      detailScale: 0.7,
      particleScale: 0.7,
      ambientScale: 1,
      textureScale: 0.75,
      frameIntervalMs: 1000 / 30,
      handheld: true,
      tablet: false,
      reasons,
    };
  }

  if (forcedLow) {
    if (inputs.saveData === true) reasons.push("save-data requested");
    if (inputs.reducedMotion === true) reasons.push("reduced motion");
    if (cores <= 4) reasons.push(`${cores} cores`);
    if (memory <= 3) reasons.push(`${memory} GB memory`);
    if (inputs.runtimeTier === "low") reasons.push("runtime tier low");
  } else {
    reasons.push(`${cores} cores, ${memory} GB memory`);
  }

  return {
    tier: "low",
    maxPixelRatio: 1,
    shadows: false,
    detailScale: 0.6,
    particleScale: 0.6,
    ambientScale: 1,
    textureScale: 0.5,
    frameIntervalMs: 1000 / 30,
    handheld: true,
    tablet: false,
    reasons,
  };
}
