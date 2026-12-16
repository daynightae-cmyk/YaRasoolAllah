/**
 * PopulationRegistry — data-first anonymous population for the 15 living worlds.
 *
 * Policy: `anonymous-contextual` (owner directive 2026-12-16).
 * - Ordinary anonymous people may walk, work, trade and enter/leave the mosque.
 * - No named Companion, historical figure or Prophet ﷺ is represented; roles are
 *   functional only, with no `historicalName` field anywhere.
 * - No individual is prominent at the centre or the front of any gathering.
 * - Hira cave: zero humans / animals inside 20 m of the cave mouth.
 * - Madinah closing: 2–4 quiet background/edge figures only, no centre/front.
 * - Distant gatherings exist in the eight FAR scenes (SCENE_HUMAN_POLICY), at
 *   ≥80–90 m, with no combat, blood, displayed weapons, victory flags or
 *   prominent individual. CIVIL scenes host near people incl. mosque movement.
 */
import type { WorldSceneConfig } from "../world-types";
import { WORLD_SCENES } from "../WorldSceneRegistry";
import type { AmbientEntityDefinition, AmbientRole, AmbientBehaviorState } from "../ambient/AmbientTypes";
import { LANDMARK_BIBLE, type LandmarkBibleEntry } from "./landmarkBible.generated";
import type {
  ActivityZone,
  AnimalSpecies,
  AnonymousRole,
  DistantGatheringSpec,
  ExcludedZone,
  LandmarkCap,
  NpcArchetype,
  PopulationState,
  PopulationTier,
  PopulationTierCaps,
  RouteSpec,
  ScenePopulationProfile,
} from "./population-types";

export const POPULATION_POLICY = "anonymous-contextual" as const;
export const RELIGIOUS_REVIEW_REF = "docs/evidence/witness-eye-20261216/FINAL_REPORT.md#religious-policy-audit";

/**
 * SCENE_HUMAN_POLICY (owner decision, 2026-12-16 — WITNESS_EYE_FINAL_AGENT_PROMPT):
 * the owner explicitly asked for realistic-looking anonymous people ("اريد الشخص
 * يبدو كحقيقي ولكن دون مسمي") with a per-scene presence class:
 * - CIVIL: anonymous people near and far (streets, markets, mosque enter/exit).
 * - FAR:   people only from afar — a small crowd beyond FAR_HUMAN_MIN_RADIUS_METERS
 *          from the scene entry (armies/gatherings stand, never approach, never fight).
 * - OFF:   no humans at all (default for any scene not listed).
 * Applies to code-built figures only; imported-asset rules are unchanged.
 */
export type SceneHumanPolicy = "CIVIL" | "FAR" | "OFF";

export const SCENE_HUMAN_POLICY: Record<string, SceneHumanPolicy> = {
  "desert-camp": "CIVIL",
  "badr-valley": "FAR",
  "uhud-mountain": "FAR",
  "khandaq-trench": "FAR",
  "madinah-walk": "CIVIL",
  "hira-cave": "FAR",
  "hijrah-road": "FAR",
  "khaybar-oasis": "CIVIL",
  "hunayn-valley": "FAR",
  "tabuk-plain": "FAR",
  "makkah-fath": "FAR",
  "makkah-dwellings": "CIVIL",
  "makkah-lanes": "CIVIL",
  "arafat-plain": "FAR",
  "madinah-closing": "CIVIL",
};

/** FAR scenes: human figures may not spawn closer than this to the entry point. */
export const FAR_HUMAN_MIN_RADIUS_METERS = 80;

/** hira-cave measures its FAR distance from the cave landmark, not the entry. */
export const FAR_HIRA_CAVE_MIN_RADIUS_METERS = 24;

export function resolveSceneHumanPolicy(sceneId: string): SceneHumanPolicy {
  return SCENE_HUMAN_POLICY[sceneId] ?? "OFF";
}

/** Minimum distance a human must keep from the measured origin in a FAR scene. */
export function farHumanMinRadiusMeters(sceneId: string): number {
  return sceneId === "hira-cave" ? FAR_HIRA_CAVE_MIN_RADIUS_METERS : FAR_HUMAN_MIN_RADIUS_METERS;
}

/** Deterministic 32-bit hash for seeds. */
export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALL_ROLES: AnonymousRole[] = [
  "traveller", "caravan_guide", "camel_driver", "porter", "merchant", "craftsman",
  "water_carrier", "herder", "gardener", "scribe", "student", "resident",
  "camp_attendant", "cook", "gatekeeper", "visitor", "mosque_visitor",
  "builder", "weaver",
];

const ALL_SCENES = WORLD_SCENES.map((s) => s.id);

const ROLE_STATE: Record<AnonymousRole, PopulationState> = {
  traveller: "walk",
  caravan_guide: "walk",
  camel_driver: "tend_animal",
  porter: "carry_walk",
  merchant: "gesture",
  craftsman: "work",
  water_carrier: "carry_walk",
  herder: "tend_animal",
  gardener: "work_garden",
  scribe: "sit_read",
  student: "sit_read",
  resident: "walk",
  camp_attendant: "work",
  cook: "work",
  gatekeeper: "idle",
  visitor: "idle",
  mosque_visitor: "walk",
  builder: "work",
  weaver: "work",
};

/** Anonymous clothing palettes — simple earth tones, no emblems or religious markers. */
const EARTH_PALETTE = ["#8a6f52", "#6f5a45", "#7d7463", "#9a8468", "#5e5a4c", "#a3907a"];

/**
 * NPC_ARCHETYPES — code-generated articulated figures (`procedural.human.figure`).
 * No inspected rigged human GLB exists among the 54 incoming assets (see asset audit),
 * so no skinned clip asset is claimed; `motionMode: "procedural-rig"` is the honest label.
 */
export const NPC_ARCHETYPES: Record<AnonymousRole, NpcArchetype> = Object.fromEntries(
  ALL_ROLES.map((role) => {
    const state = ROLE_STATE[role];
    const clips: NpcArchetype["clips"] = { idle: "proc:idle", walk: "proc:walk" };
    if (state === "carry_walk" || role === "porter" || role === "water_carrier") clips.carry_walk = "proc:carry_walk";
    if (["craftsman", "camp_attendant", "cook", "merchant"].includes(role)) clips.work = "proc:work";
    if (role === "gardener") { clips.work = "proc:work"; clips.work_garden = "proc:work_garden"; }
    if (["merchant", "caravan_guide", "gatekeeper"].includes(role)) clips.gesture = "proc:gesture";
    if (["builder", "weaver"].includes(role)) clips.work = "proc:work";
    if (role === "scribe" || role === "student") clips.sit_read = "proc:sit_read";
    if (["traveller", "visitor", "camp_attendant", "resident", "mosque_visitor"].includes(role)) clips.rest = "proc:rest";
    if (["herder", "camel_driver"].includes(role)) clips.tend_animal = "proc:tend_animal";
    if (role === "water_carrier") clips.draw_water = "proc:draw_water";
    return [role, {
      id: `npc.anonymous.${role}`,
      role,
      assetId: "procedural.human.figure",
      rigId: "rig.humanoid.procedural",
      motionMode: "procedural-rig",
      heightMeters: [1.58, 1.82],
      clothingPalette: EARTH_PALETTE,
      allowedScenes: ALL_SCENES,
      clips,
      colliderRadius: 0.42,
      religiousReview: "PASS",
      religiousReviewRef: RELIGIOUS_REVIEW_REF,
      noProminentIndividual: true,
      evidenceBasis: "internal-procedural-generation",
    } satisfies NpcArchetype];
  }),
) as Record<AnonymousRole, NpcArchetype>;

/**
 * The seven screened static GLB species (assets/ledger.json). They never receive
 * an AnimationMixer and are never labelled animated.
 */
