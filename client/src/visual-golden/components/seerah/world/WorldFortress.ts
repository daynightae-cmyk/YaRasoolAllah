/**
 * WorldFortress — an authored stone fortress for the Seerah worlds.
 *
 * Replaces the placeholder fort mesas (stacked boxes) with a real, readable
 * Hijazi stone stronghold: a battered curtain wall, a crenellated parapet,
 * four round corner towers with domed caps, a pointed-arch gatehouse with an
 * open passage, arrow slits and plain emerald banners.
 *
 * Honesty rules:
 * - This is an artistic reconstruction of the *kind* of fortification the
 *   sources describe. It is never presented as a surveyed plan, never named as
 *   a specific documented fort, and never decorated with invented inscriptions.
 * - No people, no combat depiction, no religious text on the banners.
 *
 * Cost: the whole fortress is a handful of merged meshes (roughly 4–6k
 * triangles), so a world can carry one without touching its frame budget.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { WorldCollisionShape } from "./world-types";

export interface FortressMaterials {
  stone: THREE.Material;
  stoneDark: THREE.Material;
  wood?: THREE.Material;
  cloth?: THREE.Material[];
  dark?: THREE.Material;
}

export interface FortressOptions {
  materials: FortressMaterials;
  /** Uniform scale applied to the whole build. Default 1 (22m × 16m footprint). */
  scale?: number;
  /** "lite" halves the parapet detail and skips slits (mobile tier). */
  detail?: "full" | "lite";
  shadows?: boolean;
}

export interface FortressBuild {
  group: THREE.Group;
  /** Collision solids in the fortress' local space (already scaled). */
  collisionShapes: WorldCollisionShape[];
  /** Local-space bounds of the built group. */
  bounds: THREE.Box3;
  dispose(): void;
}

interface Parts {
  geometries: THREE.BufferGeometry[];
}

const WIDTH = 22;
const DEPTH = 16;
const WALL_HEIGHT = 5.4;
const WALL_THICKNESS = 1.1;
const GATE_HALF = 1.5;
const TOWER_RADIUS = 2.0;
const TOWER_HEIGHT = WALL_HEIGHT + 2.4;
const SCALE_Y = 1;

function box(size: [number, number, number], position: [number, number, number]): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
  geometry.translate(position[0], position[1], position[2]);
  return geometry;
}

function cylinder(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  segments: number,
  position: [number, number, number],
): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments, 1);
  geometry.translate(position[0], position[1], position[2]);
  return geometry;
}

/**
 * The pointed arch ring that frames the gate. Two-centred Islamic arches are
 * drawn from two circle centres; a quadratic curve gives the same profile at a
 * fraction of the geometry.
 */
function archRingGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.0, 3.0);
  shape.lineTo(-2.0, 3.3);
  shape.quadraticCurveTo(0, 5.7, 2.0, 3.3);
  shape.lineTo(2.0, 3.0);
  shape.lineTo(-2.0, 3.0);

  const hole = new THREE.Path();
  hole.moveTo(-GATE_HALF, 3.0);
  hole.lineTo(GATE_HALF, 3.0);
  hole.quadraticCurveTo(0, 4.95, -GATE_HALF, 3.0);
  shape.holes.push(hole);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.38,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Build one fortress. The returned group stands on y=0 and faces +Z.
 */
