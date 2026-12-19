/**
 * Optional environmental population owned by the existing ThreeRuntime frame.
 * Essential terrain/player readiness never waits for this manager.
 */
import * as THREE from "three";
import type { WorldCollisionShape, WorldRuntimeContext, WorldSceneConfig } from "../world-types";
import { AmbientEntityFactory, type AmbientVisual } from "./AmbientEntityFactory";
import { OptionalAmbientAssetLoader, disposeAmbientAsset } from "./AmbientAssetLoader";
import { AmbientSpatialIndex, NavGrid } from "./AmbientNavigation";
import { AmbientPerformanceBudget, ambientDetailBudget } from "./AmbientPerformanceBudget";
import { createAmbientPresetDefinitions } from "./AmbientPresetRegistry";
import {
  applySeerahPopulationPolicy,
  createScenePopulationDefinitions,
  farHumanMinRadiusMeters,
  getDistantGathering,
  getPopulationProfile,
  hashSeed,
  isInsideExcludedZone,
} from "../population/PopulationRegistry";
import type { PopulationTier, ScenePopulationProfile } from "../population/population-types";
import { buildGrandCrowdField, type GrandCrowdFieldHandle, type GrandCrowdFieldStats } from "./GrandCrowdField";
import { getGrandCrowdSpec, livingPropObstacleRadius } from "./GrandCrowdSpecs";
import type {
  AmbientAssetLoader,
  AmbientCrowdManagerContract,
  AmbientEntityDefinition,
  AmbientEntityKind,
  AmbientPresetName,
  AmbientQualityTier,
  AmbientStats,
} from "./AmbientTypes";

interface RuntimeEntity {
  definition: AmbientEntityDefinition;
  visual: AmbientVisual;
  path: THREE.Vector3[];
  pathIndex: number;
  velocity: THREE.Vector3;
  desired: THREE.Vector3;
  waitSeconds: number;
  animationPhase: number;
  enabled: boolean;
  visible: boolean;
  lod: "detail" | "mid" | "far" | "culled";
  mixer: THREE.AnimationMixer | null;
  ownedAssetRoot: THREE.Group | null;
  radius: number;
  /** Cached distance to the visitor, refreshed once per LOD pass. */
  distance: number;
  /** True when this entity earned one of the bounded detail slots. */
  detailAllowed: boolean;
  /** Quality gate and active-radius gate are tracked separately (hysteresis). */
  qualityEnabled: boolean;
  withinActiveRadius: boolean;
}

export interface AmbientCrowdManagerOptions {
  sceneConfig: WorldSceneConfig;
  context: WorldRuntimeContext;
  collisionShapes: WorldCollisionShape[];
  groundHeightAt: (x: number, z: number) => number;
  assetLoader?: AmbientAssetLoader;
  /**
   * Multiplier on the number of anonymous ambient entities spawned for a
   * preset. The preset layout is still built in full; only the active slice
   * shrinks, so a handset keeps a believable camp without the desktop crowd.
   */
  densityScale?: number;
}

const KINDS: AmbientEntityKind[] = ["human", "horse", "camel", "sheep", "goat", "bird"];

/**
 * Far-LOD instance capacity per kind. A large column now fields well over a
 * hundred anonymous figures; the old fixed 96 slots silently truncated the
 * horizon population exactly when the world became crowded. These ceilings
 * sit above the largest authored preset (march) with headroom for the future.
 */
const FAR_CAPACITY: Record<AmbientEntityKind, number> = {
  human: 320,
  horse: 180,
  camel: 180,
  sheep: 96,
  goat: 96,
  bird: 64,
};

export class AmbientCrowdManager implements AmbientCrowdManagerContract {
  private readonly sceneConfig: WorldSceneConfig;
  private readonly context: WorldRuntimeContext;
  private readonly groundHeightAt: (x: number, z: number) => number;
  private readonly collisionShapes: WorldCollisionShape[];
  private readonly loader: AmbientAssetLoader;
  private readonly densityScale: number;
  private readonly factory = new AmbientEntityFactory();
  private readonly root = new THREE.Group();
  private readonly spatial = new AmbientSpatialIndex(5);
  private readonly performance: AmbientPerformanceBudget;
  private appliedQuality: AmbientQualityTier;
  private readonly abort = new AbortController();
  private readonly entities: RuntimeEntity[] = [];
  private readonly farMeshes = new Map<AmbientEntityKind, THREE.InstancedMesh>();
  private readonly activePresets = new Set<AmbientPresetName>();
  private readonly detailSelection: RuntimeEntity[] = [];
  private navGrid: NavGrid | null = null;
  private initialized = false;
  private disposed = false;
  private paused = false;
  private reducedMotion = false;
  private assetFailures = 0;
  private generation = 0;
  private visibleEntities = 0;
  private animatedEntities = 0;
  private farAccumulator = 0;
  private frameTimeMs: number | null = null;
  private fps: number | null = null;
  private readonly profile: ScenePopulationProfile | null;
  private populationTier: PopulationTier;
  private gatheringGroup: THREE.Group | null = null;
  private gatheringCount = 0;
  private gatheringSpecId: string | null = null;
  /** W2 grand crowd field (large-gathering scenes only; null elsewhere). */
  private grandCrowd: GrandCrowdFieldHandle | null = null;
  private grandCrowdStats: GrandCrowdFieldStats | null = null;
  private grandClock = 0;

