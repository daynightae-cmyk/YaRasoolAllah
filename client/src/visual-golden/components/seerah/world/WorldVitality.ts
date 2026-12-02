/**
 * WorldVitality — the small, living motions that make a place feel inhabited.
 *
 * The environment module owns the big clock: sun, sky, fog, wind, weather.
 * This module owns the life that answers it:
 *
 * - **Dawn and dusk flocks** crossing the sky, wings beating out of phase.
 * - **Dust devils** lifting sand off the plain at midday, drifting downwind.
 * - **Ground mist** that pools before sunrise and burns off with the sun.
 * - **Shooting stars** on clear nights, rare enough to be a gift.
 *
 * Everything is procedural, deterministic from the scene seed, and cheap:
 * one instanced mesh for the birds, two point clouds for the devils, a few
 * transparent planes for the mist, one line for the meteors. Nothing here
 * owns a renderer or a frame loop; the world runtime ticks it.
 *
 * Honesty: these are atmosphere, not documentation. The HUD says so.
 */

import * as THREE from "three";
import type {
  WorldGraphicsTier,
  WorldSceneConfig,
  WorldWeather,
} from "./world-types";

export interface WorldVitalityInput {
  /** Simulated hour of the day (0-24). */
  hour: number;
  /** Sun elevation in degrees (negative at night). */
  sunElevationDeg: number;
  /** Current weather state. */
  weather: WorldWeather;
  /** Live wind vector in the XZ plane. */
  wind: THREE.Vector3;
  /** Wind strength 0-1. */
  windStrength: number;
  /** Visibility in metres. */
  visibility: number;
}

export interface WorldVitalitySnapshot {
  /** Birds currently in the air. */
  birds: number;
  /** Dust devils currently turning. */
  dustDevils: number;
  /** Mist sheets currently visible. */
  mist: number;
  /** A meteor is crossing the sky right now. */
  shootingStar: boolean;
  /** One short Arabic line describing what is alive at this moment. */
  labelAr: string;
}

type VitalityBiome = NonNullable<WorldSceneConfig["biome"]>;

/**
 * Every place keeps its own kind of life. The dunes raise kites and devils,
 * the settlement keeps doves over the roofs, the wadi gathers water birds and
 * low mist, the mountain keeps its raptors high above the stone. Same engine,
 * different pulse.
 */
interface VitalityProfile {
  /** Flock altitude range, in metres. */
  birdAltitude: [number, number];
  /** Orbit radius range, in metres. */
  birdRadius: [number, number];
  /** Bird colour: doves read paler than desert kites. */
  birdColor: string;
  /** Dust devils this place can raise at midday. */
  devils: number;
  labels: {
    dawn: string;
    dusk: string;
    day: string;
    mist: string;
    night: string;
    calm: string;
    storm: string;
  };
}

