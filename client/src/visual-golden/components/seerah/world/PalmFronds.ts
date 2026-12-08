/**
 * PalmFronds — real date-palm fronds, built as geometry.
 *
 * The living world had three separate palm builders (terrain scatter, the
 * authored grove landmark, and the animated life palms) and all three drew
 * the frond as a single wide plane. A plane that wide reads as a banana
 * leaf or an agave, never as a palm, and an alpha-cut feather dissolved
 * into wires at the 10–40 m the player actually stands in.
 *
 * So the frond is built the way the real thing is: a central rachis (the
 * spine) carrying two ranks of strap-shaped leaflets that sweep backwards
 * and hang. Every leaflet is a shallow V-fold, which is what keeps it
 * visible from below, from the side and from above without an alpha mask.
 *
 * The module is the single source of truth for that shape — terrain, grove
 * and life palms all call it, so the three can never drift apart again.
 */

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Deterministic pseudo-random generator (mulberry32), matching the rest
 *  of the world modules so the same seed always grows the same grove. */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The golden angle: successive fronds never line up into a symmetrical fan. */
const GOLDEN_ANGLE = 2.399963229728653;

export interface PalmFrondShape {
  /** Length of the rachis from crown to tip, in metres. */
  length: number;
  /** How many leaflet pairs sit along the rachis. */
  leafletPairs: number;
  /** Longest leaflet, measured out from the rachis, in metres. */
  leafletLength: number;
  /** Half-width of a leaflet strap, in metres. */
  leafletWidth: number;
  /** How far the rachis lifts out of the crown, in metres. */
  rise: number;
  /** How far the rachis falls at the tip, in metres. */
  fall: number;
  /** Angle between a leaflet and the rachis, in radians (0 = straight out). */
  sweep: number;
  /** How far the leaflets hang below the rachis, in radians. */
  droop: number;
  /** How far the two ranks lift above the frond plane at the crown, in radians. */
  rankLift?: number;
  /** How deeply each blade is keeled across its width, as a fraction of width. */
  fold?: number;
}

/**
 * A date-palm frond: about 3 m long, a little over a metre across, leaving
 * the crown as a spear and arching over until the tip hangs down.
 */
export const DEFAULT_PALM_FROND: PalmFrondShape = {
  length: 3.2,
  leafletPairs: 34,
  leafletLength: 0.58,
  leafletWidth: 0.052,
  rise: 0.62,
  fall: 1.55,
  sweep: 0.62,
  droop: 0.5,
  rankLift: 0.5,
  fold: 1.1,
};

/**
 * A cheaper frond for the terrain scatter, where the same crown is drawn
 * two hundred times. It keeps the pinnate silhouette — that is what the eye
 * reads as "palm" — at roughly half the triangle cost of the full shape.
 */
export const LOW_DETAIL_PALM_FROND: PalmFrondShape = {
  ...DEFAULT_PALM_FROND,
  // The terrain scatter draws this crown up to a hundred times in one
  // instanced mesh. Keep the pinnate silhouette, not the full detail.
  leafletPairs: 13,
  leafletLength: 0.56,
  leafletWidth: 0.068,
  rise: 0.56,
  fall: 1.45,
};

/**
 * Vertex-colour modulation for the crown. These multiply the material's
 * base green, so the palette stays owned by each call site while the frond
 * itself gains depth: a dark olive spine, shaded roots and sunlit tips.
 */
const SPINE_COLOR = new THREE.Color(0.74, 0.78, 0.5);
const LEAFLET_ROOT_COLOR = new THREE.Color(0.82, 0.93, 0.78);
const LEAFLET_TIP_COLOR = new THREE.Color(1.08, 1.04, 0.84);

/** Triangle soup with flat per-face normals — a folded leaflet is faceted. */
interface TriangleAccum {
  position: number[];
  normal: number[];
  uv: number[];
  color: number[];
}

function newAccum(): TriangleAccum {
  return { position: [], normal: [], uv: [], color: [] };
}

const _edgeA = new THREE.Vector3();
const _edgeB = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _along = new THREE.Vector3();
const _widthDir = new THREE.Vector3();
const _bladeNormal = new THREE.Vector3();