export function buildWorldFortress(options: FortressOptions): FortressBuild {
  const scale = options.scale ?? 1;
  const detail = options.detail ?? "full";
  const shadows = options.shadows ?? true;
  const { materials } = options;
  const geometries: THREE.BufferGeometry[] = [];
  const group = new THREE.Group();
  group.name = "world-fortress";
  const collisionShapes: WorldCollisionShape[] = [];

  const stoneParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const parapetParts: THREE.BufferGeometry[] = [];

  const halfWidth = WIDTH / 2;
  const halfDepth = DEPTH / 2;
  const frontSegment = halfWidth - GATE_HALF;
  const frontCentre = GATE_HALF + frontSegment / 2;

  // ---- Curtain walls ----
  // Front wall is split around the gate passage; back and sides are solid.
  for (const sign of [-1, 1]) {
    const wall = box(
      [frontSegment, WALL_HEIGHT, WALL_THICKNESS],
      [sign * frontCentre, WALL_HEIGHT / 2, halfDepth - WALL_THICKNESS / 2],
    );
    stoneParts.push(wall);
    collisionShapes.push({
      type: "box",
      center: new THREE.Vector3(sign * frontCentre, WALL_HEIGHT / 2, halfDepth - WALL_THICKNESS / 2),
      size: new THREE.Vector3(frontSegment, WALL_HEIGHT, WALL_THICKNESS),
    });
  }
  stoneParts.push(box([WIDTH, WALL_HEIGHT, WALL_THICKNESS], [0, WALL_HEIGHT / 2, -halfDepth + WALL_THICKNESS / 2]));
  collisionShapes.push({
    type: "box",
    center: new THREE.Vector3(0, WALL_HEIGHT / 2, -halfDepth + WALL_THICKNESS / 2),
    size: new THREE.Vector3(WIDTH, WALL_HEIGHT, WALL_THICKNESS),
  });

  for (const sign of [-1, 1]) {
    stoneParts.push(box([WALL_THICKNESS, WALL_HEIGHT, DEPTH], [sign * (halfWidth - WALL_THICKNESS / 2), WALL_HEIGHT / 2, 0]));
    collisionShapes.push({
      type: "box",
      center: new THREE.Vector3(sign * (halfWidth - WALL_THICKNESS / 2), WALL_HEIGHT / 2, 0),
      size: new THREE.Vector3(WALL_THICKNESS, WALL_HEIGHT, DEPTH),
    });
  }

  // ---- Battered base course ----
  // A wider, sloped foundation course hides the seam with the terrain and reads
  // as masonry rather than a cardboard cut-out.
  const baseH = 0.75;
  stoneParts.push(box([WIDTH + 0.9, baseH, DEPTH + 0.9], [0, baseH / 2, 0]));
  for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    stoneParts.push(box(
      [sx !== 0 ? 1.2 : WIDTH + 0.9, baseH * 1.25, sz !== 0 ? 1.2 : DEPTH + 0.9],
      [sx * (halfWidth + 0.1), baseH * 0.62, sz * (halfDepth + 0.1)],
    ));
  }

  // ---- Crenellated parapet ----
  const merlonW = 0.52;
  const merlonH = 0.8;
  const merlonStep = detail === "lite" ? 1.9 : 1.22;
  const wallTop = WALL_HEIGHT + merlonH / 2;
  const addWallMerlons = (length: number, axis: "x" | "z", offset: number) => {
    const count = Math.max(2, Math.floor(length / merlonStep));
    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const along = -length / 2 + 0.6 + t * (length - 1.2);
      if (axis === "x") {
        parapetParts.push(box([merlonW, merlonH, WALL_THICKNESS * 0.8], [along, wallTop, offset]));
      } else {
        parapetParts.push(box([WALL_THICKNESS * 0.8, merlonH, merlonW], [offset, wallTop, along]));
      }
    }
  };
  addWallMerlons(WIDTH, "x", halfDepth - WALL_THICKNESS * 0.5);
  addWallMerlons(WIDTH, "x", -halfDepth + WALL_THICKNESS * 0.5);
  addWallMerlons(DEPTH, "z", halfWidth - WALL_THICKNESS * 0.5);
  addWallMerlons(DEPTH, "z", -halfWidth + WALL_THICKNESS * 0.5);

  // A string course under the parapet catches the sun and defines the wall top.
  stoneParts.push(box([WIDTH + 0.5, 0.22, 0.34], [0, WALL_HEIGHT - 0.1, halfDepth + 0.08]));
  stoneParts.push(box([WIDTH + 0.5, 0.22, 0.34], [0, WALL_HEIGHT - 0.1, -halfDepth - 0.08]));
  stoneParts.push(box([0.34, 0.22, DEPTH + 0.5], [halfWidth + 0.08, WALL_HEIGHT - 0.1, 0]));
  stoneParts.push(box([0.34, 0.22, DEPTH + 0.5], [-halfWidth - 0.08, WALL_HEIGHT - 0.1, 0]));

  // ---- Corner towers ----
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tx = sx * (halfWidth - 0.75);
      const tz = sz * (halfDepth - 0.75);
      stoneParts.push(cylinder(TOWER_RADIUS * 0.92, TOWER_RADIUS, TOWER_HEIGHT, detail === "lite" ? 12 : 18, [tx, TOWER_HEIGHT / 2, tz]));
      // Crown balcony ring.
      stoneParts.push(cylinder(TOWER_RADIUS + 0.18, TOWER_RADIUS + 0.05, 0.35, detail === "lite" ? 12 : 18, [tx, TOWER_HEIGHT - 0.2, tz]));
      // Shallow stone dome caps the tower and catches the sky.
      const dome = new THREE.SphereGeometry(TOWER_RADIUS * 0.92, detail === "lite" ? 10 : 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      dome.scale(1, 0.62, 1);
      dome.translate(tx, TOWER_HEIGHT + 0.02, tz);
      stoneParts.push(dome);
      // Merlons around the crown.
      const merlonCount = detail === "lite" ? 8 : 12;
      for (let i = 0; i < merlonCount; i += 1) {
        const angle = (i / merlonCount) * Math.PI * 2;
        const mx = tx + Math.cos(angle) * (TOWER_RADIUS + 0.02);
        const mz = tz + Math.sin(angle) * (TOWER_RADIUS + 0.02);
        parapetParts.push(box([0.42, 0.62, 0.5], [mx, TOWER_HEIGHT + 0.18, mz]));
      }
      collisionShapes.push({
        type: "cylinder",
        center: new THREE.Vector3(tx, TOWER_HEIGHT / 2, tz),
        radiusTop: TOWER_RADIUS * 0.92,
        radiusBottom: TOWER_RADIUS,
        height: TOWER_HEIGHT,
      });
      // Tower plinth.
      stoneParts.push(cylinder(TOWER_RADIUS + 0.28, TOWER_RADIUS + 0.45, 1.0, detail === "lite" ? 10 : 16, [tx, 0.5, tz]));
    }
  }

  // ---- Gatehouse ----
  const gateZ = halfDepth + 0.15;
  const pierW = 1.55;
  const pierH = WALL_HEIGHT + 2.1;
  for (const sign of [-1, 1]) {
    const px = sign * (GATE_HALF + pierW / 2);
    stoneParts.push(box([pierW, pierH, WALL_THICKNESS + 1.5], [px, pierH / 2, gateZ]));
    collisionShapes.push({
      type: "box",
      center: new THREE.Vector3(px, pierH / 2, gateZ),
      size: new THREE.Vector3(pierW, pierH, WALL_THICKNESS + 1.5),
    });
    // Pilasters at the outer corners of the gatehouse.
    stoneParts.push(box([0.4, pierH * 0.92, WALL_THICKNESS + 1.9], [sign * (GATE_HALF + pierW + 0.1), pierH * 0.46, gateZ]));
  }
  // Lintel above the arch (the passage stays open below it).
  stoneParts.push(box([GATE_HALF * 2 + pierW * 2 + 0.3, 2.1, WALL_THICKNESS + 1.6], [0, 5.25, gateZ]));
  // Parapet on the gatehouse.
  const gateTop = 6.3;
  for (let i = 0; i < 6; i += 1) {
    parapetParts.push(box([0.52, 0.8, WALL_THICKNESS + 1.0], [-2.9 + i * 1.18, gateTop + 0.4, gateZ]));
  }
  // Pointed arch ring proud of the facade.
  const arch = archRingGeometry();
  arch.translate(0, 0.02, gateZ + (WALL_THICKNESS + 1.6) / 2);
  geometries.push(arch);
  const archMesh = new THREE.Mesh(arch, materials.stoneDark);
  archMesh.castShadow = shadows;
  archMesh.receiveShadow = shadows;
  group.add(archMesh);

  // The passage is genuinely open: a dark floor strip runs through the gate so
  // the threshold reads without blocking the visitor.
  const passageFloor = box([GATE_HALF * 2, 0.08, WALL_THICKNESS + 2.2], [0, 0.05, gateZ]);
  geometries.push(passageFloor);
  const floorMesh = new THREE.Mesh(passageFloor, materials.dark ?? materials.stoneDark);
  floorMesh.receiveShadow = shadows;
  group.add(floorMesh);

  // ---- Arrow slits ----
  if (detail === "full") {
    const slit = (x: number, y: number, z: number, ry = 0) => {
      const g = new THREE.BoxGeometry(0.16, 1.0, 0.1);
      g.rotateY(ry);
      g.translate(x, y, z);
      darkParts.push(g);
    };
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 4; i += 1) {
        const x = -6.5 + i * 4.3;
        slit(x, 3.2 + (i % 2) * 0.25, sign * (halfDepth + 0.01));
      }
      for (let i = 0; i < 3; i += 1) {
        const z = -4.6 + i * 4.6;
        slit(sign * (halfWidth + 0.01), 3.3, z, Math.PI / 2);
      }
    }
  }

  // ---- Banners ----
  if (materials.cloth?.length) {
    for (const sign of [-1, 1]) {
      const pole = new THREE.CylinderGeometry(0.06, 0.08, 3.6, 6);
      pole.translate(sign * (GATE_HALF + pierW + 0.55), 2.9, gateZ + 0.4);
      stoneParts.push(pole);
      const banner = new THREE.Mesh(
        new THREE.PlaneGeometry(0.9, 2.1),
        materials.cloth[sign > 0 ? 0 : Math.min(1, materials.cloth.length - 1)],
      );
      banner.position.set(sign * (GATE_HALF + pierW + 1.05), 3.1, gateZ + 0.4);
      banner.rotation.y = 0.12 * sign;
      banner.castShadow = shadows;
      group.add(banner);
      geometries.push(banner.geometry);
    }
  }

  // ---- Merge each material group into a single draw call ----
  const pushMerged = (parts: THREE.BufferGeometry[], material: THREE.Material) => {
    if (parts.length === 0) return;
    const merged = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    if (!merged) return;
    merged.computeVertexNormals();
    geometries.push(merged);
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    group.add(mesh);
  };
  pushMerged(stoneParts, materials.stone);
  pushMerged(parapetParts, materials.stoneDark);
  pushMerged(darkParts, materials.dark ?? materials.stoneDark);

  // ---- Weathered blocks at the foot ----
  const rubble = new THREE.DodecahedronGeometry(0.38, 0);
  const rubbleParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 + 0.4;
    const radius = 12 + (i % 3) * 1.4;
    const part = rubble.clone();
    part.scale(0.6 + (i % 4) * 0.14, 0.45 + (i % 3) * 0.1, 0.6 + (i % 2) * 0.2);
    part.translate(Math.cos(angle) * radius, 0.22, Math.sin(angle) * radius * 0.78);
    rubbleParts.push(part);
  }
  rubble.dispose();
  pushMerged(rubbleParts, materials.stoneDark);

  group.scale.setScalar(scale);
  group.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(group);

  // Scale collision solids into the same local space as the visual group.
  const scaledCollisions: WorldCollisionShape[] = [];
  for (const shape of collisionShapes) {
    if (shape.type === "box") {
      scaledCollisions.push({
        type: "box",
        center: shape.center.clone().multiplyScalar(scale),
        size: shape.size.clone().multiplyScalar(scale),
        rotation: shape.rotation,
      });
    } else if (shape.type === "cylinder") {
      scaledCollisions.push({
        type: "cylinder",
        center: shape.center.clone().multiplyScalar(scale),
        radiusTop: shape.radiusTop * scale,
        radiusBottom: shape.radiusBottom * scale,
        height: shape.height * scale * SCALE_Y,
      });
    }
  }

  return {
    group,
    collisionShapes: scaledCollisions,
    bounds,
    dispose() {
      for (const geometry of geometries) geometry.dispose();
      group.clear();
    },
  };
}