  constructor(options: AmbientCrowdManagerOptions) {
    this.sceneConfig = options.sceneConfig;
    this.context = options.context;
    this.collisionShapes = options.collisionShapes;
    this.groundHeightAt = options.groundHeightAt;
    this.loader = options.assetLoader ?? new OptionalAmbientAssetLoader();
    const density = options.densityScale;
    this.densityScale =
      typeof density === "number" && Number.isFinite(density)
        ? Math.min(1, Math.max(0.25, density))
        : 1;
    const tier = options.context.graphicsTier;
    this.performance = new AmbientPerformanceBudget(tier === "high" ? "high" : tier === "low" ? "low" : "medium");
    this.appliedQuality = this.performance.getQuality();
    this.profile = getPopulationProfile(options.sceneConfig.id);
    this.populationTier = tier === "high" ? "desktop-high" : tier === "low" ? "mobile-low" : "balanced";
    this.root.name = "anonymous-ambient-world-life";
    this.root.userData.developmentFallbacksAreNotFinalAssets = true;
  }

  async initialize(signal?: AbortSignal): Promise<void> {
    if (this.initialized || this.disposed) return;
    if (signal) {
      if (signal.aborted) this.abort.abort();
      else signal.addEventListener("abort", () => this.abort.abort(), { once: true });
    }
    this.navGrid = new NavGrid({
      width: this.sceneConfig.bounds.width,
      depth: this.sceneConfig.bounds.depth,
      cellSize: this.context.graphicsTier === "low" ? 4 : 3,
      groundHeightAt: this.groundHeightAt,
      collisionShapes: this.collisionShapes,
    });
    for (const kind of KINDS) {
      const mesh = new THREE.InstancedMesh(
        this.factory.getFarGeometry(kind),
        this.factory.farMaterial(kind),
        FAR_CAPACITY[kind],
      );
      mesh.name = `ambient-far-${kind}`;
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.farMeshes.set(kind, mesh);
      this.root.add(mesh);
    }
    this.context.scene.add(this.root);
    this.initialized = true;
  }

  /** Replace the current preset by default; initial scene presets may append. */
  async spawnPresetCrowd(preset: AmbientPresetName, options: { append?: boolean } = {}): Promise<void> {
    await this.initialize();
    if (this.disposed || this.abort.signal.aborted) return;
    const generation = ++this.generation;
    if (!options.append) this.clearEntities();
    if (!options.append) this.activePresets.clear();
    this.activePresets.add(preset);
    // Registered worlds use the anonymous-contextual population profile
    // (landmark activity zones + authored routes + animals). Unregistered
    // scenes (tests / custom configs) keep the legacy preset layout with no
    // humans, because no population profile has approved them.
    const definitions = this.profile
      ? this.sampleDefinitions(createScenePopulationDefinitions(this.sceneConfig, this.populationTier))
      : this.sampleDefinitions(
          createAmbientPresetDefinitions(this.sceneConfig, preset, "high").filter((d) => d.kind !== "human"),
        );
    let cursor = 0;
    const workers = Array.from({ length: Math.min(3, definitions.length) }, async () => {
      while (cursor < definitions.length && !this.disposed && generation === this.generation) {
        const definition = definitions[cursor++];
        await this.spawnOne(definition, generation);
        // Yield between small bounded batches; the essential world stays live.
        if (cursor % 3 === 0) await Promise.resolve();
      }
    });
    await Promise.all(workers);
    if (!this.disposed && generation === this.generation) {
      this.applyQualityVisibility();
      this.updateLOD(0.2);
      // Async population can finish after the one reduced-motion frame.
      this.context.invalidate();
    }
  }

  /**
   * Primary entry point for registered worlds: spawn the scene population
   * profile for the current device tier (deterministic by scene seed).
   */
  async spawnScenePopulation(tier?: PopulationTier): Promise<void> {
    await this.initialize();
    if (this.disposed || this.abort.signal.aborted || !this.profile) return;
    if (tier) this.populationTier = tier;
    const generation = ++this.generation;
    this.clearEntities();
    this.activePresets.clear();
    const presetName = (this.profile.presets[0] ?? "camp") as AmbientPresetName;
    this.activePresets.add(presetName);
    const full = createScenePopulationDefinitions(this.sceneConfig, this.populationTier);
    const definitions = this.sampleDefinitions(full);
    let cursor = 0;
    const workers = Array.from({ length: Math.min(3, definitions.length) }, async () => {
      while (cursor < definitions.length && !this.disposed && generation === this.generation) {
        const definition = definitions[cursor++];
        await this.spawnOne(definition, generation);
        if (cursor % 3 === 0) await Promise.resolve();
      }
    });
    await Promise.all(workers);
    if (!this.disposed && generation === this.generation) {
      this.spawnDistantGathering();
      this.spawnGrandCrowdField();
      this.applyQualityVisibility();
      this.updateLOD(0.2);
      this.context.invalidate();
    }
  }