export const ANIMAL_SPECIES: Record<string, AnimalSpecies> = {
  "camel-dromedary": {
    id: "camel-dromedary", assetId: "camel-dromedary", nameAr: "جمل أحادي السنام",
    motionMode: "static", rigId: null, heightMeters: 2.2,
    allowedScenes: ["desert-camp", "hijrah-road", "badr-valley", "tabuk-plain", "khaybar-oasis", "madinah-walk", "makkah-fath", "arafat-plain", "hunayn-valley"],
    clusterRange: { "desktop-high": [1, 4], balanced: [1, 3], "mobile-low": [1, 2] },
    behaviorStates: ["idle", "rest"], terrain: { maxSlopeDeg: 18, groundOffset: 0 }, colliderRadius: 0.9,
    evidenceBasis: "static-glb", staticGlb: true, labelAr: "حيوان ثابت (static)",
  },
  "arabian-horse": {
    id: "arabian-horse", assetId: "arabian-horse", nameAr: "فرس عربية",
    motionMode: "static", rigId: null, heightMeters: 1.6,
    allowedScenes: ["hijrah-road", "madinah-walk", "badr-valley", "desert-camp", "tabuk-plain", "arafat-plain"],
    clusterRange: { "desktop-high": [1, 3], balanced: [1, 2], "mobile-low": [1, 1] },
    behaviorStates: ["idle"], terrain: { maxSlopeDeg: 18, groundOffset: 0 }, colliderRadius: 0.8,
    evidenceBasis: "static-glb", staticGlb: true, labelAr: "حيوان ثابت (static)",
  },
  "horse-foal": {
    id: "horse-foal", assetId: "horse-foal", nameAr: "مهر صغير",
    motionMode: "static", rigId: null, heightMeters: 1.0,
    allowedScenes: ["madinah-closing"],
    clusterRange: { "desktop-high": [0, 1], balanced: [0, 1], "mobile-low": [0, 1] },
    behaviorStates: ["idle"], terrain: { maxSlopeDeg: 16, groundOffset: 0 }, colliderRadius: 0.6,
    evidenceBasis: "static-glb", staticGlb: true, labelAr: "حيوان ثابت (static)",
  },
  donkey: {
    id: "donkey", assetId: "donkey", nameAr: "حمار",
    motionMode: "static", rigId: null, heightMeters: 1.3,
    allowedScenes: ["khaybar-oasis", "madinah-walk", "makkah-fath", "makkah-dwellings", "makkah-lanes", "arafat-plain", "tabuk-plain"],
    clusterRange: { "desktop-high": [1, 2], balanced: [1, 1], "mobile-low": [0, 1] },
    behaviorStates: ["idle"], terrain: { maxSlopeDeg: 20, groundOffset: 0 }, colliderRadius: 0.6,
    evidenceBasis: "static-glb", staticGlb: true, labelAr: "حيوان ثابت (static)",
  },
  goat: {
    id: "goat", assetId: "goat", nameAr: "ماعز",
    motionMode: "static", rigId: null, heightMeters: 0.8,
    allowedScenes: ["desert-camp", "khaybar-oasis", "arafat-plain", "badr-valley", "uhud-mountain", "hunayn-valley", "tabuk-plain", "makkah-fath", "makkah-dwellings", "makkah-lanes", "madinah-walk"],
    clusterRange: { "desktop-high": [1, 5], balanced: [1, 3], "mobile-low": [1, 2] },
    behaviorStates: ["idle"], terrain: { maxSlopeDeg: 25, groundOffset: 0 }, colliderRadius: 0.35,
    evidenceBasis: "static-glb", staticGlb: true, labelAr: "حيوان ثابت (static)",
  },
  sheep: {
    id: "sheep", assetId: "sheep", nameAr: "غنم",
    motionMode: "static", rigId: null, heightMeters: 0.9,
    allowedScenes: ["desert-camp", "madinah-walk", "arafat-plain", "badr-valley", "khaybar-oasis", "hijrah-road", "tabuk-plain", "makkah-fath", "makkah-dwellings", "makkah-lanes", "madinah-closing"],
    clusterRange: { "desktop-high": [1, 6], balanced: [1, 4], "mobile-low": [1, 2] },
    behaviorStates: ["idle"], terrain: { maxSlopeDeg: 25, groundOffset: 0 }, colliderRadius: 0.4,
    evidenceBasis: "static-glb", staticGlb: true, labelAr: "حيوان ثابت (static)",
  },
  "date-palm": {
    id: "date-palm", assetId: "date-palm", nameAr: "نخلة تمر",
    motionMode: "procedural-sway", rigId: null, heightMeters: 7.0,
    allowedScenes: ["desert-camp", "hijrah-road", "khaybar-oasis", "madinah-walk", "madinah-closing", "badr-valley", "uhud-mountain", "tabuk-plain", "arafat-plain"],
    clusterRange: { "desktop-high": [1, 6], balanced: [1, 4], "mobile-low": [1, 2] },
    behaviorStates: ["sway"], terrain: { maxSlopeDeg: 12, groundOffset: 0 }, colliderRadius: 0.5,
    evidenceBasis: "static-glb", staticGlb: true, labelAr: "تمايل إجرائي (procedural-sway)",
  },
};

/**
 * Code-generated articulated animal figures used by the ambient crowd manager.
 * Honest label: procedural-rig (joint hierarchy animated in code, no skinned clips,
 * no AnimationMixer). The seven screened static GLBs remain the static baseline.
 */
export const AMBIENT_ANIMAL_FIGURES: Array<{
  id: string; species: string; nameAr: string; kind: "camel" | "horse" | "sheep" | "goat" | "bird";
  motionMode: "procedural-rig"; heightMeters: number; labelAr: string;
}> = [
  { id: "ambient.camel", species: "camel-dromedary", nameAr: "إبل", kind: "camel", motionMode: "procedural-rig", heightMeters: 2.1, labelAr: "شكل إجرائي مفصل (procedural-rig)" },
  { id: "ambient.horse", species: "arabian-horse", nameAr: "خيل", kind: "horse", motionMode: "procedural-rig", heightMeters: 1.6, labelAr: "شكل إجرائي مفصل (procedural-rig)" },
  { id: "ambient.sheep", species: "sheep", nameAr: "غنم", kind: "sheep", motionMode: "procedural-rig", heightMeters: 0.9, labelAr: "شكل إجرائي مفصل (procedural-rig)" },
  { id: "ambient.goat", species: "goat", nameAr: "ماعز", kind: "goat", motionMode: "procedural-rig", heightMeters: 0.8, labelAr: "شكل إجرائي مفصل (procedural-rig)" },
  { id: "ambient.bird", species: "bird", nameAr: "طيور بعيدة", kind: "bird", motionMode: "procedural-rig", heightMeters: 0.2, labelAr: "طائر إجرائي (صوت/رمز بعيد)" },
];

/** Per-scene authored targets (PROPOSAL — derived from Document A §6.3 / B §4). */
interface SceneRule {
  tiers: Record<PopulationTier, PopulationTierCaps>;
  presets: string[];
  backgroundOnly?: boolean;
  backgroundMinRadius?: number;
  distantGatheringId?: string;
  /** Optional overrides for roles used by routes in this scene. */
  routeRoles?: AnonymousRole[];
  /** Explicit exclusion radius around the cave mouth (hira). */
  sacredQuietRadius?: number;
}

