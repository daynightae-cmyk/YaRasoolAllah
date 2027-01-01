/**
 * Living Seerah World — Type Definitions
 *
 * Core types for the walkable 3D historical environment.
 * Separated from implementation to keep the architecture clean.
 */

import * as THREE from "three";

/** Graphics quality tiers for adaptive rendering. */
export type WorldGraphicsTier = "low" | "balanced" | "high";

/** Input mode for the first-person controller. */
export type WorldInputMode = "keyboard" | "touch" | "hybrid";

/** World lifecycle state. */
export type WorldState =
  | "idle"
  | "loading"
  | "ready"
  | "running"
  | "paused"
  | "exiting"
  | "error";

/** Player movement state. */
export interface WorldPlayerState {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  pitch: number;
  onGround: boolean;
  sprinting: boolean;
  crouching: boolean;
}

/** Collision result from world collision system. */
export interface WorldCollisionResult {
  blocked: boolean;
  position: THREE.Vector3;
  normal: THREE.Vector3 | null;
  object: THREE.Object3D | null;
}

/** Audio zone definition for spatial ambience. */
export interface WorldAudioZone {
  id: string;
  bounds: THREE.Box3;
  ambienceId: string;
  fadeDistance: number;
  priority: number;
}

/** Interactive point of interest in the world. */
export interface WorldInteractionPoint {
  id: string;
  position: THREE.Vector3;
  radius: number;
  kind: "info" | "transition" | "ambience" | "narrative";
  labelAr: string;
  descriptionAr: string;
  /**
   * Canonical event/chapter link for governed content, or another scene in
   * the living world (travel gate — resolved through the travel network).
   */
  targetRef?: {
    type: "event" | "chapter" | "atlas" | "database" | "scene";
    id: string;
  };
  /** Optional custom interaction handler. */
  onInteract?: () => void;
}

/** Sections that expose an immersive surface in the institution shell. */
export type WorldStationSection =
  | "seerah"
  | "quran"
  | "hadith"
  | "sources"
  | "audio"
  | "atlas"
  | "library"
  | "noor"
  | "kids";

/**
 * A unified station in the cross-section immersion log. Every station points
 * at a REAL route (or a real scene id) — the registry never invents content.
 */
export interface WorldStation {
  id: string;
  sectionId: WorldStationSection;
  titleAr: string;
  subtitleAr: string;
  /** Deep link for surface stations; scene route for world stations. */
  href: string;
  kind: "world-scene" | "surface";
  /** Living-world scene id (only for `world-scene` stations). */
  sceneId?: string;
  /** Artistic-reconstruction disclosure for reconstructed spaces. */
  disclosureAr?: string;
}

/**
 * A static prop placed at an authored position in a scene (a well, a
 * campfire). Props are scenery — they never carry governed claims, and
 * their placement is artistic, not surveyed.
 */
export interface WorldSceneProp {
  id: string;
  type: "well" | "campfire";
  position: THREE.Vector3;
  /** Uniform scale multiplier (default 1). */
  scale?: number;
}

/** Interaction prompt for HUD display. */
export interface InteractionPrompt {
  point: WorldInteractionPoint;
  distance: number;
  /** Screen position for HUD (if using 2D overlay). */
  screenPosition?: { x: number; y: number };
}

/** Animated life entity (animal, cloth, vegetation). */
export interface WorldLifeEntity {
  id: string;
  mesh: THREE.Mesh | THREE.Group;
  animationType: "idle" | "walk" | "graze" | "sway" | "flutter" | "custom";
  animationSpeed: number;
  bounds: THREE.Box3;
  /** Distance at which animation pauses (performance). */
  cullDistance: number;
  /** Optional custom data for specific entity types. */
  customData?: Record<string, unknown>;
}

/** Particle system configuration. */
export interface WorldParticleSystemConfig {
  id: string;
  count: number;
  area: THREE.Box3;
  particleSize: number;
  color: THREE.Color | THREE.Color[];
  opacity: number;
  velocity: THREE.Vector3;
  turbulence: number;
  lifetime: number;
  spawnRate: number;
  material?: THREE.PointsMaterial;
}

/** A single waypoint on an authored path: [x, z] in world metres. */
export type WorldPathWaypoint = [number, number];