  /**
   * W2 grand crowd field (2026-12-19): the large-gathering layer for scenes
   * whose history is a mass anonymous presence (makkah-fath). Deterministic
   * instanced rows/groups/animals/plain-banners around the sanctioned focus,
   * ≥80 m from the entry, outside every excluded zone and structure. Never
   * moves toward the visitor; no combat, no weapons, no named individual.
   */
  private spawnGrandCrowdField(): void {
    if (this.grandCrowd) {
      this.grandCrowd.dispose();
      this.grandCrowd = null;
      this.grandCrowdStats = null;
    }
    const spec = getGrandCrowdSpec(this.sceneConfig.id);
    const profile = this.profile;
    if (!spec || !profile) return;
    const half = Math.min(this.sceneConfig.bounds.width, this.sceneConfig.bounds.depth) / 2;
    const obstacles: Array<{ x: number; z: number; radius: number }> = [];
    for (const prop of this.sceneConfig.livingProps ?? []) {
      obstacles.push({
        x: prop.position.x,
        z: prop.position.z,
        radius: livingPropObstacleRadius(prop.kind),
      });
    }
    for (const structure of this.sceneConfig.structures ?? []) {
      obstacles.push({
        x: structure.x,
        z: structure.z,
        radius: Math.max(structure.width, structure.depth) / 2 + 1.2,
      });
    }
    for (const landmark of this.sceneConfig.landmarks ?? []) {
      if (landmark.kind === "market-stalls") {
        obstacles.push({
          x: landmark.position.x,
          z: landmark.position.z,
          radius: (landmark.radius ?? 6) + 2,
        });
      }
    }
    try {
      this.grandCrowd = buildGrandCrowdField({
        spec,
        tier: this.populationTier,
        boundsHalf: half,
        groundHeightAt: this.groundHeightAt,
        entry: {
          x: this.sceneConfig.entryPosition.x,
          z: this.sceneConfig.entryPosition.z,
        },
        farMinRadius: farHumanMinRadiusMeters(this.sceneConfig.id),
        isExcluded: (x, z) => isInsideExcludedZone(x, z, profile, 1.2),
        obstacles,
        seed: this.sceneConfig.seed,
      });
      this.grandCrowdStats = this.grandCrowd.getStats();
      this.context.scene.add(this.grandCrowd.group);
    } catch (error) {
      // An optional layer must never tear down the living world.
      this.grandCrowd = null;
      this.grandCrowdStats = null;
      console.warn("[AmbientWorld] Grand crowd field isolated:", error);
    }
  }