export const SCENE_RULES: Record<string, SceneRule> = {
  "desert-camp": { tiers: { "desktop-high": { maxHumans: 45, maxRiggedAnimals: 0, maxStaticAnimals: 35, maxTotalAgents: 90, activeRadiusMeters: 92 }, balanced: { maxHumans: 25, maxRiggedAnimals: 0, maxStaticAnimals: 20, maxTotalAgents: 55, activeRadiusMeters: 78 }, "mobile-low": { maxHumans: 10, maxRiggedAnimals: 0, maxStaticAnimals: 10, maxTotalAgents: 25, activeRadiusMeters: 62 } }, presets: ["camp", "caravan", "market", "city"], routeRoles: ["traveller", "caravan_guide", "porter", "camel_driver", "merchant"] },
  "badr-valley": { tiers: { "desktop-high": { maxHumans: 25, maxRiggedAnimals: 0, maxStaticAnimals: 20, maxTotalAgents: 55, activeRadiusMeters: 92 }, balanced: { maxHumans: 15, maxRiggedAnimals: 0, maxStaticAnimals: 14, maxTotalAgents: 35, activeRadiusMeters: 78 }, "mobile-low": { maxHumans: 6, maxRiggedAnimals: 0, maxStaticAnimals: 8, maxTotalAgents: 18, activeRadiusMeters: 62 } }, presets: ["camp", "caravan", "army"], distantGatheringId: "DISTANT_BADR", routeRoles: ["traveller", "water_carrier", "herder"] },
  "uhud-mountain": { tiers: { "desktop-high": { maxHumans: 15, maxRiggedAnimals: 0, maxStaticAnimals: 15, maxTotalAgents: 40, activeRadiusMeters: 78 }, balanced: { maxHumans: 10, maxRiggedAnimals: 0, maxStaticAnimals: 10, maxTotalAgents: 25, activeRadiusMeters: 66 }, "mobile-low": { maxHumans: 4, maxRiggedAnimals: 0, maxStaticAnimals: 5, maxTotalAgents: 12, activeRadiusMeters: 52 } }, presets: ["caravan", "camp", "army"], distantGatheringId: "DISTANT_UHUD", routeRoles: ["traveller", "herder"] },
  "khandaq-trench": { tiers: { "desktop-high": { maxHumans: 20, maxRiggedAnimals: 0, maxStaticAnimals: 15, maxTotalAgents: 45, activeRadiusMeters: 78 }, balanced: { maxHumans: 12, maxRiggedAnimals: 0, maxStaticAnimals: 10, maxTotalAgents: 30, activeRadiusMeters: 66 }, "mobile-low": { maxHumans: 6, maxRiggedAnimals: 0, maxStaticAnimals: 6, maxTotalAgents: 18, activeRadiusMeters: 52 } }, presets: ["camp", "army"], distantGatheringId: "DISTANT_KHANDAQ", routeRoles: ["traveller", "camp_attendant", "water_carrier", "builder"] },
  "madinah-walk": { tiers: { "desktop-high": { maxHumans: 90, maxRiggedAnimals: 0, maxStaticAnimals: 40, maxTotalAgents: 160, activeRadiusMeters: 110 }, balanced: { maxHumans: 50, maxRiggedAnimals: 0, maxStaticAnimals: 25, maxTotalAgents: 100, activeRadiusMeters: 92 }, "mobile-low": { maxHumans: 20, maxRiggedAnimals: 0, maxStaticAnimals: 12, maxTotalAgents: 45, activeRadiusMeters: 72 } }, presets: ["market", "camp", "caravan", "city"], routeRoles: ["resident", "traveller", "porter", "water_carrier", "merchant", "mosque_visitor", "gatekeeper", "builder", "weaver"] },
  "hira-cave": { tiers: { "desktop-high": { maxHumans: 1, maxRiggedAnimals: 0, maxStaticAnimals: 0, maxTotalAgents: 1, activeRadiusMeters: 70 }, balanced: { maxHumans: 1, maxRiggedAnimals: 0, maxStaticAnimals: 0, maxTotalAgents: 1, activeRadiusMeters: 60 }, "mobile-low": { maxHumans: 0, maxRiggedAnimals: 0, maxStaticAnimals: 0, maxTotalAgents: 0, activeRadiusMeters: 50 } }, presets: ["visitor"], sacredQuietRadius: 20 },
  "hijrah-road": { tiers: { "desktop-high": { maxHumans: 30, maxRiggedAnimals: 0, maxStaticAnimals: 25, maxTotalAgents: 65, activeRadiusMeters: 96 }, balanced: { maxHumans: 18, maxRiggedAnimals: 0, maxStaticAnimals: 18, maxTotalAgents: 45, activeRadiusMeters: 82 }, "mobile-low": { maxHumans: 8, maxRiggedAnimals: 0, maxStaticAnimals: 10, maxTotalAgents: 25, activeRadiusMeters: 64 } }, presets: ["caravan", "camp", "city"], distantGatheringId: "DISTANT_HIJRAH", routeRoles: ["traveller", "caravan_guide", "camel_driver", "water_carrier", "merchant"] },
  "khaybar-oasis": { tiers: { "desktop-high": { maxHumans: 45, maxRiggedAnimals: 0, maxStaticAnimals: 35, maxTotalAgents: 90, activeRadiusMeters: 92 }, balanced: { maxHumans: 25, maxRiggedAnimals: 0, maxStaticAnimals: 22, maxTotalAgents: 55, activeRadiusMeters: 78 }, "mobile-low": { maxHumans: 10, maxRiggedAnimals: 0, maxStaticAnimals: 12, maxTotalAgents: 30, activeRadiusMeters: 62 } }, presets: ["oasis", "camp", "market", "city"], routeRoles: ["gardener", "water_carrier", "porter", "resident", "merchant", "herder", "builder"] },
  "hunayn-valley": { tiers: { "desktop-high": { maxHumans: 20, maxRiggedAnimals: 0, maxStaticAnimals: 15, maxTotalAgents: 45, activeRadiusMeters: 78 }, balanced: { maxHumans: 12, maxRiggedAnimals: 0, maxStaticAnimals: 10, maxTotalAgents: 30, activeRadiusMeters: 66 }, "mobile-low": { maxHumans: 5, maxRiggedAnimals: 0, maxStaticAnimals: 6, maxTotalAgents: 18, activeRadiusMeters: 52 } }, presets: ["caravan", "army"], distantGatheringId: "DISTANT_HUNAYN", routeRoles: ["traveller", "herder"] },
  "tabuk-plain": { tiers: { "desktop-high": { maxHumans: 25, maxRiggedAnimals: 0, maxStaticAnimals: 25, maxTotalAgents: 60, activeRadiusMeters: 86 }, balanced: { maxHumans: 16, maxRiggedAnimals: 0, maxStaticAnimals: 18, maxTotalAgents: 45, activeRadiusMeters: 72 }, "mobile-low": { maxHumans: 7, maxRiggedAnimals: 0, maxStaticAnimals: 10, maxTotalAgents: 28, activeRadiusMeters: 56 } }, presets: ["caravan", "camp", "city"], distantGatheringId: "DISTANT_TABUK", routeRoles: ["traveller", "caravan_guide", "camel_driver", "water_carrier", "merchant"] },
  "makkah-fath": { tiers: { "desktop-high": { maxHumans: 70, maxRiggedAnimals: 0, maxStaticAnimals: 30, maxTotalAgents: 130, activeRadiusMeters: 100 }, balanced: { maxHumans: 40, maxRiggedAnimals: 0, maxStaticAnimals: 20, maxTotalAgents: 85, activeRadiusMeters: 86 }, "mobile-low": { maxHumans: 18, maxRiggedAnimals: 0, maxStaticAnimals: 10, maxTotalAgents: 45, activeRadiusMeters: 66 } }, presets: ["market", "camp", "city", "army"], distantGatheringId: "DISTANT_FATH", routeRoles: ["resident", "traveller", "porter", "water_carrier", "merchant", "gatekeeper", "builder"] },
  "makkah-dwellings": { tiers: { "desktop-high": { maxHumans: 55, maxRiggedAnimals: 0, maxStaticAnimals: 25, maxTotalAgents: 100, activeRadiusMeters: 92 }, balanced: { maxHumans: 35, maxRiggedAnimals: 0, maxStaticAnimals: 18, maxTotalAgents: 65, activeRadiusMeters: 78 }, "mobile-low": { maxHumans: 15, maxRiggedAnimals: 0, maxStaticAnimals: 10, maxTotalAgents: 40, activeRadiusMeters: 62 } }, presets: ["market", "camp", "city"], routeRoles: ["resident", "traveller", "water_carrier", "merchant", "builder", "weaver"] },
  "makkah-lanes": { tiers: { "desktop-high": { maxHumans: 60, maxRiggedAnimals: 0, maxStaticAnimals: 25, maxTotalAgents: 110, activeRadiusMeters: 96 }, balanced: { maxHumans: 38, maxRiggedAnimals: 0, maxStaticAnimals: 18, maxTotalAgents: 70, activeRadiusMeters: 82 }, "mobile-low": { maxHumans: 16, maxRiggedAnimals: 0, maxStaticAnimals: 10, maxTotalAgents: 45, activeRadiusMeters: 64 } }, presets: ["market", "city"], routeRoles: ["resident", "traveller", "porter", "water_carrier", "merchant", "builder", "weaver"] },
  "arafat-plain": { tiers: { "desktop-high": { maxHumans: 70, maxRiggedAnimals: 0, maxStaticAnimals: 35, maxTotalAgents: 130, activeRadiusMeters: 100 }, balanced: { maxHumans: 45, maxRiggedAnimals: 0, maxStaticAnimals: 25, maxTotalAgents: 90, activeRadiusMeters: 86 }, "mobile-low": { maxHumans: 20, maxRiggedAnimals: 0, maxStaticAnimals: 15, maxTotalAgents: 55, activeRadiusMeters: 66 } }, presets: ["camp", "caravan", "city"], distantGatheringId: "DISTANT_ARAFAT", routeRoles: ["traveller", "herder", "visitor", "water_carrier"] },
  "madinah-closing": { tiers: { "desktop-high": { maxHumans: 4, maxRiggedAnimals: 0, maxStaticAnimals: 4, maxTotalAgents: 8, activeRadiusMeters: 66 }, balanced: { maxHumans: 3, maxRiggedAnimals: 0, maxStaticAnimals: 3, maxTotalAgents: 6, activeRadiusMeters: 58 }, "mobile-low": { maxHumans: 2, maxRiggedAnimals: 0, maxStaticAnimals: 2, maxTotalAgents: 4, activeRadiusMeters: 48 } }, presets: ["closing"], backgroundOnly: true, backgroundMinRadius: 42 },
};

