/**
 * WorldEnvironment — the living atmosphere that turns a scene into a world.
 *
 * The living world was beautiful but static: one authored sun, one authored
 * haze, cloth that flapped on its own private clock. This module gives every
 * scene a *simulated* environment that the traveller can feel:
 *
 * - A real solar arc. The authored sun position is the anchor at the scene's
 *   opening hour; from there the sun climbs and sets along a believable
 *   trajectory, the sky gradient repaints, the fog cools, the stars come out
 *   and a cool moonlight keeps the ground readable at night.
 * - A wind field with gusts. Speed and direction evolve continuously and the
 *   value is handed to vegetation, cloth, dust and the sand curtain, so every
 *   moving thing in the world agrees about which way the air is blowing.
 * - Weather events. A dust haze, and a rolling haboob (sand curtain) that
 *   crosses the world, swallows the light and raises the wind before it
 *   passes.
 * - Night life. Fireflies rise near the ground once the sun is gone.
 *
 * Everything is deterministic per scene seed, driven by the shared
 * ThreeRuntime frame loop (no second rAF, no competing renderer) and it
 * degrades to a frozen, readable state under reduced motion.
 *
 * Honesty: the environment is an artistic reconstruction of a place, not a
 * meteorological simulation and not a historical claim.
 */

import * as THREE from "three";
import type { WorldSkyUniforms } from "./WorldAtmosphere";
import type {
  WorldSceneConfig,
  WorldGraphicsTier,
  WorldRuntimeContext,
  WorldClimate,
  WorldDayPhase,
  WorldEnvironmentConfig,
  WorldWeather,
} from "./world-types";

export type { WorldClimate, WorldDayPhase, WorldEnvironmentConfig, WorldWeather };

/** A throttled snapshot of the environment for the HUD and diagnostics. */
export interface WorldEnvironmentSnapshot {
  /** Simulated hour of the day (0–24). */
  hour: number;
  /** Coarse phase of the day. */
  phase: WorldDayPhase;
  /** Arabic label for the phase. */
  phaseAr: string;
  /** Current weather. */
  weather: WorldWeather;
  /** Arabic label for the weather. */
  weatherAr: string;
  /** Wind speed in metres per second. */
  windSpeed: number;
  /** Wind bearing in degrees (0 = north, clockwise). */
  windDirectionDeg: number;
  /** Arabic label for the wind direction. */
  windDirectionAr: string;
  /** 0–1 gust intensity. */
  gust: number;
  /** Feels-like temperature in °C (an artistic reading, not a measurement). */
  temperatureC: number;
  /** Visibility in metres. */
  visibility: number;
  /** Solar elevation in degrees (negative = below the horizon). */
  sunElevationDeg: number;
  /** Distance of the advancing sand curtain from the world centre (m), or -1. */
  sandCurtainDistance: number;
}

/** The objects the environment is allowed to modulate. */
export interface WorldEnvironmentTargets {
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  bounce: THREE.DirectionalLight;
  skyDome: THREE.Mesh;
  sunGlow: THREE.Group;
  stars?: THREE.Points | null;
  dustMotes?: THREE.Points | null;
  /** Water surfaces tagged by the life/prop builders. */
  waterSurfaces?: THREE.Object3D[];
}

const PHASE_AR: Record<WorldDayPhase, string> = {
  dawn: "الفجر",
  morning: "الضحى",
  noon: "الظهيرة",
  afternoon: "العصر",
  dusk: "الغروب",
  night: "الليل",
};

const WEATHER_AR: Record<WorldWeather, string> = {
  clear: "صحو",
  haze: "غبار خفيف",
  sandstorm: "عاصفة رملية",
};

const ARABIC_WIND_POINTS = ["شمال", "شمال شرق", "شرق", "جنوب شرق", "جنوب", "جنوب غرب", "غرب", "شمال غرب"];

/** Deterministic PRNG (mulberry32). */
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

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Wind bearing → Arabic compass label. */
function windLabel(degrees: number): string {
  const index = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
  return ARABIC_WIND_POINTS[index];
}

/** Weather personalities: baseline wind, storm chance, temperature offset. */
const CLIMATE_TABLE: Record<WorldClimate, { wind: number; stormChance: number; temp: number }> = {
  arid: { wind: 3.1, stormChance: 0.16, temp: 25 },
  dusty: { wind: 5.0, stormChance: 0.34, temp: 28 },
  clear: { wind: 2.1, stormChance: 0.08, temp: 23 },
};

export class WorldEnvironment {
  private readonly context: WorldRuntimeContext;
  private readonly config: WorldSceneConfig;
  private readonly envConfig: WorldEnvironmentConfig;
  private readonly targets: WorldEnvironmentTargets;
  private readonly random: () => number;

  // ---- simulation state -------------------------------------------------
  private hour: number;
  private readonly startHour: number;
  private readonly cycleMinutes: number;
  private readonly climate: WorldClimate;
  private weather: WorldWeather;
  private weatherTimer = 0;
  private nextWeather: WorldWeather = "clear";
  private readonly forcedWeather: WorldWeather | null;
  private reducedMotion = false;

  private windSpeed = 0;
  private windAngle = 0;
  private gust = 0;
  private readonly windVector = new THREE.Vector3();

  private temperatureC = 25;
  private visibility = 100;

  // ---- solar geometry ---------------------------------------------------
  private readonly baseAzimuth: number;
  /** Peak elevation of this scene's light, taken from the authored sun. */
  private readonly authoredElevationDeg: number;
  private readonly lightDistance: number;
  private sunElevationDeg = 45;