/** An authored path — a caravan road or a worn footpath — with its profile. */
export interface WorldPathSpec {
  points: WorldPathWaypoint[];
  /** Carriageway width in metres (default 3.4 — a two-camel caravan track). */
  width?: number;
  /** Shoulder width in metres (default 1.1). */
  shoulder?: number;
  /** "road" = packed-earth carriageway, "footpath" = narrow worn trail. */
  kind?: "road" | "footpath";
}

/** A path with every default resolved. */
export interface WorldPathProfile {
  points: WorldPathWaypoint[];
  width: number;
  shoulder: number;
  kind: "road" | "footpath";
}

export const DEFAULT_ROAD_WIDTH = 3.4;
export const DEFAULT_ROAD_SHOULDER = 1.1;
export const DEFAULT_FOOTPATH_WIDTH = 1.9;
export const DEFAULT_FOOTPATH_SHOULDER = 0.45;

/**
 * Normalize the authored path list. Scenes may use the compact
 * `[[x, z], …]` shorthand or the full spec; both resolve to the same
 * physical profile so terrain flattening and road geometry always agree.
 */
export function normalizeWorldPaths(
  paths?: Array<WorldPathSpec | WorldPathWaypoint[]>,
): WorldPathProfile[] {
  if (!paths) return [];
  const out: WorldPathProfile[] = [];
  for (const entry of paths) {
    const points = Array.isArray(entry) ? entry : entry.points;
    if (!points || points.length < 2) continue;
    const kind = Array.isArray(entry) ? "road" : entry.kind ?? "road";
    const width = Array.isArray(entry)
      ? kind === "road" ? DEFAULT_ROAD_WIDTH : DEFAULT_FOOTPATH_WIDTH
      : entry.width ?? (kind === "road" ? DEFAULT_ROAD_WIDTH : DEFAULT_FOOTPATH_WIDTH);
    const shoulder = Array.isArray(entry)
      ? kind === "road" ? DEFAULT_ROAD_SHOULDER : DEFAULT_FOOTPATH_SHOULDER
      : entry.shoulder ?? (kind === "road" ? DEFAULT_ROAD_SHOULDER : DEFAULT_FOOTPATH_SHOULDER);
    out.push({ points: points.map((p) => [p[0], p[1]] as WorldPathWaypoint), width, shoulder, kind });
  }
  return out;
}

/** Kinds of authored environmental landmark a scene may place. */
export type WorldLandmarkKind =
  /**
   * A simple cubic sanctuary with a plain dark kiswah band, set inside an open
   * circumambulation court. Artistic environmental reconstruction only — no
   * scripture, no named representation, no interactive claim.
   */
  | "kaaba-cube"
  /** Open prayer-hall arcade with a domed rear chamber (artistic reconstruction). */
  | "mosque-arcade"
  /** Rows of cloth-canopied market stalls. */
  | "market-stalls"
  /** An interpretive, open scribe/reading court with shelves and low desks. */
  | "library-portico"
  /** Rock massif with a walkable cave mouth. */
  | "cave-entrance"
  /** Stacked-stone route marker. */
  | "waypoint-cairn"
  /** Cluster of date palms. */
  | "palm-grove"
  /**
   * The spring pool that makes a grove an oasis: a level sheet of water in a
   * dug basin, a wet margin, reeds and a ring of stones. A grove of palms on
   * dry sand is a plantation, not an oasis.
   */
  | "oasis-pool"
  /** Mud-brick settlement wall with buttresses and a tower. */
  | "mud-wall"
  /**
   * A stone stronghold: battered curtain wall, crenellated parapet, corner
   * towers with domed caps and a pointed-arch gatehouse. An artistic
   * reconstruction of the kind of fortification the sources describe — never
   * a surveyed plan of a named fort.
   */
  | "stone-fortress"
  /** Natural rock outcrop. */
  | "rock-outcrop"
  /** Goods laid out in the street: woven rugs, storage jars and cloth bales. */
  | "street-props";

/** An authored landmark placed in a world. */
export interface WorldLandmarkConfig {
  id: string;
  kind: WorldLandmarkKind;
  /**
   * Arabic display name shown in the HUD landmark card. Descriptive label for
   * an artistic reconstruction, not an archival place name.
   */
  nameAr?: string;
  position: THREE.Vector3;
  /** Facing in radians (0 = towards -Z). */
  yaw?: number;
  /** Extent in metres — grove radius, market half-width, cave footprint. */
  radius?: number;
  /** Number of repeated elements (palms, stalls, rocks). */
  count?: number;
}

