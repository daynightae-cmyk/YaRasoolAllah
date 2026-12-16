/**
 * Witness Eye — population, realism and animation contracts for the Living Seerah World.
 *
 * Policy (owner directive 2026-12-16): `anonymous-contextual` presence.
 * Ordinary anonymous people may walk, work and trade; they may enter and leave
 * the mosque naturally. No named Companion / historical figure / Prophet ﷺ is
 * ever represented, no figure is prominent at the centre or front of a crowd,
 * and no shadow / light / halo / symbol may allude to any Prophet.
 */
import type { WorldGraphicsTier } from "../world-types";

export type PopulationTier = "desktop-high" | "balanced" | "mobile-low";

/** Honest motion vocabulary. Nothing static is ever labelled animated. */
export type MotionMode = "static" | "procedural-sway" | "procedural-rig" | "rigged-loop" | "rigged-fsm";

export type SurfaceKind = "sand" | "gravel" | "rock" | "mud" | "stone" | "wood" | "soil";

/** Functional, anonymous roles only. No names, lineages, titles or sacred roles. */
export type AnonymousRole =
  | "traveller"
  | "caravan_guide"
  | "camel_driver"
  | "porter"
  | "merchant"
  | "craftsman"
  | "water_carrier"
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

export type PopulationState =
  | "idle"
  | "walk"
  | "carry_walk"
  | "work"
  | "work_garden"
  | "gesture"
  | "sit_read"
  | "rest"
  | "tend_animal"
  | "draw_water";

export interface NpcClipMap {
  idle: string;
  walk: string;
  carry_walk?: string;
  work?: string;
  work_garden?: string;
  gesture?: string;
  sit_read?: string;
  rest?: string;
  tend_animal?: string;
  draw_water?: string;
}

export interface NpcArchetype {
  id: string;
  role: AnonymousRole;
  /** `procedural.human.figure` = code-generated articulated figure (not licensed character art). */
  assetId: string;
  rigId: string;
  motionMode: MotionMode;
  heightMeters: [number, number];
  clothingPalette: string[];
  allowedScenes: string[];
  clips: NpcClipMap;
  colliderRadius: number;
  religiousReview: "PASS";
  religiousReviewRef: string;
  noProminentIndividual: true;
  evidenceBasis: "design-proposal" | "internal-procedural-generation";
}

export interface ClipValidationReport {
  assetId: string;
  clipName: string;
  hasSkin: boolean;
  boneCount: number;
  tracks: number;
  durationSec: number;
  playsInViewer: boolean;
  playsInEngine: boolean;
  rootMotionHandling: "in-place" | "extracted" | "rejected";
  validatedAt: string;
  evidencePath: string;
  verdict: "PASS" | "FAIL" | "PENDING";
  notes?: string;
}

export interface AnimalSpecies {
  id: string;
  assetId: string;
  nameAr: string;
  motionMode: MotionMode;
  rigId: string | null;
  heightMeters: number;
  allowedScenes: string[];
  clusterRange: Record<PopulationTier, [number, number]>;
  behaviorStates: string[];
  terrain: { maxSlopeDeg: number; groundOffset: number };
  colliderRadius: number;
  evidenceBasis: "design-proposal" | "static-glb" | "procedural-rig" | "documented-source";
  /** True for the seven screened static GLBs (never get an AnimationMixer). */
  staticGlb: boolean;
  labelAr: string;
}

export interface ActivityZone {
  id: string;
  sceneId: string;
  landmarkId?: string;
  shape: "circle";
  center: [number, number];
  radius: number;
  roles: AnonymousRole[];
  activities: PopulationState[];
  maxAgents: number;
  tier: PopulationTier;
}

export interface RouteSpec {
  id: string;
  sceneId: string;
  waypoints: Array<[number, number]>;
  mode: "loop" | "pingpong";
  surface: SurfaceKind;
  allowedRoles: AnonymousRole[];
  allowedSpecies: string[];
  maxAgents: number;
  connectedLandmarks: string[];
}

export interface ExcludedZone {
  id: string;
  sceneId: string;
  reason: "sacred_quiet" | "worship" | "safety" | "preserve";
  center: [number, number];
  radius: number;
  landmarkId?: string;
}

export interface LandmarkCap {
  humans: [number, number];
  animals: [number, number];
  tierCaps: Record<PopulationTier, { humans: number; animals: number }>;
  roles: AnonymousRole[];
  species: string[];
  note: string;
}

export interface PopulationTierCaps {
  maxHumans: number;
  maxRiggedAnimals: number;
  maxStaticAnimals: number;
  maxTotalAgents: number;
  activeRadiusMeters: number;
}

export interface ScenePopulationProfile {
  sceneId: string;
  seed: number;
  policy: "anonymous-contextual";
  tiers: Record<PopulationTier, PopulationTierCaps>;
  presets: string[];
  activityZones: ActivityZone[];
  routes: RouteSpec[];
  excludedZones: ExcludedZone[];
  landmarkCaps: Record<string, LandmarkCap>;
  /** Closing scene: only quiet background/edge presence, never centre/front. */
  backgroundOnly?: boolean;
  /** Outer ring (metres from scene origin) used when backgroundOnly is true. */
  backgroundMinRadius?: number;
  distantGatheringId?: string;
  noProminentIndividual: true;
}

export interface DistantGatheringSpec {
  id: string;
  sceneId: string;
  kind: "distant-ranks" | "distant-camp" | "distant-pilgrims" | "distant-travellers";
  bearingDeg: number;
  distanceMeters: [number, number];
  countRange: Record<PopulationTier, [number, number]>;
  presentation: {
    layers: "billboard-ranks" | "instanced-silhouettes" | "tents+smoke";
    audioBedId: string;
    maxGain: number;
  };
  forbidden: ["combat", "blood", "weapons-display", "victory-flags", "prominent-individual"];
  labelAr: string;
}

export interface SceneRealismProfile {
  sceneId: string;
  soundscape: string[];
  lighting: string;
  shadows: string;
  fog: { color: string; densityNote: string };
  dust: { color: string; densityNote: string; windCoupling: number };
  wind: { directionDeg: number; strengthNote: string; gustPattern: string };
  naturalMotion: string[];
}

export function tierFromGraphics(tier: WorldGraphicsTier): PopulationTier {
  return tier === "high" ? "desktop-high" : tier === "low" ? "mobile-low" : "balanced";
}
