/**
 * GrandCrowdField (W2, 2026-12-19) — the large-gathering layer.
 *
 * Builds a deterministic, instanced field of distant anonymous human
 * representations around a focus point (the sanctioned Kaaba derivative for
 * makkah-fath): rows and groups with graduated density, processional
 * corridors, animal silhouettes at group edges and — only in owner-directed
 * scenes — plain banners (no inscription, no emblem, no name).
 *
 * Efficiency contract (owner prompt 2026-12-9 §3: 1500+ entities on
 * desktop):
 * - ONE InstancedMesh per (sector × band) chunk: three.js frustum-culls each
 *   chunk independently against its computed bounding sphere, so off-screen
 *   arcs cost zero draw work.
 * - THREE LOD tiers by distance from the focus: articulated far-geometry
 *   figures near the Kaaba, capsules mid-band, tiny horizon capsules far.
 * - No per-frame CPU work for the static bands; only the near "figure" band
 *   receives a throttled (~7 Hz) idle sway when a chunk is within 95 m of the
 *   visitor, and reduced motion disables it entirely.
 *
 * Policy contract:
 * - Every human stays ≥ farMinRadius from the scene entry, outside profile
 *   excluded zones, outside focus/structure/prop obstacles, outside the
 *   corridors. The field never moves toward the visitor.
 * - No combat, no weapons, no prominent individual, no named person, no
 *   depiction of the Prophet ﷺ or any Companion.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PopulationTier } from "../population/population-types";
import { hashSeed } from "../population/PopulationRegistry";
import { AmbientEntityFactory } from "./AmbientEntityFactory";
import type { GrandCrowdBand, GrandCrowdSpec } from "./GrandCrowdSpecs";

export interface GrandCrowdFieldOptions {
  spec: GrandCrowdSpec;
  tier: PopulationTier;
  /** min(bounds.width, bounds.depth) / 2 — the field clamps inside ±(half - 4). */
  boundsHalf: number;
  groundHeightAt: (x: number, z: number) => number;
  /** Scene entry XZ (the FAR policy measures from here). */
  entry: { x: number; z: number };
  /** Minimum human distance from the entry (FAR policy). */
  farMinRadius: number;
  /** True when (x, z) is inside any profile excluded zone. */
  isExcluded: (x: number, z: number) => boolean;
  /** Hard keep-outs: structures, living props, market landmarks. */
  obstacles?: Array<{ x: number; z: number; radius: number }>;
  /** Deterministic scene seed. */
  seed: number;
}

export interface GrandCrowdFieldStats {
  specId: string;
  humans: number;
  humansByBand: Record<string, number>;
  horses: number;
  camels: number;
  banners: number;
  chunks: number;
  sectors: number;
  /** Instanced human meshes whose sway is live (near band only). */
  swayMeshes: number;
}

export interface GrandCrowdFieldHandle {
  group: THREE.Group;
  update(deltaSeconds: number, elapsedSeconds: number, playerPosition: THREE.Vector3, reducedMotion: boolean): void;
  dispose(): void;
  getStats(): GrandCrowdFieldStats;
}

interface HumanRecord {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  phase: number;
  band: number;
  chunk: number;
}

interface ChunkBuild {
  mesh: THREE.InstancedMesh;
  records: HumanRecord[];
  /** Matrices re-written by the sway pass (near-band chunks only). */
  swaying: boolean;
}

const TWO_PI = Math.PI * 2;
/** Chunk key packs sector (high) and band (low, 2 bits). */
const BAND_BITS = 2;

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

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Angular difference in degrees, wrapped to [-180, 180]. */
function angleDeltaDeg(a: number, b: number): number {
  let d = ((a - b + 540) % 360) - 180;
  if (d === -180) d = 180;
  return d;
}

/** Bearing (deg) of a world direction, same convention as distant gatherings: 0 = -Z. */
function bearingDeg(dx: number, dz: number): number {
  return (Math.atan2(dx, -dz) * 180) / Math.PI;
}

/**
 * Build the field. Pure construction: the caller adds `handle.group` to the
 * scene and drives `update` from the world frame.
 */