/**
 * An owner-supplied, optimized GLB authored into a world: the carved
 * relief-map table or the scanned stone palace used as the oasis
 * stronghold. These are environmental props, not historical claims — the
 * table's relief map is illustrative, never a surveyed cartographic
 * dataset, and no prop depicts a named person.
 */
export type ImportedPropKind = "atlas-table" | "oasis-palace";

export interface WorldImportedPropConfig {
  id: string;
  kind: ImportedPropKind;
  position: THREE.Vector3;
  yaw?: number;
  scale?: number;
}

/**
 * Living-world GLB prop kinds — the seven static animal/nature models shipped
 * under `/assets/3d/living-world/` (manifest-verified by
 * scripts/world-assets.test.ts). All are STATIC meshes: 0 animations, 0 skins.
 * They are environmental props only and never depict a person.
 */
export type LivingPropKind =
  | "arabian-horse"
  | "horse-foal"
  | "camel-dromedary"
  | "donkey"
  | "goat"
  | "sheep"
  | "date-palm"
  // Screened incoming batch (2026-12-16, docs/evidence/witness-eye-20261216/asset-audit).
  | "bedouin-tent"
  | "camel-dromedary-lowpoly"
  | "black-horse"
  | "oasis-trading-post"
  | "market-stall-carved"
  | "arabian-market"
  | "desert-rock-formation"
  | "market-stall-striped"
  // Rights-cleared expansion (2026-12-17 owner provenance attestation):
  // colour/breed variety for camels and horses, decorated stalls, palms,
  // pottery and rock detail from the second processed batch.
  | "camel-golden"
  | "camel-single"
  | "camel-trio"
  | "horse-brown-standing"
  | "horse-chestnut"
  | "horse-piebald"
  | "horse-rearing"
  | "horse-trot"
  | "lion-golden-far"
  | "mountain-terrain"
  | "oasis-palm-water"
  | "palm-coconut"
  | "pottery-jars"
  | "rock-singular"
  | "rugged-mountain"
  | "stone-piles"
  | "stylized-grass"
  | "mud-house-arab"
  | "mud-house-square"
  // 2026-12-18: religiously sanitized derivative of owner-supplied GLB-005
  // (makkah-fath only). Static architecture; no calligraphy/signature/Black
  // Stone ornament/figure; self-authored textures + plain gold band.
  | "kaaba-sanctuary"
  // 2027-01-01: owner-supplied optimized batch (K:\New folder (5), quarantined
  // 2026-12-31, integrated after the W1 contract path). Animals, vegetation,
  // terrain and market architecture only - never a person, never a prophet.
  | "camel-optimized"
  | "camel-golden-optimized"
  | "camel-golden-lowpoly-optimized"
  | "horse-optimized"
  | "horse-black-optimized"
  | "horse-chestnut-optimized"
  | "horse-crimson-optimized"
  | "horse-rearing-optimized"
  | "horse-trot-optimized"
  | "horse-roping-optimized"
  | "market-optimized"
  | "trading-post-optimized"
  | "tent-optimized"
  | "palm-optimized"
  | "palm-large-optimized"
  | "palm-coconut-optimized"
  | "palm-tropical-optimized"
  | "tree-optimized"
  | "tree-lowpoly-optimized"
  | "oak-tree-optimized"
  | "grass-optimized"
  | "plants-optimized"
  | "pottery-optimized"
  | "stones-optimized"
  | "rock-cliff-optimized"
  | "rock-desert-optimized"
  | "mountain-optimized"
  | "mountain-rugged-optimized";

export interface WorldLivingPropConfig {
  id: string;
  kind: LivingPropKind;
  position: THREE.Vector3;
  yaw?: number;
}

/** Coarse phase of the simulated day in a living world. */
export type WorldDayPhase = "dawn" | "morning" | "noon" | "afternoon" | "dusk" | "night";

/** Simulated weather state in a living world. */
export type WorldWeather = "clear" | "haze" | "sandstorm";

/** Climate personality — baseline wind and how often storms roll through. */
export type WorldClimate = "arid" | "dusty" | "clear";

/**
 * Authoring block for a scene's living environment.
 *
 * The environment is an artistic reconstruction of the place's light and
 * weather — never a historical or meteorological claim.
 */