  /**
   * Distant gathering layer (badr / uhud / khandaq / makkah-fath / arafat only):
   * low silhouettes + tents on the horizon at ≥80–90 m. No weapons, no flags,
   * no combat, no prominent individual, and nothing moves toward the visitor.
   */
  private spawnDistantGathering(): void {
    if (this.gatheringGroup) {
      this.gatheringGroup.removeFromParent();
      this.gatheringGroup = null;
    }
    const spec = getDistantGathering(this.sceneConfig.id);
    if (!spec) return;
    const [minCount, maxCount] = spec.countRange[this.populationTier];
    if (maxCount <= 0) return;
    const count = Math.max(minCount, Math.round((minCount + maxCount) / 2));
    const rng = (() => {
      let value = hashSeed(`${spec.id}:${this.populationTier}`) >>> 0;
      return () => {
        value = (value + 0x6d2b79f5) >>> 0;
        let t = value;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    })();
    const half = Math.min(this.sceneConfig.bounds.width, this.sceneConfig.bounds.depth) / 2;
    const distance = Math.min(Math.max(spec.distanceMeters[0], 80), half * 0.97);
    const bearing = (spec.bearingDeg * Math.PI) / 180;
    const dirX = Math.sin(bearing);
    const dirZ = -Math.cos(bearing);
    const perpX = -dirZ;
    const perpZ = dirX;
    const group = new THREE.Group();
    group.name = `distant-gathering-${spec.id}`;
    group.userData = {
      distantGathering: spec.id,
      kind: spec.kind,
      distanceMeters: distance,
      forbidden: spec.forbidden,
      noProminentIndividual: true,
    };
    const geometry = new THREE.CapsuleGeometry(0.42, 1.05, 2, 6);
    geometry.translate(0, 0.95, 0);
    const material = new THREE.MeshStandardMaterial({ color: 0x4b4038, roughness: 1, metalness: 0 });
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = `distant-silhouettes-${spec.id}`;
    mesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    const rows = Math.max(2, Math.round(Math.sqrt(count / 2)));
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / Math.ceil(count / rows));
      const col = i % Math.ceil(count / rows);
      const rowOffset = row * 3.2;
      const spread = (col - (Math.ceil(count / rows) - 1) / 2) * 3.4;
      const jitter = (rng() - 0.5) * 1.2;
      const x = dirX * (distance + rowOffset) + perpX * (spread + jitter);
      const z = dirZ * (distance + rowOffset) + perpZ * (spread + jitter);
      const clampedX = Math.max(-half * 0.99, Math.min(half * 0.99, x));
      const clampedZ = Math.max(-half * 0.99, Math.min(half * 0.99, z));
      const y = this.groundHeightAt(clampedX, clampedZ);
      dummy.position.set(clampedX, y, clampedZ);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      // Equal-presence band: no single silhouette stands taller than the rest.
      dummy.scale.setScalar(0.96 + rng() * 0.06);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
    if (spec.kind === "distant-camp" || spec.kind === "distant-ranks") {
      const tentGeometry = new THREE.ConeGeometry(2.2, 2.6, 5);
      tentGeometry.translate(0, 1.3, 0);
      const tentMaterial = new THREE.MeshStandardMaterial({ color: 0x3d342c, roughness: 1 });
      const tents = Math.max(2, Math.round(count / 6));
      const tentMesh = new THREE.InstancedMesh(tentGeometry, tentMaterial, tents);
      tentMesh.frustumCulled = false;
      for (let i = 0; i < tents; i++) {
        const spread = (i - (tents - 1) / 2) * 6.5;
        const x = Math.max(-half * 0.99, Math.min(half * 0.99, dirX * (distance + 4.5) + perpX * spread));
        const z = Math.max(-half * 0.99, Math.min(half * 0.99, dirZ * (distance + 4.5) + perpZ * spread));
        dummy.position.set(x, this.groundHeightAt(x, z), z);
        dummy.rotation.set(0, rng() * Math.PI, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        tentMesh.setMatrixAt(i, dummy.matrix);
      }
      tentMesh.instanceMatrix.needsUpdate = true;
      group.add(tentMesh);
    }
    this.context.scene.add(group);
    this.gatheringGroup = group;
    this.gatheringCount = count;
    this.gatheringSpecId = spec.id;
  }

  /**
   * Shrink a full preset for a lighter device without deleting species.
   *
   * Taking the first N definitions used to keep the humans of a caravan and
   * drop every camel and horse because they are appended afterwards. This
   * keeps a proportional, evenly-spread slice per kind+role, so a handset
   * still sees a real caravan - just a smaller one - and both cavalry wings
   * remain represented.
   */
  private sampleDefinitions(full: AmbientEntityDefinition[]): AmbientEntityDefinition[] {
    const scale = this.densityScale;
    if (scale >= 1) return full;
    const totals = new Map<string, number>();
    const keyOf = (entity: AmbientEntityDefinition) => `${entity.kind}:${entity.role}`;
    for (const entity of full) {
      const key = keyOf(entity);
      totals.set(key, (totals.get(key) ?? 0) + 1);
    }
    const seen = new Map<string, number>();
    return full.filter((entity) => {
      const key = keyOf(entity);
      const total = totals.get(key) ?? 1;
      const quota = Math.max(1, Math.round(total * scale));
      const index = seen.get(key) ?? 0;
      seen.set(key, index + 1);
      return Math.floor((index + 1) * quota / total) > Math.floor(index * quota / total);
    });
  }

  private async spawnOne(definition: AmbientEntityDefinition, generation: number): Promise<void> {
    // Policy gate (anonymous-contextual, owner directive 2026-12-16): humans
    // require a passed religious review, a registered profile, and must stay
    // outside excluded zones; the closing scene keeps them in the background.
    if (definition.kind === "human") {
      if (definition.religiousReview !== "PASS") return;
      if (!this.profile) return;
      if (isInsideExcludedZone(definition.position[0], definition.position[1], this.profile)) return;
      if (this.profile.backgroundOnly) {
        const minR = this.profile.backgroundMinRadius ?? 36;
        if (Math.hypot(definition.position[0], definition.position[1]) < minR) return;
      }
    }
    const nav = this.navGrid;
    if (!nav || this.disposed) return;
    const requested = new THREE.Vector3(definition.position[0], 0, definition.position[1]);
    const start = nav.nearestWalkable(requested);
    if (!start) {
      console.warn(`[AmbientWorld] No walkable spawn for ${definition.id}; skipped.`);
      return;
    }
    let asset = null;
    try {
      asset = await this.loader.load(definition, this.abort.signal);
    } catch (error) {
      this.assetFailures++;
      console.warn(`[AmbientWorld] Optional asset failed for ${definition.id}; using development fallback.`, error);
      // Asset failures are local to this entity and never reach onUnavailable.
      asset = null;
    }
    if (this.disposed || this.abort.signal.aborted || generation !== this.generation) {
      if (asset) disposeAmbientAsset(asset.root);
      return;
    }

    const visual = this.factory.createFallback(definition);
    let mixer: THREE.AnimationMixer | null = null;
    if (asset) {
      visual.detail.clear();
      visual.detail.add(asset.root);
      visual.developmentFallback = asset.developmentFallback;
      visual.root.userData.developmentFallback = asset.developmentFallback;
      if (asset.animations?.length) {
        mixer = new THREE.AnimationMixer(asset.root);
        for (const clip of asset.animations) mixer.clipAction(clip).play();
      }
    }
    visual.root.position.copy(start);
    if (definition.kind === "bird") visual.root.position.y += 7 + (definition.phase % 3);
    const entity: RuntimeEntity = {
      definition,
      visual,
      path: [],
      pathIndex: 0,
      velocity: new THREE.Vector3(),
      desired: new THREE.Vector3(),
      waitSeconds: definition.phase % 1.4,
      animationPhase: definition.phase,
      enabled: true,
      visible: false,
      lod: "culled",
      mixer,
      ownedAssetRoot: asset?.root ?? null,
      radius: definition.kind === "bird" ? 0.1 : definition.kind === "human" ? 0.36 : definition.kind === "sheep" || definition.kind === "goat" ? 0.32 : 0.72,
      distance: Infinity,
      detailAllowed: false,
      qualityEnabled: true,
      withinActiveRadius: true,
    };
    this.entities.push(entity);
    this.root.add(visual.root);
    this.planNextPath(entity, 1);
    this.applyQualityVisibility();
  }

  private planNextPath(entity: RuntimeEntity, waypointIndex?: number): void {
    if (!this.navGrid || entity.definition.waypoints.length < 2) { entity.path = []; return; }
    const waypoints = entity.definition.waypoints;
    const index = waypointIndex ?? ((entity.pathIndex + 1) % waypoints.length);
    const targetXZ = waypoints[index];
    const target = new THREE.Vector3(targetXZ[0], 0, targetXZ[1]);
    entity.path = this.navGrid.findPath(entity.visual.root.position, target);
    entity.pathIndex = index;
    if (!entity.path.length) entity.waitSeconds = 1.5 + (entity.animationPhase % 1.5);
  }

  update(deltaSeconds: number): void {
    if (this.disposed || !this.initialized) return;
    const perf = this.performance.sample();
    this.frameTimeMs = perf.frameTimeMs;
    this.fps = perf.fps;
    if (perf.quality !== this.appliedQuality) this.applyQualityVisibility();
    if (this.paused || this.reducedMotion || deltaSeconds <= 0) {
      this.animatedEntities = 0;
      this.updateLOD(deltaSeconds);
      return;
    }
    const dt = Math.min(deltaSeconds, 0.05);
    const player = this.context.playerState.position;
    const playerVelocity = this.context.playerState.velocity;
    this.spatial.clear();
    for (const entity of this.entities) {
      if (entity.enabled) this.spatial.insert({ id: entity.definition.id, position: entity.visual.root.position, radius: entity.radius });
    }

    this.animatedEntities = 0;
    this.grandClock += dt;
    this.grandCrowd?.update(dt, this.grandClock, player, this.reducedMotion);
    for (const entity of this.entities) {
      if (!entity.enabled) continue;
      const { definition, visual } = entity;
      const moving = definition.state === "walk" || definition.state === "carry_walk";
      if (moving) this.updateMovement(entity, dt, player, playerVelocity);
      else entity.velocity.multiplyScalar(Math.max(0, 1 - dt * 8));

      entity.animationPhase += dt * (definition.state === "carry_walk" ? 3.6 : 3.2);
      entity.mixer?.update(dt);
      if (entity.lod === "detail") {
        this.animateDetail(entity);
        this.animatedEntities++;
      }
      if (definition.kind === "bird") {
        visual.root.position.y = this.groundHeightAt(visual.root.position.x, visual.root.position.z) + 7 + Math.sin(entity.animationPhase * 0.35) * 0.6;
      }
    }
    this.updateLOD(dt);
  }

  private updateMovement(entity: RuntimeEntity, dt: number, player: THREE.Vector3, playerVelocity: THREE.Vector3): void {
    const { definition, visual } = entity;
    if (entity.waitSeconds > 0) {
      entity.waitSeconds -= dt;
      entity.velocity.multiplyScalar(Math.max(0, 1 - dt * 6));
      return;
    }
    if (!entity.path.length && definition.waypoints.length > 1) {
      this.planNextPath(entity);
      return;
    }
    const target = entity.path[0];
    if (!target) return;
    const dx = target.x - visual.root.position.x;
    const dz = target.z - visual.root.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.55) {
      visual.root.position.x = target.x;
      visual.root.position.z = target.z;
      entity.path.shift();
      if (!entity.path.length) {
        entity.waitSeconds = 0.4 + (entity.animationPhase % 1.8);
        this.planNextPath(entity);
      }
      return;
    }

    const desiredSpeed = definition.speed * (definition.state === "carry_walk" ? 0.9 : 1);
    entity.desired.set((dx / distance) * desiredSpeed, 0, (dz / distance) * desiredSpeed);
    // Bounded local avoidance using adjacent spatial-hash buckets only.
    for (const neighbor of this.spatial.query(visual.root.position, 3.5)) {
      if (neighbor.id === definition.id) continue;
      const nx = visual.root.position.x - neighbor.position.x;
      const nz = visual.root.position.z - neighbor.position.z;
      const d2 = nx * nx + nz * nz;
      const safe = entity.radius + neighbor.radius + 0.45;
      if (d2 <= 1e-5 || d2 >= safe * safe) continue;
      const d = Math.sqrt(d2);
      const strength = (safe - d) / safe;
      entity.desired.x += (nx / d) * strength * desiredSpeed * 1.3;
      entity.desired.z += (nz / d) * strength * desiredSpeed * 1.3;
    }
    const predictedX = player.x + playerVelocity.x * 0.18;
    const predictedZ = player.z + playerVelocity.z * 0.18;
    const px = visual.root.position.x - predictedX;
    const pz = visual.root.position.z - predictedZ;
    const playerDistance = Math.hypot(px, pz);
    const playerSafe = entity.radius + 0.85;
    if (playerDistance > 0.001 && playerDistance < playerSafe) {
      entity.desired.x += (px / playerDistance) * desiredSpeed * 1.8;
      entity.desired.z += (pz / playerDistance) * desiredSpeed * 1.8;
    }

    const acceleration = Math.min(1, dt * 3.2);
    entity.velocity.lerp(entity.desired, acceleration);
    const maxSpeed = desiredSpeed * 1.25;
    if (entity.velocity.length() > maxSpeed) entity.velocity.setLength(maxSpeed);
    const oldX = visual.root.position.x;
    const oldZ = visual.root.position.z;
    const nextX = oldX + entity.velocity.x * dt;
    const nextZ = oldZ + entity.velocity.z * dt;
    if (this.navGrid?.isWalkablePoint(nextX, nextZ)) {
      visual.root.position.x = nextX;
      visual.root.position.z = nextZ;
    } else if (this.navGrid?.isWalkablePoint(nextX, oldZ)) {
      visual.root.position.x = nextX;
      entity.velocity.z = 0;
    } else if (this.navGrid?.isWalkablePoint(oldX, nextZ)) {
      visual.root.position.z = nextZ;
      entity.velocity.x = 0;
    } else {
      entity.velocity.set(0, 0, 0);
      entity.path = [];
      entity.waitSeconds = 0.35;
      return;
    }
    if (definition.kind !== "bird") {
      visual.root.position.y = this.groundHeightAt(visual.root.position.x, visual.root.position.z);
    }
    if (entity.velocity.lengthSq() > 0.01) {
      const targetYaw = Math.atan2(entity.velocity.x, entity.velocity.z);
      let delta = targetYaw - visual.root.rotation.y;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      visual.root.rotation.y += delta * Math.min(1, dt * 6);
    }
  }