/**
 * Deterministic per-leaflet jitter. A real frond is not a moulded comb: every
 * leaflet leaves at a slightly different angle and reaches a slightly
 * different length, and that irregularity is most of what makes a palm read
 * as alive at a distance.
 */
function hash01(a: number, b: number): number {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Push one flat triangle with its own face normal. */
function pushTriangle(
  acc: TriangleAccum,
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  uvA: [number, number],
  uvB: [number, number],
  uvC: [number, number],
  colorA: THREE.Color,
  colorB: THREE.Color,
  colorC: THREE.Color,
): void {
  _edgeA.subVectors(b, a);
  _edgeB.subVectors(c, a);
  _normal.crossVectors(_edgeA, _edgeB);
  if (_normal.lengthSq() < 1e-10) return; // degenerate triangle: skip it
  _normal.normalize();

  acc.position.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  acc.normal.push(_normal.x, _normal.y, _normal.z, _normal.x, _normal.y, _normal.z, _normal.x, _normal.y, _normal.z);
  acc.uv.push(uvA[0], uvA[1], uvB[0], uvB[1], uvC[0], uvC[1]);
  acc.color.push(
    colorA.r, colorA.g, colorA.b,
    colorB.r, colorB.g, colorB.b,
    colorC.r, colorC.g, colorC.b,
  );
}

/** The rachis curve: out of the crown, up over the shoulder, then down. */
function rachisPoint(t: number, shape: PalmFrondShape, out = new THREE.Vector3()): THREE.Vector3 {
  const z = t * shape.length;
  const y = shape.rise * Math.sin(t * Math.PI * 0.58) - shape.fall * Math.pow(t, 2.15);
  return out.set(0, y, z);
}

/**
 * How far a leaflet reaches from the rachis at a given point along it.
 * The frond is widest a little before its middle and tapers to a point.
 */
function leafletReach(t: number, shape: PalmFrondShape): number {
  const start = 0.12;
  const end = 0.99;
  const u = THREE.MathUtils.clamp((t - start) / (end - start), 0, 1);
  const profile = Math.sin(Math.PI * Math.pow(u, 0.82));
  return shape.leafletLength * (0.2 + 0.8 * Math.pow(profile, 0.6));
}

/**
 * Build one frond: a crossed-taper spine plus two ranks of folded leaflets.
 * The frond grows along +Z with its pivot at the crown, so a caller can
 * place it with a simple yaw/pitch/roll.
 */
export function createPinnateFrondGeometry(shape: PalmFrondShape = DEFAULT_PALM_FROND): THREE.BufferGeometry {
  const acc = newAccum();

  // ---- the spine -------------------------------------------------------
  // Two crossed tapered strips. A single flat strip vanishes when the
  // frond is seen edge-on, which is exactly how the old crown disappeared.
  const spineSegments = 7;
  for (let s = 0; s < spineSegments; s += 1) {
    const t0 = s / spineSegments;
    const t1 = (s + 1) / spineSegments;
    const p0 = rachisPoint(t0, shape);
    const p1 = rachisPoint(t1, shape);
    const w0 = 0.03 * (1 - t0 * 0.72);
    const w1 = 0.03 * (1 - t1 * 0.72);
    const v0 = t0;
    const v1 = t1;

    // horizontal ribbon
    pushTriangle(
      acc,
      new THREE.Vector3(-w0, p0.y, p0.z),
      new THREE.Vector3(w0, p0.y, p0.z),
      new THREE.Vector3(w1, p1.y, p1.z),
      [0, v0], [1, v0], [1, v1],
      SPINE_COLOR, SPINE_COLOR, SPINE_COLOR,
    );
    pushTriangle(
      acc,
      new THREE.Vector3(-w0, p0.y, p0.z),
      new THREE.Vector3(w1, p1.y, p1.z),
      new THREE.Vector3(-w1, p1.y, p1.z),
      [0, v0], [1, v1], [0, v1],
      SPINE_COLOR, SPINE_COLOR, SPINE_COLOR,
    );

    // vertical fin — the other half of the cross
    pushTriangle(
      acc,
      new THREE.Vector3(p0.x, p0.y - w0, p0.z),
      new THREE.Vector3(p0.x, p0.y + w0, p0.z),
      new THREE.Vector3(p1.x, p1.y + w1, p1.z),
      [0, v0], [1, v0], [1, v1],
      SPINE_COLOR, SPINE_COLOR, SPINE_COLOR,
    );
    pushTriangle(
      acc,
      new THREE.Vector3(p0.x, p0.y - w0, p0.z),
      new THREE.Vector3(p1.x, p1.y + w1, p1.z),
      new THREE.Vector3(p1.x, p1.y - w1, p1.z),
      [0, v0], [1, v1], [0, v1],
      SPINE_COLOR, SPINE_COLOR, SPINE_COLOR,
    );
  }

  // ---- the leaflets ----------------------------------------------------
  // Each leaflet is a real pinnate blade, not a rectangular strap: it leaves
  // the rachis as a narrow claw, widens through the middle, tapers to a
  // point, and sags under its own length. The two ranks lift into a V at the
  // crown and hang at the tip, which is the silhouette a date palm is read by.
  const rankLift = shape.rankLift ?? 0.4;
  const fold = shape.fold ?? 0.7;
  for (let i = 0; i < shape.leafletPairs; i += 1) {
    const t = 0.12 + (0.87 * (i + 0.5)) / shape.leafletPairs;
    const root = rachisPoint(t, shape).clone();
    const baseReach = leafletReach(t, shape);

    for (const side of [-1, 1]) {
      const jitter = hash01(i + 1, side);
      // No two leaflets share an insertion angle or a length. The regularity
      // of a moulded comb is the thing that reads as fake.
      const sweep = shape.sweep + (jitter - 0.5) * 0.28;
      // The two ranks hold a V along the whole rachis — not just near the
      // crown. A frond whose blades flatten out at the middle reads as a fern.
      const elevation =
        rankLift * (1 - 0.6 * t) - shape.droop * t * 0.35 + (jitter - 0.5) * 0.24;
      const reach = baseReach * (0.9 + jitter * 0.2);

      // Mostly sideways, leaned forward along the rachis, lifted into the V.
      _along
        .set(side * Math.cos(sweep), 0, Math.sin(sweep))
        .normalize()
        .multiplyScalar(Math.cos(elevation));
      _along.y = Math.sin(elevation);
      _along.normalize();

      // The blade lies across the leaflet's long axis, on a plane that rolls
      // with the two ranks, so the frond catches light on both sides.
      _widthDir.crossVectors(_along, _up);
      if (_widthDir.lengthSq() < 1e-8) _widthDir.set(1, 0, 0);
      else _widthDir.normalize();
      // Each blade is twisted on its own axis: no two catch the sun alike,
      // and a row of coplanar blades never reads as a sheet of green card.
      _widthDir.applyAxisAngle(_along, (jitter - 0.5) * 0.65);
      _bladeNormal.crossVectors(_widthDir, _along).normalize();

      const sag = reach * (0.06 + 0.24 * t);
      const tip = root
        .clone()
        .addScaledVector(_along, reach)
        .addScaledVector(_up, -sag);
      const mid = root
        .clone()
        .addScaledVector(_along, reach * 0.5)
        .addScaledVector(_up, -sag * 0.22);

      const halfWidth = shape.leafletWidth * 0.5;
      const rootHalf = halfWidth * 0.45;
      const midHalf = halfWidth;
      const rootLift = rootHalf * fold;
      const midLift = midHalf * fold;

      // Three stations: the narrow claw at the rachis, the widest point, and
      // a single pointed tip. The midrib sits below the lifted edges, which
      // gives the blade its shallow keel.
      const rootA = root.clone().addScaledVector(_widthDir, rootHalf).addScaledVector(_bladeNormal, rootLift);
      const rootB = root.clone().addScaledVector(_widthDir, -rootHalf).addScaledVector(_bladeNormal, rootLift);
      const midA = mid.clone().addScaledVector(_widthDir, midHalf).addScaledVector(_bladeNormal, midLift);
      const midB = mid.clone().addScaledVector(_widthDir, -midHalf).addScaledVector(_bladeNormal, midLift);

      // Root to widest point: two faces of the keel.
      pushTriangle(acc, root, rootA, midA, [0, 0], [0, 0.4], [0.5, 0.55], LEAFLET_ROOT_COLOR, LEAFLET_ROOT_COLOR, LEAFLET_ROOT_COLOR);
      pushTriangle(acc, root, midA, mid, [0, 0], [0.5, 0.55], [0.5, 0], LEAFLET_ROOT_COLOR, LEAFLET_ROOT_COLOR, LEAFLET_ROOT_COLOR);
      pushTriangle(acc, root, mid, midB, [0, 0], [0.5, 0], [0.5, 0.55], LEAFLET_ROOT_COLOR, LEAFLET_ROOT_COLOR, LEAFLET_ROOT_COLOR);
      pushTriangle(acc, root, midB, rootB, [0, 0], [0.5, 0.55], [0, 0.4], LEAFLET_ROOT_COLOR, LEAFLET_ROOT_COLOR, LEAFLET_ROOT_COLOR);
      // Widest point to the point.
      pushTriangle(acc, mid, midA, tip, [0.5, 0], [0.5, 0.6], [1, 0.3], LEAFLET_TIP_COLOR, LEAFLET_TIP_COLOR, LEAFLET_TIP_COLOR);
      pushTriangle(acc, mid, tip, midB, [0.5, 0], [1, 0.3], [0.5, 0.6], LEAFLET_TIP_COLOR, LEAFLET_TIP_COLOR, LEAFLET_TIP_COLOR);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(acc.position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(acc.normal, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(acc.uv, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(acc.color, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

export interface PalmCrownOptions {
  /** How many fronds the crown carries. */
  fronds: number;
  /** The frond profile every frond is cut from. */
  shape?: PalmFrondShape;
  /** Seed for the deterministic per-frond variation. */
  seed?: number;
  /** Height of the crown above the trunk top, in metres. */
  crownHeight?: number;
}

/**
 * Build a whole palm crown as one merged geometry, ready for instancing.
 *
 * The fronds leave the crown at different heights and different pitches —
 * young ones stand up, mature ones arch over, old ones hang down — and
 * every one of them is rolled on its own axis. A crown where every frond
 * shares one pitch reads as a plastic fan from every angle.
 */
export function createPalmCrownGeometry(options: PalmCrownOptions): THREE.BufferGeometry {
  const shape = options.shape ?? DEFAULT_PALM_FROND;
  const random = mulberry(options.seed ?? 20240101);
  const base = createPinnateFrondGeometry(shape);
  const parts: THREE.BufferGeometry[] = [];
  const count = Math.max(1, options.fronds);

  for (let b = 0; b < count; b += 1) {
    const part = base.clone();
    // Length varies before orientation: a crown of identical fronds reads
    // as a moulded prop.
    const length = 0.76 + random() * 0.34;
    part.scale(length, length, length);
    // Roll around the frond's own axis first, so the blade is turned away
    // from the vertical plane of the crown. More than ~25° and the fronds
    // stop reading as leaves and start reading as bars.
    part.rotateZ((random() - 0.5) * 0.85);
    // Pitch: the young fronds stand, the old ones hang. The crown opens
    // outward rather than straight up — a palm whose fronds all shoot skyward
    // reads as a feather duster.
    const pitch = -0.72 + (b / Math.max(1, count - 1)) * 1.4 + (random() - 0.5) * 0.16;
    part.rotateX(pitch);
    // Yaw on the golden angle: the crown never closes into a symmetrical
    // wheel, and no two neighbouring fronds line up.
    part.rotateY(b * GOLDEN_ANGLE + random() * 0.18);
    part.translate(0, options.crownHeight ?? 0, 0);
    parts.push(part);
  }

  base.dispose();
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  if (!merged) {
    // mergeGeometries only returns null when the inputs disagree; the
    // fallback keeps the world alive instead of dropping the palms.
    console.warn("[PalmFronds] crown merge failed; using a single frond");
    return createPinnateFrondGeometry(shape);
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * The material a palm crown wants: double-sided (leaflets are open shells),
 * a touch of self-illumination so the canopy does not collapse into black
 * cut-outs on the shadow side, and vertex colours on so the spine and the
 * leaflet roots read darker than the sunlit tips.
 */
export function createPalmFrondMaterial(baseColor: THREE.ColorRepresentation): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(baseColor),
    roughness: 0.9,
    metalness: 0,
    side: THREE.DoubleSide,
    vertexColors: true,
    emissive: new THREE.Color(0x1d3a17),
    emissiveIntensity: 0.55,
  });
}