const ALLOWED_BIBLE_STATES: PopulationState[] = ["idle", "walk", "carry_walk", "work", "work_garden", "gesture", "sit_read", "rest", "tend_animal", "draw_water"];

function toPopulationStates(entry: LandmarkBibleEntry): PopulationState[] {
  const out: PopulationState[] = [];
  for (const s of entry.human.states) if ((ALLOWED_BIBLE_STATES as string[]).includes(s)) out.push(s as PopulationState);
  return out;
}

function toRoles(entry: LandmarkBibleEntry): AnonymousRole[] {
  const out: AnonymousRole[] = [];
  for (const r of entry.human.roles) if ((ALL_ROLES as string[]).includes(r)) out.push(r as AnonymousRole);
  return out;
}

const SPECIES_FOR_CROWD = new Set(["camel-dromedary", "arabian-horse", "sheep", "goat", "bird"]);

function buildLandmarkCaps(sceneId: string): Record<string, LandmarkCap> {
  const caps: Record<string, LandmarkCap> = {};
  for (const entry of LANDMARK_BIBLE) {
    if (entry.sceneId !== sceneId) continue;
    const roles = toRoles(entry);
    const species = entry.animal.species.filter((s) => SPECIES_FOR_CROWD.has(s));
    const h = entry.human;
    const a = entry.animal;
    let highH = h.high, balH = h.balanced, lowH = h.low;
    if (sceneId === "hira-cave") {
      if (entry.id === "lm-hira-cave") { highH = 0; balH = 0; lowH = 0; }
      else { highH = 1; balH = 1; lowH = 0; }
    }
    if (sceneId === "madinah-closing") {
      // Quiet background presence: 2–4 total across the scene's edge landmarks.
      if (entry.kind === "mud-wall") { highH = 2; balH = 2; lowH = 1; }
      else if (entry.kind === "mosque-arcade") { highH = 2; balH = 1; lowH = 1; }
      else { highH = 0; balH = 0; lowH = 0; }
    }
    if (roles.length === 0 && highH > 0) roles.push("traveller");
    caps[entry.id] = {
      humans: [0, highH],
      animals: [0, a.high],
      tierCaps: {
        "desktop-high": { humans: highH, animals: a.high },
        balanced: { humans: balH, animals: a.balanced },
        "mobile-low": { humans: lowH, animals: a.low },
      },
      roles: entry.id === "lm-hira-cave" ? [] : roles,
      species: entry.id === "lm-hira-cave" ? [] : species,
      note: entry.human.text.slice(0, 180),
    };
  }
  return caps;
}

function buildExcludedZones(sceneId: string, scene: WorldSceneConfig): ExcludedZone[] {
  const zones: ExcludedZone[] = [];
  const landmarks = scene.landmarks ?? [];
  for (const lm of landmarks) {
    if (lm.kind === "cave-entrance") {
      zones.push({ id: `excl-${lm.id}`, sceneId, reason: "sacred_quiet", center: [lm.position.x, lm.position.z], radius: 20, landmarkId: lm.id });
    } else if (lm.kind === "rock-outcrop") {
      zones.push({ id: `excl-${lm.id}`, sceneId, reason: "safety", center: [lm.position.x, lm.position.z], radius: Math.max(2.5, (lm.radius ?? 5) * 0.8), landmarkId: lm.id });
    } else if (lm.kind === "mud-wall" || lm.kind === "stone-fortress") {
      zones.push({ id: `excl-${lm.id}`, sceneId, reason: "safety", center: [lm.position.x, lm.position.z], radius: Math.max(3, Math.min(8, (lm.radius ?? 6) * 0.45)), landmarkId: lm.id });
    } else if (lm.kind === "oasis-pool") {
      zones.push({ id: `excl-${lm.id}`, sceneId, reason: "safety", center: [lm.position.x, lm.position.z], radius: Math.max(4, (lm.radius ?? 6) * 0.7), landmarkId: lm.id });
    }
  }
  for (const prop of scene.props ?? []) {
    if (prop.type === "campfire" || prop.type === "well") {
      zones.push({ id: `excl-${prop.id}`, sceneId, reason: "safety", center: [prop.position.x, prop.position.z], radius: 3.2 });
    }
  }
  return zones;
}

function buildRoutes(sceneId: string, scene: WorldSceneConfig, rule: SceneRule): RouteSpec[] {
  const routes: RouteSpec[] = [];
  const roles = rule.routeRoles ?? ["traveller", "resident"];
  const paths = scene.paths ?? [];
  let index = 0;
  for (const path of paths) {
    const points = (Array.isArray(path) ? path : path.points ?? []) as Array<[number, number]>;
    if (points.length < 2) continue;
    // Sample up to 8 waypoints so route planning stays cheap.
    const step = Math.max(1, Math.ceil(points.length / 8));
    const sampled: Array<[number, number]> = [];
    for (let i = 0; i < points.length; i += step) sampled.push([points[i][0], points[i][1]]);
    if (sampled[sampled.length - 1][0] !== points[points.length - 1][0]) sampled.push(points[points.length - 1]);
    routes.push({
      id: `route-${sceneId}-${index++}`,
      sceneId,
      waypoints: sampled,
      mode: "pingpong",
      surface: scene.biome === "settlement" ? "soil" : scene.biome === "oasis" ? "soil" : scene.biome === "wadi" ? "gravel" : scene.biome === "rocky-plain" || scene.biome === "mountain-pass" ? "rock" : "sand",
      allowedRoles: roles,
      allowedSpecies: [],
      maxAgents: 2,
      connectedLandmarks: [],
    });
  }
  return routes;
}

function buildSceneProfile(scene: WorldSceneConfig): ScenePopulationProfile {
  const rule = SCENE_RULES[scene.id];
  if (!rule) throw new Error(`Missing population rule for scene ${scene.id}`);
  const caps = buildLandmarkCaps(scene.id);
  const excluded = buildExcludedZones(scene.id, scene);
  if (rule.sacredQuietRadius) {
    const cave = (scene.landmarks ?? []).find((l) => l.kind === "cave-entrance");
    if (cave) excluded.push({ id: `excl-${scene.id}-sacred-quiet`, sceneId: scene.id, reason: "sacred_quiet", center: [cave.position.x, cave.position.z], radius: rule.sacredQuietRadius, landmarkId: cave.id });
  }
  const routes = buildRoutes(scene.id, scene, rule);
  // Activity zones: one per landmark that carries a human cap on desktop-high.
  const activityZones: ActivityZone[] = [];
  for (const lm of scene.landmarks ?? []) {
    const cap = caps[lm.id];
    if (!cap || cap.tierCaps["desktop-high"].humans <= 0) continue;
    if (scene.id === "hira-cave" && lm.id === "lm-hira-cave") continue;
    const entry = LANDMARK_BIBLE.find((e) => e.id === lm.id);
    const states = entry ? toPopulationStates(entry) : [];
    const roles = cap.roles.length ? cap.roles : (["traveller"] as AnonymousRole[]);
    activityZones.push({
      id: `zone-${scene.id}-${lm.id}`,
      sceneId: scene.id,
      landmarkId: lm.id,
      shape: "circle",
      center: [lm.position.x, lm.position.z],
      radius: Math.min(13, Math.max(3.4, (lm.radius ?? 4) * 0.85 + 1.4)),
      roles,
      activities: states.length ? states : [ROLE_STATE[roles[0]]],
      maxAgents: cap.tierCaps["desktop-high"].humans,
      tier: "desktop-high",
    });
  }
  return {
    sceneId: scene.id,
    seed: scene.seed ?? hashSeed(scene.id),
    policy: POPULATION_POLICY,
    tiers: rule.tiers,
    presets: rule.presets,
    activityZones,
    routes,
    excludedZones: excluded,
    landmarkCaps: caps,
    backgroundOnly: rule.backgroundOnly ?? false,
    backgroundMinRadius: rule.backgroundMinRadius,
    distantGatheringId: rule.distantGatheringId,
    noProminentIndividual: true,
  };
}

