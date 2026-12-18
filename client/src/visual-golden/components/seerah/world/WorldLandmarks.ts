/**
 * WorldLandmarks — authored environmental landmarks for the living worlds.
 *
 * A landmark is a real, walkable piece of the environment: an arcade you can
 * step into, a market row you can walk between, a cave mouth with a dark
 * interior, a cairn you can circle, a palm grove, a settlement wall, a rock
 * outcrop. Everything sits on the terrain it was sampled from and registers
 * collision so the player cannot walk through solid geometry — while open
 * spaces (the courtyard, the arcade, the cave mouth) stay genuinely enterable.
 *
 * These are artistic reconstructions of the environment, never surveyed
 * archaeology, and never depict the Prophet ﷺ or any companion.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createPalmCrownGeometry, DEFAULT_PALM_FROND } from "./PalmFronds";
import type {
  WorldCollisionShape,
  WorldGraphicsTier,
  WorldLandmarkConfig,
  WorldSceneConfig,
} from "./world-types";
import { sampleTerrainHeight } from "./WorldTerrain";
import { createProceduralTexture } from "./WorldTextures";
import { buildWorldFortress } from "./WorldFortress";

/** Build result for the landmark layer of one scene. */
export interface WorldLandmarkBuild {
  group: THREE.Group;
  collisionShapes: WorldCollisionShape[];
  disposables: Array<() => void>;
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

/** Stable per-id seed so a landmark looks the same on every load. */
function seedFrom(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Shared material palette for the landmark layer. */
interface LandmarkPalette {
  mud: THREE.MeshStandardMaterial;
  mudDark: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  cloth: THREE.MeshStandardMaterial[];
  dark: THREE.MeshStandardMaterial;
  disposables: Array<() => void>;
}

function createPalette(
  config: WorldSceneConfig,
  seed: number,
  textureScale = 1,
): LandmarkPalette {
  const mudTexture = createProceduralTexture("mud-brick", { size: Math.round(256 * textureScale), seed: seed + 3 });
  const plasterTexture = createProceduralTexture("plaster", { size: Math.round(256 * textureScale), seed: seed + 4 });
  const woodTexture = createProceduralTexture("wood", { size: Math.round(128 * textureScale), seed: seed + 5 });
  const rockTexture = createProceduralTexture("rock", { size: Math.round(256 * textureScale), seed: seed + 6 });

  const mud = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#a9885f"),
    roughness: 0.97,
    metalness: 0,
    ...(mudTexture ? { map: mudTexture } : {}),
  });
  const mudDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#8d6f4c"),
    roughness: 0.98,
    metalness: 0,
    ...(mudTexture ? { map: mudTexture } : {}),
  });
  const plaster = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#c9b394"),
    roughness: 0.95,
    metalness: 0,
    ...(plasterTexture ? { map: plasterTexture } : {}),
  });
  const wood = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#6b4f38"),
    roughness: 0.88,
    metalness: 0,
    ...(woodTexture ? { map: woodTexture } : {}),
  });
  const stone = new THREE.MeshStandardMaterial({
    // The rock map is a mid-grey detail layer, so the tint is lifted to keep
    // the authored rock colour instead of multiplying it down to near-black.
    color: new THREE.Color(config.rockColor ?? "#8b7355").multiplyScalar(3.1),
    roughness: 0.94,
    metalness: 0,
    ...(rockTexture ? { map: rockTexture } : {}),
  });
  const stoneDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.rockColor ?? "#8b7355").multiplyScalar(2.2),
    roughness: 0.98,
    metalness: 0,
    ...(rockTexture ? { map: rockTexture } : {}),
  });
  const dark = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#140f0a"),
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  const dyeColors = ["#9c5b3c", "#7d6a92", "#b08a4e", "#8a7f5f", "#6e4f3a", "#a3703f"];
  const cloth = dyeColors.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        roughness: 0.94,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
  );

  return {
    mud,
    mudDark,
    plaster,
    wood,
    stone,
    stoneDark,
    cloth,
    dark,
    disposables: [
      () => mudTexture?.dispose(),
      () => plasterTexture?.dispose(),
      () => woodTexture?.dispose(),
      () => rockTexture?.dispose(),
      () => mud.dispose(),
      () => mudDark.dispose(),
      () => plaster.dispose(),
      () => wood.dispose(),
      () => stone.dispose(),
      () => stoneDark.dispose(),
      () => dark.dispose(),
      ...cloth.map((m) => () => m.dispose()),
    ],
  };
}

/** A palm trunk: one merged geometry for instancing. */
function createPalmTrunkGeometry(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.16, 0.26, 4.2, 6, 1);
  trunk.translate(0, 2.1, 0);
  // The crown collar: the fibrous knot where the fronds leave the trunk, so
  // the canopy grows out of something instead of floating on a bare pole.
  const collar = new THREE.CylinderGeometry(0.3, 0.21, 0.38, 7, 1);
  collar.translate(0, 4.0, 0);
  // The crown heart: a fibrous mass that hides the point where 26 fronds meet.
  const heart = new THREE.SphereGeometry(0.34, 7, 5);
  heart.scale(1, 0.78, 1);
  heart.translate(0, 4.03, 0);
  const merged = mergeGeometries([trunk, collar, heart]);
  if (!merged) {
    collar.dispose();
    heart.dispose();
    return trunk;
  }
  trunk.dispose();
  collar.dispose();
  heart.dispose();
  return merged;
}

/** A palm crown: drooping fronds merged into one geometry for instancing. */
function createPalmFrondGeometry(): THREE.BufferGeometry {
  // A date palm's frond is long, narrow and hangs: it leaves the crown as a
  // spear, arches over and falls almost to the ground. The old crown was a
  // wide green paddle on a flat pitch, which read as an umbrella.
  return createPalmCrownGeometry({
    fronds: 24,
    shape: DEFAULT_PALM_FROND,
    seed: 9157,
    crownHeight: 4.0,
  });
}

/**
 * The spring pool that makes a grove an oasis.
 *
 * Water is level and the ground is not, so the pool is authored against the
 * terrain rather than dropped into it: the sheet sits just above the highest
 * ground inside the basin, and the bank that holds it is built to fall
 * exactly onto the terrain around it. A disc dropped on a slope either
 * floats over the low side or gets swallowed by the high one.
 *
 * Everything here is an artistic reconstruction of the kind of spring Khaybar
 * is remembered for — it is not a surveyed or hydrological claim.
 */