  private animateDetail(entity: RuntimeEntity): void {
    const { definition, visual } = entity;
    const phase = entity.animationPhase + definition.phase;
    const moving = definition.state === "walk" || definition.state === "carry_walk";
    const speed = Math.min(1, entity.velocity.length() / Math.max(0.1, definition.speed));

    // A rigged figure owns every joint: a camel paces, a horse nods, a human
    // swings the opposite arm. The generic limb pass below only drives the
    // figures that have no rig of their own.
    if (visual.animate) {
      visual.animate(phase, speed, mapFigureState(definition.state));
    } else {
      for (let i = 0; i < visual.limbs.length; i++) {
        const limb = visual.limbs[i];
        const alternating = i % 2 === 0 ? 1 : -1;
        const pair = Math.floor(i / 2) % 2 === 0 ? 1 : -1;
        const swing = moving ? Math.sin(phase + i * 0.35) * 0.48 * alternating * pair * speed : 0;
        limb.rotation.x = swing;
        if (definition.state === "work" && i === 0) limb.rotation.x = -0.65 + Math.sin(phase * 0.7) * 0.35;
        if (definition.state === "gesture" && i === 0) limb.rotation.z = -0.35 + Math.sin(phase * 0.4) * 0.12;
        if (definition.state === "rest") limb.rotation.x = 0.18;
      }
    }
    for (let i = 0; i < visual.wings.length; i++) {
      visual.wings[i].rotation.z = Math.sin(phase * 3 + i * Math.PI) * 0.55;
    }
  }