  // ---- visual systems ---------------------------------------------------
  private sandCurtain: THREE.Group | null = null;
  private sandCurtainDistance = -1;
  private moonGlow: THREE.Group | null = null;
  private clouds: THREE.Group | null = null;
  private cloudSprites: THREE.Sprite[] = [];
  private fireflies: THREE.Points | null = null;
  private fireflyPositions: Float32Array | null = null;
  private fireflyPhases: Float32Array | null = null;
  private waterSurfaces: THREE.Object3D[] = [];

  // ---- scratch ----------------------------------------------------------
  private readonly scratchColor = new THREE.Color();
  private readonly scratchHorizon = new THREE.Color();
  private readonly scratchZenith = new THREE.Color();
  private readonly skyVertexY: Float32Array | null = null;
  private lastSkyPaint = -1;
  private lastSkyKey = "";
  private elapsed = 0;

  constructor(
    context: WorldRuntimeContext,
    config: WorldSceneConfig,
    targets: WorldEnvironmentTargets,
    envConfig: WorldEnvironmentConfig = {},
  ) {
    this.context = context;
    this.config = config;
    this.envConfig = envConfig;
    this.targets = targets;
    this.random = mulberry(envConfig.seed ?? config.seed ?? 1337);

    const climate = envConfig.climate ?? (config.biome === "settlement" ? "clear" : config.biome === "dunes" ? "dusty" : "arid");
    this.climate = climate;
    const table = CLIMATE_TABLE[climate];

    this.forcedWeather = envConfig.weather && envConfig.weather !== "auto" ? envConfig.weather : null;
    this.weather = this.forcedWeather ?? "clear";

    this.startHour = THREE.MathUtils.clamp(envConfig.startHour ?? (config.night ? 22 : 16.5), 0, 23.999);
    this.hour = this.startHour;
    this.cycleMinutes = envConfig.cycleMinutes ?? (config.night ? 90 : 42);

    // ---- solar model ------------------------------------------------------
    // The authored sun sets the scene's character: its direction anchors the
    // arc and its elevation becomes the peak of the day. The clock then
    // carries it through a real civil day — sunrise, noon, sunset, night —
    // and after dusk the same light becomes the moon, opposite the sun.
    const sunDir = config.sunPosition.clone().normalize();
    this.baseAzimuth = Math.atan2(sunDir.x, sunDir.z);
    this.authoredElevationDeg = THREE.MathUtils.radToDeg(
      Math.asin(THREE.MathUtils.clamp(sunDir.y, -1, 1)),
    );
    this.lightDistance = Math.max(config.bounds.width, config.bounds.depth) * 1.6;

    // ---- weather schedule -------------------------------------------------
    this.weatherTimer = this.forcedWeather ? Number.POSITIVE_INFINITY : 26 + this.random() * 40;
    this.nextWeather = "haze";

    // ---- sky vertex cache --------------------------------------------------
    const geometry = targets.skyDome.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute("position");
    this.skyVertexY = new Float32Array(position.count);
    for (let i = 0; i < position.count; i++) {
      const radius = (geometry as THREE.SphereGeometry).parameters?.radius ?? 1;
      this.skyVertexY[i] = THREE.MathUtils.clamp(position.getY(i) / radius, 0, 1);
    }

    this.waterSurfaces = targets.waterSurfaces ?? [];
    this.buildMoon();
    this.buildClouds();
    this.buildFireflies();
    if (this.forcedWeather === "sandstorm") this.startSandstorm();
  }

  // ======================================================================
  //  Construction of the environment's own visual systems
  // ======================================================================

