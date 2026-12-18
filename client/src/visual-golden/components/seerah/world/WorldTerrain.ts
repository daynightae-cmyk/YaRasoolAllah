/**
 * WorldTerrain — Procedural terrain generation for the Living Seerah World.
 *
 * Features:
 * - Deterministic fractal noise heightfield
 * - Multiple terrain biomes (dunes, rocky plains, oasis, wadi, settlement)
 * - PBR materials with vertex color blending
 * - Instanced rocks, vegetation, debris
 * - Collision shapes extraction for physics
 * - LOD support for performance
 * - Graphics tier adaptation
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createPalmCrownGeometry, LOW_DETAIL_PALM_FROND } from "./PalmFronds";
import type {
  WorldSceneConfig,
  WorldCollisionShape,
  WorldGraphicsTier,
  WorldPathProfile,
} from "./world-types";
import { normalizeWorldPaths } from "./world-types";
import { createProceduralTexture, createSandNormalTexture } from "./WorldTextures";
import { getWorldViewpointIds, resolveWorldViewpoint } from "./WorldViewpoints";

/** Deterministic pseudo-random generator (mulberry32). */
function mulberry(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth noise with fractal Brownian motion. */
function makeFBM(random: () => number, octaves = 4) {
  const size = 256;
  const lattice = new Float32Array(size * size);
  for (let i = 0; i < lattice.length; i++) lattice[i] = random();
  const at = (x: number, y: number) =>
    lattice[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  const smooth = (t: number) => t * t * (3 - 2 * t);

  return (x: number, z: number, frequency = 1, amplitude = 1) => {
    let value = 0;
    let amp = amplitude;
    let freq = frequency;
    for (let i = 0; i < octaves; i++) {
      const xi = Math.floor(x * freq);
      const zi = Math.floor(z * freq);
      const tx = smooth(x * freq - xi);
      const ty = smooth(z * freq - zi);
      const a = at(xi, zi);
      const b = at(xi + 1, zi);
      const c = at(xi, zi + 1);
      const d = at(xi + 1, zi + 1);
      const interp = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
      value += interp * amp;
      amp *= 0.5;
      freq *= 2;
    }
    return value;
  };
}

/** Biome definitions for terrain variation. */
type BiomeType = "dunes" | "rocky-plain" | "wadi" | "oasis" | "settlement" | "mountain-pass";

interface BiomeConfig {
  baseHeight: number;
  heightScale: number;
  roughness: number;
  rockDensity: number;
  vegetationDensity: number;
  colorBase: THREE.Color;
  colorRock: THREE.Color;
  colorAccent: THREE.Color;
}

const BIOMES: Record<BiomeType, BiomeConfig> = {
  "dunes": {
    baseHeight: 0,
    heightScale: 4.5,
    roughness: 0.65,
    rockDensity: 0.08,
    vegetationDensity: 0.02,
    colorBase: new THREE.Color("#c9a86a"),
    colorRock: new THREE.Color("#8b7355"),
    colorAccent: new THREE.Color("#e8d4a8"),
  },
  "rocky-plain": {
    baseHeight: 0.2,
    heightScale: 2.8,
    roughness: 0.85,
    rockDensity: 0.25,
    vegetationDensity: 0.04,
    colorBase: new THREE.Color("#7d6b52"),
    colorRock: new THREE.Color("#5a4f3f"),
    colorAccent: new THREE.Color("#9a876e"),
  },
  "wadi": {
    baseHeight: -1.5,
    heightScale: 3.2,
    roughness: 0.55,
    rockDensity: 0.18,
    vegetationDensity: 0.12,
    colorBase: new THREE.Color("#8a7558"),
    colorRock: new THREE.Color("#6b5a45"),
    colorAccent: new THREE.Color("#a89478"),
  },
  "oasis": {
    baseHeight: -0.5,
    heightScale: 1.8,
    roughness: 0.4,
    rockDensity: 0.06,
    vegetationDensity: 0.35,
    // An oasis floor is sand, not meadow. The old palette was green from the
    // base up, which turned Khaybar into a European park and threw away the
    // whole Arabian read of the place. The green now survives only as a
    // flush in the accent blend, where it belongs.
    colorBase: new THREE.Color("#b89b6d"),
    colorRock: new THREE.Color("#8b7350"),
    colorAccent: new THREE.Color("#93a468"),
  },
  "settlement": {
    baseHeight: 0.3,
    heightScale: 1.2,
    roughness: 0.35,
    rockDensity: 0.04,
    vegetationDensity: 0.15,
    colorBase: new THREE.Color("#9a7d5c"),
    colorRock: new THREE.Color("#6b5138"),
    colorAccent: new THREE.Color("#c4a57a"),
  },
  "mountain-pass": {
    baseHeight: 2,
    heightScale: 12,
    roughness: 0.9,
    rockDensity: 0.35,
    vegetationDensity: 0.03,
    colorBase: new THREE.Color("#5a4f42"),
    colorRock: new THREE.Color("#3d352c"),
    colorAccent: new THREE.Color("#7a6d5c"),
  },
};

/**
 * A disc of ground the procedural scatter must leave alone.
 *
 * The hand-authored parts of a scene — a grove, a pool, a fortress — own
 * their footprint, and every vantage point needs open ground in front of the
 * lens. Without this, seeded scatter palms land two metres from the landmark
 * camera and the carefully composed view opens against a trunk.
 */
interface ClearZone {
  x: number;
  z: number;
  r: number;
}

/** Every authored footprint plus every authored vantage point. */
function authoredClearZones(config: WorldSceneConfig): ClearZone[] {
  const zones: ClearZone[] = [];
  for (const landmark of config.landmarks ?? []) {
    // +4 m: a grove's own palms stand at the edge of its radius, and the
    // scatter must not fill the gap between them.
    zones.push({
      x: landmark.position.x,
      z: landmark.position.z,
      r: (landmark.radius ?? 10) + 4,
    });
  }
  // The viewpoints are derived from the same authored data, so they cannot
  // drift out of sync with it.
  for (const id of getWorldViewpointIds(config)) {
    const viewpoint = resolveWorldViewpoint(config, id);
    zones.push({ x: viewpoint.position.x, z: viewpoint.position.z, r: 9 });
  }
  return zones;
}

/**
 * Nudge a planted position out of every authored clearance disc.
 *
 * A push rather than a rejection keeps the population count exact and the
 * seed sequence intact: the grove still has the same number of trees, they
 * simply stand beside the composition instead of inside it. Two passes
 * because pushing out of one disc can push into a neighbouring one.
 */
function pushClearOfZones(x: number, z: number, zones: readonly ClearZone[]): { x: number; z: number } {
  for (let pass = 0; pass < 2; pass += 1) {
    let moved = false;
    for (const zone of zones) {
      const dx = x - zone.x;
      const dz = z - zone.z;
      const distance = Math.hypot(dx, dz);
      if (distance >= zone.r) continue;
      // A candidate exactly at the centre has no direction of its own; take
      // one from the zone so the result stays deterministic per seed.
      const nx = distance > 1e-4 ? dx / distance : Math.cos(zone.x + zone.z);
      const nz = distance > 1e-4 ? dz / distance : Math.sin(zone.x + zone.z);
      x = zone.x + nx * (zone.r + 1);
      z = zone.z + nz * (zone.r + 1);
      moved = true;
    }
    if (!moved) break;
  }
  return { x, z };
}

/** Terrain generation result. */
export interface WorldTerrainResult {
  ground: THREE.Mesh;
  collisionShapes: WorldCollisionShape[];
  instances: THREE.InstancedMesh[];
  /** Authored structures (mud-brick houses, market awnings) placed on the
   *  terrain. Added to the scene by the world owner and disposed with it. */
  structures: THREE.Object3D[];
  disposables: Array<() => void>;
  biomeMap: Float32Array; // Per-vertex biome index for blending
}

/** Generate terrain for a world scene. */
export function generateWorldTerrain(
  config: WorldSceneConfig,
  graphicsTier: WorldGraphicsTier,
  shadowsEnabled: boolean,
  textureScale = 1,
  detailScale = 1,
): WorldTerrainResult {
  const random = mulberry(config.seed);
  const fbm = makeFBM(random, 5);

  // Determine dominant biome from config
  const biome = inferBiome(config);
  const biomeCfg = BIOMES[biome];

  // World dimensions
  const worldSize = Math.max(config.bounds.width, config.bounds.depth);
  const segments = graphicsTier === "low" ? 96 : graphicsTier === "high" ? 160 : 128;
  const segmentSize = worldSize / segments;

  // Create heightfield geometry
  const groundGeo = new THREE.PlaneGeometry(worldSize, worldSize, segments, segments);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position as THREE.BufferAttribute;

  // Biome noise for blending
  const biomeNoise = makeFBM(mulberry(config.seed + 999), 3);
  const biomeMap = new Float32Array(pos.count);

  // Vertex colors
  const colors = new Float32Array(pos.count * 3);

  const heightData = new Float32Array(pos.count);
  // One phase per dune field. Sampling a new random phase per vertex created
  // metre-scale spikes and made the ground read as artificial faceting.
  const dunePhase = random() * 100;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);

    // Base FBM height
    let height = fbm(x * 0.03, z * 0.03) * biomeCfg.heightScale + biomeCfg.baseHeight;

    // Add biome-specific features
    switch (biome) {
      case "dunes": {
        // Large dune ridges
        const ridge1 = Math.sin(x * 0.018 + z * 0.012) * 2.5;
        const ridge2 = Math.sin(x * 0.035 - z * 0.022) * 1.4;
        const ridge3 = Math.sin(x * 0.008 + z * 0.006 + dunePhase) * 0.8;
        height += ridge1 + ridge2 + ridge3;
        // Sharp dune crests
        const crest = Math.max(0, Math.sin(x * 0.045) * Math.cos(z * 0.038)) * 1.2;
        height += crest;
        break;
      }
      case "rocky-plain": {
        // Eroded rock plain with low shelves and rubble. The landmark massif
        // of each scene is authored explicitly through `authoredMountains` —
        // no hidden peak baked into the biome, so every mountain in the game
        // is deliberate, adjustable and documented.
        const erosion = fbm(x * 0.08, z * 0.08) * 1.6;
        const shelf =
          Math.sin(x * 0.021 + z * 0.013) * 0.9 + Math.sin(x * 0.006 - z * 0.009) * 1.6;
        height += erosion + shelf;
        break;
      }
      case "wadi": {
        // Per-scene channel profile: a narrow trench (Khandaq) or a broad
        // valley (Badr). Defaults preserve the original trench dimensions.
        const halfWidth = config.wadiProfile?.halfWidth ?? 12;
        const wallWidth = config.wadiProfile?.wallWidth ?? 6;
        const wallSlope = config.wadiProfile?.wallSlope ?? 0.8;
        const depth = config.wadiProfile?.depth ?? 2;
        const absX = Math.abs(x);
        const channelT = Math.min(1, absX / halfWidth);
        const channelDepth = depth * (1 - channelT * channelT);
        height -= channelDepth;
        if (absX > halfWidth && absX < halfWidth + wallWidth) {
          height += (absX - halfWidth) * wallSlope;
        }
        // Gentle rolls along the valley floor so a broad wadi reads as a
        // landscape rather than a flat plate under the camera.
        height += Math.sin(z * 0.028 + x * 0.012 + dunePhase) * 0.7;
        break;
      }
      case "oasis": {
        // Gentle depression with water area
        const distCenter = Math.hypot(x, z);
        const basin = Math.max(0, 25 - distCenter) * 0.08;
        height -= basin;
        // Palm grove mounds
        if (distCenter < 30 && distCenter > 10) {
          const moundNoise = fbm(x * 0.15, z * 0.15);
          if (moundNoise > 0.6) height += moundNoise * 0.6;
        }
        break;
      }
      case "settlement": {
        // Flat building areas with gentle undulation
        const flatness = Math.exp(-(x * x + z * z) / 800);
        height = height * (1 - flatness * 0.7) + flatness * 0.3;
        break;
      }
      case "mountain-pass": {
        // Steep walls with narrow pass — now with irregular ridgelines,
        // rock strata bands and erosion-inspired undercutting so the mountain
        // reads as natural geological formation, not a smooth artificial mound.
        const wallDist = Math.min(Math.abs(x - 20), Math.abs(x + 20));
        const passHeight = Math.max(0, 15 - wallDist) * 2;
        const endOpen = THREE.MathUtils.clamp((Math.abs(z) - 30) / 45, 0, 1);
        height += passHeight * (1 - endOpen * 0.8);
        // Pass floor
        if (Math.abs(x) < 10) {
          height = Math.min(height, 3 + fbm(x * 0.05, z * 0.05) * 1.5);
        }
        // Strata bands: horizontal-ish rock layers that follow the slope,
        // giving the mountain face a layered, sedimentary read.
        const strataBand = Math.sin((height / 3 + z * 0.04) * Math.PI * 2 + fbm(x * 0.02, z * 0.02, 2, 6) * 1.2);
        if (strataBand > 0.72) {
          height += 0.4 * Math.pow(strataBand - 0.72, 2);
        }
        // Erosion undercut at the base: the mountain foot recedes slightly
        // so the wall does not read as a vertical cliff slammed into the ground.
        const baseUndercut = Math.max(0, 4 - Math.abs(height - 2)) * 0.15;
        if (height < 6 && Math.abs(x) > 12) {
          height -= baseUndercut;
        }
        break;
      }
    }

    // Authored mountains: real peaks that dominate the scene at believable
    // scale (artistic reconstruction, not surveyed elevation). Deforms the
    // heightfield so the mountain is walkable ground, not a separate object.
    if (config.authoredMountains) {
      for (const m of config.authoredMountains) {
        const dx = x - m.x;
        const dz = z - m.z;
        const angle = m.ridgeAngle ?? 0;
        const along = (dx * Math.cos(angle) + dz * Math.sin(angle)) / (m.ridgeStretch ?? 1);
        const across = -dx * Math.sin(angle) + dz * Math.cos(angle);
        const d = Math.min(Math.hypot(along, across) / (m.width ?? 20), 1);
        if (d < 1) {
          const t = 1 - d;
          // Base mountain mass with Gaussian falloff
          const mountainHeight = m.height * Math.pow(t, m.falloff ?? 2);
          // Ridgeline noise: irregular peaks along the ridge axis so the
          // mountain reads as natural rock, not a smooth bump.
          const ridgeNoise = fbm(
            along * 0.8 + m.x * 0.3,
            across * 0.6 + m.z * 0.3,
            3,
            1,
          );
          const ridgeDetail = ridgeNoise * m.height * 0.18 * t;
          height += mountainHeight + ridgeDetail;
          // Slope accentuation: steepen the sides so the mountain reads as
          // rock rather than a soft mound.
          if (t > 0.5) {
            height += Math.pow((t - 0.5) / 0.5, 2) * m.height * 0.15;
          }
        }
      }
    }

    // Clamp minimum height
    height = Math.max(height, -5);

    pos.setY(i, height);
    heightData[i] = height;

    // Biome blending at edges
    const biomeBlend = biomeNoise(x * 0.008, z * 0.008);
    biomeMap[i] = biomeBlend;
  }

  // Authored sightline corridor: flatten the terrain along the entry forward
  // axis so the first view down the route (road scenes) stays open.
  const corridor = config.vistaCorridor;
  if (corridor) {
    const yaw = config.entryYaw ?? 0;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const ex = config.entryPosition.x;
    const ez = config.entryPosition.z;
    const sampleX = THREE.MathUtils.clamp(Math.floor((ex + worldSize / 2) / segmentSize), 0, segments);
    const sampleZ = THREE.MathUtils.clamp(Math.floor((ez + worldSize / 2) / segmentSize), 0, segments);
    const entryHeight = heightData[sampleZ * (segments + 1) + sampleX];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const rx = x - ex;
      const rz = z - ez;
      const along = rx * fx + rz * fz;
      const lateral = Math.abs(rx * fz - rz * fx);
      if (along > -4 && along < corridor.length && lateral < corridor.halfWidth) {
        const edge = THREE.MathUtils.clamp((lateral - (corridor.halfWidth - 3)) / 3, 0, 1);
        const startFade = THREE.MathUtils.clamp((along + 4) / 8, 0, 1);
        const factor = edge * startFade;
        const h = heightData[i];
        const flattened = entryHeight + (h - entryHeight) * factor;
        pos.setY(i, Math.max(flattened, -5));
        heightData[i] = Math.max(flattened, -5);
      }
    }
  }

  // ---- ROAD CORRIDORS ---------------------------------------------------
  // Roads are flattened into the heightfield BEFORE the surface is painted
  // and BEFORE the normals are computed. That ordering matters: the ground
  // under a road ends up smooth, its colour reads as compacted earth, and
  // its lighting matches the road ribbon drawn on top of it. The old order
  // (paint → normals → flatten) left stale normals and painted slopes that
  // the road never actually had.
  const pathProfiles = normalizeWorldPaths(config.paths);
  const roadInfluence = new Float32Array(pos.count);
  if (pathProfiles.length > 0) {
    // Snapshot the pre-flattening profile: a road must follow the natural
    // slope of the ground it crosses, not the height it just flattened
    // itself into (self-referential sampling made roads drift downhill).
    const prePathHeights = heightData.slice();
    flattenPathsAlongRoutes({
      pos,
      heightData,
      profiles: pathProfiles,
      snapshot: prePathHeights,
      roadInfluence,
      worldSize,
      segmentSize,
      segments,
    });
  }

  // ---- SLOPE-AWARE SURFACE PAINT ----------------------------------------
  paintTerrainColors({
    pos,
    colors,
    heightData,
    biomeCfg,
    config,
    roadInfluence,
    biomeMap,
    segments,
    fbm,
  });

  groundGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();

  // ---- GROUND MATERIAL --------------------------------------------------
  // A tiling procedural map multiplies the slope-aware vertex colours, so
  // sand keeps a grain, rock keeps a stratum and neither reads as a flat
  // painted plane. The texture is bright by design — it modulates the
  // vertex colour instead of replacing it.
  const rockyBiome = biome === "rocky-plain" || biome === "mountain-pass";
  const groundTexture = createProceduralTexture(rockyBiome ? "stone" : "sand", {
    size: Math.round(256 * textureScale),
    seed: config.seed + 31,
  });
  if (groundTexture) {
    groundTexture.repeat.set(worldSize / 12, worldSize / 12);
  }
  // The ripples of wind-blown sand need a normal map: without one the light
  // slides over the ground without ever catching a crest.
  const sandNormals = rockyBiome
    ? null
    : createSandNormalTexture({
        size: Math.round(256 * textureScale),
        seed: config.seed + 31,
      });
  if (sandNormals) {
    sandNormals.repeat.set(worldSize / 12, worldSize / 12);
  }
  const groundMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: config.groundRoughness ?? biomeCfg.roughness,
    metalness: config.groundMetalness ?? 0,
    ...(groundTexture ? { map: groundTexture } : {}),
    ...(sandNormals ? { normalMap: sandNormals, normalScale: new THREE.Vector2(0.75, 0.75) } : {}),
  });

  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = shadowsEnabled;
  ground.userData.heightData = heightData;
  ground.userData.segmentSize = segmentSize;
  ground.userData.worldSize = worldSize;
  ground.userData.segments = segments;

  // Disposables
  const disposables: Array<() => void> = [];
  disposables.push(() => {
    groundGeo.dispose();
    groundMat.dispose();
    groundTexture?.dispose();
    sandNormals?.dispose();
  });

  // Shared transform objects for instancing
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const frondTint = new THREE.Color();

  // Solid collision shapes accumulate here (rocks, boundary walls).
  const collisionShapes: WorldCollisionShape[] = [];

  // Stone texture used for mountain rock, outcrops and building plinths.
  const stoneTexture = createProceduralTexture("stone", { size: Math.round(256 * textureScale), seed: config.seed + 44 });

  // Generate instanced rocks
  const instances: THREE.InstancedMesh[] = [];
  const rockCount = Math.floor(
    (graphicsTier === "low" ? 60 : graphicsTier === "high" ? 180 : 120) * biomeCfg.rockDensity / 0.15
      * THREE.MathUtils.clamp(detailScale, 0.2, 1.2),
  );

  if (rockCount > 0) {
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      // The stone map already sits at mid-grey; multiplying it by the raw
      // scene rock hex (linear-space) turned every boulder into a black
      // silhouette. Lift the tint so the rock lands on the authored tone.
      color: new THREE.Color(config.rockColor ?? biomeCfg.colorRock).multiplyScalar(3.1),
      roughness: 0.9,
      metalness: 0.05,
      ...(stoneTexture ? { map: stoneTexture } : {}),
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);

    for (let i = 0; i < rockCount; i++) {
      let x = (random() - 0.5) * worldSize * 0.9;
      let z = (random() - 0.5) * worldSize * 0.9;
      // Keep the spawn vista clear of big rocks too.
      const dSpawn = Math.hypot(x - config.entryPosition.x, z - config.entryPosition.z);
      if (dSpawn < 14) {
        const push = (14 - dSpawn) + 2;
        x += ((x - config.entryPosition.x) / (dSpawn || 1)) * push;
        z += ((z - config.entryPosition.z) / (dSpawn || 1)) * push;
      }
      // Keep the authored sightline corridor clear of rocks as well.
      const corridorCfg = config.vistaCorridor;
      if (corridorCfg) {
        const cyaw = config.entryYaw ?? 0;
        const cfx = -Math.sin(cyaw);
        const cfz = -Math.cos(cyaw);
        const crx = x - config.entryPosition.x;
        const crz = z - config.entryPosition.z;
        const calong = crx * cfx + crz * cfz;
        const clateral = crx * cfz - crz * cfx;
        if (calong > 2 && calong < corridorCfg.length && Math.abs(clateral) < corridorCfg.halfWidth + 2) {
          const side = clateral >= 0 ? 1 : -1;
          const t = side * (corridorCfg.halfWidth + 2) - clateral;
          x += cfz * t;
          z += -cfx * t;
        }
      }
      const sampleX = Math.floor((x + worldSize / 2) / segmentSize);
      const sampleZ = Math.floor((z + worldSize / 2) / segmentSize);
      const idx = THREE.MathUtils.clamp(sampleZ * (segments + 1) + sampleX, 0, heightData.length - 1);
      const y = heightData[idx];

      const scale = 0.3 + random() * (biome === "rocky-plain" ? 2.8 : biome === "mountain-pass" ? 3.5 : 1.8);
      euler.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
      quat.setFromEuler(euler);
      matrix.compose(
        new THREE.Vector3(x, y + scale * 0.2, z),
        quat,
        new THREE.Vector3(scale, scale * (0.5 + random() * 0.6), scale),
      );
      rocks.setMatrixAt(i, matrix);

      // Large rocks are walk blockers; small scatter stays passable.
      if (scale >= 1.1) {
        collisionShapes.push({
          type: "sphere",
          center: new THREE.Vector3(x, y + scale * 0.2, z),
          radius: scale * 0.85,
        });
      }
    }
    rocks.castShadow = shadowsEnabled;
    rocks.receiveShadow = shadowsEnabled;
    instances.push(rocks);

    disposables.push(() => {
      rockGeo.dispose();
      rockMat.dispose();
    });
  }

  // Generate vegetation (palms, bushes, grass tufts)
  const vegCount = Math.floor(
    (graphicsTier === "low" ? 30 : graphicsTier === "high" ? 100 : 60) * biomeCfg.vegetationDensity / 0.15
      * THREE.MathUtils.clamp(detailScale, 0.2, 1.2),
  );

  if (vegCount > 0 && biome !== "dunes") {
    const authored = authoredClearZones(config);
    const vegType = biome === "oasis" ? "palm" : biome === "settlement" ? "mixed" : "bush";

    if (vegType === "palm" || vegType === "mixed") {
      const palmCount = vegType === "palm" ? vegCount : Math.floor(vegCount * 0.4);
      const trunkGeo = new THREE.CylinderGeometry(0.15, 0.22, 3.8, 5);
      // Crown heart: the fibrous knot where the fronds leave the trunk.
      const heartGeo = new THREE.SphereGeometry(0.3, 7, 5);
      heartGeo.scale(1, 0.72, 1);
      heartGeo.translate(0, 1.86, 0);
      const mergedTrunk = mergeGeometries([trunkGeo, heartGeo]) ?? trunkGeo;
      if (mergedTrunk !== trunkGeo) {
        trunkGeo.dispose();
        heartGeo.dispose();
      }
      // Bark: the diamond lattice of old frond bases. The scatter palms are
      // seen from a few metres at most around an oasis, and a plain brown
      // cylinder at that distance reads as a painted post.
      const scatterBark = createProceduralTexture("palm-bark", { size: 128, seed: 9137, repeat: 2 });
      if (scatterBark) scatterBark.repeat.set(1.5, 3);
      const trunkMat = new THREE.MeshStandardMaterial({
        // The map carries the colour; the tint only warms it.
        color: 0xc9b298,
        roughness: 1,
        ...(scatterBark ? { map: scatterBark } : {}),
        emissive: 0x241a10,
        emissiveIntensity: 0.55,
      });
      // The crown is a real pinnate palm: a spine with two ranks of folded
      // leaflets. The old crown was one wide plane per frond, which read as
      // a banana leaf and swallowed the grove in green paddles.
      const frondGeo = createPalmCrownGeometry({
        fronds: 15,
        shape: LOW_DETAIL_PALM_FROND,
        seed: 7041,
      });
      const frondMat = new THREE.MeshStandardMaterial({
        color: 0x3a6b3c,
        roughness: 0.9,
        // A touch of self-illumination keeps fronds reading green on the
        // shadow side instead of collapsing to black silhouettes at sunset.
        emissive: 0x0f2611,
        emissiveIntensity: 0.6,
        side: THREE.DoubleSide,
        // The crown geometry carries its own shading: a dark olive spine,
        // shaded leaflet roots and sunlit tips.
        vertexColors: true,
      });

      const trunks = new THREE.InstancedMesh(mergedTrunk, trunkMat, palmCount);
      const fronds = new THREE.InstancedMesh(frondGeo, frondMat, palmCount);

      for (let i = 0; i < palmCount; i++) {
        const angle = random() * Math.PI * 2;
        const radius = 8 + random() * (worldSize * 0.4 - 8);
        let x = Math.cos(angle) * radius;
        let z = Math.sin(angle) * radius;
        // Keep the spawn clear and the authored sightline corridor open —
        // a palm trunk parked two metres in front of the camera reads as a
        // black wall, not a grove.
        const dSpawn = Math.hypot(x - config.entryPosition.x, z - config.entryPosition.z);
        if (dSpawn < 18) {
          const push = (18 - dSpawn) + 2;
          x += ((x - config.entryPosition.x) / (dSpawn || 1)) * push;
          z += ((z - config.entryPosition.z) / (dSpawn || 1)) * push;
        }
        const palmCorridor = config.vistaCorridor;
        if (palmCorridor) {
          const pyaw = config.entryYaw ?? 0;
          const pfx = -Math.sin(pyaw);
          const pfz = -Math.cos(pyaw);
          const prx = x - config.entryPosition.x;
          const prz = z - config.entryPosition.z;
          const palong = prx * pfx + prz * pfz;
          const plateral = prx * pfz - prz * pfx;
          if (palong > 0 && palong < palmCorridor.length && Math.abs(plateral) < palmCorridor.halfWidth + 2) {
            const side = plateral >= 0 ? 1 : -1;
            const t = side * (palmCorridor.halfWidth + 2) - plateral;
            x += pfz * t;
            z += -pfx * t;
          }
        }
        // ...and out of the authored footprints and vantage points. A scatter
        // palm that lands on the landmark camera is not a grove: it is a wall.
        const seated = pushClearOfZones(x, z, authored);
        x = seated.x;
        z = seated.z;
        const sampleX = Math.floor((x + worldSize / 2) / segmentSize);
        const sampleZ = Math.floor((z + worldSize / 2) / segmentSize);
        const idx = THREE.MathUtils.clamp(sampleZ * (segments + 1) + sampleX, 0, heightData.length - 1);
        const y = heightData[idx];

        const lean = (random() - 0.5) * 0.12;
        euler.set(lean, random() * Math.PI, lean);
        quat.setFromEuler(euler);
        const trunkScale = 0.85 + random() * 0.3;
        matrix.compose(
          new THREE.Vector3(x, y + 1.9 * trunkScale, z),
          quat,
          new THREE.Vector3(1, trunkScale, 1),
        );
        trunks.setMatrixAt(i, matrix);
        matrix.compose(
          new THREE.Vector3(x, y + 3.8 * trunkScale, z),
          quat,
          new THREE.Vector3(1, 1, 1),
        );
        fronds.setMatrixAt(i, matrix);
        // Every palm carries its own green: a row of identical crowns reads
        // as a row of props. The tint multiplies the material colour, so it
        // stays inside 0.82..1.0 - anything above 1.0 clamps to a neon wash.
        const green = 0.82 + random() * 0.18;
        frondTint.setRGB(green * (0.93 + random() * 0.07), green, green * (0.86 + random() * 0.14));
        fronds.setColorAt(i, frondTint);
      }
      trunks.castShadow = shadowsEnabled;
      fronds.castShadow = shadowsEnabled;
      if (fronds.instanceColor) fronds.instanceColor.needsUpdate = true;
      instances.push(trunks, fronds);

      disposables.push(() => {
        mergedTrunk.dispose();
        trunkMat.dispose();
        scatterBark?.dispose();
        frondGeo.dispose();
        frondMat.dispose();
      });
    }

    if (vegType === "bush" || vegType === "mixed") {
      const bushCount = vegType === "bush" ? vegCount : Math.floor(vegCount * 0.6);
      const bushGeo = new THREE.IcosahedronGeometry(1, 0);
      const bushMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color("#3a5a2e"),
        roughness: 0.95,
        metalness: 0,
      });
      const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);

      for (let i = 0; i < bushCount; i++) {
        let x = (random() - 0.5) * worldSize * 0.9;
        let z = (random() - 0.5) * worldSize * 0.9;
        // Keep the spawn vista clear — no bush parked in the player's face.
        const dSpawn = Math.hypot(x - config.entryPosition.x, z - config.entryPosition.z);
        if (dSpawn < 18) {
          const push = (18 - dSpawn) + 2;
          const nx = (x - config.entryPosition.x) / (dSpawn || 1);
          const nz = (z - config.entryPosition.z) / (dSpawn || 1);
          x += nx * push;
          z += nz * push;
        }
        const bushCorridor = config.vistaCorridor;
        if (bushCorridor) {
          const byaw = config.entryYaw ?? 0;
          const bfx = -Math.sin(byaw);
          const bfz = -Math.cos(byaw);
          const brx = x - config.entryPosition.x;
          const brz = z - config.entryPosition.z;
          const balong = brx * bfx + brz * bfz;
          const blateral = brx * bfz - brz * bfx;
          if (balong > 0 && balong < bushCorridor.length && Math.abs(blateral) < bushCorridor.halfWidth + 2) {
            const side = blateral >= 0 ? 1 : -1;
            const t = side * (bushCorridor.halfWidth + 2) - blateral;
            x += bfz * t;
            z += -bfx * t;
          }
        }
        // Scrub has the same duty as the palms: never grow inside an authored
        // footprint or in front of a vantage point.
        const seatedBush = pushClearOfZones(x, z, authored);
        x = seatedBush.x;
        z = seatedBush.z;
        const sampleX = Math.floor((x + worldSize / 2) / segmentSize);
        const sampleZ = Math.floor((z + worldSize / 2) / segmentSize);
        const idx = THREE.MathUtils.clamp(sampleZ * (segments + 1) + sampleX, 0, heightData.length - 1);
        const y = heightData[idx];

        const scale = 0.4 + random() * 0.8;
        euler.set(random() * 0.3, random() * Math.PI, random() * 0.3);
        quat.setFromEuler(euler);
        matrix.compose(
          new THREE.Vector3(x, y + scale * 0.5, z),
          quat,
          new THREE.Vector3(scale, scale * 0.7, scale),
        );
        bushes.setMatrixAt(i, matrix);
      }
      bushes.castShadow = shadowsEnabled;
      bushes.receiveShadow = shadowsEnabled;
      instances.push(bushes);

      disposables.push(() => {
        bushGeo.dispose();
        bushMat.dispose();
      });
    }
  }

  // Boundary walls (ground contact itself is analytic via sampleTerrainHeight).
  collisionShapes.push(
    ...generateTerrainCollisionShapes(config.bounds.height, worldSize),
  );

  // Authored settlement structures (mud-brick houses, market awnings).
  // Placed on the deformed terrain so they keep proper ground contact.
  const structures: THREE.Object3D[] = [];
  if (config.structures && config.structures.length > 0) {
    const structureGeometries: THREE.BufferGeometry[] = [];
    // Outskirt houses are deferred to a batched instanced pass below. They
    // keep a solid collider each but skip the ~25 meshes of an interior
    // building that the fog and the distance make invisible anyway.
    const distantStructures: Array<{
      config: NonNullable<WorldSceneConfig["structures"]>[number];
      gy: number;
      skirtDepth: number;
    }> = [];
    // Procedural surfaces: packed-earth brick courses, lime plaster and
    // weathered timber — the building reads as material, not as a grey box.
    const mudTexture = createProceduralTexture("mud-brick", { size: Math.round(256 * textureScale), seed: config.seed + 41 });
    const plasterTexture = createProceduralTexture("plaster", { size: Math.round(256 * textureScale), seed: config.seed + 42 });
    const woodTexture = createProceduralTexture("wood", { size: Math.round(128 * textureScale), seed: config.seed + 43 });
    const wallMat = new THREE.MeshStandardMaterial({
      // The map already carries the ochre; a near-white tint lets the sun read
      // on the brick instead of multiplying it into a dark brown box.
      color: 0xf3e7d2,
      roughness: 0.97,
      metalness: 0,
      ...(mudTexture ? { map: mudTexture } : {}),
    });
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0xcbb28c,
      roughness: 0.99,
      metalness: 0,
      ...(stoneTexture ? { map: stoneTexture } : mudTexture ? { map: mudTexture } : {}),
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x7a6248,
      roughness: 1,
      metalness: 0,
    });
    const doorMat = new THREE.MeshStandardMaterial({
      color: 0x9c7850,
      roughness: 1,
      metalness: 0,
      ...(woodTexture ? { map: woodTexture } : {}),
    });
    const plasterMat = new THREE.MeshStandardMaterial({
      color: 0xf0e4cc,
      roughness: 1,
      metalness: 0,
      ...(plasterTexture ? { map: plasterTexture } : {}),
    });
    const beamMat = new THREE.MeshStandardMaterial({
      color: 0xa9855c,
      roughness: 0.94,
      metalness: 0,
      ...(woodTexture ? { map: woodTexture } : {}),
    });
    const structureMaterials: THREE.Material[] = [wallMat, plinthMat, plasterMat, roofMat, doorMat, beamMat];
    // Awning cloths for the door-front canopies: a street where every shop
    // carries the same pale plaster reads as one building repeated.
    const awningMats = [0x8a5a3a, 0x7d6a52, 0x9c6f4e, 0x6f5b48].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }),
    );
    const jarMat = new THREE.MeshStandardMaterial({ color: 0x8a5937, roughness: 0.88, metalness: 0 });
    structureMaterials.push(...awningMats, jarMat);
    // A single shared warm-glow card for the windows that read as lit from
    // within - created once and reused by every inhabited house so no
    // material leaks when the world is rebuilt.
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffd48a,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
    });
    structureMaterials.push(glowMat);
    for (const s of config.structures) {
      // ---- GROUND CONTACT ------------------------------------------------
      // The footprint corners are sampled individually, so a house on a slope
      // rests on its lowest corner instead of hovering over the highest one.
      // A foundation course hides the remaining seam with the ground.
      const yaw = s.yaw ?? 0;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const halfW = s.width / 2;
      const halfD = s.depth / 2;
      const cornerHeights = [
        [-halfW, -halfD],
        [halfW, -halfD],
        [-halfW, halfD],
        [halfW, halfD],
      ].map(([lx, lz]) =>
        sampleTerrainHeight(ground, s.x + lx * cos + lz * sin, s.z - lx * sin + lz * cos),
      );
      const gy = Math.min(...cornerHeights);
      const skirtDepth = Math.max(...cornerHeights) - gy + 0.8;

      if (s.distant === true) {
        // One solid box per outskirt house - the walkable city contract is
        // unchanged; only the rendering is batched.
        collisionShapes.push({
          type: "box",
          center: new THREE.Vector3(s.x, gy + s.height / 2, s.z),
          size: new THREE.Vector3(s.width, s.height, s.depth),
          rotation: new THREE.Euler(0, s.yaw ?? 0, 0),
        });
        distantStructures.push({ config: s, gy, skirtDepth });
        continue;
      }

      const group = new THREE.Group();
      group.name = s.courtyard === true ? "courtyard-settlement-structure" : "settlement-structure";
      group.userData.courtyard = s.courtyard === true;
      group.position.set(s.x, gy + s.height / 2, s.z);
      group.rotation.y = s.yaw ?? 0;

      const isCourtyard = s.courtyard === true;
      const wallThickness = 0.35;
      const beamSize = 0.12;

      // ---- THIS HOUSE'S WALL ----------------------------------------------
      // A city is not one colour repeated: each house keeps a family of the
      // settlement's earth tones but leans its own way - sun-bleached, fresh
      // lime, dark packed mud, half-replastered. The mud-brick map still
      // carries the course lines; only the tint shifts per building.
      const houseSeed = (Math.abs(((s.x * 73856093) ^ (s.z * 19349663) ^ (config.seed * 8349))) >>> 0) % 9973 / 9973;
      const houseWall = new THREE.MeshStandardMaterial({
        color: [0xf3e7d2, 0xe8d6b4, 0xdcc79c, 0xcfb389][Math.floor(houseSeed * 4)],
        roughness: 0.97,
        metalness: 0,
        ...(mudTexture ? { map: mudTexture } : {}),
      });
      structureMaterials.push(houseWall);
      const isStreetFront = Math.abs(s.x) < 16 && s.z > 26 && s.z < 54;
      const awningMat = isStreetFront ? awningMats[Math.floor(houseSeed * 100) % awningMats.length] : null;

      // ---- Foundation course + plinth --------------------------------------
      // The skirt reaches below the lowest corner so the building can never
      // float over a slope; the plinth is the visible base course of the wall.
      const foundationTop = -s.height / 2 + 0.12;
      const foundationHeight = skirtDepth + 0.12;
      const foundation = new THREE.Mesh(
        new THREE.BoxGeometry(s.width + 0.18, foundationHeight, s.depth + 0.18),
        plinthMat,
      );
      foundation.position.set(0, foundationTop - foundationHeight / 2, 0);
      foundation.castShadow = false;
      foundation.receiveShadow = true;
      group.add(foundation);
      structureGeometries.push(foundation.geometry);

      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(s.width + 0.34, 0.22, s.depth + 0.34),
        plinthMat,
      );
      plinth.position.set(0, -s.height / 2 + 0.11, 0);
      plinth.castShadow = false;
      plinth.receiveShadow = true;
      group.add(plinth);
      structureGeometries.push(plinth.geometry);

      // ---- Left wall ----
      const leftWall = new THREE.Mesh(
        new THREE.BoxGeometry(wallThickness, s.height, s.depth),
        houseWall,
      );
      leftWall.position.set(-s.width / 2 + wallThickness / 2, 0, 0);
      leftWall.castShadow = true;
      leftWall.receiveShadow = true;
      group.add(leftWall);
      structureGeometries.push(leftWall.geometry);

      // ---- Right wall ----
      const rightWall = new THREE.Mesh(
        new THREE.BoxGeometry(wallThickness, s.height, s.depth),
        houseWall,
      );
      rightWall.position.set(s.width / 2 - wallThickness / 2, 0, 0);
      rightWall.castShadow = true;
      rightWall.receiveShadow = true;
      group.add(rightWall);
      structureGeometries.push(rightWall.geometry);

      // ---- Back wall ----
      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(s.width, s.height, wallThickness),
        houseWall,
      );
      backWall.position.set(0, 0, -s.depth / 2 + wallThickness / 2);
      backWall.castShadow = true;
      backWall.receiveShadow = true;
      group.add(backWall);
      structureGeometries.push(backWall.geometry);

      // ---- Wall ornament: decorative horizontal bands ---------------------------------
      // A lime-wash band runs across each wall face, breaking up the plain
      // mud-brick surface and giving the building a hand-crafted read.
      const bandCount = Math.max(2, Math.floor(s.height / 1.6));
      for (let b = 0; b < bandCount; b += 1) {
        const by = -s.height / 2 + (b + 1) * (s.height / (bandCount + 1));
        for (const wall of [leftWall, rightWall, backWall]) {
          const band = new THREE.Mesh(
            new THREE.BoxGeometry(
              wall.geometry.parameters.width ?? s.width,
              0.05,
              wall.geometry.parameters.depth ?? s.depth,
            ),
            plasterMat,
          );
          band.position.copy(wall.position);
          band.position.y = by;
          band.position.z += wall === backWall ? wallThickness / 2 + 0.026 : 0;
          band.position.x += wall === leftWall || wall === rightWall ? wallThickness / 2 + 0.026 : 0;
          band.castShadow = false;
          band.receiveShadow = true;
          group.add(band);
          structureGeometries.push(band.geometry);
        }
      }

      // ---- Front wall (with door opening) ----
      const doorW = Math.max(0.6, s.width * 0.35);
      const doorH = Math.max(0.9, s.height * 0.55);
      const frontWallWidth = s.width - doorW - wallThickness * 2;
      const frontWallLeft = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.4, frontWallWidth / 2), s.height, wallThickness),
        houseWall,
      );
      frontWallLeft.position.set(
        -s.width / 2 + wallThickness / 2 + Math.max(0.4, frontWallWidth / 2) / 2,
        0,
        s.depth / 2 - wallThickness / 2,
      );
      frontWallLeft.castShadow = true;
      frontWallLeft.receiveShadow = true;
      group.add(frontWallLeft);
      structureGeometries.push(frontWallLeft.geometry);

      const frontWallRight = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.4, frontWallWidth / 2), s.height, wallThickness),
        houseWall,
      );
      frontWallRight.position.set(
        s.width / 2 - wallThickness / 2 - Math.max(0.4, frontWallWidth / 2) / 2,
        0,
        s.depth / 2 - wallThickness / 2,
      );
      frontWallRight.castShadow = true;
      frontWallRight.receiveShadow = true;
      group.add(frontWallRight);
      structureGeometries.push(frontWallRight.geometry);

      // ---- Door ---- (courtyard buildings get an open front opening instead)
      if (!isCourtyard) {
        const door = new THREE.Mesh(
          new THREE.BoxGeometry(doorW, doorH, 0.06),
          doorMat,
        );
        door.position.set(0, -s.height / 2 + doorH / 2, s.depth / 2 - 0.031);
        door.castShadow = true;
        group.add(door);
        structureGeometries.push(door.geometry);

        // Door frame: timber lintel and jambs, so the entrance reads as a
        // framed opening rather than a painted rectangle.
        const lintel = new THREE.Mesh(
          new THREE.BoxGeometry(doorW + 0.34, 0.15, 0.14),
          beamMat,
        );
        lintel.position.set(0, -s.height / 2 + doorH + 0.075, s.depth / 2 - 0.07);
        lintel.castShadow = true;
        group.add(lintel);
        structureGeometries.push(lintel.geometry);

        for (const side of [-1, 1]) {
          const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.12, doorH, 0.14), beamMat);
          jamb.position.set(side * (doorW / 2 + 0.06), -s.height / 2 + doorH / 2, s.depth / 2 - 0.07);
          jamb.castShadow = true;
          group.add(jamb);
          structureGeometries.push(jamb.geometry);
        }

        // ---- Front porch (small raised landing + timber rail) ----
        // Some houses step up from the street to the door; the landing keeps
        // the entrance grounded and adds human scale to the street.
        const porchSeed = Math.abs(((s.x * 73856093) ^ (s.z * 19349663) ^ config.seed) >>> 0);
        const hasPorch = porchSeed % 3 === 0;
        if (hasPorch) {
          const porchW = doorW + 0.5;
          const porchD = 1.1;
          const porchH = 0.28;
          const porch = new THREE.Mesh(
            new THREE.BoxGeometry(porchW, porchH, porchD),
            beamMat,
          );
          porch.position.set(0, -s.height / 2 + porchH / 2, s.depth / 2 + porchD / 2 + wallThickness / 2 - 0.02);
          porch.castShadow = true;
          porch.receiveShadow = true;
          group.add(porch);
          structureGeometries.push(porch.geometry);

          // Porch rail: two rails on the front face.
          const railY = -s.height / 2 + porchH + 0.35;
          for (const rY of [railY, railY + 0.18]) {
            const rail = new THREE.Mesh(
              new THREE.BoxGeometry(porchW + 0.18, 0.05, 0.06),
              beamMat,
            );
            rail.position.set(0, rY, s.depth / 2 + porchD / 2 + wallThickness / 2 + 0.02);
            rail.castShadow = true;
            group.add(rail);
            structureGeometries.push(rail.geometry);
          }
          for (const side of [-1, 1]) {
            const post = new THREE.Mesh(
              new THREE.BoxGeometry(0.08, 0.45, 0.08),
              beamMat,
            );
            post.position.set(side * (porchW / 2 + 0.05), -s.height / 2 + porchH + 0.22, s.depth / 2 + porchD / 2 + wallThickness / 2 + 0.02);
            post.castShadow = true;
            group.add(post);
            structureGeometries.push(post.geometry);
          }
        }

        // ---- Street-front life ---------------------------------------------
        // A house that faces the main street wears its trade on its face:
        // a cloth awning tilted over the door (the fabric sags where it
        // sags), a short rug stretched to the threshold, and - on the wider
        // fronts - a window with its dark pane set in. These are the details
        // that turn a row of identical boxes into a street of shops.
        if (isStreetFront && awningMat) {
          const awningW = doorW + 1.4;
          const awningD = 1.7;
          const cloth = new THREE.PlaneGeometry(awningW, awningD, 5, 3);
          {
            const cp = cloth.attributes.position as THREE.BufferAttribute;
            for (let vi = 0; vi < cp.count; vi += 1) {
              const lx = cp.getX(vi);
              const ly = cp.getY(vi);
              // Sag toward the free edge, plus one slow ripple across.
              cp.setZ(vi, -Math.pow(Math.max(0, -ly / (awningD / 2)), 1.4) * 0.16 + Math.sin(lx * 2.1) * 0.03);
            }
          }
          cloth.rotateX(-Math.PI / 2 + 0.5);
          cloth.computeVertexNormals();
          const awning = new THREE.Mesh(cloth, awningMat);
          awning.position.set(0, -s.height / 2 + doorH + 0.34, s.depth / 2 + awningD / 2 - 0.12);
          awning.castShadow = true;
          awning.receiveShadow = true;
          group.add(awning);
          structureGeometries.push(cloth);

          // Street-front awning: stored so its fabric can follow the live
          // wind field in the world frame (flag below). Every house keeps
          // its own rest pose, so the street reads as lived-in, not repeated.
          if (!group.userData.streetAwnings) group.userData.streetAwnings = [];
          group.userData.streetAwnings.push({
            mesh: awning,
            baseX: awning.rotation.x,
            baseZ: awning.rotation.z,
          });

          // The door mat: a low striped strip just clear of the threshold.
          const rugW = doorW * 0.92;
          const rug = new THREE.Mesh(new THREE.BoxGeometry(rugW, 0.035, 0.85), awningMat);
          rug.position.set(0, -s.height / 2 + 0.035, s.depth / 2 + 0.62);
          rug.receiveShadow = true;
          group.add(rug);
          structureGeometries.push(rug.geometry);

          // A small bank of storage jars beside the door: the entrance of a
          // working house is never bare. Three pots, the tallest first.
          if (houseSeed > 0.3 && houseSeed < 0.72) {
            const jarSide = houseSeed > 0.5 ? 1 : -1;
            for (let ji = 0; ji < 3; ji += 1) {
              const jr = 0.16 + (2 - ji) * 0.03;
              const jar = new THREE.Mesh(
                new THREE.SphereGeometry(jr, 8, 6),
                jarMat,
              );
              jar.scale.set(0.82, 1.3, 0.82);
              jar.position.set(
                jarSide * (doorW / 2 + 0.28) + ji * 0.05,
                -s.height / 2 + jr * 1.05,
                s.depth / 2 + 0.28 + ji * 0.14,
              );
              jar.castShadow = true;
              group.add(jar);
              structureGeometries.push(jar.geometry);
            }
          }

          // A front window on wider shop-fronts: plaster inset, dark pane,
          // timber lintel - the light inside reads as a lived-in room.
          if (s.width > 5.4) {
            const side = houseSeed > 0.5 ? 1 : -1;
            const fWinW = Math.max(0.5, s.width * 0.13);
            const fWinH = Math.max(0.4, s.height * 0.17);
            const fWinX = side * (s.width / 4 + 0.35);
            const fWinY = -s.height / 2 + fWinH / 2 + s.height * 0.42;
            const fFrame = new THREE.Mesh(
              new THREE.BoxGeometry(fWinW + 0.16, fWinH + 0.16, 0.05),
              plasterMat,
            );
            fFrame.position.set(fWinX, fWinY, s.depth / 2 + 0.012);
            group.add(fFrame);
            structureGeometries.push(fFrame.geometry);
            const fPane = new THREE.Mesh(
              new THREE.BoxGeometry(fWinW, fWinH, 0.03),
              doorMat,
            );
            fPane.position.set(fWinX, fWinY, s.depth / 2 + 0.045);
            group.add(fPane);
            structureGeometries.push(fPane.geometry);
            const fLintel = new THREE.Mesh(
              new THREE.BoxGeometry(fWinW + 0.3, 0.09, 0.12),
              beamMat,
            );
            fLintel.position.set(fWinX, fWinY + fWinH / 2 + 0.13, s.depth / 2 + 0.06);
            fLintel.castShadow = true;
            group.add(fLintel);
            structureGeometries.push(fLintel.geometry);

            // ---- Lamplit window ----
            // A warm inner glow in a fixed subset of wide street-front
            // windows: the house reads as inhabited, and a street where some
            // windows glow while others stay dark feels like real life, not
            // a film set. The point light sits just inside the pane so the
            // glow reads as coming from within the room; a soft glow card
            // behind the pane makes the window itself read as lit.
            if (houseSeed < 0.35) {
              const lamp = new THREE.PointLight(0xffe6b8, 0.85, 5.0);
              lamp.position.set(fWinX, fWinY, s.depth / 2 + 0.02);
              lamp.decay = 2;
              lamp.castShadow = false;
              group.add(lamp);
              const glow = new THREE.Mesh(
                new THREE.PlaneGeometry(fWinW * 1.15, fWinH * 1.15),
                glowMat,
              );
              glow.position.set(fWinX, fWinY, s.depth / 2 + 0.065);
              group.add(glow);
            }
          }
        }
      }

      // ---- Courtyard opening (center opening for courtyard buildings) ----
      if (isCourtyard) {
        const courtW = Math.max(2, s.width * 0.5);
        const courtH = s.height * 0.7;
        const courtD = Math.max(2, s.depth * 0.5);
        // Courtyard floor (ground contact)
        const courtFloor = new THREE.Mesh(
          new THREE.BoxGeometry(courtW, 0.05, courtD),
          houseWall,
        );
        courtFloor.position.set(0, -s.height / 2 + 0.025, 0);
        courtFloor.castShadow = true;
        courtFloor.receiveShadow = true;
        group.add(courtFloor);
        structureGeometries.push(courtFloor.geometry);

        // Courtyard front opening wall (partial)
        const courtFrontWall = new THREE.Mesh(
          new THREE.BoxGeometry((courtW - doorW) / 2, courtH, wallThickness),
          houseWall,
        );
        courtFrontWall.position.set(
          -courtW / 4 - (courtW - doorW) / 4,
          -s.height / 2 + courtH / 2 + 0.5,
          s.depth / 2 - wallThickness / 2,
        );
        courtFrontWall.castShadow = true;
        courtFrontWall.receiveShadow = true;
        group.add(courtFrontWall);
        structureGeometries.push(courtFrontWall.geometry);

        const courtFrontWallRight = new THREE.Mesh(
          new THREE.BoxGeometry((courtW - doorW) / 2, courtH, wallThickness),
          houseWall,
        );
        courtFrontWallRight.position.set(
          courtW / 4 + (courtW - doorW) / 4,
          -s.height / 2 + courtH / 2 + 0.5,
          s.depth / 2 - wallThickness / 2,
        );
        courtFrontWallRight.castShadow = true;
        courtFrontWallRight.receiveShadow = true;
        group.add(courtFrontWallRight);
        structureGeometries.push(courtFrontWallRight.geometry);
      }

      // ---- Roof ----
      // "flat": a roof deck with a low parapet and projecting beams.
      // "dome": a drum, a hemispherical dome and a wooden finial.
      if (s.roof === "dome" && !isCourtyard) {
        const domeRadius = Math.min(s.width, s.depth) * 0.42;
        const drumHeight = 0.45;
        const drum = new THREE.Mesh(
          new THREE.CylinderGeometry(domeRadius * 1.04, domeRadius * 1.08, drumHeight, 20),
          houseWall,
        );
        drum.position.set(0, s.height / 2 + drumHeight / 2, 0);
        drum.castShadow = true;
        drum.receiveShadow = true;
        group.add(drum);
        structureGeometries.push(drum.geometry);

        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(domeRadius, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
          houseWall,
        );
        dome.position.set(0, s.height / 2 + drumHeight, 0);
        dome.castShadow = true;
        dome.receiveShadow = true;
        group.add(dome);
        structureGeometries.push(dome.geometry);

        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.46, 8), beamMat);
        finial.position.set(0, s.height / 2 + drumHeight + domeRadius * 0.92 + 0.2, 0);
        finial.castShadow = true;
        group.add(finial);
        structureGeometries.push(finial.geometry);
      } else if (isCourtyard) {
        // A courtyard needs real open sky above the central court. Build four
        // supported roof wings around that opening instead of covering it with
        // the solid roof slab used by ordinary houses.
        const courtW = Math.max(2, s.width * 0.5);
        const courtD = Math.max(2, s.depth * 0.5);
        const roofY = s.height / 2 + 0.09;
        const roofOverlap = 0.08;
        const sideWidth = Math.max(wallThickness, (s.width - courtW) / 2 + roofOverlap);
        const endDepth = Math.max(wallThickness, (s.depth - courtD) / 2 + roofOverlap);
        const roofSegments: Array<[string, number, number, number, number]> = [
          ["west", -courtW / 2 - sideWidth / 2 + roofOverlap, 0, sideWidth, s.depth * 1.08],
          ["east", courtW / 2 + sideWidth / 2 - roofOverlap, 0, sideWidth, s.depth * 1.08],
          ["north", 0, -courtD / 2 - endDepth / 2 + roofOverlap, courtW + roofOverlap * 2, endDepth],
          ["south", 0, courtD / 2 + endDepth / 2 - roofOverlap, courtW + roofOverlap * 2, endDepth],
        ];
        for (const [side, x, z, width, depth] of roofSegments) {
          const roof = new THREE.Mesh(
            new THREE.BoxGeometry(width, 0.18, depth),
            roofMat,
          );
          roof.name = `courtyard-roof-${side}`;
          // Preserve the courtyard's named roof wings through the settlement
          // batching pass: they stay independently raycastable for the open-sky
          // contract, while walls/books/trim still merge by material.
          roof.userData.preserveSemanticMesh = true;
          roof.position.set(x, roofY, z);
          roof.castShadow = true;
          roof.receiveShadow = true;
          group.add(roof);
          structureGeometries.push(roof.geometry);
        }

        // Exposed timber at the inner edge makes the roof opening read as a
        // supported courtyard arcade rather than four disconnected slabs.
        const innerBeams: Array<[number, number, number, number]> = [
          [courtW, beamSize, 0, -courtD / 2],
          [courtW, beamSize, 0, courtD / 2],
          [beamSize, courtD, -courtW / 2, 0],
          [beamSize, courtD, courtW / 2, 0],
        ];
        for (const [width, depth, x, z] of innerBeams) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(width, beamSize, depth), beamMat);
          beam.name = "courtyard-roof-timber";
          beam.position.set(x, roofY - 0.05, z);
          beam.castShadow = true;
          group.add(beam);
          structureGeometries.push(beam.geometry);
        }
      } else {
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(s.width * 1.08, 0.18, s.depth * 1.08),
          roofMat,
        );
        roof.position.set(0, s.height / 2 + 0.09, 0);
        roof.castShadow = true;
        roof.receiveShadow = true;
        group.add(roof);
        structureGeometries.push(roof.geometry);

        // Parapet: the roof edge of a mud-brick house, not a bare slab.
        const parapetHeight = 0.44;
        const parapetThickness = 0.16;
        const parapets: Array<[number, number, number, number]> = [
          [s.width * 1.02, parapetThickness, 0, s.depth * 0.5],
          [s.width * 1.02, parapetThickness, 0, -s.depth * 0.5],
          [parapetThickness, s.depth * 1.02, s.width * 0.5, 0],
          [parapetThickness, s.depth * 1.02, -s.width * 0.5, 0],
        ];
        for (const [pw, pd, px, pz] of parapets) {
          const parapet = new THREE.Mesh(new THREE.BoxGeometry(pw, parapetHeight, pd), houseWall);
          parapet.position.set(px, s.height / 2 + 0.18 + parapetHeight / 2, pz);
          parapet.castShadow = true;
          parapet.receiveShadow = true;
          group.add(parapet);
          structureGeometries.push(parapet.geometry);
        }

        // Roof beam ends: palm-trunk joists run through the wall and show
        // their cut ends under the eaves — the detail that turns a slab roof
        // into a built roof.
        const roofBeamCount = Math.max(3, Math.floor(s.width / 1.8));
        for (let b = 0; b < roofBeamCount; b += 1) {
          const bx = -s.width / 2 + (b + 0.5) * (s.width / roofBeamCount);
          for (const side of [-1, 1]) {
            const beamEnd = new THREE.Mesh(
              new THREE.BoxGeometry(0.14, 0.14, 0.5),
              beamMat,
            );
            beamEnd.position.set(bx, s.height / 2 - 0.14, side * (s.depth / 2 + 0.12));
            beamEnd.castShadow = true;
            group.add(beamEnd);
            structureGeometries.push(beamEnd.geometry);
          }
        }
      }

      // ---- Wooden corner beams ----
      const cornerBeams = [
        new THREE.Vector3(-s.width / 2 + beamSize / 2, 0, -s.depth / 2 + beamSize / 2),
        new THREE.Vector3(s.width / 2 - beamSize / 2, 0, -s.depth / 2 + beamSize / 2),
        new THREE.Vector3(-s.width / 2 + beamSize / 2, 0, s.depth / 2 - beamSize / 2),
        new THREE.Vector3(s.width / 2 - beamSize / 2, 0, s.depth / 2 - beamSize / 2),
      ];
      for (const beamPos of cornerBeams) {
        const beam = new THREE.Mesh(
          new THREE.BoxGeometry(beamSize, s.height * 0.9, beamSize),
          beamMat,
        );
        beam.position.set(beamPos.x, -s.height / 2 + s.height * 0.9 / 2, beamPos.z);
        beam.castShadow = true;
        beam.receiveShadow = true;
        group.add(beam);
        structureGeometries.push(beam.geometry);
      }

      // ---- Small window openings (plaster insets) ----
      if (s.width > 6) {
        const windowW = Math.max(0.5, s.width * 0.15);
        const windowH = Math.max(0.4, s.height * 0.2);
        const window = new THREE.Mesh(
          new THREE.BoxGeometry(windowW, windowH, 0.04),
          plasterMat,
        );
        window.position.set(
          s.width / 2 - wallThickness - windowW / 2 - 0.5,
          -s.height / 2 + windowH / 2 + 1,
          -s.depth / 2 - 0.021,
        );
        window.castShadow = true;
        group.add(window);
        structureGeometries.push(window.geometry);

        // A dark pane just proud of the plaster turns the white patch into a
        // real opening, and a timber lintel caps it.
        const windowPane = new THREE.Mesh(
          new THREE.BoxGeometry(windowW * 0.64, windowH * 0.64, 0.02),
          doorMat,
        );
        windowPane.position.set(
          s.width / 2 - wallThickness - windowW / 2 - 0.5,
          -s.height / 2 + windowH / 2 + 1,
          -s.depth / 2 - 0.046,
        );
        group.add(windowPane);
        structureGeometries.push(windowPane.geometry);

        const windowLintel = new THREE.Mesh(
          new THREE.BoxGeometry(windowW + 0.26, 0.1, 0.12),
          beamMat,
        );
        windowLintel.position.set(
          s.width / 2 - wallThickness - windowW / 2 - 0.5,
          -s.height / 2 + windowH + 1.02,
          -s.depth / 2 - 0.06,
        );
        windowLintel.castShadow = true;
        group.add(windowLintel);
        structureGeometries.push(windowLintel.geometry);

        // Side windows on both long walls: recessed plaster panels with a
        // timber lintel, placed low enough to light the interior.
        const sideWindowW = Math.max(0.45, s.depth * 0.16);
        const sideWindowH = Math.max(0.35, s.height * 0.18);
        for (const side of [-1, 1]) {
          const sideWindow = new THREE.Mesh(
            new THREE.BoxGeometry(0.05, sideWindowH, sideWindowW),
            plasterMat,
          );
          sideWindow.position.set(
            side * (s.width / 2 - wallThickness + 0.025),
            -s.height / 2 + sideWindowH / 2 + 1.05,
            -s.depth * 0.16,
          );
          sideWindow.castShadow = true;
          group.add(sideWindow);
          structureGeometries.push(sideWindow.geometry);

          const sidePane = new THREE.Mesh(
            new THREE.BoxGeometry(0.02, sideWindowH * 0.66, sideWindowW * 0.66),
            doorMat,
          );
          sidePane.position.set(
            side * (s.width / 2 - wallThickness + 0.055),
            -s.height / 2 + sideWindowH / 2 + 1.05,
            -s.depth * 0.16,
          );
          group.add(sidePane);
          structureGeometries.push(sidePane.geometry);

          const sideLintel = new THREE.Mesh(
            new THREE.BoxGeometry(0.13, 0.1, sideWindowW + 0.22),
            beamMat,
          );
          sideLintel.position.set(
            side * (s.width / 2 - wallThickness + 0.065),
            -s.height / 2 + sideWindowH + 1.1,
            -s.depth * 0.16,
          );
          sideLintel.castShadow = true;
          group.add(sideLintel);
          structureGeometries.push(sideLintel.geometry);
        }
      }

      structures.push(group);

      // Collision geometry: solid box for non-courtyard, wall-only for courtyard
      if (isCourtyard) {
        // Wall-only collision boxes; the front center doorway stays OPEN.
        // Local offsets are rotated into world space by the structure yaw so
        // the OBB colliders line up with the rendered walls.
        const yaw = s.yaw ?? 0;
        const cos = Math.cos(yaw);
        const sin = Math.sin(yaw);
        const rot = new THREE.Euler(0, yaw, 0);
        const pushWall = (lx: number, lz: number, sx: number, sy: number, sz: number) => {
          collisionShapes.push({
            type: "box",
            center: new THREE.Vector3(
              s.x + lx * cos + lz * sin,
              gy + s.height / 2,
              s.z - lx * sin + lz * cos,
            ),
            size: new THREE.Vector3(sx, sy, sz),
            rotation: rot,
          });
        };
        // Left / right walls
        pushWall(-s.width / 2 + wallThickness / 2, 0, wallThickness, s.height, s.depth);
        pushWall(s.width / 2 - wallThickness / 2, 0, wallThickness, s.height, s.depth);
        // Back wall
        pushWall(0, -s.depth / 2 + wallThickness / 2, s.width - wallThickness * 2, s.height, wallThickness);
        // Front wall segments on either side of the doorway opening
        const segW = Math.max(0.4, (s.width - doorW - wallThickness * 2) / 2);
        pushWall(-s.width / 2 + wallThickness / 2 + segW / 2, s.depth / 2 - wallThickness / 2, segW, s.height, wallThickness);
        pushWall(s.width / 2 - wallThickness / 2 - segW / 2, s.depth / 2 - wallThickness / 2, segW, s.height, wallThickness);
        // No collision box across the doorway: the entrance must be walkable.
      } else {
        collisionShapes.push({
          type: "box",
          center: new THREE.Vector3(s.x, gy + s.height / 2, s.z),
          size: new THREE.Vector3(s.width, s.height, s.depth),
          rotation: new THREE.Euler(0, s.yaw ?? 0, 0),
        });
      }
    }

    // ---- OUTSKIRT SHELLS (instanced) -------------------------------------
    // Every house on the outer boulevard is one wall box, one roof slab and
    // one door card: three draw calls for the whole ring, however many houses
    // the city grows. Per-instance colour keeps the row from looking stamped.
    if (distantStructures.length > 0) {
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      const palette = [0xe8d6b4, 0xdcc79c, 0xcfb389, 0xe2ccae, 0xd6bd9a, 0xc9a97e];
      const wallShellGeometry = new THREE.BoxGeometry(1, 1, 1);
      const roofSlabGeometry = new THREE.BoxGeometry(1, 1, 1);
      const doorCardGeometry = new THREE.PlaneGeometry(1, 1);
      const wallShells = new THREE.InstancedMesh(wallShellGeometry, wallMat, distantStructures.length);
      const roofSlabs = new THREE.InstancedMesh(roofSlabGeometry, roofMat, distantStructures.length);
      const doorCards = new THREE.InstancedMesh(doorCardGeometry, doorMat, distantStructures.length);
      wallShells.name = "outskirt-house-walls";
      roofSlabs.name = "outskirt-house-roofs";
      doorCards.name = "outskirt-house-doors";
      for (let i = 0; i < distantStructures.length; i += 1) {
        const { config: s, gy, skirtDepth } = distantStructures[i];
        const yaw = s.yaw ?? 0;
        const tint = palette[i % palette.length];
        // Wall shell: grounded below the lowest corner, exactly house height.
        dummy.position.set(s.x, gy + (s.height - skirtDepth) / 2, s.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(s.width, s.height + skirtDepth, s.depth);
        dummy.updateMatrix();
        wallShells.setMatrixAt(i, dummy.matrix);
        wallShells.setColorAt(i, color.setHex(tint));
        // Flat mud roof with a slightly proud lip.
        dummy.position.set(s.x, gy + s.height + 0.09, s.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(s.width + 0.38, 0.2, s.depth + 0.38);
        dummy.updateMatrix();
        roofSlabs.setMatrixAt(i, dummy.matrix);
        // A recessed street door on the front face.
        dummy.position.set(
          s.x + Math.sin(yaw) * (s.depth / 2 + 0.02),
          gy + 1.05,
          s.z + Math.cos(yaw) * (s.depth / 2 + 0.02),
        );
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1.15, 2.05, 1);
        dummy.updateMatrix();
        doorCards.setMatrixAt(i, dummy.matrix);
      }
      wallShells.instanceMatrix.needsUpdate = true;
      roofSlabs.instanceMatrix.needsUpdate = true;
      doorCards.instanceMatrix.needsUpdate = true;
      if (wallShells.instanceColor) wallShells.instanceColor.needsUpdate = true;
      wallShells.castShadow = shadowsEnabled;
      wallShells.receiveShadow = shadowsEnabled;
      roofSlabs.castShadow = shadowsEnabled;
      roofSlabs.receiveShadow = shadowsEnabled;
      doorCards.receiveShadow = false;
      const outskirts = new THREE.Group();
      outskirts.name = "madinah-outskirts";
      outskirts.add(wallShells, roofSlabs, doorCards);
      structures.push(outskirts);
      structureGeometries.push(wallShellGeometry, roofSlabGeometry, doorCardGeometry);
    }

    // ---- STATIC STRUCTURE BATCHING ------------------------------------
    // A settlement of ~25 meshes per house produced thousands of draw calls
    // per frame. Every ordinary mesh is baked into its parent's world space
    // and merged by material; the already-instanced outskirts stay untouched.
    // Colliders were authored before this step and remain identical.
    const batched = new THREE.Group();
    batched.name = "batched-settlement";
    const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const batchedGeometries: THREE.BufferGeometry[] = [];
    const preservedCourtyards: THREE.Group[] = [];
    for (const root of structures) {
      root.updateWorldMatrix(true, true);
      const semanticMeshes: THREE.Mesh[] = [];
      root.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh) return;
        if (object.userData.preserveSemanticMesh === true) {
          semanticMeshes.push(object);
          return;
        }
        if (Array.isArray(object.material)) return;
        const source = object.geometry;
        const geometry = (source.index ? source.toNonIndexed() : source.clone()) as THREE.BufferGeometry;
        for (const name of Array.from(Object.keys(geometry.attributes))) {
          if (name !== "position" && name !== "normal" && name !== "uv") geometry.deleteAttribute(name);
        }
        if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
        if (!geometry.getAttribute("uv")) {
          const count = geometry.getAttribute("position").count;
          geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
        }
        geometry.applyMatrix4(object.matrixWorld);
        const list = buckets.get(object.material) ?? [];
        list.push(geometry);
        buckets.set(object.material, list);
      });
      if (root.userData.courtyard === true && semanticMeshes.length > 0) {
        // Keep only the four named roof wings as a local-space semantic group.
        // This leaves the architectural opening raycastable without exempting
        // the courtyard walls, books or furnishings from geometry batching.
        const roofGroup = new THREE.Group();
        roofGroup.name = `${root.name}-open-courtyard-roof`;
        roofGroup.position.copy(root.position);
        roofGroup.rotation.copy(root.rotation);
        roofGroup.scale.copy(root.scale);
        roofGroup.userData.courtyard = true;
        for (const mesh of semanticMeshes) roofGroup.add(mesh);
        preservedCourtyards.push(roofGroup);
      }
      // Instanced outskirts keep their own draw call and their instance colours.
      const instanced: THREE.Object3D[] = [];
      root.traverse((object) => {
        if (object instanceof THREE.InstancedMesh) instanced.push(object);
      });
      for (const mesh of instanced) batched.attach(mesh);
    }
    for (const [material, geometries] of buckets) {
      const merged = mergeGeometries(geometries, false);
      geometries.forEach((g) => g.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.name = `batched-${material.uuid.slice(0, 8)}`;
      mesh.castShadow = shadowsEnabled;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false; // one world-space mesh per material
      batched.add(mesh);
      batchedGeometries.push(merged);
    }
    structures.length = 0;
    structures.push(batched, ...preservedCourtyards);

    disposables.push(() => {
      batchedGeometries.forEach((g) => g.dispose());
      structureGeometries.forEach((g) => g.dispose());
      structureMaterials.forEach((m) => m.dispose());
      mudTexture?.dispose();
      plasterTexture?.dispose();
      woodTexture?.dispose();
    });
  }

  return { ground, collisionShapes, instances, structures, disposables, biomeMap };
}

