/**
 * WorldDetails — the ground truth of a place, up close.
 *
 * A beautiful horizon is not a lived-in world. What sells the ground is the
 * clutter you only notice when you walk: loose stones, dry grass tufts,
 * thorn scrub, the crumbs of a landscape that has weather and animals.
 *
 * Everything here is instanced (three draw calls for thousands of objects),
 * deterministic per scene seed, and the vegetation is bent by the *live*
 * wind vector from WorldEnvironment — so when a gust rolls through the
 * desert, the grass answers it.
 */

import * as THREE from "three";
import type { WorldSceneConfig, WorldGraphicsTier } from "./world-types";
import { getWorldViewpointIds, resolveWorldViewpoint } from "./WorldViewpoints";

/** Options for the detail scatter. */
export interface WorldDetailsOptions {
  config: WorldSceneConfig;
  /** Terrain sampler — every detail sits on the real ground. */
  sampler: (x: number, z: number) => number;
  graphicsTier: WorldGraphicsTier;
  /**
   * Multiplier on decorative density, resolved by the world's graphics
   * profile. The tier sets the base density; this lets a phone keep the
   * place readable instead of blank, without the desktop count.
   */
  detailScale?: number;
  /** Wind vector shared with the environment (updated every frame). */
  wind: THREE.Vector3;
}

/** The built detail field. */
export interface WorldDetails {
  group: THREE.Group;
  /** Total number of scattered objects (for diagnostics). */
  count: number;
  /** Per-kind counts (for diagnostics and tests). */
  breakdown: { pebbles: number; tufts: number; shrubs: number };
  /** Advance the wind animation. */
  update(deltaTime: number, elapsedTime: number, wind: THREE.Vector3): void;
  /** Freeze the sway under reduced motion. */
  setReducedMotion(reduced: boolean): void;
  /** Release every geometry, material and texture. */
  dispose(): void;
}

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

/** Shared uniforms for every swaying material. */
interface SwayUniforms {
  uTime: { value: number };
  uWind: { value: THREE.Vector3 };
  uSway: { value: number };
}

/**
 * Inject a world-space wind sway into a standard material.
 *
 * The displacement grows with the blade's height, so the base stays planted
 * and only the tips move — the way dry grass actually behaves.
 *
 * Every material gets its OWN `uSway` uniform (grass bends more than scrub)
 * while sharing the same clock and wind vector objects.
 */
