/**
 * living-prop-lod — W1 (2026-12-19) distance LOD policy for the
 * manifest-verified static GLB props of the living worlds.
 *
 * Every shipped living-world GLB is a single static mesh (0 animation clips,
 * 0 skins — frozen by the Living World Asset Contract), so LOD here is
 * visibility + shadow-tier LOD driven by camera distance, not mesh swapping.
 * The manifest's `lod: ["full", "mobile"]` tiers map onto the world graphics
 * profile: "full" = the high/balanced thresholds, "mobile" = the low tier.
 *
 * This module is deliberately dependency-free (types only) so the policy is
 * contract-testable without a GPU, a DOM or the Three.js engine
 * (scripts/world-assets.test.ts).
 */
import type { WorldProfileTier } from "./world-graphics-profile";

export interface LivingPropLodState {
  /** False beyond the far threshold: the instance is culled from rendering. */
  visible: boolean;
  /** False beyond the mid threshold: the instance stops casting shadows. */
  castShadow: boolean;
}

/** Distance thresholds in metres, per world graphics tier. */
export const LIVING_PROP_LOD_THRESHOLDS: Record<WorldProfileTier, { far: number; mid: number }> = {
  // Mobile / low tier: cull beyond 90 m, shadows only within 45 m.
  low: { far: 90, mid: 45 },
  balanced: { far: 110, mid: 60 },
  high: { far: 140, mid: 80 },
};

/** LOD is re-evaluated a few times per second, never per frame. */
export const LIVING_PROP_LOD_INTERVAL_SECONDS = 0.25;

/**
 * Resolve the LOD state for one prop at `distanceMeters` from the camera on
 * the given profile tier. Non-finite or non-positive distances (the camera is
 * inside or on top of the prop, or no camera is wired yet) stay fully visible
 * so LOD can never hide the world the player is standing in.
 */
export function resolveLivingPropLod(distanceMeters: number, tier: WorldProfileTier): LivingPropLodState {
  const { far, mid } = LIVING_PROP_LOD_THRESHOLDS[tier] ?? LIVING_PROP_LOD_THRESHOLDS.balanced;
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) {
    return { visible: true, castShadow: true };
  }
  if (distanceMeters > far) return { visible: false, castShadow: false };
  return { visible: true, castShadow: distanceMeters <= mid };
}