const VITALITY_PROFILES: Record<VitalityBiome, VitalityProfile> = {
  dunes: {
    birdAltitude: [34, 54],
    birdRadius: [26, 52],
    birdColor: "#2a241c",
    devils: 3,
    labels: {
      dawn: "طيور الصحراء تعبر أول الضوء",
      dusk: "طيور الصحراء تعود مع آخر الضوء",
      day: "دوّامة غبار تدور على الكثبان",
      mist: "ضباب الفجر يزحف على الرمل",
      night: "ليل الصحراء يلمع بالنجوم",
      calm: "الرمل ساكن ينتظر الريح",
      storm: "الريح تسد الأفق ولا حياة ظاهرة",
    },
  },
  settlement: {
    birdAltitude: [16, 27],
    birdRadius: [14, 30],
    birdColor: "#6f6558",
    devils: 1,
    labels: {
      dawn: "حمام المدينة يطير فوق الأسطح",
      dusk: "حمام المدينة يعود إلى أعشاشه",
      day: "غبار السوق يتحرك بين البيوت",
      mist: "ندى الفجر على طرق المدينة",
      night: "ليل المدينة يهمس في الأزقة",
      calm: "المدينة تتنفس بهدوء",
      storm: "الريح تخفي بيوت المدينة",
    },
  },
  wadi: {
    birdAltitude: [24, 42],
    birdRadius: [18, 38],
    birdColor: "#3a3a30",
    devils: 2,
    labels: {
      dawn: "طيور الماء تعبر الوادي",
      dusk: "طيور الماء تعود إلى الماء",
      day: "غبار الوادي يسير مع الريح",
      mist: "ضباب الوادي قبل الفجر",
      night: "ليل الوادي يسكن بين الصخور",
      calm: "ماء الوادي يلمع في السكون",
      storm: "عاصفة الوادي تحجب الصخور",
    },
  },
  "rocky-plain": {
    birdAltitude: [46, 70],
    birdRadius: [30, 58],
    birdColor: "#2f2a22",
    devils: 1,
    labels: {
      dawn: "طيور الجبل تحلق فوق الحرار",
      dusk: "طيور الجبل تعود إلى الصخر",
      day: "غبار الحصى يزحف على السهل",
      mist: "ضباب خفيف يلتصق بالحجارة",
      night: "ليل الجبل بارد وصافٍ",
      calm: "الحرة ساكنة تحت الشمس",
      storm: "الغبار يمحو معالم الحرة",
    },
  },
  oasis: {
    birdAltitude: [18, 31],
    birdRadius: [14, 32],
    birdColor: "#556052",
    devils: 1,
    labels: {
      dawn: "طيور العين تحوم على الماء",
      dusk: "طيور العين تعود إلى النخيل",
      day: "غبار خفيف بين النخيل",
      mist: "بخار العين يتصاعد عند الفجر",
      night: "ليل العين يلمع كالمرآة",
      calm: "النخيل يصغي إلى الماء",
      storm: "الريح تضرب النخيل",
    },
  },
  "mountain-pass": {
    birdAltitude: [52, 78],
    birdRadius: [28, 54],
    birdColor: "#332d24",
    devils: 1,
    labels: {
      dawn: "طيور الجبل تعبر الممر",
      dusk: "طيور الجبل تودّع الضوء",
      day: "ريح الممر تحمل الغبار",
      mist: "سحاب منخفض يلمس الصخر",
      night: "ليل الممر صافٍ وبارد",
      calm: "الصخر يصمت في العلو",
      storm: "الريح تصفر في الممر",
    },
  },
};

function profileFor(biome: WorldSceneConfig["biome"]): VitalityProfile {
  return VITALITY_PROFILES[biome ?? "dunes"];
}