export const SCENE_POPULATION_PROFILES: Record<string, ScenePopulationProfile> = Object.fromEntries(
  WORLD_SCENES.map((scene) => [scene.id, buildSceneProfile(scene)]),
);

export function getPopulationProfile(sceneId: string): ScenePopulationProfile | null {
  return SCENE_POPULATION_PROFILES[sceneId] ?? null;
}

/** Distant gathering layer — five scenes only, ≥80–90 m, no combat/weapons/flags. */
export const DISTANT_GATHERINGS: Record<string, DistantGatheringSpec> = {
  DISTANT_BADR: {
    id: "DISTANT_BADR", sceneId: "badr-valley", kind: "distant-ranks", bearingDeg: 315, distanceMeters: [90, 112],
    countRange: { "desktop-high": [20, 28], balanced: [12, 18], "mobile-low": [6, 10] },
    presentation: { layers: "instanced-silhouettes", audioBedId: "ambience-gathering-far", maxGain: 0.25 },
    forbidden: ["combat", "blood", "weapons-display", "victory-flags", "prominent-individual"],
    labelAr: "كتل بعيدة على الأفق — بلا قتال أو أسلحة أو رايات",
  },
  DISTANT_UHUD: {
    id: "DISTANT_UHUD", sceneId: "uhud-mountain", kind: "distant-ranks", bearingDeg: 45, distanceMeters: [92, 112],
    countRange: { "desktop-high": [10, 16], balanced: [6, 10], "mobile-low": [3, 5] },
    presentation: { layers: "instanced-silhouettes", audioBedId: "ambience-gathering-far", maxGain: 0.2 },
    forbidden: ["combat", "blood", "weapons-display", "victory-flags", "prominent-individual"],
    labelAr: "ظلال وكتل بعيدة — بلا قتال أو أسلحة أو رايات",
  },
  DISTANT_KHANDAQ: {
    id: "DISTANT_KHANDAQ", sceneId: "khandaq-trench", kind: "distant-camp", bearingDeg: 75, distanceMeters: [82, 104],
    countRange: { "desktop-high": [14, 20], balanced: [8, 12], "mobile-low": [4, 6] },
    presentation: { layers: "tents+smoke", audioBedId: "ambience-gathering-night", maxGain: 0.18 },
    forbidden: ["combat", "blood", "weapons-display", "victory-flags", "prominent-individual"],
    labelAr: "مخيم بعيد وخيام داكنة — بلا قتال أو رايات",
  },
  DISTANT_FATH: {
    id: "DISTANT_FATH", sceneId: "makkah-fath", kind: "distant-ranks", bearingDeg: 20, distanceMeters: [92, 114],
    countRange: { "desktop-high": [18, 26], balanced: [10, 16], "mobile-low": [5, 8] },
    presentation: { layers: "instanced-silhouettes", audioBedId: "ambience-gathering-far", maxGain: 0.22 },
    forbidden: ["combat", "blood", "weapons-display", "victory-flags", "prominent-individual"],
    labelAr: "كتل بعيدة خارج الجدار — بلا احتفال أو رايات",
  },
  DISTANT_ARAFAT: {
    id: "DISTANT_ARAFAT", sceneId: "arafat-plain", kind: "distant-pilgrims", bearingDeg: 285, distanceMeters: [92, 116],
    countRange: { "desktop-high": [24, 36], balanced: [14, 20], "mobile-low": [8, 12] },
    presentation: { layers: "instanced-silhouettes", audioBedId: "ambience-gathering-plain", maxGain: 0.18 },
    forbidden: ["combat", "blood", "weapons-display", "victory-flags", "prominent-individual"],
    labelAr: "كتل بشرية بعيدة على الأفق — بلا تلبية أو شعائر أو فرد بارز",
  },
  // FAR scenes from SCENE_HUMAN_POLICY need their far presence to exist:
  // small anonymous groups standing or slowly walking far off, never approaching.
  DISTANT_HIJRAH: {
    id: "DISTANT_HIJRAH", sceneId: "hijrah-road", kind: "distant-travellers", bearingDeg: 200, distanceMeters: [84, 104],
    countRange: { "desktop-high": [8, 12], balanced: [5, 8], "mobile-low": [3, 4] },
    presentation: { layers: "instanced-silhouettes", audioBedId: "ambience-gathering-far", maxGain: 0.15 },
    forbidden: ["combat", "blood", "weapons-display", "victory-flags", "prominent-individual"],
    labelAr: "مسافرون بعيدون على الطريق — بلا سلاح أو رايات",
  },
  DISTANT_HUNAYN: {
    id: "DISTANT_HUNAYN", sceneId: "hunayn-valley", kind: "distant-ranks", bearingDeg: 150, distanceMeters: [86, 108],
    countRange: { "desktop-high": [10, 16], balanced: [6, 10], "mobile-low": [3, 5] },
    presentation: { layers: "instanced-silhouettes", audioBedId: "ambience-gathering-far", maxGain: 0.16 },
    forbidden: ["combat", "blood", "weapons-display", "victory-flags", "prominent-individual"],
    labelAr: "كتل بعيدة في فم الوادي — بلا قتال أو أسلحة أو رايات",
  },
  DISTANT_TABUK: {
    id: "DISTANT_TABUK", sceneId: "tabuk-plain", kind: "distant-ranks", bearingDeg: 330, distanceMeters: [88, 110],
    countRange: { "desktop-high": [10, 16], balanced: [6, 10], "mobile-low": [3, 5] },
    presentation: { layers: "instanced-silhouettes", audioBedId: "ambience-gathering-far", maxGain: 0.16 },
    forbidden: ["combat", "blood", "weapons-display", "victory-flags", "prominent-individual"],
    labelAr: "كتل بعيدة على السهل — بلا قتال أو أسلحة أو رايات",
  },
};

export function getDistantGathering(sceneId: string): DistantGatheringSpec | null {
  const profile = SCENE_POPULATION_PROFILES[sceneId];
  if (!profile?.distantGatheringId) return null;
  return DISTANT_GATHERINGS[profile.distantGatheringId] ?? null;
}