export function buildGrandCrowdField(options: GrandCrowdFieldOptions): GrandCrowdFieldHandle {
  const { spec, tier, boundsHalf, groundHeightAt, entry, farMinRadius, isExcluded } = options;
  const obstacles = options.obstacles ?? [];
  const rng = mulberry(hashSeed(`${spec.id}:${tier}:${options.seed}`));
  const clampHalf = boundsHalf - 4;

  const group = new THREE.Group();
  group.name = `grand-crowd-${spec.id}`;
  group.userData = {
    grandCrowd: spec.id,
    tier,
    forbidden: spec.forbidden,
    noProminentIndividual: true,
    ownerDirective: spec.ownerDirective,
    labelAr: spec.labelAr,
  };

  // ---- geometry + materials (shared per band; factory caches far geometry) ----
  const factory = new AmbientEntityFactory();
  const figureGeometry = factory.getFarGeometry("human");
  const silhouetteGeometry = new THREE.CapsuleGeometry(0.34, 1.02, 2, 6);
  silhouetteGeometry.translate(0, 0.92, 0);
  const horizonGeometry = new THREE.CapsuleGeometry(0.3, 0.95, 1, 4);
  horizonGeometry.translate(0, 0.82, 0);
  const clothColors = [0x6f5138, 0x5e4a35, 0x77603f];
  const bandGeometries = [figureGeometry, silhouetteGeometry, horizonGeometry];
  const bandMaterials = clothColors.map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0 }),
  );

  // ---- placement pass -------------------------------------------------------
  const records: HumanRecord[] = [];
  const humansByBand: Record<string, number> = {};

  const passesConstraints = (x: number, z: number): boolean => {
    if (Math.abs(x) > clampHalf || Math.abs(z) > clampHalf) return false;
    const ex = x - entry.x;
    const ez = z - entry.z;
    if (Math.hypot(ex, ez) < farMinRadius + 1.5) return false;
    if (isExcluded(x, z)) return false;
    const fx = x - spec.focus[0];
    const fz = z - spec.focus[1];
    if (Math.hypot(fx, fz) < spec.focusClearance) return false;
    for (const obstacle of obstacles) {
      const dx = x - obstacle.x;
      const dz = z - obstacle.z;
      if (dx * dx + dz * dz < obstacle.radius * obstacle.radius) return false;
    }
    return true;
  };

  const inCorridor = (x: number, z: number): boolean => {
    const bearing = bearingDeg(x - spec.focus[0], z - spec.focus[1]);
    for (const corridor of spec.corridors) {
      if (Math.abs(angleDeltaDeg(bearing, corridor.bearingDeg)) < corridor.widthDeg / 2) return true;
    }
    return false;
  };

  const chunkOf = (x: number, z: number, bandIndex: number): number => {
    const bearing = (bearingDeg(x - spec.focus[0], z - spec.focus[1]) + 360) % 360;
    const sector = Math.floor((bearing / 360) * spec.sectors) % spec.sectors;
    return sector * (1 << BAND_BITS) + bandIndex;
  };

  for (let bandIndex = 0; bandIndex < spec.bands.length; bandIndex++) {
    const band: GrandCrowdBand = spec.bands[bandIndex];
    const target = band.target[tier];
    if (target <= 0) continue;
    let kept = 0;
    let attempts = 0;
    const maxAttempts = target * 12;
    while (kept < target && attempts < maxAttempts) {
      attempts++;
      // Uniform point in the annulus (sqrt keeps the density even).
      const u = rng();
      const radius = Math.sqrt(lerp(band.inner * band.inner, band.outer * band.outer, u));
      const theta = rng() * TWO_PI;
      const cx = spec.focus[0] + Math.cos(theta) * radius;
      const cz = spec.focus[1] + Math.sin(theta) * radius;
      if (!passesConstraints(cx, cz)) continue;
      if (inCorridor(cx, cz)) continue;
      // Graduated density: acceptance falls from the inner to the outer edge,
      // modulated by an angular patchiness so the mass reads organic, not ringed.
      const t = (radius - band.inner) / Math.max(0.001, band.outer - band.inner);
      const patch = 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(theta * 3 + bandIndex * 2.1));
      if (rng() > lerp(band.denseAccept, band.sparseAccept, t) * patch) continue;

      // ---- place one anonymous group (rows facing the focus) ----
      const groupSize = Math.min(
        target - kept,
        band.groupRange[0] + Math.floor(rng() * (band.groupRange[1] - band.groupRange[0] + 1)),
      );
      const toFocusX = spec.focus[0] - cx;
      const toFocusZ = spec.focus[1] - cz;
      const focusDist = Math.hypot(toFocusX, toFocusZ) || 1;
      const fwdX = toFocusX / focusDist;
      const fwdZ = toFocusZ / focusDist;
      const rightX = -fwdZ;
      const rightZ = fwdX;
      const facingYaw = Math.atan2(fwdX, fwdZ);
      const cols = Math.max(2, Math.round(Math.sqrt(groupSize * 2.4)));
      for (let member = 0; member < groupSize && kept < target; member++) {
        const row = Math.floor(member / cols);
        const col = member % cols;
        const lateral = (col - (cols - 1) / 2) * band.colSpacing + (rng() - 0.5) * 0.34;
        const depth = -row * band.rowSpacing + (rng() - 0.5) * 0.4;
        const x = cx + rightX * lateral + fwdX * depth;
        const z = cz + rightZ * lateral + fwdZ * depth;
        if (!passesConstraints(x, z)) continue;
        if (inCorridor(x, z)) continue;
        const scale = band.lod === "figure" ? 0.94 + rng() * 0.12 : 0.96 + rng() * 0.06;
        records.push({
          x,
          y: groundHeightAt(x, z),
          z,
          yaw: facingYaw + (rng() - 0.5) * 0.5,
          scale,
          phase: rng() * TWO_PI,
          band: bandIndex,
          chunk: chunkOf(x, z, bandIndex),
        });
        kept++;
      }
    }
    humansByBand[band.lod] = (humansByBand[band.lod] ?? 0) + kept;
  }

  // ---- chunked instanced meshes (one draw call per sector × band) ----------
  const chunks = new Map<number, ChunkBuild>();
  const dummy = new THREE.Object3D();
  const byChunk = new Map<number, HumanRecord[]>();
  for (const record of records) {
    const list = byChunk.get(record.chunk);
    if (list) list.push(record);
    else byChunk.set(record.chunk, [record]);
  }
  for (const [chunkKey, list] of byChunk) {
    const bandIndex = chunkKey & ((1 << BAND_BITS) - 1);
    const sector = chunkKey >> BAND_BITS;
    const geometry = bandGeometries[bandIndex];
    const material = bandMaterials[(sector + bandIndex) % bandMaterials.length];
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    mesh.name = `grand-crowd-${spec.id}-s${sector}-${spec.bands[bandIndex].lod}`;
    mesh.frustumCulled = true;
    for (let i = 0; i < list.length; i++) {
      const record = list[i];
      dummy.position.set(record.x, record.y, record.z);
      dummy.rotation.set(0, record.yaw, 0);
      dummy.scale.setScalar(record.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    chunks.set(chunkKey, { mesh, records: list, swaying: bandIndex === 0 });
  }

  // ---- animal silhouettes at group edges ------------------------------------
  let horses = 0;
  let camels = 0;
  const animalMeshes: THREE.InstancedMesh[] = [];
  if (spec.animals) {
    const tierFactor = tier === "desktop-high" ? 1 : tier === "balanced" ? 0.6 : 0.3;
    const animalPlan: Array<{ kind: "horse" | "camel"; target: number }> = [
      { kind: "horse", target: Math.round(spec.animals.horse * tierFactor) },
      { kind: "camel", target: Math.round(spec.animals.camel * tierFactor) },
    ];
    for (const plan of animalPlan) {
      if (plan.target <= 0) continue;
      const geometry = factory.getFarGeometry(plan.kind);
      const material = factory.farMaterial(plan.kind);
      const mesh = new THREE.InstancedMesh(geometry, material, plan.target);
      mesh.name = `grand-crowd-${spec.id}-${plan.kind}`;
      mesh.frustumCulled = true;
      let placed = 0;
      let attempts = 0;
      while (placed < plan.target && attempts < plan.target * 16) {
        attempts++;
        const band = spec.bands[placed % Math.min(2, spec.bands.length)];
        const radius = lerp(band.inner + 2, band.outer - 2, rng());
        const theta = rng() * TWO_PI;
        const x = spec.focus[0] + Math.cos(theta) * radius;
        const z = spec.focus[1] + Math.sin(theta) * radius;
        if (!passesConstraints(x, z)) continue;
        if (inCorridor(x, z)) continue;
        dummy.position.set(x, groundHeightAt(x, z), z);
        dummy.rotation.set(0, rng() * TWO_PI, 0);
        dummy.scale.setScalar(0.96 + rng() * 0.08);
        dummy.updateMatrix();
        mesh.setMatrixAt(placed, dummy.matrix);
        placed++;
      }
      mesh.count = placed;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
      animalMeshes.push(mesh);
      if (plan.kind === "horse") horses = placed;
      else camels = placed;
    }
  }

  // ---- plain banners on the front arc (owner-directed scenes only) ----------
  let banners = 0;
  const bannerClothMeshes: THREE.InstancedMesh[] = [];
  if (spec.banners) {
    const count = spec.banners.count[tier];
    const height = spec.banners.heightMeters;
    // Pole + crossbar merged into one wood-coloured geometry; cloth is a
    // separate instanced plane so it can sway without moving the pole.
    const pole = new THREE.CylinderGeometry(0.05, 0.065, height, 5);
    pole.translate(0, height / 2, 0);
    const crossbar = new THREE.CylinderGeometry(0.03, 0.03, 1.05, 4);
    crossbar.rotateZ(Math.PI / 2);
    crossbar.translate(0.5, height - 0.12, 0);
    const poleGeometry = mergeGeometries([pole, crossbar], false) ?? pole;
    if (poleGeometry !== pole) pole.dispose();
    crossbar.dispose();
    const poleMaterial = new THREE.MeshStandardMaterial({
      color: spec.banners.poleColor, roughness: 0.9, metalness: 0,
    });
    const clothGeometry = new THREE.PlaneGeometry(0.92, 1.5);
    clothGeometry.translate(0.5, height - 0.12 - 0.78, 0);
    const bannerRadius = spec.focusClearance + 4.5;
    // Spread along the arc facing the entry side so the front reads from the road.
    const entryBearing = bearingDeg(entry.x - spec.focus[0], entry.z - spec.focus[1]);
    const poleMesh = new THREE.InstancedMesh(poleGeometry, poleMaterial, count);
    poleMesh.name = `grand-crowd-${spec.id}-banner-poles`;
    poleMesh.frustumCulled = true;
    const clothMeshA = new THREE.InstancedMesh(
      clothGeometry,
      new THREE.MeshStandardMaterial({
        color: spec.banners.clothColors[0], roughness: 0.92, metalness: 0, side: THREE.DoubleSide,
      }),
      count,
    );
    clothMeshA.name = `grand-crowd-${spec.id}-banner-cloth-a`;
    const clothMeshB = new THREE.InstancedMesh(
      clothGeometry,
      new THREE.MeshStandardMaterial({
        color: spec.banners.clothColors[1] ?? spec.banners.clothColors[0],
        roughness: 0.92, metalness: 0, side: THREE.DoubleSide,
      }),
      count,
    );
    clothMeshB.name = `grand-crowd-${spec.id}-banner-cloth-b`;
    clothMeshA.frustumCulled = true;
    clothMeshB.frustumCulled = true;
    let placed = 0;
    let attempts = 0;
    const step = TWO_PI / Math.max(1, count * 3);
    while (placed < count && attempts < count * 24) {
      attempts++;
      const theta = entryBearing + attempts * step * (attempts % 2 === 0 ? 1 : -1);
      const x = spec.focus[0] + Math.cos(theta) * bannerRadius;
      const z = spec.focus[1] + Math.sin(theta) * bannerRadius;
      if (!passesConstraints(x, z)) continue;
      // Face the cloth toward the entry (local +z looks at the visitor; the
      // crossbar then runs along the arc tangent, so the front reads fully).
      const yaw = Math.atan2(entry.x - x, entry.z - z);
      dummy.position.set(x, groundHeightAt(x, z), z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poleMesh.setMatrixAt(placed, dummy.matrix);
      clothMeshA.setMatrixAt(placed, dummy.matrix);
      clothMeshB.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    poleMesh.count = placed;
    // Alternate cloth colours between the two meshes so the arc never reads
    // as one duplicated fabric.
    clothMeshA.count = Math.ceil(placed / 2);
    clothMeshB.count = Math.floor(placed / 2);
    poleMesh.instanceMatrix.needsUpdate = true;
    clothMeshA.instanceMatrix.needsUpdate = true;
    clothMeshB.instanceMatrix.needsUpdate = true;
    poleMesh.computeBoundingSphere();
    clothMeshA.computeBoundingSphere();
    clothMeshB.computeBoundingSphere();
    group.add(poleMesh, clothMeshA, clothMeshB);
    bannerClothMeshes.push(clothMeshA, clothMeshB);
    banners = placed;
  }

  // ---- sway pass state (near band only, throttled) ---------------------------
  let swayAccumulator = 0;
  const swayQuaternion = new THREE.Quaternion();
  const swayEuler = new THREE.Euler();
  const swayPosition = new THREE.Vector3();
  const swayScale = new THREE.Vector3();
  const swayMatrix = new THREE.Matrix4();

  function applySway(elapsed: number): void {
    for (const chunk of chunks.values()) {
      if (!chunk.swaying) continue;
      for (let i = 0; i < chunk.records.length; i++) {
        const record = chunk.records[i];
        const lean = Math.sin(elapsed * 1.25 + record.phase) * 0.03;
        const bob = Math.sin(elapsed * 1.6 + record.phase * 1.7) * 0.012;
        swayEuler.set(lean * 0.35, record.yaw, lean, "YXZ");
        swayQuaternion.setFromEuler(swayEuler);
        swayPosition.set(record.x, record.y + bob, record.z);
        swayScale.setScalar(record.scale);
        swayMatrix.compose(swayPosition, swayQuaternion, swayScale);
        chunk.mesh.setMatrixAt(i, swayMatrix);
      }
      chunk.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  function update(deltaSeconds: number, elapsedSeconds: number, playerPosition: THREE.Vector3, reducedMotion: boolean): void {
    if (reducedMotion) return;
    swayAccumulator += Math.min(0.1, Math.max(0, deltaSeconds));
    if (swayAccumulator < 0.14) return;
    swayAccumulator = 0;
    // Only sway when a near-band chunk is actually close to the visitor;
    // distant bands stay frozen instanced geometry.
    for (const chunk of chunks.values()) {
      if (!chunk.swaying) continue;
      const sphere = chunk.mesh.boundingSphere;
      if (sphere && sphere.center.distanceTo(playerPosition) - sphere.radius < 95) {
        applySway(elapsedSeconds);
        return;
      }
    }
  }

  function dispose(): void {
    group.removeFromParent();
    group.traverse((object) => {
      if (object instanceof THREE.InstancedMesh) object.dispose();
    });
    silhouetteGeometry.dispose();
    horizonGeometry.dispose();
    for (const material of bandMaterials) material.dispose();
    // figureGeometry / animal geometry / far materials are factory-cached and
    // disposed with the factory.
    factory.dispose();
    void bannerClothMeshes;
  }

  function getStats(): GrandCrowdFieldStats {
    return {
      specId: spec.id,
      humans: records.length,
      humansByBand: { ...humansByBand },
      horses,
      camels,
      banners,
      chunks: chunks.size + animalMeshes.length + (banners > 0 ? 3 : 0),
      sectors: spec.sectors,
      swayMeshes: [...chunks.values()].filter((chunk) => chunk.swaying).length,
    };
  }

  return { group, update, dispose, getStats };
}