function buildOasisPool(
  node: THREE.Group,
  landmark: WorldLandmarkConfig,
  palette: LandmarkPalette,
  ground: THREE.Mesh,
  shadowsEnabled: boolean,
  random: () => number,
): void {
  const radius = Math.min(6.5, Math.max(3, (landmark.radius ?? 5) * 0.66));
  const segments = 44;
  const worldYaw = landmark.yaw ?? 0;
  const cos = Math.cos(worldYaw);
  const sin = Math.sin(worldYaw);
  const originX = landmark.position.x;
  const originZ = landmark.position.z;
  const baseY = sampleTerrainHeight(ground, originX, originZ);

  /** Local landmark coordinates to world ground height, relative to the node. */
  const terrainAt = (lx: number, lz: number): number => {
    const wx = originX + lx * cos + lz * sin;
    const wz = originZ - lx * sin + lz * cos;
    return sampleTerrainHeight(ground, wx, wz) - baseY;
  };

  // The water has to clear the highest ground inside the basin.
  let highest = -Infinity;
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    highest = Math.max(highest, terrainAt(Math.cos(angle) * radius, Math.sin(angle) * radius));
  }
  const waterLevel = highest + 0.05;

  // ---- the water ---------------------------------------------------------
  // A ring grid, not a plain circle: the living environment ripples every
  // tagged surface, and a single-ring disc has nothing to ripple.
  const waterGeometry = new THREE.RingGeometry(0.02, radius, segments, 6);
  {
    const position = waterGeometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const y = position.getY(i);
      const r = Math.hypot(x, y);
      if (r < 0.02) continue;
      const angle = Math.atan2(y, x);
      // An irregular shoreline. A perfect circle reads as a swimming pool.
      const wobble =
        1 +
        Math.sin(angle * 3 + 0.7) * 0.07 +
        Math.sin(angle * 5 - 1.3) * 0.045 +
        Math.sin(angle * 8 + 2.1) * 0.025;
      position.setXY(i, x * wobble, y * wobble);
    }
    position.needsUpdate = true;
    waterGeometry.computeVertexNormals();
  }
  const waterMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#2c6f74"),
    roughness: 0.14,
    metalness: 0,
    transparent: true,
    opacity: 0.9,
    emissive: new THREE.Color("#0c2b2d"),
    emissiveIntensity: 0.4,
    side: THREE.DoubleSide,
  });
  const water = addMesh(
    node,
    waterGeometry,
    waterMaterial,
    new THREE.Vector3(0, waterLevel, 0),
    false,
  );
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = false;
  water.castShadow = false;
  // The living environment ripples every tagged surface with the real wind.
  water.userData.waterSurface = true;
  water.userData.waterBase = (waterGeometry.getAttribute("position").array as Float32Array).slice();

  // ---- the basin and its bank -------------------------------------------
  // Four rings: down into the water, back up through the wet margin, over
  // the lip, and finally out onto whatever the terrain happens to be doing.
  const bankGeometry = new THREE.RingGeometry(radius * 0.92, radius * 2.05, segments, 4);
  {
    const position = bankGeometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const y = position.getY(i);
      const r = Math.hypot(x, y);
      const t = THREE.MathUtils.clamp((r - radius * 0.92) / (radius * 1.13), 0, 1);
      let height: number;
      if (t < 0.18) {
        // The basin floor, under the sheet.
        height = waterLevel - 0.5 + (t / 0.18) * 0.46;
      } else if (t < 0.42) {
        // The wet margin, just under the water.
        height = waterLevel - 0.04 + ((t - 0.18) / 0.24) * 0.1;
      } else if (t < 0.62) {
        // The lip of the bank.
        height = waterLevel + 0.06 + ((t - 0.42) / 0.2) * 0.2;
      } else {
        // Out onto the ground, following whatever it does.
        const groundHeight = terrainAt(x, y);
        const blend = (t - 0.62) / 0.38;
        height = THREE.MathUtils.lerp(waterLevel + 0.26, groundHeight - 0.12, blend);
      }
      position.setZ(i, height);
    }
    position.needsUpdate = true;
    bankGeometry.computeVertexNormals();
  }
  const bankMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#9d8358"),
    roughness: 0.98,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const bank = addMesh(node, bankGeometry, bankMaterial, new THREE.Vector3(0, 0, 0), shadowsEnabled);
  bank.rotation.x = -Math.PI / 2;
  bank.receiveShadow = shadowsEnabled;

  // A darker wet band right at the waterline — the ground the water has
  // been keeping damp.
  const marginGeometry = new THREE.RingGeometry(radius * 0.9, radius * 1.16, segments, 1);
  const marginMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#6b5a3c"),
    roughness: 0.72,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const margin = addMesh(
    node,
    marginGeometry,
    marginMaterial,
    new THREE.Vector3(0, waterLevel - 0.015, 0),
    false,
  );
  margin.rotation.x = -Math.PI / 2;
  margin.receiveShadow = shadowsEnabled;

  // ---- stones around the rim --------------------------------------------
  const stoneGeometry = new THREE.DodecahedronGeometry(0.28, 0);
  const stoneCount = 20;
  for (let i = 0; i < stoneCount; i += 1) {
    const angle = (i / stoneCount) * Math.PI * 2 + random() * 0.22;
    const r = radius * (1.2 + random() * 0.34);
    const lx = Math.cos(angle) * r;
    const lz = Math.sin(angle) * r;
    const stone = addMesh(
      node,
      stoneGeometry,
      random() > 0.5 ? palette.stone : palette.stoneDark,
      new THREE.Vector3(lx, terrainAt(lx, lz) + 0.06, lz),
      shadowsEnabled,
      random() * Math.PI * 2,
    );
    const size = 0.55 + random() * 0.7;
    stone.scale.set(size, size * (0.55 + random() * 0.3), size);
    stone.rotation.x = (random() - 0.5) * 0.4;
  }

  // ---- reeds at the waterline -------------------------------------------
  const reedParts: THREE.BufferGeometry[] = [];
  const clumps = 7;
  for (let c = 0; c < clumps; c += 1) {
    const angle = random() * Math.PI * 2;
    const r = radius * (1.02 + random() * 0.16);
    const cx = Math.cos(angle) * r;
    const cz = Math.sin(angle) * r;
    const blades = 5 + Math.floor(random() * 4);
    for (let b = 0; b < blades; b += 1) {
      const blade = new THREE.ConeGeometry(0.022, 0.62 + random() * 0.55, 3);
      blade.translate(
        cx + (random() - 0.5) * 0.42,
        waterLevel + 0.2 + random() * 0.2,
        cz + (random() - 0.5) * 0.42,
      );
      blade.rotateX((random() - 0.5) * 0.5);
      blade.rotateZ((random() - 0.5) * 0.5);
      reedParts.push(blade);
    }
  }
  const reedGeometry = mergeGeometries(reedParts);
  reedParts.forEach((part) => part.dispose());
  if (reedGeometry) {
    const reedMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#6f7f42"),
      roughness: 0.92,
      metalness: 0,
    });
    const reeds = addMesh(node, reedGeometry, reedMaterial, new THREE.Vector3(0, 0, 0), shadowsEnabled);
    reeds.castShadow = shadowsEnabled;
  }

  // ---- the spring head ---------------------------------------------------
  // Where the water comes out of the ground: a low lip of rock with the
  // sheet spilling from under it.
  const headAngle = random() * Math.PI * 2;
  const headX = Math.cos(headAngle) * radius * 0.82;
  const headZ = Math.sin(headAngle) * radius * 0.82;
  const headParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i += 1) {
    const rock = new THREE.DodecahedronGeometry(0.3 + random() * 0.24, 0);
    rock.scale(1, 0.72 + random() * 0.5, 0.8 + random() * 0.5);
    rock.translate(
      headX + (random() - 0.5) * 1.1,
      waterLevel + 0.05 + random() * 0.22,
      headZ + (random() - 0.5) * 1.1,
    );
    headParts.push(rock);
  }
  const headGeometry = mergeGeometries(headParts);
  headParts.forEach((part) => part.dispose());
  if (headGeometry) {
    const head = addMesh(node, headGeometry, palette.stoneDark, new THREE.Vector3(0, 0, 0), shadowsEnabled);
    head.castShadow = shadowsEnabled;
    head.receiveShadow = shadowsEnabled;
  }
}

/**
 * The date clusters that hang under a palm's crown: three small bunches of
 * amber fruit. They are what tells the eye that this is a date palm and not
 * a spiky tree.
 */function createPalmDateGeometry(): THREE.BufferGeometry {
  const cluster = new THREE.SphereGeometry(0.16, 6, 5);
  cluster.scale(1, 1.35, 1);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i += 1) {
    const berry = cluster.clone();
    const angle = (i / 7) * Math.PI * 2;
    berry.translate(Math.cos(angle) * 0.11, -0.1 - (i % 3) * 0.07, Math.sin(angle) * 0.11);
    parts.push(berry);
  }
  cluster.dispose();
  const merged = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Build every authored landmark for a scene.
 */
export function createWorldLandmarks(
  config: WorldSceneConfig,
  ground: THREE.Mesh,
  graphicsTier: WorldGraphicsTier,
  shadowsEnabled: boolean,
  textureScale = 1,
): WorldLandmarkBuild {
  const group = new THREE.Group();
  group.name = "world-landmarks";
  const collisionShapes: WorldCollisionShape[] = [];
  const disposables: Array<() => void> = [];
  const sourceGeometries = new Set<THREE.BufferGeometry>();
  const protectedGeometries = new Set<THREE.BufferGeometry>();
  const mergedGeometries: THREE.BufferGeometry[] = [];

  const landmarks = config.landmarks ?? [];
  if (landmarks.length === 0) {
    return { group, collisionShapes, disposables };
  }

  const palette = createPalette(config, config.seed + 77, textureScale);
  disposables.push(...palette.disposables);

  for (const landmark of landmarks) {
    const random = mulberry(seedFrom(landmark.id));
    const radius = landmark.radius ?? 10;
    const yaw = landmark.yaw ?? 0;
    const x = landmark.position.x;
    const z = landmark.position.z;
    const baseY = sampleTerrainHeight(ground, x, z);

    const node = new THREE.Group();
    node.position.set(x, baseY, z);
    node.rotation.y = yaw;
    node.name = `landmark-${landmark.id}`;
    group.add(node);

    switch (landmark.kind) {
      case "kaaba-cube":
        buildKaabaCube(node, landmark, palette, ground, shadowsEnabled, collisionShapes);
        break;
      case "mosque-arcade":
        buildMosqueArcade(node, landmark, palette, ground, shadowsEnabled, collisionShapes, random);
        break;
      case "market-stalls":
        buildMarketStalls(node, landmark, palette, ground, shadowsEnabled, collisionShapes, random);
        break;
      case "library-portico":
        buildLibraryPortico(node, landmark, palette, ground, shadowsEnabled, collisionShapes, random, disposables);
        break;
      case "cave-entrance":
        buildCaveEntrance(node, landmark, palette, ground, shadowsEnabled, collisionShapes, random);
        break;
      case "waypoint-cairn":
        buildWaypointCairn(node, landmark, palette, ground, shadowsEnabled, random);
        break;
      case "palm-grove":
        buildPalmGrove(node, landmark, palette, ground, graphicsTier, shadowsEnabled, random, disposables);
        break;
      case "oasis-pool":
        buildOasisPool(node, landmark, palette, ground, shadowsEnabled, random);
        break;
      case "mud-wall":
        buildMudWall(node, landmark, palette, ground, shadowsEnabled, collisionShapes, random);
        break;
      case "stone-fortress":
        buildStoneFortress(node, landmark, palette, ground, shadowsEnabled, collisionShapes, random);
        break;
      case "rock-outcrop":
        buildRockOutcrop(node, landmark, palette, ground, shadowsEnabled, collisionShapes, random);
        break;
      case "street-props":
        buildStreetProps(node, landmark, palette, ground, shadowsEnabled, collisionShapes, random, disposables);
        break;
    }
    batchStaticLandmarkMeshes(node, sourceGeometries, protectedGeometries, mergedGeometries, shadowsEnabled);
  }

  for (const geometry of sourceGeometries) {
    if (!protectedGeometries.has(geometry)) geometry.dispose();
  }
  if (mergedGeometries.length > 0) disposables.push(() => mergedGeometries.forEach((geometry) => geometry.dispose()));
  return { group, collisionShapes, disposables };
}

/**
 * Static landmark furnishings are built from many small decorative meshes
 * (especially market produce and shelving). Merge them by material inside
 * each landmark's local frame. Water surfaces, instanced palms and named
 * courtyard roof wings stay independent so their animation/semantic raycasts
 * remain intact. Colliders are authored separately and are never touched here.
 */
function batchStaticLandmarkMeshes(
  node: THREE.Group,
  sourceGeometries: Set<THREE.BufferGeometry>,
  protectedGeometries: Set<THREE.BufferGeometry>,
  mergedGeometries: THREE.BufferGeometry[],
  shadowsEnabled: boolean,
): void {
  node.updateWorldMatrix(true, true);
  const inverseNode = new THREE.Matrix4().copy(node.matrixWorld).invert();
  const buckets = new Map<string, { material: THREE.Material; geometries: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }>();
  const staticMeshes: THREE.Mesh[] = [];
  node.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    if (object instanceof THREE.InstancedMesh) {
      protectedGeometries.add(object.geometry);
      return;
    }
    const geometry = object.geometry;
    sourceGeometries.add(geometry);
    if (
      !object.visible ||
      object.userData.waterSurface === true ||
      object.userData.preserveSemanticMesh === true ||
      Array.isArray(object.material)
    ) {
      protectedGeometries.add(geometry);
      return;
    }
    const relativeMatrix = new THREE.Matrix4().multiplyMatrices(inverseNode, object.matrixWorld);
    const mergedSource = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(mergedSource.attributes)) {
      if (name !== "position" && name !== "normal" && name !== "uv") mergedSource.deleteAttribute(name);
    }
    if (!mergedSource.getAttribute("normal")) mergedSource.computeVertexNormals();
    if (!mergedSource.getAttribute("uv")) {
      const count = mergedSource.getAttribute("position").count;
      mergedSource.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    mergedSource.applyMatrix4(relativeMatrix);
    const material = object.material as THREE.Material;
    const bucketKey = `${material.uuid}:${object.castShadow}:${object.receiveShadow}`;
    const entry = buckets.get(bucketKey) ?? {
      material,
      geometries: [],
      castShadow: object.castShadow && shadowsEnabled,
      receiveShadow: object.receiveShadow && shadowsEnabled,
    };
    entry.geometries.push(mergedSource);
    buckets.set(bucketKey, entry);
    staticMeshes.push(object);
  });

  for (const object of staticMeshes) object.removeFromParent();
  for (const entry of buckets.values()) {
    const merged = mergeGeometries(entry.geometries, false);
    entry.geometries.forEach((geometry) => geometry.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, entry.material);
    mesh.name = `batched-${node.name}-${entry.material.uuid.slice(0, 8)}`;
    mesh.castShadow = entry.castShadow;
    mesh.receiveShadow = entry.receiveShadow;
    node.add(mesh);
    mergedGeometries.push(merged);
  }
}

