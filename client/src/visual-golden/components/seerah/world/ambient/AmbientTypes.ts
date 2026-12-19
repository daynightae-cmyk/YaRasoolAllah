/**
 * Shared contracts for the optional, anonymous environmental population.
 *
 * There are deliberately no historical-personality roles or asset mappings.
 * Every entity supports geography and daily activity; none represents the
 * Prophet ﷺ, a Prophet, a Companion, or another identified sacred figure.
 */
import type * as THREE from "three";
import type { WorldCollisionShape } from "../world-types";

export type AmbientPresetName = "market" | "camp" | "caravan" | "march" | "oasis" | "visitor" | "closing";
export type AmbientBehaviorState =
  | "idle" | "walk" | "gesture" | "work" | "rest"
  | "carry_walk" | "work_garden" | "sit_read" | "tend_animal" | "draw_water";
export type AmbientQualityTier = "low" | "medium" | "high";
export type AmbientEntityKind = "human" | "horse" | "camel" | "sheep" | "goat" | "bird";

/** Neutral environmental purposes only. Never turn these into named roles. */
export type AmbientRole =
  | "merchant"
  | "craftsman"
  | "traveler"
  | "porter"
  | "water_carrier"
  | "shepherd"
  | "caravan_worker"
  | "animal"
  // Anonymous contextual roles (owner directive 2026-12-16). Functional only.
  | "traveller"
  | "caravan_guide"
  | "camel_driver"
  | "herder"
  | "gardener"
  | "scribe"
  | "student"
  | "resident"
  | "camp_attendant"
  | "cook"
  | "gatekeeper"
  | "visitor"
  | "mosque_visitor"
  | "builder"
  | "weaver";

export interface AmbientEntityDefinition {
  /** Stable neutral id, for example ambient_merchant_001. */
  id: string;
  preset: AmbientPresetName;
  role: AmbientRole;
  kind: AmbientEntityKind;
  state: AmbientBehaviorState;
  position: [number, number];
  /** Approved route waypoints in XZ world metres. */
  waypoints: Array<[number, number]>;
  speed: number;
  scale: number;
  phase: number;
  /** Optional inspected production asset. No sacred-personality mapping. */
  asset?: {
    url: string;
    provenance: string;
    license: string;
    /** Explicit editorial check that the asset is anonymous/non-sacred. */
    anonymousReview: true;
  };
  /** Witness Eye: zone / landmark provenance + honest motion mode. */
  zoneId?: string;
  landmarkId?: string;
  motionMode?: "static" | "procedural-sway" | "procedural-rig" | "rigged-loop" | "rigged-fsm";
  surface?: "sand" | "gravel" | "rock" | "mud" | "stone" | "wood" | "soil";
  species?: string;
  /** Policy gate: human definitions must carry a passed religious review. */
  religiousReview?: "PASS" | "REQUIRED" | "REJECT";
  /** Set only when the entity is intended as a quiet background/edge presence. */
  backgroundOnly?: boolean;
}

export interface AmbientStats {
  humans: number;
  horses: number;
  camels: number;
  otherAnimals: number;
  activeEntities: number;
  visibleEntities: number;
  animatedEntities: number;
  drawCalls: number;
  triangles: number;
  fps: number | null;
  frameTimeMs: number | null;
  activeAnimationMixers: number;
  qualityTier: AmbientQualityTier;
  assetFailures: number;
  paused: boolean;
  reducedMotion: boolean;
  activePresets: AmbientPresetName[];
  developmentFallbacks: number;
  /** Witness Eye — honest population policy + distant gathering diagnostics. */
  policy?: string;
  distantGatheringSilhouettes?: number;
  distantGatheringId?: string | null;
  /** W2 (2026-12-19) — grand crowd field diagnostics (large-gathering scenes). */
  grandCrowdId?: string | null;
  grandCrowdHumans?: number;
  grandCrowdAnimals?: number;
  grandCrowdBanners?: number;
  grandCrowdChunks?: number;
}

export interface AmbientAssetResult {
  root: THREE.Group;
  /** Optional genuine clips supplied by a licensed GLB/glTF asset. */
  animations?: THREE.AnimationClip[];
  /** Development fallbacks must never be presented as production assets. */
  developmentFallback: boolean;
}

/** Isolated optional loader. Rejections are contained by the crowd manager. */
export interface AmbientAssetLoader {
  load(definition: AmbientEntityDefinition, signal: AbortSignal): Promise<AmbientAssetResult | null>;
}

export interface AmbientUpdateContext {
  deltaSeconds: number;
  elapsedSeconds: number;
  playerPosition: THREE.Vector3;
  playerVelocity: THREE.Vector3;
}

export interface AmbientNavigationOptions {
  width: number;
  depth: number;
  cellSize?: number;
  agentRadius?: number;
  groundHeightAt: (x: number, z: number) => number;
  collisionShapes: WorldCollisionShape[];
}

export interface AmbientCrowdManagerContract {
  initialize(signal?: AbortSignal): Promise<void>;
  spawnPresetCrowd(preset: AmbientPresetName): Promise<void>;
  update(deltaSeconds: number): void;
  setQuality(tier: AmbientQualityTier): void;
  getAmbientStats(): AmbientStats;
  pause(): void;
  resume(): void;
  dispose(): void;
}
