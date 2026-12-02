/**
 * WorldRoads — terrain-aware road and footpath ribbons.
 *
 * Roads are real geometry, not painted lines: each authored path is turned
 * into a smooth `CatmullRomCurve3`, sampled against the terrain heightfield
 * and extruded into a ribbon with a crowned carriageway, wheel ruts, graded
 * shoulders and loose stones along the verge. The ribbon always sits on the
 * ground it was built from, so it can never float or sink.
 *
 * The terrain generator flattens the same paths (see `WorldTerrain`), so the
 * walking surface under the player and the visible road agree.
 */

import * as THREE from "three";
import type { WorldSceneConfig, WorldGraphicsTier, WorldPathProfile } from "./world-types";
import { normalizeWorldPaths } from "./world-types";
import { sampleTerrainHeight } from "./WorldTerrain";
import { createProceduralTexture } from "./WorldTextures";

/** Build result for the road system of one scene. */
export interface WorldRoadBuild {
  group: THREE.Group;
  /** One mesh per authored path. */
  meshes: THREE.Mesh[];
  /** Loose stones scattered along the verges. */
  stones: THREE.InstancedMesh | null;
  disposables: Array<() => void>;
  /** Total centreline length in metres. */
  totalLength: number;
  /** Number of authored paths that produced geometry. */
  roadCount: number;
  /** Surface half-width of the widest road, in metres. */
  maxHalfWidth: number;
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

/** Height above the ground the ribbon is drawn on (m). */
const SURFACE_LIFT = 0.035;
/** Crown height at the centre of the carriageway (m). */
const CROWN = 0.05;
/** Rut depth relative to the crown (m). */
const RUT_DEPTH = 0.022;

/**
 * Cross-section of a road: lateral offset (m) and the blend factor between
 * untouched ground (0) and compacted carriageway (1).
 */
const PROFILE: Array<{ offset: number; compact: number; rut: number }> = [
  { offset: -1.0, compact: 0.0, rut: 0 },
  { offset: -0.72, compact: 0.55, rut: 0 },
  { offset: -0.3, compact: 0.92, rut: 1 },
  { offset: 0.0, compact: 1.0, rut: 0 },
  { offset: 0.3, compact: 0.92, rut: 1 },
  { offset: 0.72, compact: 0.55, rut: 0 },
  { offset: 1.0, compact: 0.0, rut: 0 },
];

/** Build the road/footpath network for a scene. */
export function createWorldRoads(
  config: WorldSceneConfig,
  ground: THREE.Mesh,
  graphicsTier: WorldGraphicsTier,
  textureScale = 1,
): WorldRoadBuild {
  const group = new THREE.Group();
  group.name = "world-roads";
  const disposables: Array<() => void> = [];
  const meshes: THREE.Mesh[] = [];

  const profiles = normalizeWorldPaths(config.paths).filter((p) => p.points.length >= 2);
  if (profiles.length === 0) {
    return { group, meshes, stones: null, disposables, totalLength: 0, roadCount: 0, maxHalfWidth: 0 };
  }

  const groundColor = new THREE.Color(config.groundColor);
  const sandColor = new THREE.Color("#c2a173");
  const packedColor = new THREE.Color("#9d7c52");
  const rutColor = new THREE.Color("#7f6240");
  const gravelColor = new THREE.Color("#a39077");

  const roadTexture = createProceduralTexture("sand", { size: Math.round(256 * textureScale), seed: config.seed + 91, repeat: 1 });
  const gravelTexture = createProceduralTexture("gravel", { size: Math.round(256 * textureScale), seed: config.seed + 92, repeat: 1 });

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: Math.min(1, (config.groundRoughness ?? 0.95) + 0.03),
    metalness: 0,
    ...(roadTexture ? { map: roadTexture } : {}),
    // Roads sit a hair above the terrain: polygon offset keeps them from
    // z-fighting with the ground without lifting them visibly.
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -6,
  });
  disposables.push(() => {
    material.dispose();
    roadTexture?.dispose();
  });

  const random = mulberry(config.seed + 4242);
  const stoneMatrices: THREE.Matrix4[] = [];
  let totalLength = 0;
  let maxHalfWidth = 0;
  const up = new THREE.Vector3(0, 1, 0);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();

  profiles.forEach((profile: WorldPathProfile, pathIndex: number) => {
    const halfWidth = profile.width / 2;
    const shoulder = profile.shoulder;
    maxHalfWidth = Math.max(maxHalfWidth, halfWidth + shoulder);

    // Control points sit on the (already flattened) terrain.
    const controlPoints = profile.points.map(
      ([x, z]) => new THREE.Vector3(x, sampleTerrainHeight(ground, x, z), z),
    );
    const curve = new THREE.CatmullRomCurve3(controlPoints, false, "centripetal", 0.5);
    const length = curve.getLength();
    if (length < 1) return;
    totalLength += length;

    const step = graphicsTier === "low" ? 3.2 : graphicsTier === "high" ? 1.4 : 2.2;
    const segments = THREE.MathUtils.clamp(Math.ceil(length / step), 8, 420);

    const rowCount = PROFILE.length;
    const positions = new Float32Array((segments + 1) * rowCount * 3);
    const colors = new Float32Array((segments + 1) * rowCount * 3);
    const uvs = new Float32Array((segments + 1) * rowCount * 2);
    const indices: number[] = [];

    const point = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const right = new THREE.Vector3();
    const color = new THREE.Color();

    for (let s = 0; s <= segments; s += 1) {
      const t = s / segments;
      curve.getPointAt(t, point);
      curve.getTangentAt(t, tangent).normalize();
      right.crossVectors(tangent, up).normalize();

      for (let r = 0; r < rowCount; r += 1) {
        const row = PROFILE[r];
        const lateral = row.offset * (halfWidth + shoulder);
        const px = point.x + right.x * lateral;
        const pz = point.z + right.z * lateral;

        const groundY = sampleTerrainHeight(ground, px, pz);
        // Crown: the carriageway is slightly domed, ruts press into it.
        const crown = CROWN * (1 - Math.pow(Math.abs(row.offset), 1.6));
        const rut = row.rut ? -RUT_DEPTH : 0;
        // Fine surface noise so the road never reads as a perfect ribbon.
        const jitter = (random() - 0.5) * 0.012;
        const y = groundY + SURFACE_LIFT + crown + rut + jitter;

        const index = (s * rowCount + r) * 3;
        positions[index] = px;
        positions[index + 1] = y;
        positions[index + 2] = pz;

        // Colour: untouched ground → gravel shoulder → compacted earth →
        // darker wheel ruts → sun-bleached crown.
        color.copy(groundColor).lerp(gravelColor, row.compact * 0.85);
        if (row.compact > 0.5) color.lerp(packedColor, (row.compact - 0.5) * 1.6);
        if (row.rut) color.lerp(rutColor, 0.55);
        if (row.offset === 0) color.lerp(sandColor, 0.22);
        // Longitudinal variation: patches of dust and older darker earth.
        const patch = Math.sin(t * Math.PI * 6 + pathIndex) * 0.5 + 0.5;
        color.offsetHSL(0, (patch - 0.5) * 0.05, (patch - 0.5) * 0.045);
        colors[index] = color.r;
        colors[index + 1] = color.g;
        colors[index + 2] = color.b;

        const uvIndex = (s * rowCount + r) * 2;
        uvs[uvIndex] = t * length / 6;
        uvs[uvIndex + 1] = lateral / 6;
      }
    }

    for (let s = 0; s < segments; s += 1) {
      for (let r = 0; r < rowCount - 1; r += 1) {
        const a = s * rowCount + r;
        const b = a + 1;
        const c = a + rowCount;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `road-${pathIndex}`;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    // The ribbon hugs the terrain; render it above the ground surface.
    mesh.renderOrder = 1;
    group.add(mesh);
    meshes.push(mesh);
    disposables.push(() => geometry.dispose());

    // Loose stones along both verges — physical evidence that the track is
    // worn into the ground rather than laid on top of it.
    const stoneCount = Math.min(220, Math.floor(length / (graphicsTier === "low" ? 6 : 3)));
    for (let i = 0; i < stoneCount; i += 1) {
      const t = random();
      curve.getPointAt(t, point);
      curve.getTangentAt(t, tangent).normalize();
      right.crossVectors(tangent, up).normalize();
      const side = random() < 0.5 ? -1 : 1;
      const lateral = side * (halfWidth + shoulder * (0.55 + random() * 0.7));
      const px = point.x + right.x * lateral;
      const pz = point.z + right.z * lateral;
      const scale = 0.06 + random() * 0.13;
      const y = sampleTerrainHeight(ground, px, pz) + scale * 0.35;
      euler.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
      quaternion.setFromEuler(euler);
      matrix.compose(
        new THREE.Vector3(px, y, pz),
        quaternion,
        new THREE.Vector3(scale, scale * 0.7, scale),
      );
      stoneMatrices.push(matrix.clone());
    }
  });

  let stones: THREE.InstancedMesh | null = null;
  if (stoneMatrices.length > 0) {
    const stoneGeometry = new THREE.DodecahedronGeometry(1, 0);
    const stoneMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.rockColor ?? "#8b7355").multiplyScalar(0.92),
      roughness: 0.95,
      metalness: 0,
      ...(gravelTexture ? { map: gravelTexture } : {}),
    });
    stones = new THREE.InstancedMesh(stoneGeometry, stoneMaterial, stoneMatrices.length);
    stoneMatrices.forEach((m, i) => stones!.setMatrixAt(i, m));
    stones.instanceMatrix.needsUpdate = true;
    stones.receiveShadow = true;
    group.add(stones);
    disposables.push(() => {
      stoneGeometry.dispose();
      stoneMaterial.dispose();
    });
  }
  if (gravelTexture) disposables.push(() => gravelTexture.dispose());

  return { group, meshes, stones, disposables, totalLength, roadCount: meshes.length, maxHalfWidth };
}