/** Track a mesh's geometry for disposal and enable shadows consistently. */
function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: THREE.Vector3,
  shadowsEnabled: boolean,
  rotationY = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.rotation.y = rotationY;
  mesh.castShadow = shadowsEnabled;
  mesh.receiveShadow = shadowsEnabled;
  parent.add(mesh);
  return mesh;
}

/**
 * An open prayer hall: a mud-brick enclosure, a colonnaded arcade facing
 * the courtyard, a domed rear chamber and a stepped threshold. The courtyard
 * and the arcade stay open — the player can walk in.
 */
/**
 * A restrained environmental reconstruction of the cubic sanctuary and its
 * open circumambulation court. The cube carries a plain dark cloth band and a
 * simple flat roof — deliberately no dome, no figure, no inscription, no
 * ornament that could read as a depiction. It is scenery with a disclosure,
 * never a claim of archaeological accuracy or a devotional object.
 */
function buildKaabaCube(
  node: THREE.Group,
  landmark: WorldLandmarkConfig,
  palette: LandmarkPalette,
  ground: THREE.Mesh,
  shadowsEnabled: boolean,
  collisionShapes: WorldCollisionShape[],
): void {
  const originX = landmark.position.x;
  const originZ = landmark.position.z;
  const baseY = sampleTerrainHeight(ground, originX, originZ);
  const cube = Math.min(11, Math.max(6, (landmark.radius ?? 10) * 0.62));
  const height = cube * 1.45;
  const wall = new THREE.MeshStandardMaterial({ color: 0x2b2927, roughness: 0.94, metalness: 0 });
  const band = new THREE.MeshStandardMaterial({ color: 0x3f3a34, roughness: 0.92, metalness: 0 });
  const paving = new THREE.MeshStandardMaterial({ color: 0xd8c8a8, roughness: 1, metalness: 0 });

  // Open tawaf court: a low ring of pale paving stones around the cube.
  const court = addMesh(
    node,
    new THREE.CylinderGeometry(cube * 1.9, cube * 1.9, 0.18, 40),
    paving,
    new THREE.Vector3(0, 0.02, 0),
    shadowsEnabled,
  );
  court.receiveShadow = true;

  // The cubic mass.
  const body = addMesh(
    node,
    new THREE.BoxGeometry(cube, height, cube),
    wall,
    new THREE.Vector3(0, height / 2 + 0.12, 0),
    shadowsEnabled,
  );
  body.castShadow = shadowsEnabled;
  collisionShapes.push({
    type: "box",
    center: new THREE.Vector3(originX, baseY + height / 2 + 0.12, originZ),
    size: new THREE.Vector3(cube, height, cube),
    rotation: new THREE.Euler(0, 0, 0),
  });

  // Plain dark kiswah-style band high on the walls; no text, no emblem.
  addMesh(
    node,
    new THREE.BoxGeometry(cube + 0.06, height * 0.22, cube + 0.06),
    band,
    new THREE.Vector3(0, height * 0.72, 0),
    shadowsEnabled,
  );

  // A thin pale roof line so the flat roof reads against the sky.
  addMesh(
    node,
    new THREE.BoxGeometry(cube + 0.12, 0.12, cube + 0.12),
    band,
    new THREE.Vector3(0, height + 0.18, 0),
    shadowsEnabled,
  );
}

