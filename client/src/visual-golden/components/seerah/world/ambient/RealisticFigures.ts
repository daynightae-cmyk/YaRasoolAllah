/**
 * RealisticFigures — the production body rig for the living Seerah worlds.
 *
 * The living worlds used to show segmented primitives: a barrel with sticks
 * for legs and a blank ball for a head. That read as toys. This module builds
 * the figures the way an animation studio blocks them:
 *
 * - a real skeleton of nested joints (pelvis → spine → chest → neck/head,
 *   shoulder → elbow → wrist, hip → knee → ankle),
 * - correct anatomy per species (a dromedary's deep barrel and single hump,
 *   a horse's arched neck and sloping croup, a human's seven-and-a-half head
 *   canon),
 * - a gait that matches the species: humans walk with contralateral arm
 *   swing, camels pace (the same side moves together, the body rocks), and
 *   horses walk a four-beat lateral sequence with a nodding head.
 *
 * Construction rule — why this file uses shells and tubes instead of boxes:
 * A creature built from several intersecting spheres always reads as a bag of
 * balls, because every intersection leaves a hard crease. The body is instead
 * ONE continuous revolved shell whose profile describes the animal's actual
 * outline (deep barrel, sloping croup, tucked belly), and necks, heads and
 * muzzles are smooth tapering tubes swept along a curve. Silhouette is what
 * makes a shape read as a camel or a horse, and a silhouette cannot be faked
 * with overlapping primitives.
 *
 * Honesty rules — these are the load-bearing constraints of the module:
 * - Every human here is an ORDINARY ANONYMOUS person: a market trader, a
 *   porter, a craftsman, a traveller, a generic soldier. The faces are
 *   ordinary and non-identifying. No figure is, or is presented as, the
 *   Prophet ﷺ, a Companion, or any named historical person.
 * - No figure carries an emblem, banner-sigil or inscription that could name
 *   or imply a faction, and no figure is posed in worship or veneration.
 * - Every mesh is authored in code from geometry primitives. Nothing here is
 *   traced from, or derived from, a photograph or a scan of a real person.
 *
 * Cost: every creature is a handful of merged meshes with nested pivots, so a
 * crowd of thirty figures still costs far less than thirty imported rigs.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type RealisticFigureKind = "human" | "camel" | "horse";
export type RealisticTack = "none" | "saddle" | "pack";
export type RealisticFigureState =
  | "idle" | "walk" | "gesture" | "work" | "rest" | "march"
  | "carry_walk" | "sit_read" | "work_garden" | "tend_animal" | "draw_water";

/** A material provider owned by the caller, so the caller disposes them. */
export type FigureMaterialProvider = (
  color: number,
  options?: { roughness?: number; metalness?: number; side?: THREE.Side },
) => THREE.MeshStandardMaterial;

export interface RealisticFigureOptions {
  kind: RealisticFigureKind;
  /** Base coat / cloth colour. */
  coat: number;
  /** Secondary colour: mane, tail, hair, tack, shadowed cloth. */
  accent: number;
  tack: RealisticTack;
  /** Deterministic 0..1 variation seed. */
  variant: number;
}

export interface RealisticFigure {
  group: THREE.Group;
  /**
   * The group that carries the body. Kit (a saddle, a pack, a tool) must be
   * parented here so it rides the gait's vertical bob instead of floating
   * next to it.
   */
  attach: THREE.Group;
  /**
   * Drive the rig.
   * @param phase  continuous gait phase in radians
   * @param speed  0 = standing, 1 = full gait
   * @param state  the behaviour state the crowd manager is running
   */
  animate(phase: number, speed: number, state: RealisticFigureState): void;
}

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                     */
/* ------------------------------------------------------------------ */

/** A capsule that spans two points, with independent end radii. */
function taperedSpan(
  radiusTop: number,
  radiusBottom: number,
  from: [number, number, number],
  to: [number, number, number],
  radialSegments = 8,
): THREE.BufferGeometry {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const direction = end.clone().sub(start);
  const distance = direction.length();
  const geometry = new THREE.CylinderGeometry(
    radiusTop,
    radiusBottom,
    distance,
    radialSegments,
    1,
    false,
  );
  // Round the ends by capping with spheres welded into the same geometry.
  const topCap = new THREE.SphereGeometry(radiusTop, radialSegments, 5);
  topCap.translate(0, distance / 2, 0);
  const bottomCap = new THREE.SphereGeometry(radiusBottom, radialSegments, 5);
  bottomCap.translate(0, -distance / 2, 0);
  const merged = mergeGeometries([geometry, topCap, bottomCap], false)!;
  geometry.dispose();
  topCap.dispose();
  bottomCap.dispose();
  merged.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.normalize(),
    ),
  );
  merged.translate(
    (start.x + end.x) / 2,
    (start.y + end.y) / 2,
    (start.z + end.z) / 2,
  );
  return merged;
}

/**
 * A smooth, closed surface of revolution.
 *
 * The profile is a list of `[radius, axis]` pairs read from the front of the
 * shape to the back: the radius is how far the surface stands off the axis,
 * the axis position is where along the body it sits. Revolving that outline
 * produces a continuous skin — no intersecting blobs, no creases.
 */
function latheShell(
  profile: Array<[number, number]>,
  widthScale: number,
  depthScale: number,
): THREE.BufferGeometry {
  const points = profile.map(
    ([radius, axis]) => new THREE.Vector2(Math.max(0, radius), axis),
  );
  const geometry = new THREE.LatheGeometry(points, 16);
  geometry.scale(widthScale, 1, depthScale);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A lofted body: a run of elliptical rings along the local Z axis, closed at
 * both ends. One continuous surface, so the barrel, chest and croup read as a
 * single volume instead of a bag of intersecting balls. The ring radii are
 * authored per station, which is how an animal's outline (deep chest, tucked
 * flank, sloping croup) is described without a sculpt.
 */