/** Inputs for the road-corridor flattening pass. */
interface FlattenPathsInput {
  pos: THREE.BufferAttribute;
  heightData: Float32Array;
  profiles: WorldPathProfile[];
  /** Heightfield snapshot taken before any road flattening. */
  snapshot: Float32Array;
  /** Per-vertex 0..1 proximity to a carriageway, used for the surface paint. */
  roadInfluence: Float32Array;
  worldSize: number;
  segmentSize: number;
  segments: number;
}

/**
 * Flatten the heightfield along every authored path.
 *
 * The road keeps the natural slope of the ground it crosses (sampled from the
 * pre-flattening snapshot), the carriageway is fully levelled across its
 * width and the shoulders fade back into the surrounding terrain over the
 * configured shoulder distance.
 */
function flattenPathsAlongRoutes(input: FlattenPathsInput): void {
  const {
    pos,
    heightData,
    profiles,
    snapshot,
    roadInfluence,
    worldSize,
    segmentSize,
    segments,
  } = input;
  const halfSize = worldSize / 2;

  /** Bilinear sample of the pre-flattening heightfield. */
  const sampleSnapshot = (x: number, z: number): number => {
    const fx = (x + halfSize) / segmentSize;
    const fz = (z + halfSize) / segmentSize;
    const x0 = THREE.MathUtils.clamp(Math.floor(fx), 0, segments);
    const z0 = THREE.MathUtils.clamp(Math.floor(fz), 0, segments);
    const x1 = Math.min(segments, x0 + 1);
    const z1 = Math.min(segments, z0 + 1);
    const tx = THREE.MathUtils.clamp(fx - x0, 0, 1);
    const tz = THREE.MathUtils.clamp(fz - z0, 0, 1);
    const h00 = snapshot[z0 * (segments + 1) + x0];
    const h10 = snapshot[z0 * (segments + 1) + x1];
    const h01 = snapshot[z1 * (segments + 1) + x0];
    const h11 = snapshot[z1 * (segments + 1) + x1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  };

  for (const profile of profiles) {
    const inner = profile.width / 2;
    const outer = inner + profile.shoulder;
    for (let seg = 0; seg + 1 < profile.points.length; seg += 1) {
      const ax = profile.points[seg][0];
      const az = profile.points[seg][1];
      const bx = profile.points[seg + 1][0];
      const bz = profile.points[seg + 1][1];
      const dX = bx - ax;
      const dZ = bz - az;
      const segLen = Math.hypot(dX, dZ);
      if (segLen <= 0) continue;
      const ux = dX / segLen;
      const uz = dZ / segLen;

      for (let i = 0; i < pos.count; i += 1) {
        const px = pos.getX(i);
        const pz = pos.getZ(i);
        const vx = px - ax;
        const vz = pz - az;
        let t = (vx * ux + vz * uz) / segLen;
        t = Math.min(1, Math.max(0, t));
        const closestX = ax + ux * t;
        const closestZ = az + uz * t;
        const dist = Math.hypot(px - closestX, pz - closestZ);
        if (dist >= outer) continue;

        // Fully levelled across the carriageway, fading out over the shoulder.
        const blend =
          dist <= inner
            ? 1
            : THREE.MathUtils.smoothstep(1 - (dist - inner) / profile.shoulder, 0, 1);
        const target = sampleSnapshot(closestX, closestZ);
        const current = heightData[i];
        const next = current + (target - current) * blend * 0.92;
        heightData[i] = next;
        pos.setY(i, next);
        if (blend > roadInfluence[i]) roadInfluence[i] = blend;
      }
    }
  }
}

/** Inputs for the slope-aware surface painting pass. */
interface PaintTerrainInput {
  pos: THREE.BufferAttribute;
  colors: Float32Array;
  heightData: Float32Array;
  biomeCfg: BiomeConfig;
  config: WorldSceneConfig;
  roadInfluence: Float32Array;
  biomeMap: Float32Array;
  segments: number;
  fbm: (x: number, z: number, frequency?: number, amplitude?: number) => number;
}

/**
 * Paint the terrain with slope-aware, biome-aware colours.
 *
 * Steep faces expose rock, flats stay sandy, and the ground beside a road
 * reads as compacted earth. The colours are written AFTER the road corridors
 * are cut, so the paint describes the terrain the player actually walks on.
 */
function paintTerrainColors(input: PaintTerrainInput): void {
  const {
    pos,
    colors,
    heightData,
    biomeCfg,
    config,
    roadInfluence,
    biomeMap,
    segments,
    fbm,
  } = input;

  const baseColor = biomeCfg.colorBase.clone();
  const rockColor = biomeCfg.colorRock.clone();
  const accentColor = biomeCfg.colorAccent.clone();
  const roadColor = new THREE.Color("#a9885f");
  const color = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const height = heightData[i];
    const slope = estimateSlope(i, pos, segments);
    const biomeBlend = biomeMap[i];

    // Fractal surface noise breaks up uniform colour so the ground reads as
    // natural sand and rock rather than flat geometry.
    const surfaceNoise = fbm(x * 0.15, z * 0.15, 3, 0.5);
    const detailNoise = fbm(x * 0.62, z * 0.62, 2, 0.5);

    let colorMix = THREE.MathUtils.clamp(
      height / (biomeCfg.heightScale * 1.5) + slope * 0.3,
      0,
      1,
    );
    colorMix += surfaceNoise * 0.12 + biomeBlend * 0.15;

    color
      .copy(baseColor)
      .lerp(rockColor, colorMix * 0.7)
      .lerp(accentColor, biomeBlend * 0.1);

    // Slope-aware blending: exposed rock on steep faces, sand on the flats.
    const rockBlend = THREE.MathUtils.smoothstep(slope, 0.22, 0.75);
    color.lerp(rockColor, rockBlend * 0.62);

    // Compacted earth beside every carriageway.
    const road = roadInfluence[i];
    if (road > 0) color.lerp(roadColor, road * 0.68);

    // Per-vertex variation prevents repeating patterns.
    color.offsetHSL(
      (detailNoise - 0.5) * 0.012,
      (surfaceNoise - 0.5) * 0.18,
      surfaceNoise * 0.05 + (detailNoise - 0.5) * 0.028,
    );

    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  // The scene's own rock tone overrides the biome default for exposed faces.
  if (config.rockColor) {
    const authoredRock = new THREE.Color(config.rockColor);
    for (let i = 0; i < pos.count; i += 1) {
      const slope = estimateSlope(i, pos, segments);
      const blend = THREE.MathUtils.smoothstep(slope, 0.3, 0.8) * 0.35;
      if (blend <= 0) continue;
      colors[i * 3] = THREE.MathUtils.lerp(colors[i * 3], authoredRock.r, blend);
      colors[i * 3 + 1] = THREE.MathUtils.lerp(colors[i * 3 + 1], authoredRock.g, blend);
      colors[i * 3 + 2] = THREE.MathUtils.lerp(colors[i * 3 + 2], authoredRock.b, blend);
    }
  }
}

/** Estimate slope at vertex for color variation. */
function estimateSlope(index: number, pos: THREE.BufferAttribute, segments: number): number {
  const x = index % (segments + 1);
  const z = Math.floor(index / (segments + 1));
  if (x === 0 || x === segments || z === 0 || z === segments) return 0;

  const y = pos.getY(index);
  const yX = pos.getY(index + 1);
  const yZ = pos.getY(index + segments + 1);
  const dx = Math.abs(yX - y);
  const dz = Math.abs(yZ - y);
  return Math.min(1, Math.max(dx, dz) * 2);
}

/** Boundary walls only. Ground contact is analytic (sampleTerrainHeight);
 * heightfield boxes are intentionally NOT emitted — they would trap the
 * player inside the terrain. Structures/rocks register their own solids. */
function generateTerrainCollisionShapes(
  maxHeight: number,
  worldSize: number,
): WorldCollisionShape[] {
  const shapes: WorldCollisionShape[] = [];
  const halfSize = worldSize / 2;

  const wallHeight = maxHeight + 10;
  const wallThickness = 2;
  shapes.push(
    { type: "box", center: new THREE.Vector3(0, wallHeight / 2, -halfSize), size: new THREE.Vector3(worldSize, wallHeight, wallThickness) },
    { type: "box", center: new THREE.Vector3(0, wallHeight / 2, halfSize), size: new THREE.Vector3(worldSize, wallHeight, wallThickness) },
    { type: "box", center: new THREE.Vector3(-halfSize, wallHeight / 2, 0), size: new THREE.Vector3(wallThickness, wallHeight, worldSize) },
    { type: "box", center: new THREE.Vector3(halfSize, wallHeight / 2, 0), size: new THREE.Vector3(wallThickness, wallHeight, worldSize) },
  );

  return shapes;
}

/** Infer biome from scene config. An explicit `config.biome` always wins —
 *  the colour heuristic below misread linear-space colour components and
 *  turned the desert camp and Madinah into mountain passes. */
function inferBiome(config: WorldSceneConfig): BiomeType {
  if (config.biome) return config.biome;
  const { skyColor, groundColor, sunColor } = config;

  // Simple heuristic based on colors
  const ground = new THREE.Color(groundColor);
  const sky = new THREE.Color(skyColor);

  // Oasis: greenish ground, brighter sky
  if (ground.g > ground.r * 0.8 && ground.g > ground.b * 1.1) return "oasis";

  // Settlement: warm brown/orange ground
  if (ground.r > 0.55 && ground.g > 0.4 && ground.b < 0.35) return "settlement";

  // Mountain: dark ground, cool sky
  if (ground.r < 0.4 && ground.g < 0.4 && ground.b < 0.35) return "mountain-pass";

  // Wadi: lower ground, distinct channel-like
  if (sky.r < 0.2 && sky.g < 0.2 && sky.b < 0.25) return "wadi";

  // Rocky plain: desaturated, medium brightness
  if (ground.r > 0.35 && ground.r < 0.55 && ground.g > 0.3 && ground.g < 0.5) return "rocky-plain";

  // Default to dunes
  return "dunes";
}

/** Get height at world position (for external systems). */
export function getTerrainHeightAt(
  ground: THREE.Mesh,
  x: number,
  z: number,
): number {
  const heightData = ground.userData.heightData as Float32Array | undefined;
  const segmentSize = ground.userData.segmentSize as number | undefined;
  const worldSize = ground.userData.worldSize as number | undefined;
  const segments = ground.userData.segments as number | undefined;

  if (!heightData || !segmentSize || !worldSize || !segments) return 0;

  const halfSize = worldSize / 2;
  const gx = Math.floor((x + halfSize) / segmentSize);
  const gz = Math.floor((z + halfSize) / segmentSize);

  if (gx < 0 || gx > segments || gz < 0 || gz > segments) return 0;

  const idx = gz * (segments + 1) + gx;
  return heightData[idx] ?? 0;
}

/** Sample height with bilinear interpolation. */
export function sampleTerrainHeight(
  ground: THREE.Mesh,
  x: number,
  z: number,
): number {
  const heightData = ground.userData.heightData as Float32Array | undefined;
  const segmentSize = ground.userData.segmentSize as number | undefined;
  const worldSize = ground.userData.worldSize as number | undefined;
  const segments = ground.userData.segments as number | undefined;

  if (!heightData || !segmentSize || !worldSize || !segments) return 0;

  const halfSize = worldSize / 2;
  const fx = (x + halfSize) / segmentSize;
  const fz = (z + halfSize) / segmentSize;

  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const x1 = x0 + 1;
  const z1 = z0 + 1;

  if (x0 < 0 || x1 > segments || z0 < 0 || z1 > segments) return 0;

  const tx = fx - x0;
  const tz = fz - z0;

  const h00 = heightData[z0 * (segments + 1) + x0];
  const h10 = heightData[z0 * (segments + 1) + x1];
  const h01 = heightData[z1 * (segments + 1) + x0];
  const h11 = heightData[z1 * (segments + 1) + x1];

  const h0 = THREE.MathUtils.lerp(h00, h10, tx);
  const h1 = THREE.MathUtils.lerp(h01, h11, tx);
  return THREE.MathUtils.lerp(h0, h1, tz);
}