function buildMosqueArcade(
  node: THREE.Group,
  landmark: WorldLandmarkConfig,
  palette: LandmarkPalette,
  ground: THREE.Mesh,
  shadowsEnabled: boolean,
  collisionShapes: WorldCollisionShape[],
  random: () => number,
): void {
  const halfWidth = (landmark.radius ?? 12) * 0.62;
  const depth = (landmark.radius ?? 12) * 0.78;
  const wallHeight = 3.4;
  const thickness = 0.42;

  const worldYaw = landmark.yaw ?? 0;
  const cos = Math.cos(worldYaw);
  const sin = Math.sin(worldYaw);
  const originX = landmark.position.x;
  const originZ = landmark.position.z;
  const baseY = sampleTerrainHeight(ground, originX, originZ);

  /** Register a wall-sized collider in world space. */
  const addWallCollider = (lx: number, lz: number, sx: number, sy: number, sz: number) => {
    collisionShapes.push({
      type: "box",
      center: new THREE.Vector3(
        originX + lx * cos + lz * sin,
        baseY + sy / 2,
        originZ - lx * sin + lz * cos,
      ),
      size: new THREE.Vector3(sx, sy, sz),
      rotation: new THREE.Euler(0, worldYaw, 0),
    });
  };

  // Foundation course: sinks into the ground so no corner can float.
  const foundation = addMesh(
    node,
    new THREE.BoxGeometry(halfWidth * 2 + 0.5, 0.9, depth + 0.5),
    palette.mudDark,
    new THREE.Vector3(0, -0.45, 0),
    shadowsEnabled,
  );
  foundation.receiveShadow = true;

  // Rear prayer-hall wall (solid, with the domed chamber behind it).
  addMesh(
    node,
    new THREE.BoxGeometry(halfWidth * 2, wallHeight, thickness),
    palette.mud,
    new THREE.Vector3(0, wallHeight / 2, -depth / 2 + thickness / 2),
    shadowsEnabled,
  );
  addWallCollider(0, -depth / 2 + thickness / 2, halfWidth * 2, wallHeight, thickness);

  // Side walls.
  for (const side of [-1, 1]) {
    addMesh(
      node,
      new THREE.BoxGeometry(thickness, wallHeight, depth),
      palette.mud,
      new THREE.Vector3(side * (halfWidth - thickness / 2), wallHeight / 2, 0),
      shadowsEnabled,
    );
    addWallCollider(side * (halfWidth - thickness / 2), 0, thickness, wallHeight, depth);
  }

  // Front wall in two segments, leaving a wide central gateway.
  const gateW = Math.min(4.2, halfWidth * 0.9);
  const frontSeg = (halfWidth * 2 - gateW) / 2;
  for (const side of [-1, 1]) {
    addMesh(
      node,
      new THREE.BoxGeometry(frontSeg, wallHeight * 0.72, thickness),
      palette.mud,
      new THREE.Vector3(side * (gateW / 2 + frontSeg / 2), (wallHeight * 0.72) / 2, depth / 2 - thickness / 2),
      shadowsEnabled,
    );
    addWallCollider(
      side * (gateW / 2 + frontSeg / 2),
      depth / 2 - thickness / 2,
      frontSeg,
      wallHeight * 0.72,
      thickness,
    );
  }

  // Arcade: two rows of columns carrying wooden lintels.
  const columnHeight = 3.0;
  const columnRadius = 0.19;
  const columns = 5;
  for (let i = 0; i < columns; i += 1) {
    const x = -halfWidth * 0.72 + (i / (columns - 1)) * halfWidth * 1.44;
    for (const z of [-depth * 0.06, depth * 0.3]) {
      addMesh(
        node,
        new THREE.CylinderGeometry(columnRadius * 0.88, columnRadius, columnHeight, 10),
        palette.plaster,
        new THREE.Vector3(x, columnHeight / 2, z),
        shadowsEnabled,
      );
      // Slim collider: the player walks between the columns, not into them.
      addWallCollider(x, z, columnRadius * 2, columnHeight, columnRadius * 2);
    }
  }
  // Lintels over both column rows.
  for (const z of [-depth * 0.06, depth * 0.3]) {
    addMesh(
      node,
      new THREE.BoxGeometry(halfWidth * 1.5, 0.22, 0.3),
      palette.wood,
      new THREE.Vector3(0, columnHeight + 0.11, z),
      shadowsEnabled,
    );
  }

  // Domed rear chamber: drum + hemisphere + finial.
  const domeRadius = Math.min(halfWidth * 0.52, 3.4);
  const domeHeight = domeRadius * 0.82;
  addMesh(
    node,
    new THREE.CylinderGeometry(domeRadius * 1.04, domeRadius * 1.08, 1.1, 20),
    palette.mud,
    new THREE.Vector3(0, wallHeight + 0.55, -depth * 0.28),
    shadowsEnabled,
  );
  const dome = new THREE.SphereGeometry(domeRadius, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  addMesh(
    node,
    dome,
    palette.mudDark,
    new THREE.Vector3(0, wallHeight + 1.1, -depth * 0.28),
    shadowsEnabled,
  );
  addMesh(
    node,
    new THREE.ConeGeometry(0.14, 0.5, 8),
    palette.wood,
    new THREE.Vector3(0, wallHeight + 1.1 + domeHeight + 0.2, -depth * 0.28),
    shadowsEnabled,
  );

  // Flat roof over the rear chamber only — the courtyard stays open to the sky.
  addMesh(
    node,
    new THREE.BoxGeometry(halfWidth * 1.96, 0.2, depth * 0.5),
    palette.mudDark,
    new THREE.Vector3(0, wallHeight + 0.1, -depth * 0.3),
    shadowsEnabled,
  );

  // Stepped threshold at the gate.
  for (let i = 0; i < 3; i += 1) {
    addMesh(
      node,
      new THREE.BoxGeometry(gateW + i * 0.5, 0.14, 0.5 + i * 0.35),
      palette.stone,
      new THREE.Vector3(0, 0.07 + i * 0.14, depth / 2 + 0.25 + i * 0.17),
      shadowsEnabled,
    );
  }

  // Weathering: a few loose stones along the walls.
  for (let i = 0; i < 7; i += 1) {
    const scale = 0.12 + random() * 0.18;
    addMesh(
      node,
      new THREE.DodecahedronGeometry(scale, 0),
      palette.stone,
      new THREE.Vector3(
        (random() - 0.5) * halfWidth * 2,
        scale * 0.4,
        depth / 2 + 0.4 + random() * 0.8,
      ),
      shadowsEnabled,
      random() * Math.PI,
    );
  }
}

/** A row of cloth-canopied market stalls with tables and wares. */
function buildMarketStalls(
  node: THREE.Group,
  landmark: WorldLandmarkConfig,
  palette: LandmarkPalette,
  ground: THREE.Mesh,
  shadowsEnabled: boolean,
  collisionShapes: WorldCollisionShape[],
  random: () => number,
): void {
  const count = Math.max(2, Math.min(12, landmark.count ?? 4));
  const spacing = (landmark.radius ?? 8) * 0.9;
  const worldYaw = landmark.yaw ?? 0;
  const cos = Math.cos(worldYaw);
  const sin = Math.sin(worldYaw);
  const originX = landmark.position.x;
  const originZ = landmark.position.z;
  const baseY = sampleTerrainHeight(ground, originX, originZ);

  for (let i = 0; i < count; i += 1) {
    const stall = new THREE.Group();
    const offset = (i - (count - 1) / 2) * spacing;
    stall.position.set(offset, 0, (random() - 0.5) * 0.6);
    stall.rotation.y = (random() - 0.5) * 0.18;
    node.add(stall);

    const stallY = sampleTerrainHeight(
      ground,
      originX + offset * cos,
      originZ - offset * sin,
    ) - baseY;

    // Posts.
    for (const [px, pz] of [
      [-1.1, -0.8],
      [1.1, -0.8],
      [-1.1, 0.8],
      [1.1, 0.8],
    ]) {
      const post = addMesh(
        stall,
        new THREE.CylinderGeometry(0.055, 0.07, 2.3, 6),
        palette.wood,
        new THREE.Vector3(px, stallY + 1.15, pz),
        shadowsEnabled,
      );
      post.rotation.y = random() * 0.2;
    }

    // Canopy: a plane with a shallow sag, double sided.
    const canopy = new THREE.PlaneGeometry(2.6, 2.1, 6, 5);
    const cp = canopy.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < cp.count; vi += 1) {
      const x = cp.getX(vi);
      const y = cp.getY(vi);
      cp.setZ(vi, -Math.cos((x / 2.6) * Math.PI) * 0.12 - Math.cos((y / 2.1) * Math.PI) * 0.1);
    }
    canopy.computeVertexNormals();
    const clothMat = palette.cloth[i % palette.cloth.length];
    const canopyMesh = addMesh(
      stall,
      canopy,
      clothMat,
      new THREE.Vector3(0, stallY + 2.28, 0),
      shadowsEnabled,
    );
    canopyMesh.rotation.x = -Math.PI / 2 + 0.14;

    // Table + wares.
    addMesh(
      stall,
      new THREE.BoxGeometry(2.0, 0.12, 0.9),
      palette.wood,
      new THREE.Vector3(0, stallY + 0.92, 0),
      shadowsEnabled,
    );
    for (const [lx, lz] of [
      [-0.85, 0],
      [0.85, 0],
    ]) {
      addMesh(
        stall,
        new THREE.BoxGeometry(0.08, 0.9, 0.08),
        palette.wood,
        new THREE.Vector3(lx, stallY + 0.45, lz),
        shadowsEnabled,
      );
    }
    const wares = 2 + Math.floor(random() * 3);
    for (let w = 0; w < wares; w += 1) {
      const size = 0.16 + random() * 0.18;
      addMesh(
        stall,
        new THREE.BoxGeometry(size * 1.6, size, size * 1.2),
        w % 2 === 0 ? palette.cloth[(i + w) % palette.cloth.length] : palette.plaster,
        new THREE.Vector3(
          (random() - 0.5) * 1.5,
          stallY + 1.04 + size / 2,
          (random() - 0.5) * 0.5,
        ),
        shadowsEnabled,
        random() * Math.PI,
      );
    }

    // A shallow woven basket of dates/fruit: seven pieces share one draw call.
    // The small, irregular piles and pottery make this a working market rather
    // than a row of empty tables with repeated boxes.
    addMesh(
      stall,
      new THREE.CylinderGeometry(0.3, 0.23, 0.15, 12, 1, true),
      palette.wood,
      new THREE.Vector3(0.48, stallY + 1.12, 0.02),
      shadowsEnabled,
    );
    const produce = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.075, 7, 5),
      i % 2 === 0 ? palette.mudDark : palette.cloth[0],
      7,
    );
    const piece = new THREE.Object3D();
    for (let p = 0; p < 7; p += 1) {
      const angle = (p / 7) * Math.PI * 2;
      const ring = p === 6 ? 0 : 0.16;
      piece.position.set(Math.cos(angle) * ring, 0.1 + (p === 6 ? 0.09 : 0), Math.sin(angle) * ring);
      piece.scale.set(0.85 + random() * 0.3, 0.78 + random() * 0.3, 0.85 + random() * 0.3);
      piece.updateMatrix();
      produce.setMatrixAt(p, piece.matrix);
    }
    produce.instanceMatrix.needsUpdate = true;
    produce.position.set(0.48, stallY + 1.12, 0.02);
    produce.castShadow = shadowsEnabled;
    stall.add(produce);

    for (const side of [-1, 1]) {
      const jar = addMesh(
        stall,
        new THREE.SphereGeometry(0.15, 9, 7),
        palette.mudDark,
        new THREE.Vector3(side * 0.92, stallY + 0.18, 0.48),
        shadowsEnabled,
      );
      jar.scale.set(0.84, 1.25, 0.84);
      addMesh(
        stall,
        new THREE.CylinderGeometry(0.065, 0.08, 0.11, 9),
        palette.mudDark,
        new THREE.Vector3(side * 0.92, stallY + 0.36, 0.48),
        shadowsEnabled,
      );
    }

    // ---- Layered wares: the counter at three heights ----------------------
    // A shallow dish of fruit, a date bunch hung from the beam, a rolled bolt
    // of cloth, a ground amphora and a grain sack. Each stall already varies
    // by seed; these add the silhouettes a real market street repeats.
    const berry = new THREE.Object3D();
    addMesh(
      stall,
      new THREE.CylinderGeometry(0.19, 0.13, 0.07, 10),
      palette.plaster,
      new THREE.Vector3(-0.5, stallY + 0.98, -0.14),
      shadowsEnabled,
    );
    const dishFruit = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.05, 6, 4),
      i % 2 === 0 ? palette.cloth[0] : palette.mudDark,
      6,
    );
    for (let p = 0; p < 6; p += 1) {
      const angle = (p / 6) * Math.PI * 2;
      berry.position.set(Math.cos(angle) * 0.085, 0.045, Math.sin(angle) * 0.085);
      berry.scale.set(0.9 + random() * 0.25, 0.72 + random() * 0.2, 0.9 + random() * 0.25);
      berry.updateMatrix();
      dishFruit.setMatrixAt(p, berry.matrix);
    }
    dishFruit.instanceMatrix.needsUpdate = true;
    dishFruit.position.set(-0.5, stallY + 1.01, -0.14);
    dishFruit.castShadow = shadowsEnabled;
    stall.add(dishFruit);

    addMesh(
      stall,
      new THREE.CylinderGeometry(0.012, 0.012, 0.2, 4),
      palette.wood,
      new THREE.Vector3(0.72, stallY + 2.03, 0.06),
      false,
    );
    const bunch = addMesh(
      stall,
      new THREE.SphereGeometry(0.12, 8, 6),
      palette.mudDark,
      new THREE.Vector3(0.72, stallY + 1.86, 0.06),
      shadowsEnabled,
    );
    bunch.scale.set(0.8, 1.3, 0.8);

    const bolt = addMesh(
      stall,
      new THREE.CylinderGeometry(0.065, 0.065, 0.48, 8),
      palette.cloth[(i + 2) % palette.cloth.length],
      new THREE.Vector3(0.12, stallY + 1.0, 0.32),
      shadowsEnabled,
    );
    bolt.rotation.z = Math.PI / 2;
    bolt.rotation.y = (random() - 0.5) * 0.4;

    const amphora = addMesh(
      stall,
      new THREE.SphereGeometry(0.18, 9, 7),
      palette.mudDark,
      new THREE.Vector3(-1.26, stallY + 0.2, 0.18),
      shadowsEnabled,
    );
    amphora.scale.set(0.78, 1.35, 0.78);
    addMesh(
      stall,
      new THREE.CylinderGeometry(0.055, 0.085, 0.15, 8),
      palette.mudDark,
      new THREE.Vector3(-1.26, stallY + 0.43, 0.18),
      shadowsEnabled,
    );
    const sack = addMesh(
      stall,
      new THREE.SphereGeometry(0.16, 8, 6),
      palette.cloth[(i + 1) % palette.cloth.length],
      new THREE.Vector3(1.2, stallY + 0.11, 0.3),
      shadowsEnabled,
    );
    sack.scale.set(1.05, 0.75, 0.95);

    // Collider for the table only — the space under the canopy stays open.
    collisionShapes.push({
      type: "box",
      center: new THREE.Vector3(
        originX + offset * cos,
        baseY + stallY + 0.9,
        originZ - offset * sin,
      ),
      size: new THREE.Vector3(2.0, 1.0, 0.9),
      rotation: new THREE.Euler(0, worldYaw, 0),
    });
  }
}

/**
 * An open reading and scribes' court: a shaded wooden bookshelf, unlettered
 * bindings, low writing desks, parchment and reed pens. It deliberately has
 * no historical inscription or institutional claim; it is an interpretive
 * daily-life space that makes learning visible in the living settlement.
 */
