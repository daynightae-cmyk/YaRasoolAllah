/**
 * Eye of the Witness — P02 floating-origin policy.
 *
 * The renderer keeps positions in 32-bit floats; precision degrades as a
 * coordinate grows. Every world therefore needs an explicit answer to two
 * questions:
 *
 * 1. How far has the traveller actually moved from the scene origin? (measured)
 * 2. At what distance would the world rebase its origin? (policy)
 *
 * This tracker answers both. It samples the controller's real position each
 * frame, accumulates the true travelled distance, and returns a horizontal
 * shift when the policy threshold is crossed. Applying the shift is the host's
 * decision: the tracker never mutates the scene behind the caller's back.
 *
 * The threshold is a declared engine policy, not a measurement. The measured
 * value is `maxDistanceMeters` / `travelledMeters` from real play.
 */

export interface PlanarPoint {
  x: number;
  z: number;
}

export interface OriginShift {
  /** Horizontal vector the host must subtract from world content. */
  x: number;
  z: number;
}

export interface OriginSampleResult {
  /** Horizontal distance from the current origin, metres. */
  distanceMeters: number;
  /** True when this sample crossed the rebase threshold. */
  rebase: boolean;
  /** Shift to apply when `rebase` is true. */
  shift: OriginShift | null;
  snapshot: FloatingOriginSnapshot;
}

export interface FloatingOriginSnapshot {
  sceneId: string;
  samples: number;
  /** Path length actually walked, metres. */
  travelledMeters: number;
  /** Largest distance from the current origin seen since the last rebase. */
  maxDistanceMeters: number;
  lastDistanceMeters: number;
  thresholdMeters: number;
  rebases: number;
  lastRebaseDistanceMeters: number;
  origin: PlanarPoint;
}

/** Declared engine policy: rebase once the traveller is 4 km from the origin. */
export const DEFAULT_ORIGIN_REBASE_THRESHOLD_M = 4096;

export class FloatingOriginTracker {
  private readonly sceneId: string;
  private readonly thresholdMeters: number;
  private originX = 0;
  private originZ = 0;
  private lastX: number | null = null;
  private lastZ: number | null = null;
  private samples = 0;
  private travelledMeters = 0;
  private maxDistanceMeters = 0;
  private lastDistanceMeters = 0;
  private rebases = 0;
  private lastRebaseDistanceMeters = 0;

  constructor(
    sceneId: string,
    thresholdMeters: number = DEFAULT_ORIGIN_REBASE_THRESHOLD_M,
    origin: PlanarPoint = { x: 0, z: 0 },
  ) {
    if (!Number.isFinite(thresholdMeters) || thresholdMeters <= 0) {
      throw new Error("rebase threshold must be a positive finite number of metres");
    }
    this.sceneId = sceneId;
    this.thresholdMeters = thresholdMeters;
    this.originX = origin.x;
    this.originZ = origin.z;
  }

  /** Sample the controller position once per frame. */
  sample(position: PlanarPoint): OriginSampleResult {
    if (!Number.isFinite(position.x) || !Number.isFinite(position.z)) {
      throw new Error("origin sample position must be finite");
    }

    this.samples += 1;
    if (this.lastX !== null && this.lastZ !== null) {
      this.travelledMeters += Math.hypot(position.x - this.lastX, position.z - this.lastZ);
    }
    this.lastX = position.x;
    this.lastZ = position.z;

    const dx = position.x - this.originX;
    const dz = position.z - this.originZ;
    const distanceMeters = Math.hypot(dx, dz);
    this.lastDistanceMeters = distanceMeters;
    if (distanceMeters > this.maxDistanceMeters) this.maxDistanceMeters = distanceMeters;

    if (distanceMeters >= this.thresholdMeters) {
      this.rebases += 1;
      this.lastRebaseDistanceMeters = distanceMeters;
      this.originX = position.x;
      this.originZ = position.z;
      this.maxDistanceMeters = 0;
      this.lastDistanceMeters = 0;
      // Shift the world content by the new origin; the traveller's own
      // coordinate then reads 0,0 in the rebased frame.
      const shift: OriginShift = { x: dx, z: dz };
      return { distanceMeters, rebase: true, shift, snapshot: this.snapshot() };
    }

    return { distanceMeters, rebase: false, shift: null, snapshot: this.snapshot() };
  }

  snapshot(): FloatingOriginSnapshot {
    return {
      sceneId: this.sceneId,
      samples: this.samples,
      travelledMeters: this.travelledMeters,
      maxDistanceMeters: this.maxDistanceMeters,
      lastDistanceMeters: this.lastDistanceMeters,
      thresholdMeters: this.thresholdMeters,
      rebases: this.rebases,
      lastRebaseDistanceMeters: this.lastRebaseDistanceMeters,
      origin: { x: this.originX, z: this.originZ },
    };
  }
}