function loftBody(
  stations: Array<{ z: number; y: number; rx: number; ry: number }>,
  radialSegments = 14,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const rings = stations.length;
  const ring = radialSegments;
  for (let i = 0; i < rings; i += 1) {
    const station = stations[i];
    for (let j = 0; j < ring; j += 1) {
      const angle = (j / ring) * Math.PI * 2;
      positions.push(
        Math.cos(angle) * station.rx,
        station.y + Math.sin(angle) * station.ry,
        station.z,
      );
      uvs.push(j / ring, i / Math.max(1, rings - 1));
    }
  }
  for (let i = 0; i < rings - 1; i += 1) {
    for (let j = 0; j < ring; j += 1) {
      const next = (j + 1) % ring;
      const a = i * ring + j;
      const b = i * ring + next;
      const c = (i + 1) * ring + j;
      const d = (i + 1) * ring + next;
      indices.push(a, c, b, b, c, d);
    }
  }
  // Rounded end caps: a center vertex fanned to the first and last rings.
  const first = stations[0];
  const last = stations[rings - 1];
  const frontCenter = positions.length / 3;
  positions.push(0, first.y, first.z);
  uvs.push(0.5, 0);
  for (let j = 0; j < ring; j += 1) {
    const next = (j + 1) % ring;
    indices.push(frontCenter, j, next);
  }
  const backCenter = positions.length / 3;
  positions.push(0, last.y, last.z);
  uvs.push(0.5, 1);
  const backStart = (rings - 1) * ring;
  for (let j = 0; j < ring; j += 1) {
    const next = (j + 1) % ring;
    indices.push(backCenter, backStart + next, backStart + j);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  ensureOutwardWinding(geometry);
  return geometry;
}

/**
 * A tapering tube swept along a smooth curve: necks, heads, muzzles and
 * tails. The radii shrink from the first control point to the last, and the
 * far end closes into a rounded tip so a muzzle never reads as a cut pipe.
 */
function taperedTube(
  path: Array<[number, number, number]>,
  radii: number[],
  radialSegments = 10,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    path.map((point) => new THREE.Vector3(...point)),
    false,
    "catmullrom",
    0.5,
  );
  const segments = Math.max(12, path.length * 7);
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const radiusAt = (t: number): number => {
    const scaled = t * (radii.length - 1);
    const index = Math.min(radii.length - 2, Math.max(0, Math.floor(scaled)));
    const fraction = scaled - index;
    return radii[index] * (1 - fraction) + radii[index + 1] * fraction;
  };

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const point = curve.getPointAt(t);
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    const radius = radiusAt(t);
    for (let j = 0; j <= radialSegments; j += 1) {
      const angle = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(angle);
      const cos = -Math.cos(angle);
      const nx = cos * normal.x + sin * binormal.x;
      const ny = cos * normal.y + sin * binormal.y;
      const nz = cos * normal.z + sin * binormal.z;
      positions.push(
        point.x + radius * nx,
        point.y + radius * ny,
        point.z + radius * nz,
      );
      // UVs are required so a tube can be merged with the other primitives.
      uvs.push(j / radialSegments, t);
    }
  }

  const ring = radialSegments + 1;
  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  // Close the far end with a rounded tip.
  const endPoint = curve.getPointAt(1);
  const endTangent = curve.getTangentAt(1);
  const endRadius = Math.max(0.001, radii[radii.length - 1]);
  const apex = positions.length / 3;
  positions.push(
    endPoint.x + endTangent.x * endRadius * 1.1,
    endPoint.y + endTangent.y * endRadius * 1.1,
    endPoint.z + endTangent.z * endRadius * 1.1,
  );
  uvs.push(0.5, 1);
  const lastRing = segments * ring;
  for (let j = 0; j < radialSegments; j += 1) {
    indices.push(lastRing + j, apex, lastRing + j + 1);
  }

  // Close the near end with a flat disc (it is buried inside the parent body).
  const startPoint = curve.getPointAt(0);
  const startCap = positions.length / 3;
  positions.push(startPoint.x, startPoint.y, startPoint.z);
  uvs.push(0.5, 0);
  for (let j = 0; j < radialSegments; j += 1) {
    indices.push(j + 1, startCap, j);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  ensureOutwardWinding(geometry);
  return geometry;
}

/**
 * Flip the triangles if the shell was wound inside out. A tube built from a
 * Frenet frame can come out reversed depending on the curve, and an inside
 * out shell renders as a dark hole instead of a body.
 */
function ensureOutwardWinding(geometry: THREE.BufferGeometry): void {
  const index = geometry.getIndex();
  const position = geometry.getAttribute("position");
  if (!index) return;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();
  let volume = 0;
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(position, index.getX(i));
    b.fromBufferAttribute(position, index.getX(i + 1));
    c.fromBufferAttribute(position, index.getX(i + 2));
    cross.crossVectors(b, c);
    volume += a.dot(cross);
  }
  if (volume >= 0) return;
  for (let i = 0; i < index.count; i += 3) {
    const second = index.getX(i + 1);
    index.setX(i + 1, index.getX(i + 2));
    index.setX(i + 2, second);
  }
  index.needsUpdate = true;
  geometry.computeVertexNormals();
}

/** An ellipsoid mass (barrel, chest, croup, skull). */function mass(
  radius: number,
  scale: [number, number, number],
  position: [number, number, number],
  widthSegments = 10,
  heightSegments = 7,
): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(radius, widthSegments, heightSegments);
  geometry.scale(scale[0], scale[1], scale[2]);
  geometry.translate(position[0], position[1], position[2]);
  return geometry;
}

/** A box with an authored size and position (hooves, chests, tack). */
function slab(
  size: [number, number, number],
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
  geometry.rotateX(rotation[0]);
  geometry.rotateY(rotation[1]);
  geometry.rotateZ(rotation[2]);
  geometry.translate(position[0], position[1], position[2]);
  return geometry;
}

/** A soft cone (ears, humps, woven baskets). */
function cone(
  radius: number,
  height: number,
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
  segments = 6,
): THREE.BufferGeometry {
  const geometry = new THREE.ConeGeometry(radius, height, segments);
  geometry.rotateX(rotation[0]);
  geometry.rotateY(rotation[1]);
  geometry.rotateZ(rotation[2]);
  geometry.translate(position[0], position[1], position[2]);
  return geometry;
}

/** A truncated post with a flat top and bottom — hooves, fetlocks. */
function post(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  position: [number, number, number],
  segments = 7,
): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments);
  geometry.translate(position[0], position[1], position[2]);
  return geometry;
}

function mergeAndDispose(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) {
    // A failed merge must never take the world down: fall back to the first
    // authored part so the figure still renders.
    const fallback = parts[0] ?? new THREE.BufferGeometry();
    return fallback;
  }
  merged.computeVertexNormals();
  return merged;
}

/* ------------------------------------------------------------------ */
/* Shared rig pieces                                                    */
/* ------------------------------------------------------------------ */

interface Joint {
  group: THREE.Group;
  /** Rest rotation applied every frame before the gait writes its own. */
  rest: THREE.Euler;
}

function joint(parent: THREE.Object3D, position: [number, number, number], rest: [number, number, number] = [0, 0, 0]): Joint {
  const group = new THREE.Group();
  group.position.set(position[0], position[1], position[2]);
  group.rotation.set(rest[0], rest[1], rest[2]);
  parent.add(group);
  return { group, rest: group.rotation.clone() };
}

/* ------------------------------------------------------------------ */
/* Human                                                                */
/* ------------------------------------------------------------------ */