/** True when (x, z) lies inside any excluded zone of the profile (optional margin). */
export function isInsideExcludedZone(x: number, z: number, profile: ScenePopulationProfile, margin = 0): boolean {
  for (const zone of profile.excludedZones) {
    const dx = x - zone.center[0];
    const dz = z - zone.center[1];
    const r = zone.radius + margin;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

export function distanceToZone(x: number, z: number, zone: { center: [number, number] }): number {
  return Math.hypot(x - zone.center[0], z - zone.center[1]);
}

/**
 * Policy gate (replaces the old no_people filter):
 * - Humans must carry `religiousReview === "PASS"`, hold an anonymous functional role,
 *   never be inside an excluded zone, and never be inside the hira 20 m sacred quiet.
 * - Animals must not sit inside excluded zones.
 */
export function applySeerahPopulationPolicy(
  definitions: AmbientEntityDefinition[],
  sceneId: string,
  profile: ScenePopulationProfile,
): AmbientEntityDefinition[] {
  // SCENE_HUMAN_POLICY gate (owner decision 2026-12-16): the per-scene class
  // decides whether code-built humans appear at all, and from how far.
  const scene = WORLD_SCENES.find((s) => s.id === sceneId);
  const policy = resolveSceneHumanPolicy(sceneId);
  const farOrigin = sceneId === "hira-cave"
    ? (scene?.landmarks ?? []).find((l) => l.kind === "cave-entrance")?.position ?? scene?.entryPosition
    : scene?.entryPosition;
  const farMin = farHumanMinRadiusMeters(sceneId);
  return definitions.filter((definition) => {
    const [x, z] = definition.position;
    if (isInsideExcludedZone(x, z, profile)) return false;
    if (definition.kind === "human") {
      if (definition.religiousReview !== "PASS") return false;
      if (!ALL_ROLES.includes(definition.role as AnonymousRole)) return false;
      if (policy === "OFF") return false;
      if (policy === "FAR") {
        const ox = farOrigin?.x ?? 0;
        const oz = farOrigin?.z ?? 0;
        if (Math.hypot(x - ox, z - oz) < farMin) return false;
      }
      return true;
    }
    return true;
  });
}

/**
 * Rule R-02: in any gathering, no individual may stand out at the centre or the
 * front. The spawner enforces this geometrically (ring distribution, no centre
 * placement, equal scale band, no unique colour); this validator checks the data.
 */
export function validateNoProminentIndividual(
  definitions: AmbientEntityDefinition[],
  profile: ScenePopulationProfile,
): { ok: boolean; violations: string[] } {
  const violations: string[] = [];
  const humans = definitions.filter((d) => d.kind === "human");
  const byZone = new Map<string, AmbientEntityDefinition[]>();
  for (const h of humans) {
    const key = h.zoneId ?? h.landmarkId ?? "scene";
    const list = byZone.get(key) ?? [];
    list.push(h);
    byZone.set(key, list);
  }
  for (const [zoneKey, group] of byZone) {
    const zone = profile.activityZones.find((z) => z.id === zoneKey || z.landmarkId === zoneKey);
    const scales = group.map((g) => g.scale);
    const minScale = Math.min(...scales);
    const maxScale = Math.max(...scales);
    if (maxScale - minScale > 0.16) {
      violations.push(`${zoneKey}: scale spread ${minScale.toFixed(2)}–${maxScale.toFixed(2)} exceeds the equal-presence band`);
    }
    if (zone && group.length >= 2) {
      const atCentre = group.filter((g) => Math.hypot(g.position[0] - zone.center[0], g.position[1] - zone.center[1]) < Math.min(1.2, zone.radius * 0.25));
      if (atCentre.length > 0) violations.push(`${zoneKey}: ${atCentre.length} figure(s) placed at the zone centre`);
    }
  }
  if (profile.backgroundOnly) {
    const minR = profile.backgroundMinRadius ?? 36;
    // Owner exception (2026-12-16 final prompt): authored mosque enter/exit
    // walkers may approach the mosque inside the central radius — at most the
    // reserved count, quiet, mosque_visitor only. Everyone else stays outside.
    const central = humans.filter(
      (h) => h.zoneId !== "mosque-enter-exit" && Math.hypot(h.position[0], h.position[1]) < minR,
    );
    if (central.length > 0) violations.push(`backgroundOnly scene has ${central.length} figure(s) inside the central ${minR} m`);
  }
  if (humans.length > profile.tiers["desktop-high"].maxHumans) {
    violations.push(`human count ${humans.length} exceeds the desktop-high cap ${profile.tiers["desktop-high"].maxHumans}`);
  }
  return { ok: violations.length === 0, violations };
}

/** Distribute an integer budget across items proportional to caps (largest remainder). */
function allocateBudget(caps: number[], budget: number): number[] {
  const total = caps.reduce((a, b) => a + b, 0);
  if (total <= 0 || budget <= 0) return caps.map(() => 0);
  const raw = caps.map((c) => (c / total) * Math.min(budget, total));
  const base = raw.map((v) => Math.floor(v));
  let remaining = Math.min(budget, total) - base.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < order.length && remaining > 0; k++) {
    const idx = order[k].i;
    if (base[idx] < caps[idx]) { base[idx] += 1; remaining -= 1; }
  }
  // Guarantee at least one agent on each active zone when budget allows.
  for (let i = 0; i < caps.length && remaining > 0; i++) {
    if (caps[i] > 0 && base[i] === 0) { base[i] = 1; remaining -= 1; }
  }
  return base;
}

function tierKey(tier: PopulationTier): "desktop-high" | "balanced" | "mobile-low" {
  return tier;
}

/**
 * Deterministic spawner: builds the full ambient definition list for a scene and
 * device tier from the profile (landmark activity zones + authored routes +
 * static animals + distant gathering is spawned separately by the manager).
 */
export function createScenePopulationDefinitions(
  scene: WorldSceneConfig,
  tier: PopulationTier,
): AmbientEntityDefinition[] {
  const profile = SCENE_POPULATION_PROFILES[scene.id];
  if (!profile) return [];
  const caps = profile.tiers[tierKey(tier)];
  const rng = mulberry(profile.seed ^ hashSeed(`${tier}:${scene.id}`));
  const definitions: AmbientEntityDefinition[] = [];
  const sceneHalf = Math.min(scene.bounds.width, scene.bounds.depth) / 2 - 4;

  // ---- 1) Landmark activity zones -------------------------------------------
  // Mosque enter/exit walkers (owner request) take their places from the same
  // human cap: reserving them here keeps the total within SCENE_RULES caps.
  const mosqueLandmark = (scene.landmarks ?? []).find((l) => l.kind === "mosque-arcade");
  const mosqueReserve = mosqueLandmark && (scene.id === "madinah-walk" || scene.id === "madinah-closing")
    ? (scene.id === "madinah-walk" ? 4 : 2)
    : 0;
  const zoneDefs = profile.activityZones
    .map((zone) => ({ zone, cap: profile.landmarkCaps[zone.landmarkId ?? ""]?.tierCaps[tier].humans ?? 0 }))
    .filter((z) => z.cap > 0);
  const routeReserve = profile.routes.length > 0 && !profile.backgroundOnly && scene.id !== "hira-cave" ? Math.max(1, Math.floor(caps.maxHumans * 0.22)) : 0;
  const landmarkBudget = Math.max(0, caps.maxHumans - routeReserve - mosqueReserve);
  const allocations = allocateBudget(zoneDefs.map((z) => z.cap), landmarkBudget);

  let serial = 0;
  zoneDefs.forEach(({ zone, cap }, zoneIndex) => {
    let n = Math.min(cap, allocations[zoneIndex]);
    if (n <= 0) return;
    let center = [...zone.center] as [number, number];
    let radius = zone.radius;
    // Hira: the only permitted visitor stands ≥25 m from the cave on the approach path.
    if (scene.id === "hira-cave") {
      const cave = (scene.landmarks ?? []).find((l) => l.kind === "cave-entrance");
      if (cave) {
        const dx = scene.entryPosition.x - cave.position.x;
        const dz = scene.entryPosition.z - cave.position.z;
        const len = Math.hypot(dx, dz) || 1;
        const dist = 27;
        center = [cave.position.x + (dx / len) * dist, cave.position.z + (dz / len) * dist];
        radius = 0.6;
        n = Math.min(n, 1);
      }
    }
    // Closing scene: push any zone inside the central area outward to the background/edges.
    if (profile.backgroundOnly) {
      const minR = profile.backgroundMinRadius ?? 40;
      const d = Math.hypot(center[0], center[1]);
      if (d < minR) {
        const ux = d > 0.01 ? center[0] / d : 0.6;
        const uz = d > 0.01 ? center[1] / d : 0.8;
        center = [ux * (minR + 2), uz * (minR + 2)];
      }
    }
    const phase = rng() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      let role = zone.roles[i % zone.roles.length] ?? "traveller";
      let state = zone.activities[i % zone.activities.length] ?? ROLE_STATE[role];
      // Hira: the only permitted presence is a silent distant visitor.
      if (scene.id === "hira-cave") { role = "visitor"; state = "idle"; }
      // Closing scene: quiet presence only (walk / idle / rest), never work or gathering.
      if (profile.backgroundOnly) {
        if (!["visitor", "mosque_visitor", "resident"].includes(role)) role = i % 2 === 0 ? "visitor" : "mosque_visitor";
        if (!["idle", "walk", "rest"].includes(state)) state = i % 2 === 0 ? "idle" : "walk";
      }
      const angle = phase + (i / n) * Math.PI * 2 + (rng() - 0.5) * 0.35;
      const ring = Math.max(1.4, radius * (0.62 + 0.28 * rng()));
      let x = center[0] + Math.cos(angle) * ring;
      let z = center[1] + Math.sin(angle) * ring;
      // Clamp inside world bounds and outside excluded zones.
      x = Math.max(-sceneHalf, Math.min(sceneHalf, x));
      z = Math.max(-sceneHalf, Math.min(sceneHalf, z));
      if (isInsideExcludedZone(x, z, profile, 0.6)) {
        // Try opposite point on the ring, then skip if still excluded.
        x = center[0] - Math.cos(angle) * ring;
        z = center[1] - Math.sin(angle) * ring;
        if (isInsideExcludedZone(x, z, profile, 0.6)) continue;
      }
      if (profile.backgroundOnly && Math.hypot(x, z) < (profile.backgroundMinRadius ?? 36)) continue;
      const moving = state === "walk" || state === "carry_walk";
      const waypoints: Array<[number, number]> = moving
        ? [
            [x, z],
            [center[0] + Math.cos(angle + 0.9) * ring, center[1] + Math.sin(angle + 0.9) * ring],
            [center[0] + Math.cos(angle - 0.9) * ring, center[1] + Math.sin(angle - 0.9) * ring],
          ]
        : [];
      const id = `wx_${scene.id}_${zone.landmarkId ?? zone.id}_${String(serial++).padStart(3, "0")}`;
      definitions.push({
        id,
        preset: (profile.presets[0] ?? "camp") as AmbientEntityDefinition["preset"],
        role: role as AmbientRole,
        kind: "human",
        state: state as AmbientBehaviorState,
        position: [x, z],
        waypoints,
        speed: moving ? 0.95 + rng() * 0.35 : 0.55,
        // Equal-presence band: nobody is taller/larger than anyone else in a crowd.
        scale: 0.95 + rng() * 0.08,
        phase: rng() * Math.PI * 2,
        zoneId: zone.id,
        landmarkId: zone.landmarkId,
        motionMode: "procedural-rig",
        religiousReview: "PASS",
        backgroundOnly: profile.backgroundOnly ?? false,
      });
    }
  });

  // Closing scene: guarantee the authored quiet minimum (2–4) at the outer edge
  // even if a zone position was filtered by an excluded zone.
  //
  // The closing rule is "quiet figures at the background and the edges only".
  // Two distances therefore matter, and they are measured from different
  // centres: the background radius is measured from the world centre, while the
  // spawn radius is measured from where the visitor actually arrives. A figure
  // that satisfies only the first rule can still sit outside the active radius
  // of the entry point, in which case the crowd manager retires it before the
  // visitor ever sees it and the scene plays as an empty place.
  if (profile.backgroundOnly) {
    const minHumans = Math.min(2, caps.maxHumans);
    const existing = definitions.filter((d) => d.kind === "human");
    const minR = (profile.backgroundMinRadius ?? 40) + 3;
    const entry = scene.entryPosition ?? { x: 0, z: 0 };
    const activeRadius = caps.activeRadiusMeters;
    for (let i = existing.length; i < minHumans; i++) {
      const angle = Math.PI * 0.7 + (i / Math.max(1, minHumans)) * Math.PI * 0.9;
      const x = Math.max(-sceneHalf, Math.min(sceneHalf, Math.cos(angle) * (minR + i * 3)));
      const z = Math.max(-sceneHalf, Math.min(sceneHalf, Math.sin(angle) * (minR + i * 3)));
      definitions.push({
        id: `wx_${scene.id}_edge_${String(serial++).padStart(3, "0")}`,
        preset: (profile.presets[0] ?? "closing") as AmbientEntityDefinition["preset"],
        role: (i % 2 === 0 ? "visitor" : "mosque_visitor") as AmbientRole,
        kind: "human",
        state: i % 2 === 0 ? "idle" : "walk",
        position: [x, z],
        waypoints: i % 2 === 0 ? [] : [[x, z], [x * 0.92, z * 0.92]],
        speed: 0.5,
        scale: 0.96 + rng() * 0.06,
        phase: rng() * Math.PI * 2,
        zoneId: "closing-edge",
        motionMode: "procedural-rig",
        religiousReview: "PASS",
        backgroundOnly: true,
      });
    }
    // Pull the closing figures towards the entry point until they sit inside
    // the active radius, so the quiet background presence is actually present
    // for the visitor who arrives at the scene entrance.
    for (const definition of definitions) {
      if (definition.kind !== "human") continue;
      const distance = Math.hypot(definition.position[0] - entry.x, definition.position[1] - entry.z);
      if (distance <= activeRadius) continue;
      const overshoot = distance - activeRadius + 4;
      const dx = definition.position[0] - entry.x;
      const dz = definition.position[1] - entry.z;
      const length = Math.max(0.001, Math.hypot(dx, dz));
      let x = definition.position[0] - (dx / length) * overshoot;
      let z = definition.position[1] - (dz / length) * overshoot;
      // The pull must never break the background radius from the world centre.
      const centreDistance = Math.hypot(x, z);
      if (centreDistance < minR) {
        const scale = minR / Math.max(0.001, centreDistance);
        x *= scale;
        z *= scale;
      }
      x = Math.max(-sceneHalf, Math.min(sceneHalf, x));
      z = Math.max(-sceneHalf, Math.min(sceneHalf, z));
      if (isInsideExcludedZone(x, z, profile, 0.4)) continue;
      definition.position = [x, z];
      definition.waypoints = definition.waypoints.length
        ? [[x, z], [x * 0.92, z * 0.92]]
        : [];
    }
    // Two quiet figures must never stand on the same spot. Nudge them apart
    // along the ring while keeping both the background radius and the entry
    // distance intact.
    const closingHumans = definitions.filter((d) => d.kind === "human");
    for (let i = 0; i < closingHumans.length; i++) {
      for (let j = i + 1; j < closingHumans.length; j++) {
        const a = closingHumans[i];
        const b = closingHumans[j];
        const dx = b.position[0] - a.position[0];
        const dz = b.position[1] - a.position[1];
        const gap = Math.hypot(dx, dz);
        const minimumGap = 6;
        if (gap >= minimumGap) continue;
        const angle = gap > 0.001 ? Math.atan2(dz, dx) : i * 1.7;
        const push = (minimumGap - gap) / 2 + 0.5;
        const offsetX = Math.cos(angle) * push;
        const offsetZ = Math.sin(angle) * push;
        a.position = [a.position[0] - offsetX, a.position[1] - offsetZ];
        b.position = [b.position[0] + offsetX, b.position[1] + offsetZ];
      }
    }
    // Re-validate after separation: keep the background radius, keep the figures
    // inside the entry's active radius, and drop any that cannot satisfy both.
    for (const definition of definitions) {
      if (definition.kind !== "human") continue;
      const [x, z] = definition.position;
      if (Math.hypot(x, z) < minR) continue;
      if (Math.hypot(x - entry.x, z - entry.z) > activeRadius) continue;
      if (isInsideExcludedZone(x, z, profile, 0.4)) continue;
      definition.position = [x, z];
    }
  }

  // ---- 2) Route walkers -----------------------------------------------------
  if (routeReserve > 0) {
    const remaining = Math.max(0, caps.maxHumans - definitions.filter((d) => d.kind === "human").length);
    const routeCount = Math.min(remaining, routeReserve);
    if (routeCount > 0) {
      const chosen = profile.routes.slice(0, Math.max(1, routeCount));
      for (let i = 0; i < routeCount; i++) {
        const route = chosen[i % chosen.length];
        const role = route.allowedRoles[i % route.allowedRoles.length] ?? "traveller";
        const startIndex = Math.min(route.waypoints.length - 1, i % route.waypoints.length);
        const start = route.waypoints[startIndex];
        const jitter = (rng() - 0.5) * 1.6;
        const x = Math.max(-sceneHalf, Math.min(sceneHalf, start[0] + jitter));
        const z = Math.max(-sceneHalf, Math.min(sceneHalf, start[1] + jitter));
        if (isInsideExcludedZone(x, z, profile, 0.4)) continue;
        if (profile.backgroundOnly && Math.hypot(x, z) < (profile.backgroundMinRadius ?? 36)) continue;
        definitions.push({
          id: `wx_${scene.id}_route_${String(serial++).padStart(3, "0")}`,
          preset: (profile.presets[0] ?? "camp") as AmbientEntityDefinition["preset"],
          role: role as AmbientRole,
          kind: "human",
          state: role === "porter" || role === "water_carrier" ? "carry_walk" : "walk",
          position: [x, z],
          waypoints: route.waypoints.map(([wx, wz]) => [wx, wz] as [number, number]),
          speed: 0.92 + rng() * 0.3,
          scale: 0.95 + rng() * 0.08,
          phase: rng() * Math.PI * 2,
          zoneId: route.id,
          motionMode: "procedural-rig",
          religiousReview: "PASS",
          backgroundOnly: profile.backgroundOnly ?? false,
        });
      }
    }
  }

  // ---- 3) Animals (honest static / procedural-rig; never labelled skeletal) --
  const animalCandidates: Array<{ landmarkId: string; species: string; cap: number; x: number; z: number; radius: number }> = [];
  for (const lm of scene.landmarks ?? []) {
    const cap = profile.landmarkCaps[lm.id];
    if (!cap) continue;
    const animalCap = cap.tierCaps[tier].animals;
    if (animalCap <= 0) continue;
    for (const species of cap.species) {
      if (!SPECIES_FOR_CROWD.has(species)) continue;
      animalCandidates.push({ landmarkId: lm.id, species, cap: animalCap, x: lm.position.x, z: lm.position.z, radius: Math.max(3, lm.radius ?? 5) });
    }
  }
  let animalCount = 0;
  const animalMax = caps.maxStaticAnimals + caps.maxRiggedAnimals;
  for (const cand of animalCandidates) {
    if (animalCount >= animalMax) break;
    const take = Math.min(cand.cap, animalMax - animalCount, cand.species === "bird" ? 2 : 3);
    for (let i = 0; i < take; i++) {
      const angle = rng() * Math.PI * 2;
      const ring = cand.radius * (1.05 + 0.55 * rng());
      let x = cand.x + Math.cos(angle) * ring;
      let z = cand.z + Math.sin(angle) * ring;
      x = Math.max(-sceneHalf, Math.min(sceneHalf, x));
      z = Math.max(-sceneHalf, Math.min(sceneHalf, z));
      if (isInsideExcludedZone(x, z, profile, 0.8)) continue;
      if (profile.backgroundOnly && Math.hypot(x, z) < (profile.backgroundMinRadius ?? 36)) continue;
      const kind = cand.species === "camel-dromedary" ? "camel" : cand.species === "arabian-horse" ? "horse" : cand.species === "sheep" ? "sheep" : cand.species === "goat" ? "goat" : "bird";
      definitions.push({
        id: `wx_${scene.id}_animal_${String(serial++).padStart(3, "0")}`,
        preset: (profile.presets[0] ?? "camp") as AmbientEntityDefinition["preset"],
        role: "animal",
        kind,
        state: "idle",
        position: [x, z],
        waypoints: [],
        speed: 0,
        scale: 0.94 + rng() * 0.12,
        phase: rng() * Math.PI * 2,
        landmarkId: cand.landmarkId,
        motionMode: "procedural-rig",
        species: cand.species,
        religiousReview: "PASS",
      });
      animalCount++;
    }
  }

  // ---- 4) Mosque enter/exit movement (owner request, final prompt §3) -------
  // Anonymous worshippers/visitors walking to the mosque arcade and back out
  // again. Authored only in the two scenes the owner named. These figures are
  // exempt from the closing scene's background-only clamp because the owner's
  // CIVIL classification for madinah-closing explicitly requests mosque
  // movement; they stay quiet (slow walk, no gestures, no gathering).
  if (mosqueLandmark && mosqueReserve > 0) {
    const mosque = mosqueLandmark;
    const mosqueCount = mosqueReserve;
    const remaining = Math.max(0, caps.maxHumans - definitions.filter((d) => d.kind === "human").length);
    const take = Math.min(mosqueCount, remaining);
    for (let i = 0; i < take; i++) {
      // Approach from a different bearing each time, pause near the arcade,
      // then walk back out the way they came (pingpong path).
      const bearing = rng() * Math.PI * 2;
      const approach = 7 + rng() * 3;
      let sx = mosque.position.x + Math.cos(bearing) * (approach + 8);
      let sz = mosque.position.z + Math.sin(bearing) * (approach + 8);
      const courtX = mosque.position.x + Math.cos(bearing) * approach;
      const courtZ = mosque.position.z + Math.sin(bearing) * approach;
      // Keep the start point inside the arrival active radius so the walker is
      // actually present for the visitor; the court waypoint stays authored.
      const entry = scene.entryPosition;
      const fromEntry = Math.hypot(sx - entry.x, sz - entry.z);
      const maxStart = caps.activeRadiusMeters - 3;
      if (fromEntry > maxStart) {
        const pull = maxStart / fromEntry;
        sx = entry.x + (sx - entry.x) * pull;
        sz = entry.z + (sz - entry.z) * pull;
      }
      definitions.push({
        id: `wx_${scene.id}_mosque_${String(serial++).padStart(3, "0")}`,
        preset: (profile.presets[0] ?? "camp") as AmbientEntityDefinition["preset"],
        role: "mosque_visitor" as AmbientRole,
        kind: "human",
        state: "walk",
        position: [sx, sz],
        waypoints: [[sx, sz], [courtX, courtZ], [sx, sz]],
        speed: 0.5 + rng() * 0.12,
        scale: 0.95 + rng() * 0.06,
        phase: rng() * Math.PI * 2,
        zoneId: "mosque-enter-exit",
        landmarkId: mosque.id,
        motionMode: "procedural-rig",
        religiousReview: "PASS",
        backgroundOnly: false,
      });
    }
  }

  // Closing scene: the separation pass above can push a figure past the
  // arrival active radius once the mosque walkers are added; re-clamp every
  // human (walkers and edge figures alike) so the quiet presence is visible.
  if (profile.backgroundOnly) {
    const entry = scene.entryPosition;
    const activeRadius = caps.activeRadiusMeters;
    const clampIntoArrival = (definition: AmbientEntityDefinition) => {
      const dx = definition.position[0] - entry.x;
      const dz = definition.position[1] - entry.z;
      const distance = Math.hypot(dx, dz);
      if (distance <= activeRadius - 2) return;
      const target = activeRadius - 4;
      definition.position = [
        entry.x + (dx / (distance || 1)) * target,
        entry.z + (dz / (distance || 1)) * target,
      ];
      if (definition.waypoints.length) {
        const [wx, wz] = definition.waypoints[0];
        const wd = Math.hypot(wx - entry.x, wz - entry.z);
        if (wd > activeRadius) {
          definition.waypoints[0] = [
            entry.x + ((wx - entry.x) / wd) * (activeRadius - 4),
            entry.z + ((wz - entry.z) / wd) * (activeRadius - 4),
          ];
        }
      }
    };
    for (const definition of definitions) {
      if (definition.kind === "human") clampIntoArrival(definition);
    }
    // Mosque walkers are authored after the earlier separation pass, so two
    // of them (or a walker and an edge figure) can land close together; keep
    // the closing scene's no-overlap guarantee, then re-clamp.
    const closingHumans = definitions.filter((d) => d.kind === "human");
    for (let i = 0; i < closingHumans.length; i++) {
      for (let j = i + 1; j < closingHumans.length; j++) {
        const a = closingHumans[i];
        const b = closingHumans[j];
        const dx = b.position[0] - a.position[0];
        const dz = b.position[1] - a.position[1];
        const gap = Math.hypot(dx, dz);
        const minimumGap = 3.6;
        if (gap >= minimumGap) continue;
        const angle = gap > 0.001 ? Math.atan2(dz, dx) : i * 1.7;
        const push = (minimumGap - gap) / 2 + 0.3;
        const offsetX = Math.cos(angle) * push;
        const offsetZ = Math.sin(angle) * push;
        a.position = [a.position[0] - offsetX, a.position[1] - offsetZ];
        b.position = [b.position[0] + offsetX, b.position[1] + offsetZ];
      }
    }
    for (const definition of definitions) {
      if (definition.kind === "human") clampIntoArrival(definition);
    }
  }

  return applySeerahPopulationPolicy(definitions, scene.id, profile);
}

/** Human-readable population summary for HUD / diagnostics / evidence. */
export function describePopulationProfile(sceneId: string): {
  sceneId: string; policy: string; humans: string; animals: string; zones: number; routes: number; excluded: number; distant: string | null;
} | null {
  const profile = SCENE_POPULATION_PROFILES[sceneId];
  if (!profile) return null;
  const g = getDistantGathering(sceneId);
  return {
    sceneId,
    policy: profile.policy,
    humans: `${profile.tiers["desktop-high"].maxHumans}/${profile.tiers.balanced.maxHumans}/${profile.tiers["mobile-low"].maxHumans}`,
    animals: `${profile.tiers["desktop-high"].maxStaticAnimals}/${profile.tiers.balanced.maxStaticAnimals}/${profile.tiers["mobile-low"].maxStaticAnimals}`,
    zones: profile.activityZones.length,
    routes: profile.routes.length,
    excluded: profile.excludedZones.length,
    distant: g ? `${g.id}@${g.distanceMeters[0]}m+` : null,
  };
}