  private updateLOD(dt: number): void {
    // Motion/quality can be synced while the essential world is still building,
    // before optional instanced meshes exist.
    if (!this.initialized || this.disposed) return;
    const player = this.context.playerState.position;
    const quality = this.performance.getQuality();
    // Arrival life must be legible from the spawn point: the first buildings
    // and animals sit 12-55m ahead, so the mid silhouette band reaches them
    // on the default (medium) tier instead of culling them into empty sand.
    const detailDistance = quality === "high" ? 34 : quality === "medium" ? 30 : 18;
    const midDistance = quality === "high" ? 90 : quality === "medium" ? 78 : 46;
    // A crowd can be large without a large draw-call bill: only the nearest N
    // entities pay for full segmented meshes. Everyone else in view uses the
    // single-mesh mid silhouette, then the instanced far silhouette. Without
    // this ceiling a hundred-figure column would multiply the scene's draw
    // calls by ten the moment the visitor walked into it. Mid and far stay
    // instanced, so a larger detail ceiling costs mesh count, not draw calls.
    const detailBudget = ambientDetailBudget(quality);
    // Spawn/despawn hysteresis around the profile's active radius: entities
    // appear within activeRadius and only retire beyond 1.25× that radius.
    const activeRadius = this.profile?.tiers[this.populationTier].activeRadiusMeters ?? 999;
    this.detailSelection.length = 0;
    for (const entity of this.entities) {
      entity.distance = entity.visual.root.position.distanceTo(player);
      if (entity.distance <= activeRadius) entity.withinActiveRadius = true;
      else if (entity.distance > activeRadius * 1.25) entity.withinActiveRadius = false;
      entity.enabled = entity.qualityEnabled && entity.withinActiveRadius;
      entity.detailAllowed = false;
      if (entity.enabled && entity.distance <= detailDistance) this.detailSelection.push(entity);
    }
    if (this.detailSelection.length > detailBudget) {
      this.detailSelection.sort((a, b) => a.distance - b.distance);
      this.detailSelection.length = detailBudget;
    }
    for (const entity of this.detailSelection) entity.detailAllowed = true;

    this.visibleEntities = 0;
    for (const entity of this.entities) {
      const distance = entity.distance;
      const previous = entity.lod;
      if (!entity.enabled || distance > 155) entity.lod = "culled";
      else if (entity.detailAllowed) entity.lod = "detail";
      else if (distance <= midDistance) entity.lod = "mid";
      else entity.lod = "far";
      entity.visible = entity.lod !== "culled";
      entity.visual.detail.visible = entity.lod === "detail";
      entity.visual.mid.visible = entity.lod === "mid";
      entity.visual.root.visible = entity.lod === "detail" || entity.lod === "mid";
      if (entity.visible) this.visibleEntities++;
      if (previous !== entity.lod && entity.lod === "detail") this.context.invalidate();
    }
    this.farAccumulator += dt;
    if (this.farAccumulator < 0.2) return;
    this.farAccumulator = 0;
    const counts: Record<AmbientEntityKind, number> = { human: 0, horse: 0, camel: 0, sheep: 0, goat: 0, bird: 0 };
    for (const entity of this.entities) {
      if (entity.lod !== "far") continue;
      const mesh = this.farMeshes.get(entity.definition.kind)!;
      const index = counts[entity.definition.kind]++;
      if (index >= mesh.instanceMatrix.count) continue;
      entity.visual.root.updateMatrix();
      mesh.setMatrixAt(index, entity.visual.root.matrix);
    }
    for (const kind of KINDS) {
      const mesh = this.farMeshes.get(kind)!;
      mesh.count = Math.min(counts[kind], mesh.instanceMatrix.count);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }

  private applyQualityVisibility(): void {
    const quality = this.performance.getQuality();
    this.appliedQuality = quality;
    for (const entity of this.entities) {
      // Quality changes only the visual representation (detail/mid/far LOD),
      // never the authored population. All scene entities remain present inside
      // the device tier's active radius; the closest 8/18/32 use articulated
      // meshes and every other figure uses a compact silhouette/instance.
      entity.qualityEnabled = true;
      entity.enabled = entity.withinActiveRadius;
      if (!entity.enabled) {
        entity.velocity.set(0, 0, 0);
        entity.visual.root.visible = false;
        entity.lod = "culled";
      }
    }
  }

  /** Dynamic cylinders let the existing player controller avoid nearby life. */
  getCollisionShapesNear(position: THREE.Vector3, range = 10): WorldCollisionShape[] {
    const result: WorldCollisionShape[] = [];
    const rangeSq = range * range;
    for (const entity of this.entities) {
      if (!entity.enabled || entity.definition.kind === "bird") continue;
      const p = entity.visual.root.position;
      const dx = p.x - position.x, dz = p.z - position.z;
      if (dx * dx + dz * dz > rangeSq) continue;
      const height = entity.definition.kind === "human" ? 1.8 : entity.definition.kind === "sheep" || entity.definition.kind === "goat" ? 0.8 : 2.2;
      result.push({ type: "cylinder", center: new THREE.Vector3(p.x, p.y + height / 2, p.z), radiusTop: entity.radius, radiusBottom: entity.radius, height });
    }
    return result;
  }

  setQuality(tier: AmbientQualityTier): void {
    this.performance.setQuality(tier);
    this.applyQualityVisibility();
    this.updateLOD(0.2);
    this.context.invalidate();
  }
  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    this.performance.resetClock();
    if (reduced) {
      for (const entity of this.entities) {
        entity.velocity.set(0, 0, 0);
        // Actions stay cached but mixers are not advanced while reduced.
        for (const limb of entity.visual.limbs) limb.rotation.set(0, 0, 0);
        for (const wing of entity.visual.wings) wing.rotation.set(0, 0, 0);
      }
    }
    this.animatedEntities = 0;
    this.updateLOD(0.2);
    this.context.invalidate();
  }
  pause(): void { this.paused = true; this.animatedEntities = 0; this.performance.resetClock(); }
  resume(): void { this.paused = false; this.performance.resetClock(); this.context.invalidate(); }