/** Ordinary skin tones. Nothing here encodes identity or affiliation. */
export const HUMAN_SKIN_TONES = [0x8d5a3b, 0xa9714a, 0x6f4429, 0xc08b5e, 0x7d4f30, 0x9a6242];

interface HumanRig {
  root: THREE.Group;
  body: THREE.Group;
  pelvis: Joint;
  spine: Joint;
  chest: Joint;
  neck: Joint;
  head: Joint;
  shoulders: Joint[];
  elbows: Joint[];
  hips: Joint[];
  knees: Joint[];
  /** Extra vertical travel applied to the whole body. */
  bodyLift: (value: number) => void;
}

function buildHuman(
  options: RealisticFigureOptions,
  material: FigureMaterialProvider,
): { rig: HumanRig; dispose: () => void } {
  const { coat, accent, variant } = options;
  const root = new THREE.Group();
  root.name = "figure-human";
  // The animated body lives under `body` so the gait can bob it without
  // touching the figure's placement in the world.
  const body = new THREE.Group();
  body.name = "figure-human-body";
  root.add(body);

  const skinColor = HUMAN_SKIN_TONES[Math.floor(variant * HUMAN_SKIN_TONES.length) % HUMAN_SKIN_TONES.length];
  const cloth = material(coat, { roughness: 0.93 });
  const clothDark = material(new THREE.Color(coat).multiplyScalar(0.72).getHex(), { roughness: 0.95 });
  const skin = material(skinColor, { roughness: 0.74 });
  const hair = material(accent, { roughness: 0.86 });
  const eye = material(0x241a14, { roughness: 0.5 });

  // ---- Pelvis / spine / chest -------------------------------------------
  const pelvisJoint = joint(body, [0, 0.92, 0]);
  const spineJoint = joint(pelvisJoint.group, [0, 0.12, 0]);
  const chestJoint = joint(spineJoint.group, [0, 0.2, 0]);
  const neckJoint = joint(chestJoint.group, [0, 0.16, 0]);
  const headJoint = joint(neckJoint.group, [0, 0.11, 0]);

  // Torso: ONE continuous shell from the hips to the base of the neck. The
  // profile is the human canon — wide hips, a narrower waist, a broad chest
  // and sloping shoulders — so the body reads as a body and not as a stack.
  const torsoGeometry = latheShell(
    [
      [0, -0.14],
      [0.09, -0.125],
      [0.145, -0.08],
      [0.162, -0.01],
      [0.155, 0.06],
      [0.142, 0.13],
      [0.152, 0.2],
      [0.172, 0.29],
      [0.184, 0.36],
      [0.176, 0.43],
      [0.135, 0.48],
      [0.07, 0.505],
      [0, 0.51],
    ],
    1,
    0.72,
  );
  const torsoMesh = new THREE.Mesh(torsoGeometry, cloth);
  torsoMesh.castShadow = false;
  torsoMesh.receiveShadow = true;
  pelvisJoint.group.add(torsoMesh);

  // A cloth wrap at the waist reads as a garment edge instead of a hard seam.
  const sash = new THREE.Mesh(
    mergeAndDispose([
      new THREE.TorusGeometry(0.152, 0.026, 5, 14).rotateX(Math.PI / 2),
    ]),
    material(new THREE.Color(accent).multiplyScalar(0.8).getHex(), { roughness: 0.9 }),
  );
  sash.position.y = 0.08;
  sash.scale.set(1, 1, 0.8);
  pelvisJoint.group.add(sash);

  // ---- Head and face -----------------------------------------------------
  const headParts: THREE.BufferGeometry[] = [
    // Skull: taller than wide, flatter at the back.
    mass(0.108, [0.94, 1.12, 1.02], [0, 0.055, 0], 12, 9),
    // Jaw and chin.
    mass(0.075, [0.92, 0.72, 1.0], [0, -0.015, 0.028], 9, 6),
  ];
  const skull = new THREE.Mesh(mergeAndDispose(headParts), skin);
  skull.castShadow = false;
  headJoint.group.add(skull);

  // The face is an ordinary face: brow, eyes, a nose, a mouth and ears.
  // It is deliberately low-detail and non-identifying — a person in a crowd,
  // never a portrait.
  const faceParts: THREE.BufferGeometry[] = [];
  // Brow ridge.
  faceParts.push(slab([0.115, 0.016, 0.03], [0, 0.045, 0.1]));
  // Eye sockets with dark eyes.
  for (const side of [-1, 1]) {
    faceParts.push(mass(0.021, [1, 0.78, 0.6], [side * 0.042, 0.017, 0.096], 7, 5));
  }
  // Nose: a wedge that narrows to the nostrils.
  faceParts.push(cone(0.021, 0.052, [0, -0.002, 0.107], [Math.PI * 0.52, 0, 0], 6));
  // Mouth line.
  faceParts.push(slab([0.052, 0.009, 0.012], [0, -0.047, 0.095]));
  // Ears.
  for (const side of [-1, 1]) {
    faceParts.push(mass(0.024, [0.4, 1.0, 0.75], [side * 0.099, 0.012, -0.004], 6, 5));
  }
  const face = new THREE.Mesh(
    mergeAndDispose(faceParts),
    material(skinColor, { roughness: 0.72 }),
  );
  face.userData.ordinaryAnonymousFace = true;
  headJoint.group.add(face);

  const eyes = new THREE.Mesh(
    mergeAndDispose([
      mass(0.0105, [1.25, 0.85, 0.5], [-0.042, 0.017, 0.103], 6, 4),
      mass(0.0105, [1.25, 0.85, 0.5], [0.042, 0.017, 0.103], 6, 4),
    ]),
    eye,
  );
  headJoint.group.add(eyes);

  // Hair: a cap that sits on the crown and falls to the nape, leaving the
  // face clear. A hair shell that swallows the face is the fastest way to
  // make an ordinary person look like a mannequin.
  const hairMesh = new THREE.Mesh(
    mergeAndDispose([
      mass(0.113, [0.96, 0.86, 0.9], [0, 0.075, -0.03], 11, 8),
      mass(0.075, [0.92, 0.9, 0.66], [0, 0.008, -0.078], 8, 6),
    ]),
    hair,
  );
  headJoint.group.add(hairMesh);

  // Neck.
  const neck = new THREE.Mesh(
    mergeAndDispose([taperedSpan(0.052, 0.064, [0, -0.03, 0], [0, 0.1, 0], 8)]),
    skin,
  );
  neckJoint.group.add(neck);

  // ---- Arms ---------------------------------------------------------------
  const shoulders: Joint[] = [];
  const elbows: Joint[] = [];
  for (const side of [-1, 1]) {
    const shoulder = joint(chestJoint.group, [side * 0.172, 0.16, 0]);
    const upper = new THREE.Mesh(
      mergeAndDispose([
        taperedSpan(0.048, 0.039, [0, 0.02, 0], [0, -0.28, 0], 7),
        // Deltoid: fills the socket so the arm grows out of the shoulder
        // instead of hanging beside it.
        mass(0.055, [1, 1.15, 0.9], [0, 0.005, 0], 7, 5),
      ]),
      cloth,
    );
    shoulder.group.add(upper);
    const elbow = joint(shoulder.group, [0, -0.28, 0]);
    const fore = new THREE.Mesh(
      mergeAndDispose([
        taperedSpan(0.037, 0.029, [0, 0, 0], [0, -0.25, 0], 7),
        // Hand.
        mass(0.036, [0.72, 1.15, 0.55], [0, -0.285, 0.005], 7, 5),
      ]),
      cloth,
    );
    elbow.group.add(fore);
    shoulders.push(shoulder);
    elbows.push(elbow);
  }

  // ---- Legs ---------------------------------------------------------------
  const hips: Joint[] = [];
  const knees: Joint[] = [];
  for (const side of [-1, 1]) {
    const hip = joint(pelvisJoint.group, [side * 0.085, -0.06, 0]);
    const thigh = new THREE.Mesh(
      mergeAndDispose([taperedSpan(0.078, 0.055, [0, 0.04, 0], [0, -0.42, 0], 8)]),
      clothDark,
    );
    hip.group.add(thigh);
    const knee = joint(hip.group, [0, -0.42, 0]);
    const shin = new THREE.Mesh(
      mergeAndDispose([
        taperedSpan(0.052, 0.032, [0, 0.02, 0], [0, -0.38, 0], 7),
        // Calf, so the lower leg has a muscle belly instead of a taper.
        mass(0.052, [1, 1.5, 1], [0, -0.1, -0.012], 7, 5),
        // Foot: a low wedge that sits flat on the ground.
        slab([0.075, 0.045, 0.17], [0, -0.405, 0.035]),
      ]),
      material(accent, { roughness: 0.9 }),
    );
    knee.group.add(shin);
    hips.push(hip);
    knees.push(knee);
  }

  const rig: HumanRig = {
    root,
    body,
    pelvis: pelvisJoint,
    spine: spineJoint,
    chest: chestJoint,
    neck: neckJoint,
    head: headJoint,
    shoulders,
    elbows,
    hips,
    knees,
    bodyLift: (value) => {
      body.position.y = value;
    },
  };
  return { rig, dispose: () => undefined };
}