function buildLibraryPortico(
  node: THREE.Group,
  landmark: WorldLandmarkConfig,
  palette: LandmarkPalette,
  ground: THREE.Mesh,
  shadowsEnabled: boolean,
  collisionShapes: WorldCollisionShape[],
  random: () => number,
  disposables: Array<() => void>,
): void {
  const yaw = landmark.yaw ?? 0;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const originX = landmark.position.x;
  const originZ = landmark.position.z;
  const baseY = sampleTerrainHeight(ground, originX, originZ);
  const localHeight = (x: number, z: number) => sampleTerrainHeight(
    ground,
    originX + x * cos + z * sin,
    originZ - x * sin + z * cos,
  ) - baseY;
  const addCollider = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    collisionShapes.push({
      type: "box",
      center: new THREE.Vector3(originX + x * cos + z * sin, baseY + y, originZ - x * sin + z * cos),
      size: new THREE.Vector3(sx, sy, sz),
      rotation: new THREE.Euler(0, yaw, 0),
    });
  };

  // A low worn platform and four slender palm-wood posts define an open room.
  addMesh(node, new THREE.BoxGeometry(6.4, 0.12, 4.2), palette.mudDark, new THREE.Vector3(0, 0.04, 0), shadowsEnabled);
  for (const [x, z] of [[-2.9, -1.75], [2.9, -1.75], [-2.9, 1.75], [2.9, 1.75]]) {
    const y = localHeight(x, z);
    addMesh(node, new THREE.CylinderGeometry(0.065, 0.09, 2.75, 7), palette.wood, new THREE.Vector3(x, y + 1.37, z), shadowsEnabled);
  }

  const canopy = new THREE.PlaneGeometry(6.35, 4.15, 10, 6);
  const positions = canopy.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i) / 3.175;
    const y = positions.getY(i) / 2.075;
    positions.setZ(i, -0.17 * (1 - x * x) * (1 - y * y));
  }
  canopy.computeVertexNormals();
  const shade = addMesh(node, canopy, palette.cloth[2], new THREE.Vector3(0, 2.76, 0), shadowsEnabled);
  shade.rotation.x = -Math.PI / 2;

  // The back shelf is real geometry with a collider; the front stays open.
  const shelfZ = -1.48;
  const shelfY = localHeight(0, shelfZ);
  for (const x of [-2.55, 2.55]) {
    addMesh(node, new THREE.BoxGeometry(0.14, 2.05, 0.38), palette.wood, new THREE.Vector3(x, shelfY + 1.04, shelfZ), shadowsEnabled);
  }
  for (let level = 0; level < 4; level += 1) {
    addMesh(node, new THREE.BoxGeometry(5.25, 0.1, 0.44), palette.wood, new THREE.Vector3(0, shelfY + 0.26 + level * 0.54, shelfZ), shadowsEnabled);
  }
  addCollider(0, shelfY + 1.02, shelfZ, 5.35, 2.05, 0.48);

  // Individually varied blank bindings. No pseudo-Arabic writing or invented
  // manuscript titles: colour, thickness and wear carry the visual detail.
  // Shelf books are batched by cloth material into seven instanced meshes (six
  // dyes + blank spine bands) rather than hundreds of one-book draw calls.
  // Every binding still has its own deterministic size, colour, position and
  // occasional tilt; shelf content and collision layout are unchanged.
  type BookInstance = {
    position: THREE.Vector3;
    scale: THREE.Vector3;
    rotationZ: number;
  };
  const booksByDye: BookInstance[][] = palette.cloth.map(() => []);
  const spineBands: BookInstance[] = [];
  for (let level = 0; level < 3; level += 1) {
    let cursor = -2.38;
    let index = 0;
    while (cursor < 2.25) {
      const width = 0.13 + random() * 0.12;
      const height = 0.32 + random() * 0.13;
      const depth = 0.28 + random() * 0.05;
      const dyeIndex = (level * 3 + index) % palette.cloth.length;
      const rotationZ = index % 7 === 6 ? (random() - 0.5) * 0.22 : 0;
      booksByDye[dyeIndex].push({
        position: new THREE.Vector3(cursor + width / 2, shelfY + 0.33 + level * 0.54 + height / 2, shelfZ + 0.02),
        scale: new THREE.Vector3(width, height, depth),
        rotationZ,
      });
      spineBands.push({
        position: new THREE.Vector3(cursor + width / 2, shelfY + 0.39 + level * 0.54, shelfZ + 0.19),
        scale: new THREE.Vector3(width * 0.82, 0.018, 0.012),
        rotationZ: 0,
      });
      cursor += width + 0.035;
      index += 1;
    }
  }
  const bookUnitGeometry = new THREE.BoxGeometry(1, 1, 1);
  const dummyBook = new THREE.Object3D();
  for (let dyeIndex = 0; dyeIndex < booksByDye.length; dyeIndex += 1) {
    const entries = booksByDye[dyeIndex];
    if (entries.length === 0) continue;
    const books = new THREE.InstancedMesh(bookUnitGeometry, palette.cloth[dyeIndex], entries.length);
    books.name = `portico-books-dye-${dyeIndex}`;
    books.castShadow = shadowsEnabled;
    books.receiveShadow = shadowsEnabled;
    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      dummyBook.position.copy(entry.position);
      dummyBook.rotation.set(0, 0, entry.rotationZ);
      dummyBook.scale.copy(entry.scale);
      dummyBook.updateMatrix();
      books.setMatrixAt(i, dummyBook.matrix);
    }
    books.instanceMatrix.needsUpdate = true;
    node.add(books);
  }
  const bandUnitGeometry = new THREE.BoxGeometry(1, 1, 1);
  const bands = new THREE.InstancedMesh(bandUnitGeometry, palette.plaster, spineBands.length);
  bands.name = "portico-blank-spine-bands";
  bands.castShadow = false;
  bands.receiveShadow = false;
  for (let i = 0; i < spineBands.length; i += 1) {
    const entry = spineBands[i];
    dummyBook.position.copy(entry.position);
    dummyBook.rotation.set(0, 0, entry.rotationZ);
    dummyBook.scale.copy(entry.scale);
    dummyBook.updateMatrix();
    bands.setMatrixAt(i, dummyBook.matrix);
  }
  bands.instanceMatrix.needsUpdate = true;
  node.add(bands);
  disposables.push(() => {
    bookUnitGeometry.dispose();
    bandUnitGeometry.dispose();
  });

  const deskCount = Math.max(2, Math.min(4, landmark.count ?? 3));
  for (let i = 0; i < deskCount; i += 1) {
    const x = (i - (deskCount - 1) / 2) * 1.65;
    const z = 0.62;
    const y = localHeight(x, z);
    addMesh(node, new THREE.BoxGeometry(1.35, 0.09, 0.72), palette.wood, new THREE.Vector3(x, y + 0.48, z), shadowsEnabled);
    for (const side of [-1, 1]) {
      addMesh(node, new THREE.BoxGeometry(0.09, 0.46, 0.58), palette.wood, new THREE.Vector3(x + side * 0.52, y + 0.23, z), shadowsEnabled);
    }
    const parchment = addMesh(node, new THREE.BoxGeometry(0.68, 0.014, 0.43), palette.plaster, new THREE.Vector3(x - 0.08, y + 0.535, z), false);
    parchment.rotation.y = (random() - 0.5) * 0.18;
    const scroll = addMesh(node, new THREE.CylinderGeometry(0.035, 0.035, 0.58, 8), palette.plaster, new THREE.Vector3(x + 0.28, y + 0.58, z - 0.2), shadowsEnabled);
    scroll.rotation.z = Math.PI / 2;
    addMesh(node, new THREE.CylinderGeometry(0.055, 0.07, 0.11, 8), palette.dark, new THREE.Vector3(x - 0.49, y + 0.585, z - 0.2), shadowsEnabled);
    const pen = addMesh(node, new THREE.CylinderGeometry(0.008, 0.012, 0.48, 5), palette.wood, new THREE.Vector3(x - 0.37, y + 0.62, z - 0.12), false);
    pen.rotation.z = 1.18;
    // A cup of cut reeds beside the inkwell: the writing tools are the point.
    addMesh(node, new THREE.CylinderGeometry(0.05, 0.04, 0.1, 8), palette.mudDark, new THREE.Vector3(x + 0.44, y + 0.57, z + 0.08), shadowsEnabled);
    for (let r = 0; r < 3; r += 1) {
      const reed = addMesh(node, new THREE.CylinderGeometry(0.006, 0.009, 0.32, 4), palette.wood, new THREE.Vector3(x + 0.44 + r * 0.03, y + 0.72, z + 0.08 - r * 0.04), false);
      reed.rotation.z = 0.14 + r * 0.09;
    }
    addCollider(x, y + 0.43, z, 1.38, 0.86, 0.76);
  }

  // A hanging oil lamp: chain, glass belly and a small brass collar.
  addMesh(node, new THREE.CylinderGeometry(0.008, 0.008, 0.46, 4), palette.dark, new THREE.Vector3(0, 2.52, 0.2), false);
  const lamp = addMesh(node, new THREE.SphereGeometry(0.11, 8, 6), palette.plaster, new THREE.Vector3(0, 2.28, 0.2), shadowsEnabled);
  lamp.scale.set(0.8, 1.2, 0.8);
  addMesh(node, new THREE.CylinderGeometry(0.03, 0.05, 0.07, 6), palette.dark, new THREE.Vector3(0, 2.16, 0.2), false);

  // Rolled study leaves stacked on the shelf top, waiting to be copied.
  for (let s = 0; s < 5; s += 1) {
    const roll = addMesh(node, new THREE.CylinderGeometry(0.042, 0.042, 0.4 + random() * 0.22, 7), palette.plaster, new THREE.Vector3(-1.85 + s * 0.48, shelfY + 1.93, shelfZ + 0.06), false);
    roll.rotation.z = Math.PI / 2;
    roll.rotation.y = (random() - 0.5) * 0.25;
  }

  // A reader's bench along the open side, with two worn cushions.
  const benchZ = 0.5;
  const benchX = 2.15;
  const benchY = localHeight(benchX, benchZ);
  addMesh(node, new THREE.BoxGeometry(0.5, 0.12, 2.15), palette.wood, new THREE.Vector3(benchX, benchY + 0.32, benchZ), shadowsEnabled);
  for (const side of [-1, 1]) {
    addMesh(node, new THREE.BoxGeometry(0.42, 0.28, 0.12), palette.wood, new THREE.Vector3(benchX, benchY + 0.14, benchZ + side * 0.9), shadowsEnabled);
  }
  for (const side of [-1, 1]) {
    const cushion = addMesh(node, new THREE.BoxGeometry(0.42, 0.1, 0.82), palette.cloth[side > 0 ? 0 : 1], new THREE.Vector3(benchX, benchY + 0.43, benchZ + side * 0.52), false);
    cushion.rotation.y = (random() - 0.5) * 0.1;
  }
  addCollider(benchX, benchY + 0.36, benchZ, 0.55, 0.72, 2.2);

  // An easel holding an open, blank leaf: study made visible, no inscription.
  const easelX = -2.05;
  const easelZ = 1.1;
  const easelY = localHeight(easelX, easelZ);
  const easel = addMesh(node, new THREE.BoxGeometry(0.62, 0.05, 0.5), palette.wood, new THREE.Vector3(easelX, easelY + 0.82, easelZ), shadowsEnabled);
  easel.rotation.x = -0.5;
  const leaf = addMesh(node, new THREE.BoxGeometry(0.5, 0.012, 0.38), palette.plaster, new THREE.Vector3(easelX, easelY + 0.86, easelZ + 0.02), false);
  leaf.rotation.x = -0.5;
  for (const side of [-1, 1]) {
    const leg = addMesh(node, new THREE.CylinderGeometry(0.02, 0.025, 0.9, 5), palette.wood, new THREE.Vector3(easelX + side * 0.26, easelY + 0.42, easelZ - 0.1), false);
    leg.rotation.x = 0.24;
  }

  // A clay water jar at the entry, for readers and copyists alike.
  const jarY = localHeight(-1.35, 1.5);
  const waterJar = addMesh(node, new THREE.SphereGeometry(0.17, 9, 7), palette.mudDark, new THREE.Vector3(-1.35, jarY + 0.17, 1.5), shadowsEnabled);
  waterJar.scale.set(0.82, 1.2, 0.82);
  addMesh(node, new THREE.CylinderGeometry(0.06, 0.085, 0.12, 8), palette.mudDark, new THREE.Vector3(-1.35, jarY + 0.37, 1.5), shadowsEnabled);

  // A woven entry runner softens the threshold without blocking it.
  addMesh(node, new THREE.BoxGeometry(2.25, 0.025, 0.82), palette.cloth[0], new THREE.Vector3(0, localHeight(0, 1.52) + 0.1, 1.52), shadowsEnabled);
}