/** Deterministic PRNG (mulberry32). */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** The bird: two wing triangles meeting at a shallow V. */
function createBirdGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  // A body point at +Z, wing tips raised at ±X, trailing edge at -Z.
  const vertices = new Float32Array([
    // left wing
    0, 0, 0.24, -0.62, 0.16, -0.06, 0, 0, -0.18,
    // right wing
    0, 0, 0.24, 0, 0, -0.18, 0.62, 0.16, -0.06,
  ]);
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Soft, streaky alpha for a sheet of ground mist. */
function createMistTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const random = mulberry(5150);
  ctx.clearRect(0, 0, size, size);

  // A soft core with a ragged edge: several overlapping radial washes.
  for (let i = 0; i < 18; i += 1) {
    const x = size * (0.2 + random() * 0.6);
    const y = size * (0.25 + random() * 0.5);
    const r = size * (0.16 + random() * 0.26);
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, "rgba(255,255,255,0.5)");
    gradient.addColorStop(0.55, "rgba(255,255,255,0.22)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // A gentle vignette so the plane never shows a square edge.
  const fade = ctx.getImageData(0, 0, size, size);
  const data = fade.data;
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const idx = (py * size + px) * 4;
      const dx = (px / size) * 2 - 1;
      const dy = (py / size) * 2 - 1;
      const radial = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
      data[idx + 3] = Math.round(data[idx + 3] * Math.pow(radial, 0.7));
    }
  }
  ctx.putImageData(fade, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface BirdFlock {
  centre: THREE.Vector3;
  radius: number;
  speed: number;
  phase: number;
  birds: Array<{ angle: number; lift: number; scale: number; flap: number; offset: number }>;
}

export class WorldVitality {
  private readonly config: WorldSceneConfig;
  private readonly scene: THREE.Scene;
  private readonly groundAt: (x: number, z: number) => number;
  private readonly tier: WorldGraphicsTier;
  private readonly densityScale: number;
  private readonly random: () => number;
  private readonly profile: VitalityProfile;

  private readonly group = new THREE.Group();
  private readonly disposables: Array<() => void> = [];

  private birdMesh: THREE.InstancedMesh | null = null;
  private birdMaterial: THREE.MeshBasicMaterial | null = null;
  private readonly flocks: BirdFlock[] = [];
  private birdFade = 0;

  private readonly devils: Array<{
    origin: THREE.Vector3;
    spin: number;
    phase: number;
    points: THREE.Points | null;
    heights: Float32Array;
    angles: Float32Array;
    radii: Float32Array;
    speed: number;
  }> = [];
  private devilFade = 0;

  private mistMesh: THREE.Mesh | null = null;
  private mistMaterial: THREE.MeshBasicMaterial | null = null;
  private mistFade = 0;

  private meteor: THREE.Line | null = null;
  private meteorMaterial: THREE.LineBasicMaterial | null = null;
  private meteorStart = new THREE.Vector3();
  private meteorEnd = new THREE.Vector3();
  private meteorT = 1;
  private nextMeteorAt = 8;

  /** The clock state the labels read, refreshed every frame. */
  private sunElevationDeg = 0;
  private hour = 12;
  private storm = false;

  private reducedMotion = false;

  constructor(
    config: WorldSceneConfig,
    scene: THREE.Scene,
    groundAt: (x: number, z: number) => number,
    tier: WorldGraphicsTier,
    densityScale = 1,
  ) {
    this.config = config;
    this.scene = scene;
    this.groundAt = groundAt;
    this.tier = tier;
    this.densityScale = THREE.MathUtils.clamp(densityScale, 0.3, 1);
    this.profile = profileFor(config.biome);
    this.random = mulberry((config.seed ?? 1337) + 907);
    this.group.name = "world-vitality";

    this.buildFlocks();
    this.buildDustDevils();
    this.buildMist();
    this.buildMeteor();

    scene.add(this.group);
  }

  // ---------------------------------------------------------------------
  // Construction
  // ---------------------------------------------------------------------

  private buildFlocks(): void {
    const flockCount = this.tier === "low" ? 1 : 2;
    const baseBirds = this.tier === "low" ? 6 : this.tier === "high" ? 10 : 8;
    const birdsPerFlock = Math.max(3, Math.round(baseBirds * this.densityScale));
    const total = flockCount * birdsPerFlock;
    const geometry = createBirdGeometry();
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.profile.birdColor),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, total);
    mesh.name = "world-birds";
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    const half = Math.max(this.config.bounds.width, this.config.bounds.depth) / 2;
    const [minAltitude, maxAltitude] = this.profile.birdAltitude;
    const [minRadius, maxRadius] = this.profile.birdRadius;
    for (let f = 0; f < flockCount; f += 1) {
      const angle = this.random() * Math.PI * 2;
      const distance = half * (0.18 + this.random() * 0.3);
      const flock: BirdFlock = {
        centre: new THREE.Vector3(
          Math.cos(angle) * distance,
          minAltitude + this.random() * (maxAltitude - minAltitude),
          Math.sin(angle) * distance,
        ),
        radius: minRadius + this.random() * (maxRadius - minRadius),
        speed: (0.05 + this.random() * 0.035) * (this.random() > 0.5 ? 1 : -1),
        phase: this.random() * Math.PI * 2,
        birds: [],
      };
      for (let b = 0; b < birdsPerFlock; b += 1) {
        flock.birds.push({
          angle: (b / birdsPerFlock) * Math.PI * 2 + (this.random() - 0.5) * 0.5,
          lift: (this.random() - 0.5) * 6,
          scale: 0.8 + this.random() * 0.7,
          flap: this.random() * Math.PI * 2,
          offset: (this.random() - 0.5) * 5,
        });
      }
      this.flocks.push(flock);
    }

    this.birdMesh = mesh;
    this.birdMaterial = material;
    this.group.add(mesh);
    this.disposables.push(() => {
      geometry.dispose();
      material.dispose();
    });
  }

  private buildDustDevils(): void {
    const tierCap = this.tier === "low" ? 1 : this.tier === "high" ? 3 : 2;
    const count = Math.max(
      1,
      Math.min(this.profile.devils, tierCap, Math.round(tierCap * this.densityScale)),
    );
    const half = Math.max(this.config.bounds.width, this.config.bounds.depth) / 2;
    const perDevil = this.tier === "low" ? 90 : 150;
    for (let i = 0; i < count; i += 1) {
      const angle = this.random() * Math.PI * 2;
      const distance = half * (0.15 + this.random() * 0.5);
      const origin = new THREE.Vector3(
        Math.cos(angle) * distance,
        0,
        Math.sin(angle) * distance,
      );
      origin.y = this.groundAt(origin.x, origin.z);

      const positions = new Float32Array(perDevil * 3);
      const heights = new Float32Array(perDevil);
      const angles = new Float32Array(perDevil);
      const radii = new Float32Array(perDevil);
      for (let p = 0; p < perDevil; p += 1) {
        heights[p] = Math.pow(this.random(), 1.35) * 6.4;
        angles[p] = this.random() * Math.PI * 2;
        radii[p] = 0.35 + this.random() * 0.9;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const material = new THREE.PointsMaterial({
        color: new THREE.Color("#d9bd93"),
        size: this.tier === "low" ? 0.42 : 0.34,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: true,
      });
      const points = new THREE.Points(geometry, material);
      points.name = `world-dust-devil-${i}`;
      points.frustumCulled = false;
      this.group.add(points);
      this.devils.push({
        origin,
        spin: (0.9 + this.random() * 0.7) * (this.random() > 0.5 ? 1 : -1),
        phase: this.random() * Math.PI * 2,
        points,
        heights,
        angles,
        radii,
        speed: 0.6 + this.random() * 0.9,
      });
      this.disposables.push(() => {
        geometry.dispose();
        material.dispose();
      });
    }
  }

  private buildMist(): void {
    if (this.tier === "low") return;
    const texture = createMistTexture();
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#cfd8e2"),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      ...(texture ? { map: texture } : {}),
      fog: true,
    });
    const size = 46;
    const geometry = new THREE.PlaneGeometry(size, size);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "world-dawn-mist";
    mesh.rotation.x = -Math.PI / 2;
    const half = Math.max(this.config.bounds.width, this.config.bounds.depth) / 2;
    mesh.position.set(0, this.groundAt(0, 0) + 1.1, half * 0.05);
    mesh.renderOrder = 2;
    this.group.add(mesh);
    this.mistMesh = mesh;
    this.mistMaterial = material;
    this.disposables.push(() => {
      geometry.dispose();
      material.dispose();
      texture?.dispose();
    });
  }

  private buildMeteor(): void {
    if (this.tier === "low") return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(6), 3),
    );
    const material = new THREE.LineBasicMaterial({
      color: new THREE.Color("#fff3d6"),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geometry, material);
    line.name = "world-meteor";
    line.frustumCulled = false;
    line.visible = false;
    this.group.add(line);
    this.meteor = line;
    this.meteorMaterial = material;
    this.disposables.push(() => {
      geometry.dispose();
      material.dispose();
    });
  }

  // ---------------------------------------------------------------------
  // Frame
  // ---------------------------------------------------------------------

  update(dt: number, elapsed: number, input: WorldVitalityInput): void {
    const storm = input.weather === "sandstorm";
    this.storm = storm;
    this.sunElevationDeg = input.sunElevationDeg;
    this.hour = input.hour;
    const night = smoothstep(2, -8, input.sunElevationDeg);
    const dawnFade = this.flockFade(input.hour);
    const birdTarget = storm || this.reducedMotion ? 0 : dawnFade;
    this.birdFade += (birdTarget - this.birdFade) * Math.min(1, dt * 1.2);
    this.updateBirds(elapsed, storm ? 0 : this.birdFade);

    const devilTarget =
      !this.reducedMotion && !storm && input.visibility > 200 &&
      input.sunElevationDeg > 6 && input.windStrength > 0.12
        ? smoothstep(0.12, 0.45, input.windStrength)
        : 0;
    this.devilFade += (devilTarget - this.devilFade) * Math.min(1, dt * 0.8);
    this.updateDustDevils(dt, elapsed, input);

    const mistTarget =
      !this.reducedMotion && !storm
        ? smoothstep(13, 4, input.sunElevationDeg) * smoothstep(-7, -1, input.sunElevationDeg)
        : 0;
    this.mistFade += (mistTarget - this.mistFade) * Math.min(1, dt * 0.6);
    this.updateMist(dt, input);

    this.updateMeteor(dt, elapsed, input, night);
  }

  /** Birds fly at first light and again as the day cools. */
  private flockFade(hour: number): number {
    const dawn = smoothstep(4.6, 5.6, hour) * smoothstep(8.4, 7.2, hour);
    const dusk = smoothstep(15.9, 16.9, hour) * smoothstep(19.4, 18.2, hour);
    return Math.max(dawn, dusk);
  }

  private updateBirds(elapsed: number, fade: number): void {
    const mesh = this.birdMesh;
    if (!mesh || !this.birdMaterial) return;
    mesh.visible = fade > 0.01;
    this.birdMaterial.opacity = 0.62 * fade;
    if (!mesh.visible) return;

    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const position = new THREE.Vector3();
    let index = 0;

    for (const flock of this.flocks) {
      const orbit = flock.phase + elapsed * flock.speed;
      for (const bird of flock.birds) {
        const angle = orbit + bird.angle;
        position.set(
          flock.centre.x + Math.cos(angle) * (flock.radius + bird.offset),
          flock.centre.y + bird.lift + Math.sin(angle * 2.2 + bird.flap) * 0.9,
          flock.centre.z + Math.sin(angle) * (flock.radius + bird.offset),
        );
        // Face the direction of travel; flap by scaling the wing height.
        euler.set(0, -angle + (flock.speed > 0 ? Math.PI / 2 : -Math.PI / 2), 0);
        quaternion.setFromEuler(euler);
        const flap = 0.35 + Math.abs(Math.sin(elapsed * 6.4 + bird.flap)) * 0.9;
        scale.set(bird.scale, bird.scale * flap, bird.scale);
        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(index, matrix);
        index += 1;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  private updateDustDevils(dt: number, elapsed: number, input: WorldVitalityInput): void {
    if (this.devilFade <= 0.01) {
      for (const devil of this.devils) if (devil.points) devil.points.visible = false;
      return;
    }
    const half = Math.max(this.config.bounds.width, this.config.bounds.depth) / 2;
    const reach = half * 0.92;
    for (const devil of this.devils) {
      const points = devil.points;
      if (!points) continue;
      points.visible = true;
      const material = points.material as THREE.PointsMaterial;
      material.opacity = 0.55 * this.devilFade;

      // The whole column wanders downwind, slower than the wind itself.
      devil.origin.x += input.wind.x * dt * devil.speed * 0.55;
      devil.origin.z += input.wind.z * dt * devil.speed * 0.55;
      if (devil.origin.x > reach) devil.origin.x = -reach;
      if (devil.origin.x < -reach) devil.origin.x = reach;
      if (devil.origin.z > reach) devil.origin.z = -reach;
      if (devil.origin.z < -reach) devil.origin.z = reach;
      const groundY = this.groundAt(devil.origin.x, devil.origin.z);

      const positions = points.geometry.getAttribute("position") as THREE.BufferAttribute;
      const array = positions.array as Float32Array;
      for (let i = 0; i < devil.heights.length; i += 1) {
        const height = devil.heights[i];
        const angle =
          devil.angles[i] +
          elapsed * devil.spin * (1.1 - height / 9) +
          devil.phase;
        const radius = devil.radii[i] * (0.5 + height * 0.16);
        array[i * 3] = devil.origin.x + Math.cos(angle) * radius;
        array[i * 3 + 1] = groundY + height + Math.sin(angle * 3 + i) * 0.12;
        array[i * 3 + 2] = devil.origin.z + Math.sin(angle) * radius;
      }
      positions.needsUpdate = true;
    }
  }

  private updateMist(dt: number, input: WorldVitalityInput): void {
    const mesh = this.mistMesh;
    if (!mesh || !this.mistMaterial) return;
    mesh.visible = this.mistFade > 0.01;
    if (!mesh.visible) return;
    this.mistMaterial.opacity = 0.34 * this.mistFade;
    // Tint the mist with the light that is about to arrive.
    const warm = new THREE.Color(this.config.sunColor);
    const cool = new THREE.Color("#cfd8e2");
    this.mistMaterial.color.copy(cool).lerp(warm, 0.35);
    mesh.position.x += input.wind.x * dt * 0.25;
    mesh.position.z += input.wind.z * dt * 0.25;
    const half = Math.max(this.config.bounds.width, this.config.bounds.depth) / 2;
    if (mesh.position.x > half * 0.6) mesh.position.x = -half * 0.6;
    if (mesh.position.x < -half * 0.6) mesh.position.x = half * 0.6;
    if (mesh.position.z > half * 0.6) mesh.position.z = -half * 0.6;
    if (mesh.position.z < -half * 0.6) mesh.position.z = half * 0.6;
    mesh.position.y = this.groundAt(mesh.position.x, mesh.position.z) + 1.1;
  }

  private updateMeteor(
    dt: number,
    elapsed: number,
    input: WorldVitalityInput,
    night: number,
  ): void {
    const line = this.meteor;
    const material = this.meteorMaterial;
    if (!line || !material) return;

    if (this.reducedMotion || night < 0.55 || input.weather !== "clear") {
      line.visible = false;
      this.meteorT = 1;
      return;
    }

    if (this.meteorT >= 1) {
      if (elapsed < this.nextMeteorAt) return;
      // A short, bright fall across the upper sky.
      const angle = this.random() * Math.PI * 2;
      const radius = 150;
      const startHeight = 90 + this.random() * 50;
      this.meteorStart.set(
        Math.cos(angle) * radius,
        startHeight,
        Math.sin(angle) * radius,
      );
      this.meteorEnd.set(
        this.meteorStart.x - Math.cos(angle + 0.9) * (40 + this.random() * 30),
        startHeight * (0.55 + this.random() * 0.15),
        this.meteorStart.z - Math.sin(angle + 0.9) * (40 + this.random() * 30),
      );
      this.meteorT = 0;
      line.visible = true;
      const positions = line.geometry.getAttribute("position") as THREE.BufferAttribute;
      const array = positions.array as Float32Array;
      array[0] = this.meteorStart.x;
      array[1] = this.meteorStart.y;
      array[2] = this.meteorStart.z;
      array[3] = this.meteorEnd.x;
      array[4] = this.meteorEnd.y;
      array[5] = this.meteorEnd.z;
      positions.needsUpdate = true;
      this.nextMeteorAt = elapsed + 14 + this.random() * 30;
    }

    this.meteorT = Math.min(1, this.meteorT + dt / 0.85);
    // Fade in fast, out slow.
    const t = this.meteorT;
    material.opacity = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
    line.visible = t < 1;
  }

  getSnapshot(): WorldVitalitySnapshot {
    const birds = this.birdFade > 0.05
      ? this.flocks.reduce((sum, flock) => sum + flock.birds.length, 0)
      : 0;
    const dustDevils = this.devilFade > 0.05 ? this.devils.length : 0;
    const mist = this.mistFade > 0.05 && this.mistMesh ? 1 : 0;
    const shootingStar = this.meteor !== null && this.meteor.visible;
    return {
      birds,
      dustDevils,
      mist,
      shootingStar,
      labelAr: this.labelFor(
        { birds, dustDevils, mist, shootingStar },
        this.sunElevationDeg < 0,
        this.storm,
        this.hour,
      ),
    };
  }

  private labelFor(
    snapshot: Omit<WorldVitalitySnapshot, "labelAr">,
    night: boolean,
    storm: boolean,
    hour: number,
  ): string {
    const labels = this.profile.labels;
    if (storm) return labels.storm;
    if (snapshot.shootingStar) return labels.night;
    if (snapshot.birds > 0) return hour < 12 ? labels.dawn : labels.dusk;
    if (snapshot.dustDevils > 0) return labels.day;
    if (snapshot.mist > 0) return labels.mist;
    if (night) return labels.night;
    return labels.calm;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.birdFade = 0;
      this.devilFade = 0;
      this.mistFade = 0;
      if (this.meteor) this.meteor.visible = false;
    }
  }

  dispose(): void {
    this.scene.remove(this.group);
    for (const dispose of this.disposables) dispose();
    this.disposables.length = 0;
    this.birdMesh = null;
    this.birdMaterial = null;
    this.mistMesh = null;
    this.mistMaterial = null;
    this.meteor = null;
    this.meteorMaterial = null;
    this.flocks.length = 0;
    this.devils.length = 0;
  }
}