/* ------------------------------------------------------------------ */
/* Camel (dromedary)                                                    */
/* ------------------------------------------------------------------ */

interface QuadrupedRig {
  root: THREE.Group;
  body: THREE.Group;
  torso: Joint;
  neck: Joint;
  head: Joint;
  tail: Joint;
  ears: Joint[];
  legs: Array<{ hip: Joint; knee: Joint; fetlock: Joint }>;
  bodyLift: (value: number) => void;
}

function buildCamel(
  options: RealisticFigureOptions,
  material: FigureMaterialProvider,
): { rig: QuadrupedRig } {
  const { coat, accent } = options;
  const root = new THREE.Group();
  root.name = "figure-camel";
  const body = new THREE.Group();
  body.name = "figure-camel-body";
  root.add(body);

  const coatMaterial = material(coat, { roughness: 0.95 });
  const coatDark = material(new THREE.Color(coat).multiplyScalar(0.76).getHex(), { roughness: 0.96 });
  const skin = material(new THREE.Color(accent).multiplyScalar(0.8).getHex(), { roughness: 0.88 });
  const dark = material(new THREE.Color(coat).multiplyScalar(0.38).getHex(), { roughness: 0.95 });

  const torsoJoint = joint(body, [0, 1.46, 0]);

  // ---- Barrel ------------------------------------------------------------
  // A dromedary is not a barrel on legs: the chest is deep and narrow, the
  // flank is tucked, and the top line runs almost level into the hump.
  const barrel = loftBody([
    { z: -0.9, y: 0.02, rx: 0.02, ry: 0.02 },
    { z: -0.84, y: 0.02, rx: 0.1, ry: 0.12 },
    { z: -0.72, y: 0.03, rx: 0.17, ry: 0.2 },
    { z: -0.5, y: 0.01, rx: 0.215, ry: 0.24 },
    { z: -0.2, y: -0.02, rx: 0.235, ry: 0.255 },
    { z: 0.1, y: -0.03, rx: 0.235, ry: 0.255 },
    { z: 0.38, y: 0.0, rx: 0.21, ry: 0.235 },
    { z: 0.56, y: 0.04, rx: 0.175, ry: 0.205 },
    { z: 0.7, y: 0.09, rx: 0.11, ry: 0.14 },
    { z: 0.78, y: 0.12, rx: 0.02, ry: 0.02 },
  ]);
  const bodyMesh = new THREE.Mesh(barrel, coatMaterial);
  bodyMesh.receiveShadow = true;
  torsoJoint.group.add(bodyMesh);

  // The hump: one rounded mound whose base is buried in the back. A cone or a
  // ball sitting on the spine is the fastest way to lose the camel.
  const hump = new THREE.Mesh(
    mergeAndDispose([
      (() => {
        // The mound is a full ellipsoid sunk deep into the barrel, so only
        // its crown emerges and the silhouette grows out of the spine. The
        // old half-sphere left a hard cut edge along its middle and read as
        // an egg balanced on the animal's back.
        const geometry = new THREE.SphereGeometry(0.3, 14, 9);
        geometry.scale(0.6, 0.87, 0.95);
        geometry.translate(0, 0.19, -0.2);
        return geometry;
      })(),
    ]),
    coatMaterial,
  );
  torsoJoint.group.add(hump);

  // Shoulder: fills the notch between the chest and the neck base so the neck
  // grows out of the body instead of being planted on top of it.
  const chest = new THREE.Mesh(
    mergeAndDispose([mass(0.17, [1.05, 0.9, 1.0], [0, 0.04, 0.52], 10, 7)]),
    coatMaterial,
  );
  torsoJoint.group.add(chest);

  // A darker underside gives the barrel weight without a second silhouette.
  const belly = new THREE.Mesh(
    mergeAndDispose([mass(0.19, [0.92, 0.3, 1.35], [0, -0.16, 0.02], 10, 6)]),
    coatDark,
  );
  torsoJoint.group.add(belly);

  // ---- Neck and head -----------------------------------------------------
  // The camel's neck is the signature: long, thin, carried forward in a soft
  // S so the head rides high above the hump.
  const neckJoint = joint(torsoJoint.group, [0, 0.1, 0.55], [0, 0, 0]);
  const neckMesh = new THREE.Mesh(
    taperedTube(
      [
        [0, 0, 0],
        [0, 0.14, 0.13],
        [0, 0.34, 0.22],
        [0, 0.55, 0.26],
        [0, 0.74, 0.24],
        [0, 0.88, 0.19],
      ],
      [0.16, 0.135, 0.11, 0.095, 0.085, 0.078],
      10,
    ),
    coatMaterial,
  );
  neckJoint.group.add(neckMesh);

  const headJoint = joint(neckJoint.group, [0, 0.88, 0.19], [0.22, 0, 0]);
  const headMesh = new THREE.Mesh(
    mergeAndDispose([
      // A small skull, a narrow face and the heavy upper lip of a camel.
      mass(0.092, [0.86, 1.02, 1.2], [0, 0.02, 0.02], 10, 7),
      taperedTube(
        [
          [0, 0.0, 0.05],
          [0, -0.03, 0.16],
          [0, -0.06, 0.27],
          [0, -0.075, 0.35],
        ],
        [0.075, 0.064, 0.054, 0.05],
        9,
      ),
      mass(0.055, [0.8, 0.55, 1.35], [0, -0.075, 0.13], 8, 5),
    ]),
    coatMaterial,
  );
  headJoint.group.add(headMesh);

  const faceMesh = new THREE.Mesh(
    mergeAndDispose([
      mass(0.015, [1, 0.85, 0.6], [-0.062, 0.035, 0.075], 6, 4),
      mass(0.015, [1, 0.85, 0.6], [0.062, 0.035, 0.075], 6, 4),
      mass(0.013, [0.8, 1.1, 0.6], [-0.032, -0.06, 0.33], 6, 4),
      mass(0.013, [0.8, 1.1, 0.6], [0.032, -0.06, 0.33], 6, 4),
    ]),
    dark,
  );
  headJoint.group.add(faceMesh);

  const ears: Joint[] = [];
  for (const side of [-1, 1]) {
    const ear = joint(headJoint.group, [side * 0.058, 0.075, -0.02]);
    const earMesh = new THREE.Mesh(
      mergeAndDispose([cone(0.02, 0.065, [0, 0.03, 0], [0.1, 0, side * 0.3], 5)]),
      skin,
    );
    ear.group.add(earMesh);
    ears.push(ear);
  }

  // ---- Tail ---------------------------------------------------------------
  const tailJoint = joint(torsoJoint.group, [0, 0.14, -0.84], [0.5, 0, 0]);
  const tailMesh = new THREE.Mesh(
    taperedTube(
      [
        [0, 0, 0],
        [0, -0.16, -0.03],
        [0, -0.32, -0.05],
      ],
      // A camel's tail is a real switch, not a wire: it starts thick at the
      // dock and thins to the tuft.
      [0.038, 0.026, 0.016],
      6,
    ),
    coatDark,
  );
  tailJoint.group.add(tailMesh);
  const tailTuft = new THREE.Mesh(
    mergeAndDispose([mass(0.042, [0.75, 1.5, 0.75], [0, -0.33, -0.06], 7, 5)]),
    dark,
  );
  tailJoint.group.add(tailTuft);

  // ---- Legs ---------------------------------------------------------------
  // A camel's legs are long and dry: a wide thigh that blends into the flank,
  // a knobbly knee, a straight cannon and a broad two-toed pad.
  const legs: QuadrupedRig["legs"] = [];
  const legAnchors: Array<{ x: number; z: number; front: boolean }> = [
    { x: -0.19, z: 0.46, front: true },
    { x: 0.19, z: 0.46, front: true },
    { x: -0.2, z: -0.58, front: false },
    { x: 0.2, z: -0.58, front: false },
  ];
  for (const anchor of legAnchors) {
    const hip = joint(torsoJoint.group, [anchor.x, -0.06, anchor.z]);
    const upperLength = 0.68;
    const lowerLength = 0.64;
    const upper = new THREE.Mesh(
      mergeAndDispose([
        taperedSpan(0.105, 0.06, [0, 0.1, 0], [0, -upperLength, 0], 8),
      ]),
      coatMaterial,
    );
    hip.group.add(upper);
    const knee = joint(hip.group, [0, -upperLength, 0]);
    const lower = new THREE.Mesh(
      mergeAndDispose([
        taperedSpan(0.055, 0.038, [0, 0.02, 0], [0, -lowerLength, 0], 7),
        mass(0.052, [1, 0.8, 1], [0, 0.01, 0], 7, 5),
      ]),
      coatDark,
    );
    knee.group.add(lower);
    const fetlock = joint(knee.group, [0, -lowerLength, 0]);
    const foot = new THREE.Mesh(
      mergeAndDispose([
        mass(0.075, [1.0, 0.42, 1.3], [0, -0.02, 0.035], 8, 5),
      ]),
      skin,
    );
    fetlock.group.add(foot);
    legs.push({ hip, knee, fetlock });
  }

  const rig: QuadrupedRig = {
    root,
    body,
    torso: torsoJoint,
    neck: neckJoint,
    head: headJoint,
    tail: tailJoint,
    ears,
    legs,
    bodyLift: (value) => {
      body.position.y = value;
    },
  };
  return { rig };
}