  getAmbientStats(): AmbientStats {
    let humans = 0, horses = 0, camels = 0, otherAnimals = 0, active = 0, mixers = 0, fallbacks = 0;
    for (const entity of this.entities) {
      if (!entity.enabled) continue;
      active++;
      if (entity.definition.kind === "human") humans++;
      else if (entity.definition.kind === "horse") horses++;
      else if (entity.definition.kind === "camel") camels++;
      else otherAnimals++;
      if (entity.mixer) mixers++;
      if (entity.visual.developmentFallback) fallbacks++;
    }
    return {
      humans, horses, camels, otherAnimals,
      activeEntities: active,
      visibleEntities: this.visibleEntities,
      animatedEntities: this.animatedEntities,
      drawCalls: this.context.renderer.info.render.calls,
      triangles: this.context.renderer.info.render.triangles,
      fps: this.fps,
      frameTimeMs: this.frameTimeMs,
      activeAnimationMixers: mixers,
      qualityTier: this.performance.getQuality(),
      assetFailures: this.assetFailures,
      paused: this.paused,
      reducedMotion: this.reducedMotion,
      activePresets: [...this.activePresets],
      developmentFallbacks: fallbacks,
      policy: this.profile?.policy ?? "no-profile",
      distantGatheringSilhouettes: this.gatheringCount,
      distantGatheringId: this.gatheringSpecId,
      grandCrowdId: this.grandCrowdStats?.specId ?? null,
      grandCrowdHumans: this.grandCrowdStats?.humans ?? 0,
      grandCrowdAnimals: this.grandCrowdStats ? this.grandCrowdStats.horses + this.grandCrowdStats.camels : 0,
      grandCrowdBanners: this.grandCrowdStats?.banners ?? 0,
      grandCrowdChunks: this.grandCrowdStats?.chunks ?? 0,
    };
  }

