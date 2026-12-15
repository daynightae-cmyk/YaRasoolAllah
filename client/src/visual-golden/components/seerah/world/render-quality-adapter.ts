/**
 * Render-quality → Three.js adapter (P05).
 *
 * Maps the engine-neutral `RenderQualityProfile` onto the concrete Three.js
 * renderer fields (tone mapping, exposure, shadow map type). Keeping the
 * mapping here means the policy stays testable without a GPU and the renderer
 * layer only gains a thin, reversible integration point.
 *
 * It is intentionally not yet wired into `ThreeRuntime` at call sites: applying
 * tone mapping changes rendered pixels and must be reviewed against the Visual
 * Golden references first (P05 visual-review item, still OPEN).
 */
import * as THREE from "three";
import {
  exposureFromEV,
  renderQualityProfile,
  type RenderQualityProfile,
  type RenderQualityTier,
  type ShadowType,
  type ToneMappingOperator,
} from "@shared/seerah/render-quality";

const TONE_MAPPING: Record<ToneMappingOperator, THREE.ToneMapping> = {
  NoToneMapping: THREE.NoToneMapping,
  LinearToneMapping: THREE.LinearToneMapping,
  ReinhardToneMapping: THREE.ReinhardToneMapping,
  CineonToneMapping: THREE.CineonToneMapping,
  ACESFilmicToneMapping: THREE.ACESFilmicToneMapping,
  AgXToneMapping: THREE.AgXToneMapping,
  NeutralToneMapping: THREE.NeutralToneMapping,
};

const SHADOW_TYPE: Record<ShadowType, THREE.ShadowMapType> = {
  Basic: THREE.BasicShadowMap,
  PCF: THREE.PCFShadowMap,
  PCFSoft: THREE.PCFSoftShadowMap,
  VSM: THREE.VSMShadowMap,
};

export interface WorldRendererQualitySettings {
  toneMapping: THREE.ToneMapping;
  toneMappingExposure: number;
  shadowMapEnabled: boolean;
  shadowMapType: THREE.ShadowMapType;
}

/** Concrete renderer settings for a profile. Pure; no renderer instance needed. */
export function worldRendererQualitySettings(profile: RenderQualityProfile): WorldRendererQualitySettings {
  return {
    toneMapping: TONE_MAPPING[profile.toneMapping],
    toneMappingExposure: exposureFromEV(profile.exposureEV),
    shadowMapEnabled: profile.shadow.enabled,
    shadowMapType: SHADOW_TYPE[profile.shadow.type],
  };
}

/** The subset of the renderer this adapter needs. */
export interface QualityApplyTarget {
  toneMapping: THREE.ToneMapping;
  toneMappingExposure: number;
  shadowMap: { enabled: boolean; type: THREE.ShadowMapType };
}

/** Apply the resolved profile to a live renderer. Returns the settings applied. */
export function applyWorldQualityProfile(renderer: QualityApplyTarget, tier: RenderQualityTier): WorldRendererQualitySettings {
  const settings = worldRendererQualitySettings(renderQualityProfile(tier));
  renderer.toneMapping = settings.toneMapping;
  renderer.toneMappingExposure = settings.toneMappingExposure;
  renderer.shadowMap.enabled = settings.shadowMapEnabled;
  renderer.shadowMap.type = settings.shadowMapType;
  return settings;
}