/* ------------------------------------------------------------------ */
/* Horse                                                                */
/* ------------------------------------------------------------------ */

function buildHorse(
  options: RealisticFigureOptions,
  material: FigureMaterialProvider,
): { rig: QuadrupedRig } {
  const { coat, accent } = options;
  const root = new THREE.Group();
  root.name = "figure-horse";
  const body = new THREE.Group();
  body.name = "figure-horse-body";
  root.add(body);

  // A horse's coat has a soft directional sheen, unlike dry camel hair. Keep
  // it non-metallic: the highlight comes from roughness, not a plastic shell.
  const coatMaterial = material(coat, { roughness: 0.58, metalness: 0 });
  const coatDark = material(new THREE.Color(coat).multiplyScalar(0.72).getHex(), { roughness: 0.7, metalness: 0 });
  const mane = material(accent, { roughness: 0.82, metalness: 0 });
  const skin = material(new THREE.Color(coat).multiplyScalar(0.55).getHex(), { roughness: 0.85 });
  const dark = material(new THREE.Color(coat).multiplyScalar(0.3).getHex(), { roughness: 0.9 });

  const torsoJoint = joint(body, [0, 1.16, 0]);

  // ---- Barrel ------------------------------------------------------------
  // The horse's outline: a short back that dips behind the withers, a deep
  // barrel, a rounded croup and a chest that narrows between the forelegs.
  const barrel = loftBody([
    { z: -0.8, y: 0.04, rx: 0.02, ry: 0.02 },
    { z: -0.74, y: 0.04, rx: 0.12, ry: 0.14 },
    { z: -0.62, y: 0.03, rx: 0.19, ry: 0.22 },
    { z: -0.42, y: 0.0, rx: 0.225, ry: 0.26 },
    { z: -0.15, y: -0.02, rx: 0.235, ry: 0.27 },
    { z: 0.12, y: -0.02, rx: 0.23, ry: 0.27 },
    { z: 0.38, y: 0.01, rx: 0.215, ry: 0.25 },
    { z: 0.56, y: 0.05, rx: 0.18, ry: 0.22 },
    { z: 0.68, y: 0.1, rx: 0.12, ry: 0.16 },
    { z: 0.75, y: 0.13, rx: 0.02, ry: 0.02 },
  ], 20);
  const bodyMesh = new THREE.Mesh(barrel, coatMaterial);
  bodyMesh.receiveShadow = true;
  torsoJoint.group.add(bodyMesh);

  // Withers: a low ridge at the base of the neck, not a ball on the back.
  const withers = new THREE.Mesh(
    mergeAndDispose([mass(0.12, [0.5, 0.55, 1.5], [0, 0.24, 0.3], 9, 6)]),
    coatMaterial,
  );
  torsoJoint.group.add(withers);

  // ---- Neck and head -----------------------------------------------------
  // The neck is a long, arched tube carried at about forty-five degrees, with
  // the poll high above the withers and the face angled down.
  const neckJoint = joint(torsoJoint.group, [0, 0.14, 0.5], [0.62, 0, 0]);
  const neckMesh = new THREE.Mesh(
    taperedTube(
      [
        [0, 0, 0],
        [0, 0.2, 0.1],
        [0, 0.42, 0.16],
        [0, 0.62, 0.18],
        [0, 0.76, 0.17],
      ],
      [0.2, 0.175, 0.15, 0.135, 0.125],
      10,
    ),
    coatMaterial,
  );
  neckJoint.group.add(neckMesh);

  // The mane lies along the crest, on the back edge of the neck.
  const maneMesh = new THREE.Mesh(
    taperedTube(
      [
        [0, 0.02, -0.15],
        [0, 0.24, -0.02],
        [0, 0.48, 0.05],
        [0, 0.7, 0.08],
      ],
      [0.03, 0.045, 0.045, 0.035],
      7,
    ),
    mane,
  );
  neckJoint.group.add(maneMesh);

  const headJoint = joint(neckJoint.group, [0, 0.76, 0.17], [0.28, 0, 0]);
  const headMesh = new THREE.Mesh(
    mergeAndDispose([
      // The skull, then the long wedge of the face down to the muzzle.
      mass(0.11, [0.82, 1.05, 1.25], [0, 0.01, 0.03], 10, 7),
      taperedTube(
        [
          [0, -0.01, 0.05],
          [0, -0.04, 0.16],
          [0, -0.08, 0.27],
          [0, -0.11, 0.36],
        ],
        [0.085, 0.078, 0.068, 0.058],
        9,
      ),
      // The cheek and jowl, heavier than the muzzle.
      mass(0.075, [0.78, 0.6, 1.2], [0, -0.08, 0.15], 8, 5),
    ]),
    coatMaterial,
  );
  headJoint.group.add(headMesh);

  const faceMesh = new THREE.Mesh(
    mergeAndDispose([
      mass(0.014, [1, 0.85, 0.6], [-0.065, 0.03, 0.08], 6, 4),
      mass(0.014, [1, 0.85, 0.6], [0.065, 0.03, 0.08], 6, 4),
      mass(0.013, [0.8, 1.1, 0.6], [-0.03, -0.09, 0.38], 6, 4),
      mass(0.013, [0.8, 1.1, 0.6], [0.03, -0.09, 0.38], 6, 4),
    ]),
    dark,
  );
  headJoint.group.add(faceMesh);

  const ears: Joint[] = [];
  for (const side of [-1, 1]) {
    const ear = joint(headJoint.group, [side * 0.055, 0.09, -0.01]);
    const earMesh = new THREE.Mesh(
      mergeAndDispose([cone(0.022, 0.08, [0, 0.04, 0], [0.12, 0, side * 0.22], 5)]),
      mane,
    );
    ear.group.add(earMesh);
    ears.push(ear);
  }

  // ---- Tail ---------------------------------------------------------------
  const tailJoint = joint(torsoJoint.group, [0, 0.16, -0.8], [0.35, 0, 0]);
  const tailMesh = new THREE.Mesh(
    taperedTube(
      [
        [0, 0, 0],
        [0, -0.2, -0.05],
        [0, -0.5, -0.11],
        [0, -0.8, -0.03],
      ],
      [0.042, 0.052, 0.046, 0.014],
      9,
    ),
    mane,
  );
  tailJoint.group.add(tailMesh);
  const tailTuft = new THREE.Mesh(
    mergeAndDispose([mass(0.052, [0.72, 2.1, 0.72], [0, -0.72, -0.06], 8, 6)]),
    dark,
  );
  tailJoint.group.add(tailTuft);

  // ---- Legs ---------------------------------------------------------------
  // A horse's foreleg is nearly straight; the hind leg has a pronounced hock.
  // Each leg keeps three pivots so the knee and fetlock fold in the walk.
  const legs: QuadrupedRig["legs"] = [];
  const legAnchors: Array<{ x: number; z: number; front: boolean }> = [
    { x: -0.17, z: 0.5, front: true },
    { x: 0.17, z: 0.5, front: true },
    { x: -0.18, z: -0.55, front: false },
    { x: 0.18, z: -0.55, front: false },
  ];
  for (const anchor of legAnchors) {
    const hip = joint(torsoJoint.group, [anchor.x, -0.04, anchor.z]);
    const upperLength = 0.54;
    const lowerLength = 0.5;
    const upper = new THREE.Mesh(
      mergeAndDispose([
        taperedSpan(0.09, 0.05, [0, 0.1, 0], [0, -upperLength, 0], 8),
      ]),
      coatMaterial,
    );
    hip.group.add(upper);
    const knee = joint(hip.group, [0, -upperLength, 0]);
    const lower = new THREE.Mesh(
      mergeAndDispose([
        taperedSpan(0.048, 0.03, [0, 0.02, 0], [0, -lowerLength, 0], 7),
        mass(0.045, [1, 0.85, 1], [0, 0.01, 0], 7, 5),
      ]),
      coatDark,
    );
    knee.group.add(lower);
    const fetlock = joint(knee.group, [0, -lowerLength, 0]);
    const hoof = new THREE.Mesh(
      mergeAndDispose([
        post(0.043, 0.062, 0.105, [0, -0.052, 0.012], 9),
        mass(0.063, [0.9, 0.34, 1.25], [0, -0.105, 0.026], 9, 5),
      ]),
      skin,
    );
    fetlock.group.add(hoof);
    legs.push({ hip, knee, fetlock });
  }

  const rig: QuadrupedRig = {
    root,
    body,
    torso: torsoJoint,
    neck: neckJoint,
    head: headJoint,
    tail: tailJoint,
    ears,
    legs,
    bodyLift: (value) => {
      body.position.y = value;
    },
  };
  return { rig };
}