  /** A cool moon disc that replaces the sun glow after dusk. */
  private buildMoon(): void {
    const dir = this.config.sunPosition.clone().normalize().multiplyScalar(-1);
    const group = new THREE.Group();
    group.position.copy(dir.multiplyScalar(240));
    const texture = makeGlowTexture(new THREE.Color("#dce8ff"));
    const addSprite = (scale: number, opacity: number, tag: string) => {
      const material = new THREE.SpriteMaterial({
        map: texture,
        color: new THREE.Color("#eaf1ff"),
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(material);
      sprite.scale.setScalar(scale);
      sprite.userData = { glowType: tag };
      group.add(sprite);
    };
    addSprite(14, 0.85, "moon-core");
    addSprite(42, 0.2, "moon-halo");
    group.userData.glowTexture = texture;
    group.visible = false;
    this.targets.scene.add(group);
    this.moonGlow = group;
  }

  /**
   * A living sky.
   *
   * A flat gradient is a painted sky; a sky with weather is a world. Cumulus
   * towers are built from clustered sprites so they read as volume rather
   * than a stretched smear, horizon banks carry the dawn light, and both
   * drift with the same wind that bends the grass and vanish when the
   * sandstorm closes in.
   */
  private buildClouds(): void {
    const bankTexture = makeCloudTexture("bank");
    const cumulusTexture = makeCloudTexture("cumulus");
    if (!bankTexture && !cumulusTexture) return;
    const group = new THREE.Group();
    group.name = "world-cloud-bank";
    const half = Math.max(this.config.bounds.width, this.config.bounds.depth) / 2;
    const radius = half * 2.1;
    const tier = this.context.graphicsTier;
    const clusters = tier === "low" ? 4 : tier === "high" ? 9 : 6;
    const puffTexture = cumulusTexture ?? bankTexture!;

    for (let i = 0; i < clusters; i++) {
      const angle = (i / clusters) * Math.PI * 2 + (this.random() - 0.5) * 0.7;
      const distance = radius * (0.62 + this.random() * 0.4);
      const centreX = Math.cos(angle) * distance;
      const centreZ = Math.sin(angle) * distance;
      const centreY = 70 + this.random() * 52;
      const size = 20 + this.random() * 18;
      const puffs = 3 + Math.floor(this.random() * 3);
      for (let puff = 0; puff < puffs; puff++) {
        const material = new THREE.SpriteMaterial({
          map: puffTexture,
          color: new THREE.Color("#ffffff"),
          transparent: true,
          opacity: 0.22 + this.random() * 0.16,
          depthWrite: false,
          fog: false,
        });
        const sprite = new THREE.Sprite(material);
        const puffScale = size * (0.6 + this.random() * 0.55);
        sprite.position.set(
          centreX + (this.random() - 0.5) * size * 1.5,
          centreY + (this.random() - 0.35) * size * 0.5,
          centreZ + (this.random() - 0.5) * size * 0.8,
        );
        sprite.scale.set(
          puffScale * (1.05 + this.random() * 0.35),
          puffScale * (0.72 + this.random() * 0.2),
          1,
        );
        material.rotation = (this.random() - 0.5) * 0.4;
        sprite.userData = { drift: 0.45 + this.random() * 0.7, depth: distance / radius };
        group.add(sprite);
        this.cloudSprites.push(sprite);
      }
    }

    // Horizon banks: wide, faint, low — the layer that catches dawn colour.
    if (bankTexture) {
      const banks = tier === "low" ? 2 : 3;
      for (let i = 0; i < banks; i++) {
        const angle = (i / banks) * Math.PI * 2 + 0.6;
        const distance = radius * (0.9 + this.random() * 0.3);
        const material = new THREE.SpriteMaterial({
          map: bankTexture,
          color: new THREE.Color("#ffffff"),
          transparent: true,
          opacity: 0.16 + this.random() * 0.12,
          depthWrite: false,
          fog: false,
        });
        const sprite = new THREE.Sprite(material);
        const width = 90 + this.random() * 70;
        sprite.position.set(
          Math.cos(angle) * distance,
          44 + this.random() * 16,
          Math.sin(angle) * distance,
        );
        sprite.scale.set(width, width * (0.22 + this.random() * 0.08), 1);
        sprite.userData = { drift: 0.7 + this.random() * 0.6, depth: distance / radius };
        group.add(sprite);
        this.cloudSprites.push(sprite);
      }
    }

    group.userData.textures = [bankTexture, cumulusTexture].filter(
      (texture): texture is THREE.CanvasTexture => texture !== null,
    );
    this.targets.scene.add(group);
    this.clouds = group;
  }

  /** Fireflies that rise from the ground once the sun is gone. */
  private buildFireflies(): void {
    const count = this.targets.scene && (this.context.graphicsTier === "low" ? 18 : this.context.graphicsTier === "high" ? 70 : 40);
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const halfW = this.config.bounds.width / 2;
    const halfD = this.config.bounds.depth / 2;
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (this.random() - 0.5) * 2 * halfW * 0.9;
      positions[i * 3 + 1] = this.random() * 3.2 + 0.4;
      positions[i * 3 + 2] = (this.random() - 0.5) * 2 * halfD * 0.9;
      phases[i] = this.random() * Math.PI * 2;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: new THREE.Color("#ffd98a"),
      size: 0.16,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    this.targets.scene.add(points);
    this.fireflies = points;
    this.fireflyPositions = positions;
    this.fireflyPhases = phases;
  }

  /**
   * The haboob: a rolling wall of sand that crosses the world upwind.
   *
   * The wall is an arc of a large cylinder whose centre travels with the
   * front; the arc always turns to face the traveller, so the storm reads
   * as a moving front rather than a flat backdrop.
   */
  private startSandstorm(): void {
    if (this.sandCurtain) return;
    const half = Math.max(this.config.bounds.width, this.config.bounds.depth) / 2;
    const group = new THREE.Group();
    const texture = makeSandCurtainTexture();
    const layers = this.context.graphicsTier === "low" ? 2 : 3;
    for (let i = 0; i < layers; i++) {
      const radius = 46 + i * 22;
      const height = 34 + i * 12;
      const geometry = new THREE.CylinderGeometry(radius, radius * 1.08, height, 28, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
      const material = new THREE.MeshBasicMaterial({
        map: texture ?? undefined,
        color: new THREE.Color().setHSL(0.09, 0.42, 0.62 + i * 0.06),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: true,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = height * 0.34;
      mesh.renderOrder = 4 + i;
      group.add(mesh);
    }
    group.userData.texture = texture;
    this.targets.scene.add(group);
    this.sandCurtain = group;
    this.sandCurtainDistance = -(half + 70);
  }

  // ======================================================================
  //  Simulation
  // ======================================================================

  /** Advance the environment. Called once per rendered frame. */
  update(deltaTime: number, elapsedTime: number): void {
    const dt = Math.min(Math.max(deltaTime, 0), 0.1);
    this.elapsed = elapsedTime;

    if (!this.reducedMotion) this.advanceClock(dt);
    this.updateWind(dt, elapsedTime);
    this.updateWeather(dt);
    this.updateSun();
    this.updateSkyAndFog();
    this.updateClouds(dt);
    this.updateWater(elapsedTime);
    this.updateFireflies(dt, elapsedTime);

    // The high cirrus drifts. Under reduced motion the sky holds its pose.
    if (!this.reducedMotion) {
      const sky = this.skyUniforms();
      if (sky) sky.uTime.value = elapsedTime;
    }
  }

  /** Drift the cloud bank downwind and tint it with the current light. */
  private updateClouds(dt: number): void {
    const group = this.clouds;
    if (!group) return;
    const nightFactor = smoothstep(4, -9, this.sunElevationDeg);
    const storm = this.weather === "sandstorm";
    const visibility = storm ? 0 : this.weather === "haze" ? 0.35 : 1;

    for (const sprite of this.cloudSprites) {
      const material = sprite.material as THREE.SpriteMaterial;
      const drift = (sprite.userData.drift as number) ?? 1;
      // The clouds travel with the wind, a little faster high up.
      sprite.position.x += this.windVector.x * dt * 0.35 * drift;
      sprite.position.z += this.windVector.z * dt * 0.35 * drift;
      const half = Math.max(this.config.bounds.width, this.config.bounds.depth) / 2;
      const reach = half * 1.6;
      if (sprite.position.x > reach) sprite.position.x -= reach * 2;
      if (sprite.position.x < -reach) sprite.position.x += reach * 2;
      if (sprite.position.z > reach) sprite.position.z -= reach * 2;
      if (sprite.position.z < -reach) sprite.position.z += reach * 2;

      // Cloud light: warm at the horizon hours, white at noon, blue at night.
      const warm = new THREE.Color(this.config.sunColor);
      const cool = new THREE.Color("#8fa6d8");
      const day = new THREE.Color("#fffaf0");
      const tint = cool.clone().lerp(day, 1 - nightFactor).lerp(warm, (1 - nightFactor) * 0.28);
      // A gentle lift, not a wash: the texture already carries its own light.
      tint.multiplyScalar(1.08);
      material.color.copy(tint);
      const base = (sprite.userData.baseOpacity as number | undefined) ?? material.opacity;
      if (sprite.userData.baseOpacity === undefined) sprite.userData.baseOpacity = base;
      material.opacity = base * visibility * (1 - nightFactor * 0.45);
    }
  }

  /** Move the simulated clock forward and derive the phase label. */
  private advanceClock(dt: number): void {
    if (this.envConfig.frozen || this.cycleMinutes <= 0) return;
    this.hour = (this.hour + (dt / (this.cycleMinutes * 60)) * 24) % 24;
  }

  /** Wind field: a slow direction drift with layered gusts. */
  private updateWind(dt: number, elapsedTime: number): void {
    const table = CLIMATE_TABLE[this.climate];
    // Reduced motion: the air holds a steady, readable state instead of
    // gusting — the world stays legible without constant movement.
    if (this.reducedMotion) {
      this.gust = 0.5;
      this.windSpeed = table.wind;
      this.windVector.set(Math.sin(this.windAngle), 0, Math.cos(this.windAngle)).multiplyScalar(this.windSpeed);
      return;
    }
    const stormBoost = this.weather === "sandstorm" ? 9.5 : this.weather === "haze" ? 1.4 : 0;
    const gustNoise =
      0.5 +
      0.32 * Math.sin(elapsedTime * 0.63 + this.config.seed * 0.01) +
      0.18 * Math.sin(elapsedTime * 1.47 + 2.1);
    this.gust = THREE.MathUtils.clamp(gustNoise, 0, 1);
    const target = table.wind * (0.55 + this.gust * 0.9) + stormBoost;
    // Ease toward the target so gusts arrive as swells, not steps.
    this.windSpeed += (target - this.windSpeed) * Math.min(1, dt * 1.6);
    this.windAngle += Math.sin(elapsedTime * 0.045 + this.config.seed * 0.003) * dt * 0.06;
    this.windVector.set(Math.sin(this.windAngle), 0, Math.cos(this.windAngle)).multiplyScalar(this.windSpeed);
  }

  /** Weather state machine: clear → haze → sandstorm → clear. */
  private updateWeather(dt: number): void {
    if (this.forcedWeather) {
      if (this.forcedWeather === "sandstorm" && this.sandCurtain) this.advanceSandstorm(dt);
      return;
    }
    this.weatherTimer -= dt;
    if (this.weatherTimer > 0) {
      if (this.weather === "sandstorm") this.advanceSandstorm(dt);
      return;
    }

    const table = CLIMATE_TABLE[this.climate];
    if (this.weather === "clear") {
      const roll = this.random();
      if (roll < table.stormChance) {
        this.weather = "sandstorm";
        this.startSandstorm();
        this.weatherTimer = 34 + this.random() * 26;
      } else if (roll < table.stormChance + 0.38) {
        this.weather = "haze";
        this.weatherTimer = 45 + this.random() * 55;
      } else {
        this.weather = "clear";
        this.weatherTimer = 55 + this.random() * 90;
      }
    } else if (this.weather === "haze") {
      const roll = this.random();
      if (roll < table.stormChance * 0.8) {
        this.weather = "sandstorm";
        this.startSandstorm();
        this.weatherTimer = 34 + this.random() * 26;
      } else {
        this.weather = "clear";
        this.weatherTimer = 60 + this.random() * 90;
      }
    } else {
      this.weather = "haze";
      this.weatherTimer = 30 + this.random() * 40;
      this.sandCurtainDistance = -1;
    }
  }

  /** Move the sand front across the world and fade it in/out. */
  private advanceSandstorm(dt: number): void {
    if (!this.sandCurtain) return;
    const half = Math.max(this.config.bounds.width, this.config.bounds.depth) / 2;
    const travel = half * 2 + 140;
    const speed = Math.max(2.4, this.windSpeed * 0.55);
    this.sandCurtainDistance += speed * dt;
    if (this.sandCurtainDistance > half + 70) {
      this.sandCurtainDistance = half + 70;
    }
    // Fade in at the upwind edge, out once the front has crossed the world.
    const t = THREE.MathUtils.clamp((this.sandCurtainDistance + half + 70) / travel, 0, 1);
    const fade = Math.sin(Math.min(1, t * 1.15) * Math.PI);
    const children = this.sandCurtain.children;
    for (let i = 0; i < children.length; i++) {
      const mesh = children[i] as THREE.Mesh;
      const material = mesh.material as THREE.MeshBasicMaterial;
      material.opacity = fade * (0.42 - i * 0.09);
    }
    this.sandCurtain.visible = fade > 0.01;
  }

  /** Position and colour the sun (or the moon, after dusk). */
  private updateSun(): void {
    const elevation = this.solarElevation(this.hour);
    this.sunElevationDeg = elevation;
    const isNight = elevation < 0;
    // After dusk the light source is the moon: opposite the sun, at the
    // mirrored height, so the night still has a direction to come from.
    const elevationRad = THREE.MathUtils.degToRad(Math.abs(elevation));
    const azimuth =
      this.baseAzimuth +
      ((this.hour - this.startHour) * Math.PI) / 12 +
      (isNight ? Math.PI : 0);
    const dir = new THREE.Vector3(
      Math.sin(azimuth) * Math.cos(elevationRad),
      Math.sin(elevationRad),
      Math.cos(azimuth) * Math.cos(elevationRad),
    );

    const { sun, hemi, bounce } = this.targets;
    const dayFactor = smoothstep(-6, 14, elevation);
    const nightFactor = smoothstep(4, -9, elevation);
    const stormDim = this.weather === "sandstorm" ? 0.35 : this.weather === "haze" ? 0.82 : 1;
    // A device without shadows needs more ambient fill, because nothing else
    // models the forms.
    const shadowFill = this.context.shadowsEnabled ? 1 : 1.34;

    // The sun light becomes moonlight once the sun is below the horizon.
    const warm = new THREE.Color("#ffb066");
    const noon = new THREE.Color(this.config.sunColor);
    const moon = new THREE.Color("#9fb8ff");
    const lightColor = warm.clone().lerp(noon, smoothstep(2, 34, elevation)).lerp(moon, nightFactor);
    const intensity = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.34, this.config.sunIntensity, dayFactor),
      0.3,
      nightFactor,
    ) * stormDim;

    sun.color.copy(lightColor);
    sun.intensity = Math.max(0.08, intensity);
    sun.position.copy(dir).multiplyScalar(this.lightDistance);

    // Warm bounce from the anti-sun side keeps shadow faces alive.
    bounce.color.copy(lightColor).lerp(new THREE.Color(this.config.groundColor), 0.5);
    bounce.intensity = THREE.MathUtils.lerp(0.22, 0.42, dayFactor) * stormDim * shadowFill + nightFactor * 0.16;
    bounce.position.copy(dir).negate().setY(Math.abs(dir.y) * 0.6).multiplyScalar(this.lightDistance * 0.6);

    // Ambient fill: never so dark that the traveller loses the ground.
    const skyFill = this.scratchHorizon.clone().lerp(new THREE.Color(this.config.skyColor), 0.35);
    hemi.color.copy(skyFill);
    hemi.intensity = THREE.MathUtils.lerp(0.40, 0.62, dayFactor) * stormDim * shadowFill;

    // The sky follows the same light: the disc, the halo and the warm band
    // around the sun's bearing all move with the solar arc.
    const sky = this.skyUniforms();
    if (sky) {
      sky.uSunDirection.value.copy(dir);
      sky.uSunColor.value.copy(lightColor);
      sky.uSunIntensity.value = Math.max(0, dayFactor) * stormDim;
    }

    // Sun/moon glow follow the light and change character after dusk.
    const glow = this.targets.sunGlow;
    glow.position.copy(dir).multiplyScalar(260);
    const sprites = glow.children.filter((child) => child instanceof THREE.Sprite) as THREE.Sprite[];
    for (const sprite of sprites) {
      const material = sprite.material as THREE.SpriteMaterial;
      material.color.copy(lightColor);
      material.opacity = (sprite.userData.glowType === "sun-core" ? 0.95 : sprite.userData.glowType === "sun-ring" ? 0.32 : 0.14) * (1 - nightFactor) * stormDim;
    }
    glow.visible = nightFactor < 0.98;

    if (this.moonGlow) {
      // After dusk the light direction IS the moon's direction.
      this.moonGlow.position.copy(dir).multiplyScalar(240);
      const moonSprites = this.moonGlow.children.filter((child) => child instanceof THREE.Sprite) as THREE.Sprite[];
      for (const sprite of moonSprites) {
        const material = sprite.material as THREE.SpriteMaterial;
        material.opacity = (sprite.userData.glowType === "moon-core" ? 0.8 : 0.18) * nightFactor;
      }
      this.moonGlow.visible = nightFactor > 0.05;
    }
  }

  /** Repaint the sky dome, the fog and the scene background. */
  private updateSkyAndFog(): void {
    const dayFactor = smoothstep(-6, 16, this.sunElevationDeg);
    const nightFactor = smoothstep(4, -9, this.sunElevationDeg);
    const dawnFactor = smoothstep(-6, 4, this.sunElevationDeg) * (1 - smoothstep(6, 20, this.sunElevationDeg));

    const dayZenith = new THREE.Color(this.config.skyColor)
      // Lift the authored sky out of the murk: the palette stays in the
      // scene's family, but daylight has to read as daylight. The lift stays
      // gentle - a strongly brightened zenith reads as a washed-out sky,
      // which is the one flaw the street shots kept showing.
      .lerp(new THREE.Color("#8fb0d6"), 0.34)
      .multiplyScalar(1.02);
    const nightZenith = new THREE.Color("#0b1230");
    const duskZenith = new THREE.Color("#3d4b78");
    const zenith = nightZenith.clone().lerp(duskZenith, dawnFactor).lerp(dayZenith, dayFactor);

    const dayHorizon = new THREE.Color(this.config.fogColor).lerp(new THREE.Color(this.config.sunColor), 0.44);
    const nightHorizon = new THREE.Color("#141d3d");
    const duskHorizon = new THREE.Color("#e58a4e");
    const horizon = nightHorizon.clone().lerp(duskHorizon, dawnFactor).lerp(dayHorizon, dayFactor);

    const stormTint = new THREE.Color("#c79a63");
    const hazeTint = new THREE.Color("#d8b487");
    if (this.weather === "sandstorm") {
      horizon.lerp(stormTint, 0.72);
      zenith.lerp(stormTint, 0.5);
    } else if (this.weather === "haze") {
      horizon.lerp(hazeTint, 0.4);
      zenith.lerp(hazeTint, 0.16);
    }

    // Repaint the dome only when the palette actually moved.
    const key = `${horizon.getHexString()}|${zenith.getHexString()}`;
    if (key !== this.lastSkyKey || this.elapsed - this.lastSkyPaint > 1.5) {
      this.lastSkyKey = key;
      this.lastSkyPaint = this.elapsed;
      this.paintSky(horizon, zenith);
    }

    const scene = this.targets.scene;
    if (scene.background instanceof THREE.Color) scene.background.copy(horizon);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(horizon);
      const stormFactor = this.weather === "sandstorm" ? 0.22 : this.weather === "haze" ? 0.68 : 1;
      const nightFactor2 = 1 - nightFactor * 0.42;
      scene.fog.far = Math.max(30, this.config.fogFar * stormFactor * nightFactor2);
      scene.fog.near = Math.max(1, this.config.fogNear * (this.weather === "sandstorm" ? 0.6 : 1));
    }

    this.visibility = scene.fog instanceof THREE.Fog ? scene.fog.far : this.config.fogFar;

    // Motes drift with the wind and take the light's colour.
    const motes = this.targets.dustMotes;
    if (motes) {
      const material = (motes.userData as { motesMaterial?: THREE.ShaderMaterial }).motesMaterial;
      if (material) {
        if (material.uniforms.uWind) material.uniforms.uWind.value.copy(this.windVector);
        if (material.uniforms.uWindStrength) {
          material.uniforms.uWindStrength.value = THREE.MathUtils.clamp(this.windSpeed / 12, 0, 1.4);
        }
        if (material.uniforms.uColor) {
          material.uniforms.uColor.value.copy(this.scratchColor.copy(this.targets.sun.color).lerp(new THREE.Color("#b9c8ff"), nightFactor * 0.8));
        }
      }
    }

    // Stars fade in with the night.
    const stars = this.targets.stars;
    if (stars) {
      const material = (stars.userData as { starsMaterial?: THREE.ShaderMaterial }).starsMaterial;
      if (material?.uniforms.uDim) material.uniforms.uDim.value = nightFactor;
      stars.visible = nightFactor > 0.03;
    }

    // Temperature: an artistic reading of the place, not a measurement.
    const table = CLIMATE_TABLE[this.climate];
    const targetTemp = table.temp + dayFactor * 12 - nightFactor * 9 - (this.weather === "sandstorm" ? 3 : 0);
    this.temperatureC += (targetTemp - this.temperatureC) * 0.02;
  }

  /**
   * The sky's own uniforms, when the dome is the lit one. The environment
   * paints them; the dome's vertex colours stay as a fallback.
   */
  private skyUniforms(): WorldSkyUniforms | null {
    const uniforms = (this.targets.skyDome.userData as { skyUniforms?: WorldSkyUniforms }).skyUniforms;
    return uniforms ?? null;
  }

  /** Rewrite the sky dome's vertex colours from the live palette. */
  private paintSky(horizon: THREE.Color, zenith: THREE.Color): void {
    const sky = this.skyUniforms();
    if (sky) {
      // The lit sky: the palette lives in uniforms, so the gradient is smooth
      // per pixel instead of stepping between the dome's vertices.
      sky.uHorizon.value.copy(horizon);
      sky.uZenith.value.copy(zenith);
      sky.uHaze.value = this.weather === "sandstorm" ? 1 : this.weather === "haze" ? 0.68 : 0.3;
      sky.uCirrus.value = this.weather === "sandstorm" ? 0.08 : this.weather === "haze" ? 0.22 : 0.62;
      return;
    }
    const geometry = this.targets.skyDome.geometry as THREE.BufferGeometry;
    const colors = geometry.getAttribute("color") as THREE.BufferAttribute | undefined;
    if (!colors || !this.skyVertexY) return;
    const warm = new THREE.Color(this.config.sunColor);
    for (let i = 0; i < this.skyVertexY.length; i++) {
      const y = this.skyVertexY[i];
      const t = Math.pow(y, 0.42);
      const c = this.scratchColor.copy(horizon).lerp(zenith, t);
      // A warm band hugs the horizon — the haze layer that catches the sun.
      c.lerp(warm, Math.pow(y, 5.5) * 0.45);
      colors.setXYZ(i, c.r, c.g, c.b);
    }
    colors.needsUpdate = true;
  }

  /** Animate every tagged water surface with travelling ripples. */
  private updateWater(elapsedTime: number): void {
    for (const surface of this.waterSurfaces) {
      const mesh = surface as THREE.Mesh;
      const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
      if (!geometry) continue;
      const position = geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
      if (!position) continue;
      const base = (mesh.userData.waterBase as Float32Array | undefined) ?? null;
      if (!base) continue;
      for (let i = 0; i < position.count; i++) {
        const x = base[i * 3];
        const y = base[i * 3 + 1];
        const radius = Math.hypot(x, y);
        const wave =
          Math.sin(radius * 5.5 - elapsedTime * 2.4) * 0.012 +
          Math.sin(x * 7.0 + elapsedTime * 1.7) * 0.006 +
          Math.sin(y * 6.2 - elapsedTime * 2.1) * 0.006;
        position.setZ(i, base[i * 3 + 2] + wave);
      }
      position.needsUpdate = true;
    }
  }

  /** Fireflies drift and blink once the sun has gone. */
  private updateFireflies(dt: number, elapsedTime: number): void {
    const points = this.fireflies;
    const positions = this.fireflyPositions;
    const phases = this.fireflyPhases;
    if (!points || !positions || !phases) return;
    const material = points.material as THREE.PointsMaterial;
    const nightFactor = smoothstep(4, -9, this.sunElevationDeg);
    const visible = nightFactor > 0.15 && this.weather !== "sandstorm";
    points.visible = visible;
    material.opacity += ((visible ? nightFactor * 0.85 : 0) - material.opacity) * Math.min(1, dt * 2);
    if (!visible || this.reducedMotion) return;

    for (let i = 0; i < phases.length; i++) {
      const phase = phases[i];
      const baseX = positions[i * 3];
      const baseZ = positions[i * 3 + 2];
      positions[i * 3] = baseX + Math.sin(elapsedTime * 0.7 + phase) * 1.4 + this.windVector.x * 0.12;
      positions[i * 3 + 1] = 0.5 + Math.abs(Math.sin(elapsedTime * 0.45 + phase * 1.7)) * 2.6;
      positions[i * 3 + 2] = baseZ + Math.cos(elapsedTime * 0.6 + phase * 1.3) * 1.4 + this.windVector.z * 0.12;
    }
    (points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }

  /**
   * Solar elevation (degrees) for a given hour of the simulated day.
   *
   * A real civil day: the light rises around 06:00, peaks at noon, sets at
   * 18:00, and goes negative through the night — where it is read as the
   * moon's height instead.
   */
  private solarElevation(hour: number): number {
    const dayProgress = (hour - 6) / 12;
    return this.authoredElevationDeg * Math.sin(Math.PI * dayProgress);
  }

  // ======================================================================
  //  Public surface
  // ======================================================================

  /** Current wind vector (m/s) — shared with vegetation, cloth and dust. */
  getWind(): THREE.Vector3 {
    return this.windVector;
  }

  /** Wind strength normalised for animation amplitudes (0–1.5). */
  getWindStrength(): number {
    return THREE.MathUtils.clamp(this.windSpeed / 9, 0, 1.5);
  }

  /** Current environment snapshot for the HUD and diagnostics. */
  getSnapshot(): WorldEnvironmentSnapshot {
    const phase = this.phaseOf(this.hour, this.sunElevationDeg);
    const windDegrees = (THREE.MathUtils.radToDeg(Math.atan2(this.windVector.x, this.windVector.z)) + 360) % 360;
    return {
      hour: this.hour,
      phase,
      phaseAr: PHASE_AR[phase],
      weather: this.weather,
      weatherAr: WEATHER_AR[this.weather],
      windSpeed: this.windSpeed,
      windDirectionDeg: windDegrees,
      windDirectionAr: windLabel(windDegrees),
      gust: this.gust,
      temperatureC: this.temperatureC,
      visibility: this.visibility,
      sunElevationDeg: this.sunElevationDeg,
      sandCurtainDistance: this.sandCurtain ? this.sandCurtainDistance : -1,
    };
  }

  /** Coarse phase of the day from the hour and the solar elevation. */
  private phaseOf(hour: number, elevation: number): WorldDayPhase {
    if (elevation < -6) return "night";
    if (elevation < 8) return hour < 12 ? "dawn" : "dusk";
    if (hour < 11) return "morning";
    if (hour < 14) return "noon";
    return "afternoon";
  }

  /** Freeze the simulation under reduced motion. */
  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.windSpeed = CLIMATE_TABLE[this.climate].wind;
      this.windVector.set(Math.sin(this.windAngle), 0, Math.cos(this.windAngle)).multiplyScalar(this.windSpeed);
    }
  }

  /** Release every resource the environment created. */
  dispose(): void {
    if (this.sandCurtain) {
      this.sandCurtain.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
      const texture = this.sandCurtain.userData.texture as THREE.Texture | undefined;
      texture?.dispose();
      this.targets.scene.remove(this.sandCurtain);
      this.sandCurtain = null;
    }
    if (this.moonGlow) {
      this.moonGlow.traverse((obj) => {
        if (obj instanceof THREE.Sprite) obj.material.dispose();
      });
      (this.moonGlow.userData.glowTexture as THREE.Texture | undefined)?.dispose();
      this.targets.scene.remove(this.moonGlow);
      this.moonGlow = null;
    }
    if (this.fireflies) {
      this.fireflies.geometry.dispose();
      (this.fireflies.material as THREE.Material).dispose();
      this.targets.scene.remove(this.fireflies);
      this.fireflies = null;
    }
    if (this.clouds) {
      for (const sprite of this.cloudSprites) (sprite.material as THREE.Material).dispose();
      const textures = this.clouds.userData.textures as THREE.Texture[] | undefined;
      if (textures) for (const texture of textures) texture.dispose();
      else (this.clouds.userData.texture as THREE.Texture | undefined)?.dispose();
      this.targets.scene.remove(this.clouds);
      this.clouds = null;
      this.cloudSprites = [];
    }
  }
}

/** Soft radial glow texture (generated, never downloaded). */
function makeGlowTexture(color: THREE.Color): THREE.CanvasTexture | null {
  if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.18, `rgba(${r},${g},${b},0.9)`);
  gradient.addColorStop(0.45, `rgba(${r},${g},${b},0.32)`);
  gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * The cloud textures: a wide bank with a flattish base, and a domed cumulus
 * tower. Both carry a lit crown, a shadowed belly and a torn edge, so the
 * sprites read as weather rather than as cotton wool. Painted in three
 * passes — shadow, body, rim light.
 */
function makeCloudTexture(variant: "bank" | "cumulus" = "bank"): THREE.CanvasTexture | null {
  if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
  const cumulus = variant === "cumulus";
  const width = cumulus ? 384 : 512;
  const height = cumulus ? 384 : 256;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, width, height);
  const random = mulberry(cumulus ? 8821 : 4477);