/**
 * Goods laid out in the street itself: woven rugs rolled and unrolled on
 * the earth, a bank of storage jars, and stacked cloth bales on a low
 * platform. The street is a marketplace, so its middle ground carries the
 * trade - without it the carriageway reads as bare dirt between two walls.
 * No colliders: the props sit low and the street stays fully walkable.
 */
function buildStreetProps(
  node: THREE.Group,
  landmark: WorldLandmarkConfig,
  palette: LandmarkPalette,
  ground: THREE.Mesh,
  shadowsEnabled: boolean,
  _collisionShapes: WorldCollisionShape[],
  random: () => number,
  disposables: Array<() => void>,
): void {
  const jarMat = new THREE.MeshStandardMaterial({ color: "#8a5937", roughness: 0.88, metalness: 0 });
  // The bales reuse the palette cloths, which the palette already disposes.
  const baleMats = palette.cloth.slice(0, 4);
  disposables.push(() => jarMat.dispose());

  const rugCount = Math.max(2, Math.min(5, landmark.count ?? 3));
  const span = (landmark.radius ?? 8) * 0.9;

  // ---- Rugs on the carriageway ------------------------------------------
  for (let i = 0; i < rugCount; i += 1) {
    const lx = (i - (rugCount - 1) / 2) * (span / Math.max(1, rugCount)) + (random() - 0.5) * 0.8;
    const lz = (random() - 0.5) * 2.2;
    const worldX = landmark.position.x + lx;
    const worldZ = landmark.position.z + lz;
    const y = sampleTerrainHeight(ground, worldX, worldZ);
    const w = 1.5 + random() * 0.9;
    const d = 1.0 + random() * 0.6;
    const cloth = baleMats[(i + 1) % baleMats.length];
    if (i % 3 === 0) {
      // A rolled rug: a cylinder laid on its side, ready to be unrolled.
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, w * 0.9, 8), cloth);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(lx, y + 0.16, lz);
      roll.rotation.y = random() * Math.PI;
      roll.castShadow = shadowsEnabled;
      roll.receiveShadow = shadowsEnabled;
      node.add(roll);
    } else {
      // An unrolled rug: a thin box with a slightly bumpy top.
      const rug = new THREE.Mesh(new THREE.BoxGeometry(w, 0.035, d), cloth);
      rug.position.set(lx, y + 0.02, lz);
      rug.rotation.y = (random() - 0.5) * 0.3;
      rug.receiveShadow = shadowsEnabled;
      node.add(rug);
      // A fold line: a second, narrower strip in a darker cloth.
      const fold = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.96, 0.02, d * 0.28),
        baleMats[i % baleMats.length],
      );
      fold.position.set(lx, y + 0.045, lz);
      fold.rotation.y = rug.rotation.y;
      fold.receiveShadow = shadowsEnabled;
      node.add(fold);
    }
  }

  // ---- A bank of storage jars at one end ---------------------------------
  const bankX = span * 0.55;
  const bankZ = -1.2;
  const bankY = sampleTerrainHeight(ground, landmark.position.x + bankX, landmark.position.z + bankZ);
  for (let i = 0; i < 5; i += 1) {
    const jr = 0.2 + (i % 3) * 0.05;
    const jar = new THREE.Mesh(new THREE.SphereGeometry(jr, 8, 6), jarMat);
    jar.scale.set(0.82, 1.3, 0.82);
    jar.position.set(
      bankX + (i % 3) * 0.5 - 0.5 + (random() - 0.5) * 0.12,
      bankY + jr * 1.02,
      bankZ + Math.floor(i / 3) * 0.5 + (random() - 0.5) * 0.12,
    );
    jar.castShadow = shadowsEnabled;
    node.add(jar);
  }
  // A low mat under the jar bank.
  const mat = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.03, 1.3),
    baleMats[baleMats.length - 1],
  );
  mat.position.set(bankX, bankY + 0.015, bankZ);
  mat.receiveShadow = shadowsEnabled;
  node.add(mat);

  // ---- Stacked cloth bales on a low platform ------------------------------
  const baleX = -span * 0.55;
  const baleZ = 1.4;
  const baleY = sampleTerrainHeight(ground, landmark.position.x + baleX, landmark.position.z + baleZ);
  const platform = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.5), palette.wood);
  platform.position.set(baleX, baleY + 0.08, baleZ);
  platform.castShadow = shadowsEnabled;
  platform.receiveShadow = shadowsEnabled;
  node.add(platform);
  const baleStacks = 2 + Math.floor(random() * 2);
  for (let s = 0; s < baleStacks; s += 1) {
    const bx = baleX + (s - (baleStacks - 1) / 2) * 0.62;
    for (let b = 0; b < 2 + (s % 2); b += 1) {
      const bale = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.3, 0.72),
        baleMats[(s + b) % baleMats.length],
      );
      bale.position.set(bx + (random() - 0.5) * 0.05, baleY + 0.16 + 0.15 + b * 0.31, baleZ + (random() - 0.5) * 0.08);
      bale.rotation.y = (random() - 0.5) * 0.22;
      bale.castShadow = shadowsEnabled;
      bale.receiveShadow = shadowsEnabled;
      node.add(bale);
    }
  }
}

/** A cave mouth: rock masses framing a dark, walkable recess. */
function buildCaveEntrance(
  node: THREE.Group,
  landmark: WorldLandmarkConfig,
  palette: LandmarkPalette,
  ground: THREE.Mesh,
  shadowsEnabled: boolean,
  collisionShapes: WorldCollisionShape[],
  random: () => number,
): void {
  const radius = landmark.radius ?? 7;
  const mouthWidth = radius * 1.05;
  const mouthHeight = radius * 0.62;

  // Rock masses either side of the opening.
  for (const side of [-1, 1]) {
    const mass = new THREE.IcosahedronGeometry(radius * 0.78, 1);
    const mp = mass.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < mp.count; i += 1) {
      const scale = 0.86 + random() * 0.28;
      mp.setXYZ(i, mp.getX(i) * scale, mp.getY(i) * scale * 0.9, mp.getZ(i) * scale);
    }
    mass.computeVertexNormals();
    const mesh = addMesh(
      node,
      mass,
      palette.stone,
      new THREE.Vector3(side * (mouthWidth * 0.62), radius * 0.34, 0),
      shadowsEnabled,
    );
    mesh.rotation.set(random() * 0.3, random() * Math.PI, random() * 0.3);
    collisionShapes.push({
      type: "sphere",
      center: new THREE.Vector3(
        landmark.position.x + mesh.position.x * Math.cos(landmark.yaw ?? 0),
        sampleTerrainHeight(ground, landmark.position.x, landmark.position.z) + radius * 0.34,
        landmark.position.z - mesh.position.x * Math.sin(landmark.yaw ?? 0),
      ),
      radius: radius * 0.62,
    });
  }

  // Lintel rock above the opening.
  const lintel = new THREE.IcosahedronGeometry(radius * 0.62, 1);
  const lp = lintel.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < lp.count; i += 1) {
    lp.setXYZ(i, lp.getX(i) * 1.15, lp.getY(i) * 0.6, lp.getZ(i) * 0.9);
  }
  lintel.computeVertexNormals();
  const lintelMesh = addMesh(
    node,
    lintel,
    palette.stoneDark,
    new THREE.Vector3(0, mouthHeight * 0.95, 0),
    shadowsEnabled,
  );
  lintelMesh.rotation.set(0.1, random() * Math.PI, 0.06);

  // Dark interior: an open recess behind the mouth, not a solid box.
  const recess = addMesh(
    node,
    new THREE.PlaneGeometry(mouthWidth * 0.95, mouthHeight),
    palette.dark,
    new THREE.Vector3(0, mouthHeight * 0.48, -radius * 0.55),
    shadowsEnabled,
  );
  recess.rotation.y = Math.PI;

  // Recess side walls + floor keep the interior from looking like a hole.
  for (const side of [-1, 1]) {
    addMesh(
      node,
      new THREE.PlaneGeometry(radius * 0.6, mouthHeight),
      palette.dark,
      new THREE.Vector3(side * mouthWidth * 0.48, mouthHeight * 0.48, -radius * 0.28),
      shadowsEnabled,
    ).rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
  }
  addMesh(
    node,
    new THREE.PlaneGeometry(mouthWidth * 0.95, radius * 0.6),
    palette.stoneDark,
    new THREE.Vector3(0, 0.02, -radius * 0.3),
    shadowsEnabled,
  ).rotation.x = -Math.PI / 2;

  // Fallen stones around the mouth.
  for (let i = 0; i < 6; i += 1) {
    const scale = 0.2 + random() * 0.4;
    addMesh(
      node,
      new THREE.DodecahedronGeometry(scale, 0),
      palette.stone,
      new THREE.Vector3(
        (random() - 0.5) * mouthWidth * 2.1,
        scale * 0.4,
        0.8 + random() * 2.4,
      ),
      shadowsEnabled,
      random() * Math.PI,
    );
  }
}