/* ------------------------------------------------------------------ */
/* Gait                                                                  */
/* ------------------------------------------------------------------ */

const TAU = Math.PI * 2;

/**
 * Human walk: contralateral arm swing, a knee that flexes only on the
 * back-swing, a small vertical bob at twice the step rate, and a pelvis that
 * rolls. The head counter-rotates to stay level, which is what stops a
 * walk cycle from reading as a puppet.
 */
function animateHuman(rig: HumanRig, phase: number, speed: number, state: RealisticFigureState): void {
  const carry = state === "carry_walk";
  const walk = state === "walk" || state === "march" || carry;
  const march = state === "march";
  const stride = walk ? (carry ? 0.48 : 0.62) : 0;
  const armSwing = walk && !carry ? (march ? 0.52 : 0.42) : 0;

  for (let i = 0; i < 2; i += 1) {
    const side = i === 0 ? 0 : Math.PI;
    const legPhase = phase + side;
    const hip = rig.hips[i];
    const knee = rig.knees[i];
    const swing = Math.sin(legPhase) * stride * speed;
    hip.group.rotation.x = hip.rest.x + swing;
    // The knee bends when the leg is behind and lifting.
    const flex = Math.max(0, -Math.sin(legPhase - 0.7)) * (walk ? 1.0 : 0);
    knee.group.rotation.x = knee.rest.x + flex * 0.9;

    const arm = rig.shoulders[i];
    const elbow = rig.elbows[i];
    const armSwingValue = -Math.sin(legPhase) * armSwing * speed;
    arm.group.rotation.x = arm.rest.x + armSwingValue;
    arm.group.rotation.z = arm.rest.z + (i === 0 ? 1 : -1) * 0.06;
    // Elbows stay slightly bent and close a little at speed.
    elbow.group.rotation.x = elbow.rest.x - (0.12 + speed * 0.16);
  }

  // Pelvis: rolls with the step and shifts side to side.
  rig.pelvis.group.rotation.z = rig.pelvis.rest.z + Math.sin(phase) * 0.05 * speed;
  rig.pelvis.group.rotation.y = rig.pelvis.rest.y + Math.sin(phase) * 0.07 * speed;
  // Spine counter-rotates against the pelvis.
  rig.spine.group.rotation.y = rig.spine.rest.y - Math.sin(phase) * 0.06 * speed;
  rig.chest.group.rotation.x = rig.chest.rest.x + (walk ? 0.05 : 0) * speed;

  // Vertical bob: two steps per bounce, and it never sinks into the ground.
  const bob = walk ? Math.abs(Math.sin(phase)) * 0.022 * speed : Math.sin(phase * 0.6) * 0.004;
  rig.bodyLift(bob);

  // The head stays level and adds a small counter-bob.
  rig.head.group.rotation.x = rig.head.rest.x - bob * 1.6 - (walk ? 0.03 : 0) * speed;
  rig.head.group.rotation.y = rig.head.rest.y + Math.sin(phase * 0.31) * 0.05;

  if (state === "gesture") {
    rig.shoulders[0].group.rotation.x = -1.1 + Math.sin(phase * 0.7) * 0.18;
    rig.shoulders[0].group.rotation.z = 0.45;
    rig.elbows[0].group.rotation.x = -0.9;
  }
  if (state === "work") {
    rig.shoulders[0].group.rotation.x = -0.95 + Math.sin(phase * 1.3) * 0.42;
    rig.shoulders[1].group.rotation.x = -0.8 + Math.sin(phase * 1.3 + Math.PI) * 0.3;
  }
  if (state === "rest") {
    rig.hips[0].group.rotation.x = rig.hips[0].rest.x - 0.18;
    rig.hips[1].group.rotation.x = rig.hips[1].rest.x - 0.18;
    rig.hips[0].group.rotation.z = rig.hips[0].rest.z + 0.1;
    rig.hips[1].group.rotation.z = rig.hips[1].rest.z - 0.1;
  }
  if (carry) {
    // Both arms hold a load in front while the legs keep walking.
    for (let i = 0; i < 2; i += 1) {
      rig.shoulders[i].group.rotation.x = -0.62 + Math.sin(phase * 2 + i) * 0.04;
      rig.shoulders[i].group.rotation.z = (i === 0 ? 1 : -1) * 0.16;
      rig.elbows[i].group.rotation.x = -1.05;
    }
  }
  if (state === "sit_read") {
    // Seated on a low bench: hips flexed, knees bent, hands forward on a board.
    for (let i = 0; i < 2; i += 1) {
      rig.hips[i].group.rotation.x = rig.hips[i].rest.x - 1.32;
      rig.knees[i].group.rotation.x = rig.knees[i].rest.x + 1.28;
      rig.shoulders[i].group.rotation.x = -0.72 + Math.sin(phase * 0.8 + i * 1.7) * 0.05;
      rig.elbows[i].group.rotation.x = -0.95;
    }
    rig.chest.group.rotation.x = rig.chest.rest.x + 0.16;
  }
  if (state === "work_garden") {
    rig.chest.group.rotation.x = rig.chest.rest.x + 0.26;
    rig.shoulders[0].group.rotation.x = -0.78 + Math.sin(phase * 1.1) * 0.34;
    rig.shoulders[1].group.rotation.x = -0.62 + Math.sin(phase * 1.1 + Math.PI) * 0.26;
    rig.elbows[0].group.rotation.x = -0.7;
    rig.elbows[1].group.rotation.x = -0.6;
  }
  if (state === "tend_animal") {
    rig.chest.group.rotation.x = rig.chest.rest.x + 0.18;
    rig.shoulders[0].group.rotation.x = -0.55 + Math.sin(phase * 0.9) * 0.12;
    rig.shoulders[1].group.rotation.x = -0.3 + Math.sin(phase * 0.9 + 1.2) * 0.08;
    rig.elbows[0].group.rotation.x = -0.55;
  }
  if (state === "draw_water") {
    rig.chest.group.rotation.x = rig.chest.rest.x + 0.22;
    rig.shoulders[0].group.rotation.x = -0.62 + Math.sin(phase * 1.4) * 0.24;
    rig.shoulders[1].group.rotation.x = -0.62 + Math.sin(phase * 1.4 + 0.5) * 0.24;
    rig.elbows[0].group.rotation.x = -0.8;
    rig.elbows[1].group.rotation.x = -0.8;
  }
}