export interface WorldEnvironmentConfig {
  /** Hour of the day the world opens at (0–24, fractional). */
  startHour?: number;
  /** Real minutes for one full 24h cycle. `0` freezes the clock. */
  cycleMinutes?: number;
  /** Climate personality (baseline wind, storm likelihood). */
  climate?: WorldClimate;
  /** Force a weather state instead of letting the simulation choose. */
  weather?: WorldWeather | "auto";
  /** Freeze the clock (night scenes keep their authored light). */
  frozen?: boolean;
  /** Deterministic seed for the weather sequence. */
  seed?: number;
}

/** World scene configuration. */
export interface WorldSceneConfig {
  id: string;
  nameAr: string;
  descriptionAr: string;
  /** Terrain seed for deterministic generation. */
  seed: number;
  /** Explicit terrain biome — authoritative over the colour heuristic. */
  biome?: "dunes" | "rocky-plain" | "wadi" | "oasis" | "settlement" | "mountain-pass";
  /** World bounds in meters. */
  bounds: { width: number; depth: number; height: number };
  /** Sky/atmosphere colors. */
  skyColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  /** Sun light configuration. */
  sunPosition: THREE.Vector3;
  sunColor: string;
  sunIntensity: number;
  /** Ground material base colors. */
  groundColor: string;
  groundRoughness: number;
  groundMetalness: number;
  /** Rock/accent color for horizon meshes and terrain features. */
  rockColor: string;
  /** Entry position for the player. */
  entryPosition: THREE.Vector3;
  entryYaw: number;
  /**
   * Optional authored sightline corridor: terrain and large rocks are
   * flattened/pushed aside along the entry forward axis so the first view
   * down the authored route stays open (e.g. a road scene).
   */
  vistaCorridor?: { halfWidth: number; length: number };
  /**
   * Optional wadi profile override. Badr is a broad valley; the Khandaq is a
   * narrow defensive trench. Both use the wadi biome, so the profile is
   * authored per scene instead of hard-coded in terrain generation.
   */
  wadiProfile?: { halfWidth: number; wallWidth: number; wallSlope?: number; depth?: number };
  /** Night scenes get a star field and cooler ambient contrast. */
  night?: boolean;
  /**
   * Living environment: the simulated clock, wind and weather that turn the
   * authored scene into a world that changes while the traveller walks.
   */
  environment?: WorldEnvironmentConfig;
  /** Static scenery props (wells, campfires) at authored positions. */
  props?: WorldSceneProp[];
  /** Optional authored mountain profiles. Each peak deforms the terrain
   *  heightfield so a scene can be dominated by a real mountain (e.g. Uhud)
   *  instead of a small bump. Heights are artistic, not surveyed. */
  authoredMountains?: Array<{
    x: number;
    z: number;
    height: number;
    width: number;
    falloff?: number;
    /** Radians: direction the ridge is elongated along. */
    ridgeAngle?: number;
    /** How much the ridge is stretched along ridgeAngle (1 = round peak). */
    ridgeStretch?: number;
  }>;
  /** Optional authored settlement structures (mud-brick houses, market
   *  awnings) placed on the terrain. Artistic placement, not surveyed. */
  structures?: Array<{
    x: number;
    z: number;
    yaw?: number;
    width: number;
    height: number;
    depth: number;
    roof?: "flat" | "dome";
    /** When true, the front wall has a courtyard opening instead of a door. */
    courtyard?: boolean;
    /**
     * Far outskirt house: rendered as an instanced shell (wall + parapet
     * roof) instead of a fully detailed house. A dense city edge must cost a
     * couple of draw calls, not hundreds of meshes the fog hides anyway.
     * It still contributes exactly one solid collision box.
     */
    distant?: boolean;
  }>;
  /** Optional authored earthen paths/streets that cut into the terrain.
   *  Each path is a sequence of [x, z] waypoints; the heightfield is
   *  flattened along the polyline so roads follow the ground and objects
   *  keep proper ground contact. Heights are artistic, not surveyed.
   *  A path may also be a full `WorldPathSpec` with width/shoulder/kind. */
  paths?: Array<WorldPathSpec | WorldPathWaypoint[]>;
  /** Optional authored environmental landmarks (mosque arcade, market row,
   *  cave mouth, palm grove, cairn, settlement wall, rock outcrop).
   *  These are artistic reconstructions, never surveyed archaeology. */
  landmarks?: WorldLandmarkConfig[];
  /**
   * Optional owner-supplied GLB props (camel guide, relief-map table). Loaded
   * lazily and fail-safe: an unavailable file leaves the procedural world
   * untouched. Positions are authored on the terrain, never surveyed.
   */
  importedProps?: WorldImportedPropConfig[];
  livingProps?: WorldLivingPropConfig[];
  /** Exit/transition points to other worlds or pages. */
  exits: WorldInteractionPoint[];
  /** Points of interest in this world. */
  interactions: WorldInteractionPoint[];
  /** Audio zones for spatial ambience. */
  audioZones: WorldAudioZone[];
  /** Life entities to spawn. Optional explicit position overrides the anchor scatter. */
  lifeEntities: Array<Omit<WorldLifeEntity, "mesh" | "bounds"> & { position?: THREE.Vector3 }>;
  /** Particle systems. */
  particles: WorldParticleSystemConfig[];
  /** Reconstruction disclosure. */
  disclosureAr: string;
  /** Canonical chapter/event linkage. */
  canonicalRef?: {
    chapterId?: string;
    eventId?: string;
  };
  /**
   * P03: present when this scene was built from a scene-package manifest.
   * Absence means the scene is still authored in code (migration pending).
   */
  manifest?: {
    id: string;
    schemaVersion: string;
  };
}