  const puffsData: Array<{ x: number; y: number; r: number }> = [];
  if (cumulus) {
    // A dome: tall in the middle, shoulders falling away, small side puffs.
    const puffs = 11;
    for (let i = 0; i < puffs; i++) {
      const t = i / (puffs - 1);
      const angle = Math.PI * (0.1 + t * 0.8);
      const dome = Math.sin(angle);
      const r = height * (0.09 + 0.17 * dome) * (0.85 + random() * 0.4);
      puffsData.push({
        x: width * (0.5 + Math.cos(angle) * 0.33 * (0.75 + random() * 0.4)),
        y: height * (0.64 - dome * 0.28 * (0.7 + random() * 0.5)),
        r,
      });
    }
    for (let i = 0; i < 4; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const r = height * (0.06 + random() * 0.07);
      puffsData.push({
        x: width * (0.5 + side * (0.3 + random() * 0.14)),
        y: height * (0.56 + random() * 0.12),
        r,
      });
    }
  } else {
    // The bank: a row of overlapping puffs with a flattish base.
    const puffs = 26;
    for (let i = 0; i < puffs; i++) {
      const t = i / (puffs - 1);
      const x = width * (0.08 + t * 0.84) + (random() - 0.5) * width * 0.06;
      const baseY = height * (0.62 + random() * 0.1);
      const r = height * (0.16 + random() * 0.24) * (0.6 + Math.sin(t * Math.PI) * 0.7);
      const y = baseY - r * (0.35 + random() * 0.45);
      puffsData.push({ x, y, r });
    }
  }

