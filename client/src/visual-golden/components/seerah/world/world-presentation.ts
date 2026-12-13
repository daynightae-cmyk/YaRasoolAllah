/**
 * world-presentation — per-stage lighting and atmosphere overrides.
 *
 * A living world owns one authored scene config. A *presentation* lets a
 * curated journey stop open that same, already-governed scene at a different
 * hour, fog depth, palette and disclosure without cloning geometry or
 * creating a second engine.
 *
 * This module never invents history: it only overrides artwork values
 * (sky/fog/sun/ground), the optional opening hour, and the displayed name /
 * reconstruction disclosure of the owning scene.
 */

import * as THREE from "three";
import type { WorldEnvironmentConfig, WorldSceneConfig } from "./world-types";

export interface WorldPresentation {
  /** Displayed scene name (Arabic). Defaults to the owning scene's name. */
  nameAr?: string;
  /** Reconstruction disclosure shown with this stage. */
  disclosureAr?: string;
  skyColor?: string;
  fogColor?: string;
  fogNear?: number;
  fogFar?: number;
  sunColor?: string;
  sunIntensity?: number;
  /** Authored sun direction; also fixes the solar arc's amplitude. */
  sunPosition?: readonly [number, number, number];
  groundColor?: string;
  rockColor?: string;
  night?: boolean;
  /** ACES filmic exposure for this stage (1 = neutral). */
  exposure?: number;
  /** Opening clock/weather. Merged over the scene's own environment. */
  environment?: WorldEnvironmentConfig;
}

/**
 * Apply a presentation to a scene config without mutating the registry.
 * Returns the original object when no presentation is supplied so callers
 * keep referential stability.
 */
export function applyWorldPresentation(
  config: WorldSceneConfig,
  presentation?: WorldPresentation | null,
): WorldSceneConfig {
  if (!presentation) return config;

  return {
    ...config,
    nameAr: presentation.nameAr ?? config.nameAr,
    disclosureAr: presentation.disclosureAr ?? config.disclosureAr,
    skyColor: presentation.skyColor ?? config.skyColor,
    fogColor: presentation.fogColor ?? config.fogColor,
    fogNear: presentation.fogNear ?? config.fogNear,
    fogFar: presentation.fogFar ?? config.fogFar,
    sunColor: presentation.sunColor ?? config.sunColor,
    sunIntensity: presentation.sunIntensity ?? config.sunIntensity,
    sunPosition: presentation.sunPosition
      ? new THREE.Vector3(
          presentation.sunPosition[0],
          presentation.sunPosition[1],
          presentation.sunPosition[2],
        )
      : config.sunPosition,
    groundColor: presentation.groundColor ?? config.groundColor,
    rockColor: presentation.rockColor ?? config.rockColor,
    night: presentation.night ?? config.night,
    environment: {
      ...(config.environment ?? {}),
      ...(presentation.environment ?? {}),
    },
  };
}