function applyWindSway(
  material: THREE.MeshStandardMaterial,
  shared: { uTime: { value: number }; uWind: { value: THREE.Vector3 } },
  sway: number,
): void {
  const uniforms: SwayUniforms = {
    uTime: shared.uTime,
    uWind: shared.uWind,
    uSway: { value: sway },
  };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWind = uniforms.uWind;
    shader.uniforms.uSway = uniforms.uSway;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform float uTime;
         uniform vec3 uWind;
         uniform float uSway;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         #ifdef USE_INSTANCING
           vec3 swayOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
         #else
           vec3 swayOrigin = vec3(0.0);
         #endif
         float swayHeight = max(transformed.y, 0.0);
         float swayPhase = uTime * 1.7 + swayOrigin.x * 0.31 + swayOrigin.z * 0.23;
         float swayWave = sin(swayPhase) * 0.62 + sin(swayPhase * 2.17 + 1.1) * 0.38;
         float swayBend = swayHeight * swayHeight * uSway * swayWave;
         transformed.x += uWind.x * swayBend;
         transformed.z += uWind.z * swayBend;
         transformed.y -= (abs(uWind.x) + abs(uWind.z)) * swayBend * 0.18;`,
      );
  };
  material.customProgramCacheKey = () => "world-detail-sway-v1";
  material.userData.swayUniforms = uniforms;
  material.userData.swayAmount = sway;
}

/**
 * Build one tuft of dry grass: a handful of tapered, slightly bent blades
 * fanning out from a common root.
 */
function createTuftGeometry(random: () => number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const blades = 5 + Math.floor(random() * 4);
  for (let b = 0; b < blades; b++) {
    const angle = (b / blades) * Math.PI * 2 + random() * 0.7;
    const height = 0.28 + random() * 0.34;
    const width = 0.016 + random() * 0.014;
    const lean = 0.18 + random() * 0.34;
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const perpX = -dirZ;
    const perpZ = dirX;
    const midX = dirX * lean * height * 0.5;
    const midZ = dirZ * lean * height * 0.5;
    const tipX = dirX * lean * height;
    const tipZ = dirZ * lean * height;
    const midY = height * 0.58;

    // Two quads: root → mid → tip.
    const verts: number[] = [
      -perpX * width, 0, -perpZ * width,
      perpX * width, 0, perpZ * width,
      midX - perpX * width * 0.62, midY, midZ - perpZ * width * 0.62,
      midX + perpX * width * 0.62, midY, midZ + perpZ * width * 0.62,
      tipX, height, tipZ,
    ];
    const indices = [0, 1, 2, 1, 3, 2, 2, 3, 4];
    for (const index of indices) {
      positions.push(verts[index * 3], verts[index * 3 + 1], verts[index * 3 + 2]);
      normals.push(0, 1, 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Density per biome — a settlement is swept clean and paved with grit, a
 * dune field is sparse and wind-worn, a rocky plain is littered with stone.
 */
const BIOME_DENSITY: Record<
  string,
  { pebble: number; tuft: number; shrub: number; minPebble: number; minTuft: number; minShrub: number }
> = {
  settlement: { pebble: 46, tuft: 110, shrub: 300, minPebble: 260, minTuft: 60, minShrub: 70 },
  dunes: { pebble: 58, tuft: 62, shrub: 210, minPebble: 320, minTuft: 140, minShrub: 90 },
  "rocky-plain": { pebble: 34, tuft: 74, shrub: 140, minPebble: 420, minTuft: 160, minShrub: 120 },
  wadi: { pebble: 40, tuft: 56, shrub: 150, minPebble: 380, minTuft: 180, minShrub: 110 },
  "mountain-pass": { pebble: 32, tuft: 58, shrub: 120, minPebble: 340, minTuft: 150, minShrub: 130 },
};

/**
 * Build the detail field for a scene: loose stones, dry grass and thorn
 * scrub, all resting on the real terrain height.
 */
export function createWorldDetails(options: WorldDetailsOptions): WorldDetails {
  const { config, sampler, graphicsTier } = options;
  const group = new THREE.Group();
  group.name = "world-ground-details";
  const random = mulberry((config.seed ?? 1337) + 4242);

  const halfW = config.bounds.width / 2;
  const halfD = config.bounds.depth / 2;
  const area = config.bounds.width * config.bounds.depth;
  let reducedMotion = false;

  const density = BIOME_DENSITY[config.biome ?? "dunes"] ?? BIOME_DENSITY.dunes;
  const tierScale = graphicsTier === "high" ? 1.35 : graphicsTier === "low" ? 0.55 : 1;
  const detailScale = THREE.MathUtils.clamp(options.detailScale ?? 1, 0.2, 1.5);

  const pebbleCount = Math.round(
    THREE.MathUtils.clamp(
      THREE.MathUtils.clamp((area / density.pebble) * tierScale, density.minPebble, 2200) * detailScale,
      24,
      2200,
    ),
  );
  const tuftCount = Math.round(
    THREE.MathUtils.clamp(
      THREE.MathUtils.clamp((area / density.tuft) * tierScale, density.minTuft, 1600) * detailScale,
      16,
      1600,
    ),
  );
  const shrubCount = Math.round(
    THREE.MathUtils.clamp(
      THREE.MathUtils.clamp((area / density.shrub) * tierScale, density.minShrub, 520) * detailScale,
      8,
      520,
    ),
  );

  const swayShared = {
    uTime: { value: 0 },
    uWind: { value: options.wind.clone() },
  };

  // ---- pebbles ------------------------------------------------------------
  const pebbleGeometry = new THREE.IcosahedronGeometry(0.13, 0);
  const pebbleMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.rockColor ?? "#8a755c").lerp(new THREE.Color(config.groundColor), 0.35),
    roughness: 0.96,
    metalness: 0,
    // A sun-turned pebble has no lit face at all; without a whisper of
    // self-illumination every backlit stone collapses to a black chip.
    emissive: new THREE.Color("#33261a"),
    emissiveIntensity: 0.4,
  });
  const pebbles = new THREE.InstancedMesh(pebbleGeometry, pebbleMaterial, pebbleCount);
  pebbles.name = "world-detail-pebbles";
  pebbles.castShadow = false;
  pebbles.receiveShadow = true;
  const pebbleMatrix = new THREE.Matrix4();
  const pebbleQuaternion = new THREE.Quaternion();
  const pebbleScale = new THREE.Vector3();
  const pebblePosition = new THREE.Vector3();
  const pebbleColor = new THREE.Color();
  for (let i = 0; i < pebbleCount; i++) {
    const x = (random() - 0.5) * 2 * halfW * 0.98;
    const z = (random() - 0.5) * 2 * halfD * 0.98;
    const size = 0.55 + random() * 1.15;
    pebblePosition.set(x, sampler(x, z) + 0.03 * size, z);
    pebbleQuaternion.setFromEuler(new THREE.Euler(random() * 0.6, random() * Math.PI * 2, random() * 0.6));
    pebbleScale.set(size * (0.7 + random() * 0.6), size * (0.45 + random() * 0.4), size * (0.7 + random() * 0.6));
    pebbleMatrix.compose(pebblePosition, pebbleQuaternion, pebbleScale);
    pebbles.setMatrixAt(i, pebbleMatrix);
    pebbleColor.set(config.rockColor ?? "#8a755c").lerp(new THREE.Color("#d8c3a0"), random() * 0.45);
    pebbles.setColorAt(i, pebbleColor);
  }
  pebbles.instanceMatrix.needsUpdate = true;
  if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true;
  group.add(pebbles);

  // ---- dry grass tufts ----------------------------------------------------
  const tuftGeometry = createTuftGeometry(random);
  const tuftMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#a08a55"),
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
    // Dry blades are thin enough to glow when the low sun is behind them.
    // Without a little self-illumination they collapse into black wires
    // scattered over the sand at every sunset viewpoint.
    emissive: new THREE.Color("#4a3a1c"),
    emissiveIntensity: 0.5,
  });
  applyWindSway(tuftMaterial, swayShared, 0.5);
  const tufts = new THREE.InstancedMesh(tuftGeometry, tuftMaterial, tuftCount);
  tufts.name = "world-detail-tufts";
  tufts.castShadow = false;
  tufts.receiveShadow = true;
  const tuftMatrix = new THREE.Matrix4();
  const tuftScale = new THREE.Vector3();
  const tuftColor = new THREE.Color();
  for (let i = 0; i < tuftCount; i++) {
    const x = (random() - 0.5) * 2 * halfW * 0.96;
    const z = (random() - 0.5) * 2 * halfD * 0.96;
    const size = 0.55 + random() * 1.05;
    // Tufts cluster in patches — a bare desert with occasional life.
    const clustered = random() < 0.42;
    const px = clustered ? x + (random() - 0.5) * 2.4 : x;
    const pz = clustered ? z + (random() - 0.5) * 2.4 : z;
    tuftMatrix.makeTranslation(px, sampler(px, pz) - 0.02, pz);
    tuftScale.set(size, size * (0.8 + random() * 0.7), size);
    tuftMatrix.scale(tuftScale);
    tufts.setMatrixAt(i, tuftMatrix);
    tuftColor.set("#a08a55").lerp(new THREE.Color("#6f7a44"), random() * 0.5);
    tufts.setColorAt(i, tuftColor);
  }
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  group.add(tufts);

  // ---- thorn scrub --------------------------------------------------------
  // Scrub is the one detail kind big enough to swallow a camera at close
  // range, so it alone keeps clear of the authored footprints and of every
  // vantage point. A viewpoint that opens against the shadow side of a bush
  // three metres away reads as a black boulder parked on the lens; pebbles
  // and tufts at the feet are ground truth and stay welcome there.
  const shrubClearZones: Array<{ x: number; z: number; r: number }> = [];
  for (const landmark of config.landmarks ?? []) {
    shrubClearZones.push({
      x: landmark.position.x,
      z: landmark.position.z,
      r: (landmark.radius ?? 10) + 3,
    });
  }
  for (const id of getWorldViewpointIds(config)) {
    const viewpoint = resolveWorldViewpoint(config, id);
    shrubClearZones.push({ x: viewpoint.position.x, z: viewpoint.position.z, r: 6.5 });
  }
  const shrubGeometry = new THREE.IcosahedronGeometry(0.42, 0);
  shrubGeometry.scale(1, 0.62, 1);
  const shrubMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#5f6340"),
    roughness: 1,
    metalness: 0,
    flatShading: true,
    // Thorn scrub seen against the sun is mostly shadow side. Without a
    // little self-illumination it reads at arm's length as a black rock,
    // not as a bush.
    emissive: new THREE.Color("#2a3319"),
    emissiveIntensity: 0.55,
  });
  applyWindSway(shrubMaterial, swayShared, 0.11);
  const shrubs = new THREE.InstancedMesh(shrubGeometry, shrubMaterial, shrubCount);
  shrubs.name = "world-detail-shrubs";
  shrubs.castShadow = false;
  shrubs.receiveShadow = true;
  const shrubMatrix = new THREE.Matrix4();
  const shrubQuaternion = new THREE.Quaternion();
  const shrubScale = new THREE.Vector3();
  const shrubPosition = new THREE.Vector3();
  const shrubColor = new THREE.Color();
  for (let i = 0; i < shrubCount; i++) {
    let x = (random() - 0.5) * 2 * halfW * 0.9;
    let z = (random() - 0.5) * 2 * halfD * 0.9;
    // Push (never reject) out of the authored clearances: the population
    // count and the seed sequence stay intact, the bush simply grows beside
    // the composition instead of inside it. Two passes — leaving one disc
    // can enter the next.
    for (let pass = 0; pass < 2; pass += 1) {
      let moved = false;
      for (const zone of shrubClearZones) {
        const dx = x - zone.x;
        const dz = z - zone.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= zone.r) continue;
        const nx = distance > 1e-4 ? dx / distance : Math.cos(zone.x + zone.z);
        const nz = distance > 1e-4 ? dz / distance : Math.sin(zone.x + zone.z);
        x = zone.x + nx * (zone.r + 1);
        z = zone.z + nz * (zone.r + 1);
        moved = true;
      }
      if (!moved) break;
    }
    const size = 0.5 + random() * 1.0;
    shrubPosition.set(x, sampler(x, z) + 0.16 * size, z);
    shrubQuaternion.setFromEuler(new THREE.Euler(0, random() * Math.PI * 2, 0));
    shrubScale.set(size * (0.8 + random() * 0.5), size * (0.7 + random() * 0.6), size * (0.8 + random() * 0.5));
    shrubMatrix.compose(shrubPosition, shrubQuaternion, shrubScale);
    shrubs.setMatrixAt(i, shrubMatrix);
    shrubColor.set("#5f6340").lerp(new THREE.Color("#8a7346"), random() * 0.5);
    shrubs.setColorAt(i, shrubColor);
  }
  shrubs.instanceMatrix.needsUpdate = true;
  if (shrubs.instanceColor) shrubs.instanceColor.needsUpdate = true;
  group.add(shrubs);

  return {
    group,
    count: pebbleCount + tuftCount + shrubCount,
    breakdown: { pebbles: pebbleCount, tufts: tuftCount, shrubs: shrubCount },
    update: (_deltaTime: number, elapsedTime: number, wind: THREE.Vector3) => {
      swayShared.uWind.value.copy(wind);
      if (!reducedMotion) swayShared.uTime.value = elapsedTime;
    },
    setReducedMotion: (reduced: boolean) => {
      reducedMotion = reduced;
      if (reduced) swayShared.uTime.value = 0;
    },
    dispose: () => {
      pebbleGeometry.dispose();
      pebbleMaterial.dispose();
      tuftGeometry.dispose();
      tuftMaterial.dispose();
      shrubGeometry.dispose();
      shrubMaterial.dispose();
      pebbles.dispose();
      tufts.dispose();
      shrubs.dispose();
      group.clear();
    },
  };
}