/** Runtime context passed to world systems (mirrors ThreeRuntimeContext). */
export interface WorldRuntimeContext {
  renderer: THREE.WebGLRenderer;
  host: HTMLDivElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  graphicsTier: WorldGraphicsTier;
  shadowsEnabled: boolean;
  signal: AbortSignal;
  invalidate(): void;
  registerDisposable(dispose: () => void): () => void;
  /** Current player state (updated by controller). */
  playerState: WorldPlayerState;
  /** Delta time in seconds. */
  deltaTime: number;
  /** Elapsed time in seconds. */
  elapsedTime: number;
}

/** Handle returned by world scene adapter. */
export interface WorldSceneHandle {
  frame(deltaSeconds: number, elapsedSeconds: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
  setMotion?(motion: "full" | "reduced"): void;
  /** Get current player state for HUD/external systems. */
  getPlayerState(): WorldPlayerState;
  /** Teleport player to a position (for transitions). */
  setPlayerPosition(position: THREE.Vector3, yaw?: number): void;
  /** Enable/disable input. */
  setInputEnabled(enabled: boolean): void;
}

/** World scene adapter interface (parallels ThreeSceneAdapter). */
export interface WorldSceneAdapter {
  build(context: WorldRuntimeContext): WorldSceneHandle | Promise<WorldSceneHandle>;
}

/** Input state for first-person controller. */
export interface WorldInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
  sprint: boolean;
  crouch: boolean;
  /** Touch joystick delta for mobile. */
  touchMove?: { x: number; y: number };
  /** Touch look delta for mobile. */
  touchLook?: { x: number; y: number };
}

/** Collision shape for world objects. */
export type WorldCollisionShape =
  | { type: "box"; center: THREE.Vector3; size: THREE.Vector3; rotation?: THREE.Euler }
  | { type: "sphere"; center: THREE.Vector3; radius: number }
  | { type: "cylinder"; center: THREE.Vector3; radiusTop: number; radiusBottom: number; height: number }
  | { type: "mesh"; mesh: THREE.Mesh };

/** Asset loading result. */
export interface WorldAssetLoadResult {
  gltf: THREE.Group;
  animations: THREE.AnimationClip[];
  materials: Map<string, THREE.Material>;
  geometries: Map<string, THREE.BufferGeometry>;
}

/** Audio asset definition. */
export interface WorldAudioAsset {
  id: string;
  url: string;
  /** Loop the audio. */
  loop: boolean;
  /** Spatial (positional) or global ambience. */
  spatial: boolean;
  /** Volume multiplier. */
  volume: number;
  /** Distance model for spatial audio. */
  distanceModel?: "linear" | "inverse" | "exponential";
  /** Rolloff factor. */
  rolloffFactor?: number;
  /** Reference distance. */
  refDistance?: number;
  /** Max distance. */
  maxDistance?: number;
}