  /** Bounded diagnostic facts; available only through the opt-in world hook. */
  getDiagnosticSnapshot(): {    navigation: { cellSize: number; columns: number; rows: number } | null;
    entities: Array<{ id: string; role: string; state: string; position: number[]; pathNodes: number; lod: string }>;
  } {
    return {
      navigation: this.navGrid ? { cellSize: this.navGrid.cellSize, columns: this.navGrid.columns, rows: this.navGrid.rows } : null,
      entities: this.entities.slice(0, 96).map((entity) => ({
        id: entity.definition.id,
        role: entity.definition.role,
        state: entity.definition.state,
        position: entity.visual.root.position.toArray().map((n) => Number(n.toFixed(3))),
        pathNodes: entity.path.length,
        lod: entity.lod,
      })),
    };
  }

  private clearEntities(): void {
    for (const entity of this.entities) {
      entity.mixer?.stopAllAction();
      entity.mixer?.uncacheRoot(entity.visual.root);
      entity.visual.root.removeFromParent();
      if (entity.ownedAssetRoot) disposeAmbientAsset(entity.ownedAssetRoot);
    }
    this.entities.length = 0;
    this.spatial.clear();
    for (const mesh of this.farMeshes.values()) mesh.count = 0;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.generation++;
    this.abort.abort();
    this.clearEntities();
    if (this.gatheringGroup) {
      this.gatheringGroup.removeFromParent();
      this.gatheringGroup.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
        }
      });
      this.gatheringGroup = null;
    }
    this.gatheringCount = 0;
    this.gatheringSpecId = null;
    if (this.grandCrowd) {
      this.grandCrowd.dispose();
      this.grandCrowd = null;
      this.grandCrowdStats = null;
    }
    this.root.removeFromParent();
    for (const mesh of this.farMeshes.values()) mesh.dispose();
    this.farMeshes.clear();
    this.activePresets.clear();
    this.navGrid = null;
    this.factory.dispose();
  }
}

/** Map the population vocabulary onto the procedural figure's pose states. */
function mapFigureState(state: AmbientEntityDefinition["state"]): "idle" | "walk" | "gesture" | "work" | "rest" | "carry_walk" | "sit_read" | "work_garden" | "tend_animal" | "draw_water" {
  switch (state) {
    case "walk": return "walk";
    case "carry_walk": return "carry_walk";
    case "work": return "work";
    case "work_garden": return "work_garden";
    case "gesture": return "gesture";
    case "sit_read": return "sit_read";
    case "rest": return "rest";
    case "tend_animal": return "tend_animal";
    case "draw_water": return "draw_water";
    default: return "idle";
  }
}