/** A stacked-stone route marker. */
function buildWaypointCairn(
  node: THREE.Group,
  landmark: WorldLandmarkConfig,
  palette: LandmarkPalette,
  ground: THREE.Mesh,
  shadowsEnabled: boolean,
  random: () => number,
): void {
  const layers = 5 + Math.floor(random() * 3);
  let y = 0;
  for (let i = 0; i < layers; i += 1) {
    const t = i / layers;
    const size = 0.52 * (1 - t * 0.62);
    const stone = addMesh(
      node,
      new THREE.DodecahedronGeometry(size, 0),
      i % 2 === 0 ? palette.stone : palette.stoneDark,
      new THREE.Vector3((random() - 0.5) * 0.12, y + size * 0.55, (random() - 0.5) * 0.12),
      shadowsEnabled,
      random() * Math.PI,
    );
    stone.scale.set(1, 0.72, 1);
    y += size * 0.95;
  }
  // A standing slab beside the cairn.
  addMesh(
    node,
    new THREE.BoxGeometry(0.16, 0.9, 0.42),
    palette.stone,
    new THREE.Vector3(0.5, 0.42, 0.1),
    shadowsEnabled,
    random() * 0.6,
  ).rotation.z = 0.08;

  // Scattered pebbles at the base.
  for (let i = 0; i < 5; i += 1) {
    const scale = 0.07 + random() * 0.1;
    addMesh(
      node,
      new THREE.DodecahedronGeometry(scale, 0),
      palette.stoneDark,
      new THREE.Vector3((random() - 0.5) * 1.8, scale * 0.4, (random() - 0.5) * 1.8),
      shadowsEnabled,
      random() * Math.PI,
    );
  }
}

/** A grove of date palms. */
function buildPalmGrove(
  node: THREE.Group,
  landmark: WorldLandmarkConfig,
  palette: LandmarkPalette,
  ground: THREE.Mesh,
  graphicsTier: WorldGraphicsTier,
  shadowsEnabled: boolean,
  random: () => number,
  disposables: Array<() => void>,
): void {
  const count = Math.max(3, Math.min(18, landmark.count ?? 7));
  const radius = landmark.radius ?? 12;
  const trunkGeometry = createPalmTrunkGeometry();
  const frondGeometry = createPalmFrondGeometry();
  // Date-palm bark: the diamond lattice of old frond bases. The trunk is the
  // nearest thing in a grove, so it is the one piece that has to hold up at
  // arm's length; a flat brown cylinder never does.
  const barkTexture = createProceduralTexture("palm-bark", { size: 256, seed: 4411, repeat: 2 });
  if (barkTexture) barkTexture.repeat.set(2, 4);
  const trunkMaterial = new THREE.MeshStandardMaterial({
    // The map carries the colour; the tint only warms it. Multiplying a dark
    // brown tint over a dark bark map turned every trunk into a black post.
    color: new THREE.Color("#c9b298"),
    roughness: 1,
    metalness: 0,
    ...(barkTexture ? { map: barkTexture } : {}),
    // A little self-illumination keeps a backlit trunk reading as bark rather
    // than as a silhouette when the sun is behind the grove.
    emissive: new THREE.Color("#241a10"),
    emissiveIntensity: 0.55,
  });
  const frondMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#75975a"),
    roughness: 0.92,
    metalness: 0,
    side: THREE.DoubleSide,
    // Keeps the canopy green on the shadow side instead of black cut-outs.
    emissive: 0x24461e,
    emissiveIntensity: 0.95,
    // The crown geometry carries its own shading: a dark olive spine,
    // shaded leaflet roots and sunlit tips.
    vertexColors: true,
  });
  // Feathered leaflets: the frond is cut into real leaflets, so the palm
  // reads as a palm and not as a green paddle.
  // (The alpha feather was removed: at the 10–40 m the player actually sees,
  // alphaTest dissolved the frond into wires. The crown is built from 26
  // solid, folded blades instead, which reads at every distance and casts a
  // real palm shadow.)
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, count);
  const fronds = new THREE.InstancedMesh(frondGeometry, frondMaterial, count);
  trunks.castShadow = shadowsEnabled;
  trunks.receiveShadow = shadowsEnabled;
  fronds.castShadow = shadowsEnabled;
  fronds.receiveShadow = shadowsEnabled;

  // Date bunches under the crown, and a different green for every tree: a
  // grove of identical palms reads as a row of props.
  const dateGeometry = createPalmDateGeometry();
  const dateMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#c98b3c"),
    roughness: 0.72,
    metalness: 0,
    emissive: 0x3a2408,
    emissiveIntensity: 0.5,
  });
  const dates = new THREE.InstancedMesh(dateGeometry, dateMaterial, count * 3);
  dates.castShadow = shadowsEnabled;
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const tint = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + random() * 0.7;
    const r = radius * (0.35 + random() * 0.65);
    const lx = Math.cos(angle) * r;
    const lz = Math.sin(angle) * r;
    const worldX = landmark.position.x + lx * Math.cos(landmark.yaw ?? 0) + lz * Math.sin(landmark.yaw ?? 0);
    const worldZ = landmark.position.z - lx * Math.sin(landmark.yaw ?? 0) + lz * Math.cos(landmark.yaw ?? 0);
    const y = sampleTerrainHeight(ground, worldX, worldZ);
    const scale = 0.78 + random() * 0.4;
    // The trunk leans: a palm that stands perfectly straight looks planted
    // yesterday.
    const lean = (random() - 0.5) * 0.16;
    const leanDir = random() * Math.PI * 2;
    euler.set(lean * Math.cos(leanDir), random() * Math.PI * 2, lean * Math.sin(leanDir));
    quaternion.setFromEuler(euler);
    matrix.compose(
      new THREE.Vector3(lx, y - sampleTerrainHeight(ground, landmark.position.x, landmark.position.z), lz),
      quaternion,
      new THREE.Vector3(scale, scale * (0.9 + random() * 0.25), scale),
    );
    trunks.setMatrixAt(i, matrix);
    fronds.setMatrixAt(i, matrix);

    // Each tree carries its own green: sun-bleached, deep, or half dry.
    // The tint multiplies the material colour, so keep it at or below 1.0 -
    // above that the crowns clamp to a flat neon wash.
    const green = 0.8 + random() * 0.2;
    tint.setRGB(green * (0.93 + random() * 0.07), green, green * (0.85 + random() * 0.15));
    fronds.setColorAt(i, tint);

    // Three bunches of dates, tucked under the crown.
    for (let d = 0; d < 3; d += 1) {
      const dateAngle = (d / 3) * Math.PI * 2 + random() * 0.6;
      const dateMatrix = new THREE.Matrix4();
      const datePosition = new THREE.Vector3(
        Math.cos(dateAngle) * 0.3 * scale,
        3.5 * scale,
        Math.sin(dateAngle) * 0.3 * scale,
      );
      dateMatrix.compose(
        datePosition,
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, dateAngle, 0.15)),
        new THREE.Vector3(scale, scale, scale),
      );
      dates.setMatrixAt(i * 3 + d, dateMatrix);
    }
  }
  trunks.instanceMatrix.needsUpdate = true;
  fronds.instanceMatrix.needsUpdate = true;
  dates.instanceMatrix.needsUpdate = true;
  if (fronds.instanceColor) fronds.instanceColor.needsUpdate = true;
  node.add(trunks, fronds, dates);
  disposables.push(() => {
    trunkGeometry.dispose();
    frondGeometry.dispose();
    dateGeometry.dispose();
    trunkMaterial.dispose();
    frondMaterial.dispose();
    dateMaterial.dispose();
    barkTexture?.dispose();
  });

  // A low retaining kerb of stones that marks the grove edge.
  if (graphicsTier !== "low") {
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const scale = 0.16 + random() * 0.14;
      addMesh(
        node,
        new THREE.DodecahedronGeometry(scale, 0),
        palette.stone,
        new THREE.Vector3(Math.cos(angle) * radius * 0.92, scale * 0.4, Math.sin(angle) * radius * 0.92),
        shadowsEnabled,
        random() * Math.PI,
      );
    }
  }
}

/**
 * A stone stronghold — the answer to the mud-brick box wall.
 *
 * The build reuses the shared fortress author (curtain wall, crenellated
 * parapet, domed corner towers, pointed-arch gatehouse, arrow slits and
 * emerald banners) and re-projects its local collision solids into world
 * space, so the visitor walks around a real silhouette instead of a slab.
 *
 * Honesty: this is an artistic reconstruction of the kind of fortification
 * the sources describe. It is never presented as a surveyed plan of a named
 * fort, and it carries no inscription, emblem or text.
 */