  // ---- pass 1: the shadowed belly, offset downward ----
  for (const puff of puffsData) {
    const { x, y, r } = puff;
    const gradient = ctx.createRadialGradient(x, y + r * 0.42, r * 0.05, x, y + r * 0.42, r * 1.05);
    gradient.addColorStop(0, "rgba(96,104,124,0.85)");
    gradient.addColorStop(0.55, "rgba(120,128,148,0.42)");
    gradient.addColorStop(1, "rgba(140,148,166,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.42, r * (1.15 + random() * 0.45), r * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- pass 2: the lit body ----
  for (const puff of puffsData) {
    const { x, y, r } = puff;
    const gradient = ctx.createRadialGradient(x, y - r * 0.18, r * 0.08, x, y - r * 0.18, r);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.45, "rgba(252,250,246,0.86)");
    gradient.addColorStop(0.78, "rgba(238,238,242,0.36)");
    gradient.addColorStop(1, "rgba(232,234,242,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(x, y, r * (1.15 + random() * 0.5), r, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- pass 3: the rim light along the crown ----
  ctx.globalCompositeOperation = "lighter";
  for (const puff of puffsData) {
    const { x, y, r } = puff;
    const gradient = ctx.createRadialGradient(x, y - r * 0.45, r * 0.04, x, y - r * 0.45, r * 0.62);
    gradient.addColorStop(0, "rgba(255,250,238,0.55)");
    gradient.addColorStop(1, "rgba(255,250,238,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.45, r * 0.72, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";

  // Feather the silhouette: the bank fades top and bottom, the cumulus keeps
  // its flat base but never ends in a hard horizontal line.
  const fade = ctx.getImageData(0, 0, width, height);
  const data = fade.data;
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const idx = (py * width + px) * 4;
      const v = py / height;
      const vertical = cumulus
        ? 1 - Math.pow(Math.max(0, (v - 0.78) / 0.22), 1.4)
        : 1 - Math.pow(Math.abs(v * 2 - 1), 2.2);
      const edge = Math.sin((px / width) * Math.PI);
      data[idx + 3] = Math.round(data[idx + 3] * vertical * (0.45 + edge * 0.55));
    }
  }
  ctx.putImageData(fade, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * The sand curtain's alpha map: a dense body at the bottom that frays into
 * streaks at the top, so the front reads as boiling dust rather than a wall.
 */
function makeSandCurtainTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  const random = mulberry(9182);
  const image = ctx.createImageData(size, size);
  const data = image.data;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const v = py / size;
      // Dense at the ground, fraying upward.
      const body = Math.pow(1 - v, 1.7);
      const streak = 0.55 + 0.45 * Math.sin(px * 0.18 + random() * 0.4);
      const grain = 0.75 + random() * 0.25;
      const alpha = THREE.MathUtils.clamp(body * streak * grain, 0, 1);
      const idx = (py * size + px) * 4;
      data[idx] = 236;
      data[idx + 1] = 206;
      data[idx + 2] = 158;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