/**
 * Camel pace: the legs on ONE side move together, which is the walk every
 * camel actually uses. The body rises and falls with the pace, the neck
 * lifts as the body rises, and the tail swings with the rhythm.
 */
function animateCamel(rig: QuadrupedRig, phase: number, speed: number, state: RealisticFigureState): void {
  const walk = state === "walk" || state === "march";
  const stride = walk ? 0.44 : 0;

  for (let i = 0; i < rig.legs.length; i += 1) {
    // Same side together: left pair share a phase, right pair is offset.
    const sidePhase = i % 2 === 0 ? phase : phase + Math.PI;
    const leg = rig.legs[i];
    const swing = Math.sin(sidePhase) * stride * speed;
    leg.hip.group.rotation.x = leg.hip.rest.x + swing;
    const flex = Math.max(0, -Math.sin(sidePhase - 0.6)) * (walk ? 0.85 : 0);
    leg.knee.group.rotation.x = leg.knee.rest.x + flex;
    leg.fetlock.group.rotation.x = leg.fetlock.rest.x - flex * 0.6;
  }

  // The pace rocks the body: up on the drive, down between.
  const rock = walk ? Math.sin(phase * 2) * 0.035 * speed : Math.sin(phase * 0.5) * 0.006;
  rig.bodyLift(Math.max(0, rock));
  rig.torso.group.rotation.x = rig.torso.rest.x + (walk ? Math.sin(phase * 2) * 0.02 * speed : 0);
  rig.torso.group.rotation.z = rig.torso.rest.z + Math.sin(phase) * 0.025 * speed;

  // The neck counter-moves: it lifts as the body drops.
  rig.neck.group.rotation.x = rig.neck.rest.x - rock * 1.4 + (walk ? Math.sin(phase * 2 + 0.8) * 0.05 * speed : 0);
  rig.head.group.rotation.x = rig.head.rest.x - rig.neck.group.rotation.x * 0.4;
  rig.head.group.rotation.y = rig.head.rest.y + Math.sin(phase * 0.23) * 0.07;

  // Ears flick; the tail swings with the pace.
  for (let i = 0; i < rig.ears.length; i += 1) {
    rig.ears[i].group.rotation.z = rig.ears[i].rest.z + Math.sin(phase * 0.9 + i) * 0.12;
  }
  rig.tail.group.rotation.x = rig.tail.rest.x + Math.sin(phase * 2 + 1) * 0.16 * (walk ? speed : 0.2);
  rig.tail.group.rotation.z = rig.tail.rest.z + Math.sin(phase * 1.3) * 0.1;

  if (state === "rest") {
    for (const leg of rig.legs) {
      leg.hip.group.rotation.x = leg.hip.rest.x - 0.9;
      leg.knee.group.rotation.x = leg.knee.rest.x + 1.5;
    }
    rig.neck.group.rotation.x = rig.neck.rest.x + 0.5;
  }
}