function buildStoneFortress(
  node: THREE.Group,
  landmark: WorldLandmarkConfig,
  palette: LandmarkPalette,
  ground: THREE.Mesh,
  shadowsEnabled: boolean,
  collisionShapes: WorldCollisionShape[],
  random: () => number,
): void {
  const radius = landmark.radius ?? 14;
  // The fortress author builds a 22 × 16 m compound at scale 1; the landmark
  // radius scales it so a wide oasis stronghold does not crowd the road.
  const scale = Math.max(0.55, Math.min(1.5, radius / 16));
  const worldYaw = landmark.yaw ?? 0;
  const cos = Math.cos(worldYaw);
  const sin = Math.sin(worldYaw);
  const originX = landmark.position.x;
  const originZ = landmark.position.z;
  const baseY = sampleTerrainHeight(ground, originX, originZ);

  const build = buildWorldFortress({
    materials: {
      stone: palette.stone,
      stoneDark: palette.mudDark,
      wood: palette.wood,
      cloth: palette.cloth,
      dark: palette.dark,
    },
    scale,
    detail: "full",
    shadows: shadowsEnabled,
  });

  node.add(build.group);

  for (const shape of build.collisionShapes) {
    if (shape.type === "box") {
      const local = shape.center;
      collisionShapes.push({
        type: "box",
        center: new THREE.Vector3(
          originX + local.x * cos + local.z * sin,
          baseY + local.y,
          originZ - local.x * sin + local.z * cos,
        ),
        size: shape.size.clone(),
        rotation: new THREE.Euler(0, worldYaw + (shape.rotation?.y ?? 0), 0),
      });
    } else if (shape.type === "cylinder") {
      const local = shape.center;
      collisionShapes.push({
        type: "cylinder",
        center: new THREE.Vector3(
          originX + local.x * cos + local.z * sin,
          baseY + local.y,
          originZ - local.x * sin + local.z * cos,
        ),
        radiusTop: shape.radiusTop,
        radiusBottom: shape.radiusBottom,
        height: shape.height,
      });
    }
  }

  // Loose masonry at the foot of the walls so the base meets the sand.
  const rubbleGeo = new THREE.DodecahedronGeometry(0.34, 0);
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2 + random() * 0.4;
    const distance = 9 * scale + random() * 2.4;
    const rubble = new THREE.Mesh(rubbleGeo, palette.stone);
    rubble.position.set(Math.cos(angle) * distance, 0.16, Math.sin(angle) * distance * 0.78);
    rubble.rotation.set(random() * 3, random() * 3, random() * 3);
    rubble.scale.setScalar(0.6 + random() * 0.7);
    rubble.castShadow = shadowsEnabled;
    rubble.receiveShadow = shadowsEnabled;
    node.add(rubble);
  }
}

/** A mud-brick settlement wall with buttresses and a tower. */
function buildMudWall(
  node: THREE.Group,
  landmark: WorldLandmarkConfig,
  palette: LandmarkPalette,
  ground: THREE.Mesh,
  shadowsEnabled: boolean,
  collisionShapes: WorldCollisionShape[],
  random: () => number,
): void {
  const length = (landmark.radius ?? 14) * 2;
  const height = 3.1;
  const thickness = 0.62;
  const worldYaw = landmark.yaw ?? 0;
  const cos = Math.cos(worldYaw);
  const sin = Math.sin(worldYaw);
  const originX = landmark.position.x;
  const originZ = landmark.position.z;
  const baseY = sampleTerrainHeight(ground, originX, originZ);

  addMesh(
    node,
    new THREE.BoxGeometry(length, height, thickness),
    palette.mud,
    new THREE.Vector3(0, height / 2, 0),
    shadowsEnabled,
  );
  collisionShapes.push({
    type: "box",
    center: new THREE.Vector3(originX, baseY + height / 2, originZ),
    size: new THREE.Vector3(length, height, thickness),
    rotation: new THREE.Euler(0, worldYaw, 0),
  });

  // Rounded coping along the top.
  addMesh(
    node,
    new THREE.CylinderGeometry(thickness * 0.52, thickness * 0.52, length, 10),
    palette.mudDark,
    new THREE.Vector3(0, height + thickness * 0.32, 0),
    shadowsEnabled,
  ).rotation.z = Math.PI / 2;

  // Buttresses.
  const buttresses = Math.max(2, Math.round(length / 4));
  for (let i = 0; i < buttresses; i += 1) {
    const x = -length / 2 + (i / (buttresses - 1)) * length;
    addMesh(
      node,
      new THREE.BoxGeometry(0.5, height * 0.82, 0.42),
      palette.mudDark,
      new THREE.Vector3(x, (height * 0.82) / 2, thickness * 0.85),
      shadowsEnabled,
    );
  }

  // Round tower at one end.
  const towerRadius = 1.5;
  const towerHeight = height + 1.1;
  addMesh(
    node,
    new THREE.CylinderGeometry(towerRadius, towerRadius * 1.08, towerHeight, 14),
    palette.mud,
    new THREE.Vector3(length / 2 - towerRadius * 0.4, towerHeight / 2, 0),
    shadowsEnabled,
  );
  addMesh(
    node,
    new THREE.CylinderGeometry(towerRadius * 1.12, towerRadius * 1.02, 0.5, 14),
    palette.mudDark,
    new THREE.Vector3(length / 2 - towerRadius * 0.4, towerHeight + 0.2, 0),
    shadowsEnabled,
  );
  collisionShapes.push({
    type: "cylinder",
    center: new THREE.Vector3(
      originX + (length / 2 - towerRadius * 0.4) * cos,
      baseY + towerHeight / 2,
      originZ - (length / 2 - towerRadius * 0.4) * sin,
    ),
    radiusTop: towerRadius,
    radiusBottom: towerRadius * 1.08,
    height: towerHeight,
  });

  // Battered base course hides the seam with the ground.
  addMesh(
    node,
    new THREE.BoxGeometry(length + 0.4, 0.7, thickness + 0.5),
    palette.mudDark,
    new THREE.Vector3(0, -0.2, 0),
    shadowsEnabled,
  );

  for (let i = 0; i < 6; i += 1) {
    const scale = 0.1 + random() * 0.16;
    addMesh(
      node,
      new THREE.DodecahedronGeometry(scale, 0),
      palette.stone,
      new THREE.Vector3((random() - 0.5) * length, scale * 0.4, thickness * 1.4 + random()),
      shadowsEnabled,
      random() * Math.PI,
    );
  }
}

/**
 * A continuous displacement field for rock silhouettes.
 *
 * The field is sampled by the *direction* of each vertex, not by its index:
 * an Icosahedron is a non-indexed mesh, so its shared corners appear several
 * times in the buffer. Hashing per vertex tears those shared corners apart
 * and turns the boulder into a pile of flat shards — which is exactly what
 * the old outcrop looked like. A function of position keeps every duplicate
 * corner welded and the boulder solid.
 */
function rockRadiusAt(x: number, y: number, z: number, seed: number): number {
  // Ridged octaves carve creases and shoulders; plain sine noise only makes
  // a potato. The low bands build the mass, the ridged band breaks the face
  // into planes that catch the sun like real sandstone.
  const ridge =
    1 - Math.abs(Math.sin(x * 6.3 + seed * 0.7) * Math.cos(z * 5.1 - seed * 1.1));
  return (
    1 +
    0.14 * Math.sin(x * 3.2 + seed) * Math.cos(z * 2.6 - seed * 1.7) +
    0.09 * Math.sin(y * 4.7 + x * 3.9 + seed * 0.6) +
    0.06 * Math.sin(z * 7.9 - y * 6.1 + seed * 1.3) +
    0.05 * Math.sin((x + y + z) * 13 + seed) +
    0.05 * ridge * ridge +
    // Horizontal bedding: thin steps stacked through the rock, the way a
    // desert butte erodes.
    0.02 * Math.sin(y * 22 + seed * 2.3)
  );
}

/** A natural rock outcrop. */
function buildRockOutcrop(
  node: THREE.Group,
  landmark: WorldLandmarkConfig,
  palette: LandmarkPalette,
  ground: THREE.Mesh,
  shadowsEnabled: boolean,
  collisionShapes: WorldCollisionShape[],
  random: () => number,
): void {
  const count = Math.max(3, Math.min(12, landmark.count ?? 6));
  const radius = landmark.radius ?? 8;
  const baseY = sampleTerrainHeight(ground, landmark.position.x, landmark.position.z);
  for (let i = 0; i < count; i += 1) {
    // A ring of equally-sized boulders reads as a stone circle. One shoulder
    // of rock dominates, the rest lean against it and step down in size.
    const angle = (i / count) * Math.PI * 2 + random() * 0.6;
    const r = radius * (0.06 + Math.pow(random(), 1.5) * 0.55);
    const size =
      radius *
      (0.09 + random() * 0.17) *
      (i === 0 ? 1.45 : 0.7 + random() * 0.6);
    const seed = 11.3 + i * 7.7 + random() * 4;

    const geo = new THREE.IcosahedronGeometry(size, 3);
    const gp = geo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < gp.count; v += 1) {
      const vx = gp.getX(v);
      const vy = gp.getY(v);
      const vz = gp.getZ(v);
      const inv = 1 / size;
      const n = rockRadiusAt(vx * inv, vy * inv, vz * inv, seed);
      // Boulders sit wider than they stand, and their base is buried, so the
      // rock grows out of the sand instead of resting on it like a prop.
      const py = vy * n * 0.62;
      gp.setXYZ(v, vx * n, py < 0 ? py * 0.55 : py, vz * n);
    }
    geo.computeVertexNormals();

    const lx = Math.cos(angle) * r;
    const lz = Math.sin(angle) * r;
    const worldX = landmark.position.x + lx * Math.cos(landmark.yaw ?? 0) + lz * Math.sin(landmark.yaw ?? 0);
    const worldZ = landmark.position.z - lx * Math.sin(landmark.yaw ?? 0) + lz * Math.cos(landmark.yaw ?? 0);
    const y = sampleTerrainHeight(ground, worldX, worldZ) - baseY;
    const mesh = addMesh(
      node,
      geo,
      i % 2 === 0 ? palette.stone : palette.stoneDark,
      new THREE.Vector3(lx, y + size * 0.3, lz),
      shadowsEnabled,
    );
    mesh.rotation.set((random() - 0.5) * 0.3, random() * Math.PI, (random() - 0.5) * 0.3);
    collisionShapes.push({
      type: "sphere",
      center: new THREE.Vector3(worldX, y + size * 0.3 + baseY, worldZ),
      radius: size * 0.8,
    });
  }
}