/**
 * Horse walk: a four-beat lateral sequence (left fore, right hind, left
 * hind, right fore), with the head nodding as each fore foot lands and the
 * tail swishing lazily.
 */
function animateHorse(rig: QuadrupedRig, phase: number, speed: number, state: RealisticFigureState): void {
  const walk = state === "walk" || state === "march";
  const stride = walk ? 0.5 : 0;
  // Leg order: 0 left fore, 1 right fore, 2 left hind, 3 right hind.
  const beats = [0, 0.5, 0.25, 0.75];

  for (let i = 0; i < rig.legs.length; i += 1) {
    const legPhase = phase + beats[i] * TAU;
    const leg = rig.legs[i];
    const swing = Math.sin(legPhase) * stride * speed;
    leg.hip.group.rotation.x = leg.hip.rest.x + swing;
    const flex = Math.max(0, -Math.sin(legPhase - 0.7)) * (walk ? 0.95 : 0);
    leg.knee.group.rotation.x = leg.knee.rest.x + flex;
    leg.fetlock.group.rotation.x = leg.fetlock.rest.x - flex * 0.5;
  }

  // The head nods with the fore feet, and the neck extends on the down beat.
  const nod = walk ? Math.sin(phase) * 0.07 * speed : Math.sin(phase * 0.4) * 0.02;
  rig.neck.group.rotation.x = rig.neck.rest.x + nod * 0.6;
  rig.head.group.rotation.x = rig.head.rest.x + nod;
  rig.head.group.rotation.y = rig.head.rest.y + Math.sin(phase * 0.19) * 0.06;

  const bob = walk ? Math.abs(Math.sin(phase * 2)) * 0.018 * speed : 0;
  rig.bodyLift(bob);
  rig.torso.group.rotation.z = rig.torso.rest.z + Math.sin(phase) * 0.016 * speed;

  for (let i = 0; i < rig.ears.length; i += 1) {
    rig.ears[i].group.rotation.x = rig.ears[i].rest.x + Math.sin(phase * 0.7 + i * 1.4) * 0.08;
  }
  rig.tail.group.rotation.x = rig.tail.rest.x + Math.sin(phase * 1.1) * 0.12;
  rig.tail.group.rotation.z = rig.tail.rest.z + Math.sin(phase * 0.8) * 0.14;

  if (state === "rest") {
    // Horses ordinarily doze standing: shift weight, relax one hind leg and
    // lower the neck. Folding all four legs like a resting camel breaks both
    // the silhouette and the animal's actual anatomy.
    rig.legs[2].hip.group.rotation.x = rig.legs[2].hip.rest.x - 0.12;
    rig.legs[2].knee.group.rotation.x = rig.legs[2].knee.rest.x + 0.28;
    rig.legs[2].fetlock.group.rotation.x = rig.legs[2].fetlock.rest.x - 0.18;
    rig.neck.group.rotation.x = rig.neck.rest.x + 0.18;
  }
}

/* ------------------------------------------------------------------ */
/* Public factory                                                       */
/* ------------------------------------------------------------------ */

/**
 * Build one realistic figure. The returned group is ready to be added to a
 * scene; `animate` drives the rig from the crowd manager's phase.
 */
export function createRealisticFigure(
  options: RealisticFigureOptions,
  material: FigureMaterialProvider,
): RealisticFigure {
  if (options.kind === "human") {
    const { rig } = buildHuman(options, material);
    return {
      group: rig.root,
      attach: rig.body,
      animate: (phase, speed, state) => animateHuman(rig, phase, speed, state),
    };
  }
  if (options.kind === "camel") {
    const { rig } = buildCamel(options, material);
    return {
      group: rig.root,
      attach: rig.body,
      animate: (phase, speed, state) => animateCamel(rig, phase, speed, state),
    };
  }
  const { rig } = buildHorse(options, material);
  return {
    group: rig.root,
    attach: rig.body,
    animate: (phase, speed, state) => animateHorse(rig, phase, speed, state),
  };
}
