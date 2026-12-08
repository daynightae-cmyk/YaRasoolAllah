/**
 * WorldViewpoints — authored vantage points for each living world.
 *
 * Every world is entered, photographed and guided from the same four
 * places: the arrival (entry), the road itself, the landmark and the open
 * landscape. The vantage points are derived from the authored road network
 * and the authored landmarks, so they stay correct when a scene is
 * re-authored and they can never point at a place that does not exist.
 *
 * The pose is a walking pose: the first-person controller always places the
 * traveller on the ground under the requested position, so a viewpoint can
 * never float or sink.
 */

import * as THREE from "three";
import type { WorldSceneConfig } from "./world-types";
import { normalizeWorldPaths } from "./world-types";

/** The four vantage points every world offers. */
export type WorldViewpointId = "entry" | "road" | "landmark" | "landscape" | "courtyard";

export const WORLD_VIEWPOINT_IDS: readonly WorldViewpointId[] = [
  "entry",
  "road",
  "landmark",
  "landscape",
  "courtyard",
] as const;

/** Arabic labels for the viewpoint switcher. */
export const WORLD_VIEWPOINT_LABELS_AR: Record<WorldViewpointId, string> = {
  entry: "المدخل",
  road: "الطريق",
  landmark: "المعلم",
  landscape: "المشهد المفتوح",
  courtyard: "الفناء",
};

/** Return only viewpoints supported by the actual scene configuration. */
export function getWorldViewpointIds(scene: WorldSceneConfig): WorldViewpointId[] {
  return scene.structures?.some((structure) => structure.courtyard)
    ? [...WORLD_VIEWPOINT_IDS]
    : WORLD_VIEWPOINT_IDS.filter((id) => id !== "courtyard");
}

/** A resolved camera pose for a world. */
export interface WorldViewpoint {
  id: WorldViewpointId;
  labelAr: string;
  position: THREE.Vector3;
  yaw: number;
}

/** A point on a polyline with the direction of travel at that point. */
interface PathPoint {
  x: number;
  z: number;
  dx: number;
  dz: number;
}

/** Total length of a polyline in metres. */
function polylineLength(points: ReadonlyArray<readonly [number, number]>): number {
  let total = 0;
  for (let i = 0; i + 1 < points.length; i += 1) {
    total += Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
  }
  return total;
}

/**
 * Point at a fraction of the polyline's length, with the travel direction.
 * The fraction is measured along the real path, not by index, so a long
 * segment does not swallow the whole viewpoint.
 */
function pointAlong(
  points: ReadonlyArray<readonly [number, number]>,
  fraction: number,
): PathPoint | null {
  if (points.length < 2) return null;
  const total = polylineLength(points);
  if (total <= 0) return null;
  const target = total * Math.min(1, Math.max(0, fraction));
  let travelled = 0;

  for (let i = 0; i + 1 < points.length; i += 1) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const segment = Math.hypot(bx - ax, bz - az);
    if (segment <= 0) continue;
    const dx = (bx - ax) / segment;
    const dz = (bz - az) / segment;
    if (travelled + segment >= target) {
      const along = (target - travelled) / segment;
      return { x: ax + dx * segment * along, z: az + dz * segment * along, dx, dz };
    }
    travelled += segment;
  }

  const last = points[points.length - 1];
  const previous = points[points.length - 2];
  const dx = last[0] - previous[0];
  const dz = last[1] - previous[1];
  const length = Math.hypot(dx, dz) || 1;
  return { x: last[0], z: last[1], dx: dx / length, dz: dz / length };
}

/** Heading that looks along a direction. Forward is (-sin yaw, -cos yaw). */
function yawTowards(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}

/** Nearest point on the authored road network to a world position. */
function nearestOnPaths(
  points: ReadonlyArray<readonly [number, number]>,
  targetX: number,
  targetZ: number,
): PathPoint | null {
  let best: PathPoint | null = null;
  let bestDistance = Infinity;

  for (let i = 0; i + 1 < points.length; i += 1) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const dX = bx - ax;
    const dZ = bz - az;
    const length = Math.hypot(dX, dZ);
    if (length <= 0) continue;
    const ux = dX / length;
    const uz = dZ / length;
    const t = Math.min(1, Math.max(0, ((targetX - ax) * ux + (targetZ - az) * uz) / length));
    const px = ax + ux * length * t;
    const pz = az + uz * length * t;
    const distance = Math.hypot(targetX - px, targetZ - pz);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = { x: px, z: pz, dx: ux, dz: uz };
    }
  }

  return best;
}

/**
 * A road stop should stand inside the composed foreground, not arbitrarily
 * deep into a path that may climb a wadi wall. Long roads are capped at a
 * short walk from their start; short roads keep their authored fraction.
 */
function approachPoint(
  path: ReadonlyArray<readonly [number, number]>,
  preferredFraction: number,
): PathPoint | null {
  const length = polylineLength(path);
  if (length <= 0) return null;
  const fraction = Math.min(preferredFraction, 30 / length);
  return pointAlong(path, fraction);
}

/**
 * Step onto the shoulder of a road. The authored caravans and columns walk the
 * carriageway itself, so a camera placed exactly on the centreline opens
 * inside an animal. Two or three metres to the side keeps the lens clear and
 * lets the road read diagonally through the frame.
 */
function roadside(point: PathPoint, metres: number): { x: number; z: number } {
  // Right-hand side of travel in XZ (y-up): (-dz, 0, dx).
  return { x: point.x - point.dz * metres, z: point.z + point.dx * metres };
}

/** The scene's main approach: the road that actually leaves the entry point. */
function mainPath(scene: WorldSceneConfig): ReadonlyArray<readonly [number, number]> | null {
  const entry = scene.entryPosition;
  let best: ReadonlyArray<readonly [number, number]> | null = null;
  let bestDistance = Infinity;
  let bestCenterDistance = Infinity;
  let bestLength = -1;
  for (const profile of normalizeWorldPaths(scene.paths)) {
    const length = polylineLength(profile.points);
    // A stub is not a road; the viewpoint needs somewhere to stand.
    if (length < 12) continue;
    const nearest = nearestOnPaths(profile.points, entry.x, entry.z);
    const distance = nearest
      ? Math.hypot(entry.x - nearest.x, entry.z - nearest.z)
      : Infinity;
    // Proximity to the arrival pose wins: a new outer boulevard can be the
    // longest line in the city, but the "road" stop must still look down the
    // street the traveller actually arrived on. Among roads starting at the
    // gate, the one heading into the settlement beats the one leaving it.
    const toCentre = nearestOnPaths(profile.points, 0, 0);
    const centerDistance = toCentre ? Math.hypot(toCentre.x, toCentre.z) : Infinity;
    if (
      distance < bestDistance - 0.001 ||
      (Math.abs(distance - bestDistance) <= 0.001 &&
        (centerDistance < bestCenterDistance - 0.001 ||
          (Math.abs(centerDistance - bestCenterDistance) <= 0.001 && length > bestLength)))
    ) {
      bestDistance = distance;
      bestCenterDistance = centerDistance;
      bestLength = length;
      best = profile.points;
    }
  }
  return best;
}

/** The landmark worth photographing — a place, not a road marker. */
function primaryLandmark(scene: WorldSceneConfig) {
  const landmarks = scene.landmarks ?? [];
  return (
    landmarks.find((landmark) => landmark.kind !== "waypoint-cairn") ?? landmarks[0] ?? null
  );
}

/**
 * Resolve a vantage point for a scene.
 *
 * Every viewpoint falls back to the scene's own arrival pose when the scene
 * has no authored road or landmark yet, so the switcher never breaks.
 */
export function resolveWorldViewpoint(
  scene: WorldSceneConfig,
  id: WorldViewpointId,
): WorldViewpoint {
  const entryPose: WorldViewpoint = {
    id,
    labelAr: WORLD_VIEWPOINT_LABELS_AR[id],
    position: scene.entryPosition.clone(),
    yaw: scene.entryYaw ?? 0,
  };

  const path = mainPath(scene);

  if (id === "courtyard") {
    const courtyard = scene.structures?.find((structure) => structure.courtyard);
    if (!courtyard) return { ...entryPose, id };

    // Place the visitor on the closest authored route outside the real
    // doorway, then face into the open court. This remains tied to surveyed
    // scene configuration while its reconstruction stays explicitly artistic.
    const yaw = courtyard.yaw ?? 0;
    // Leave enough breathing room outside the narrow doorway for the whole
    // opening and the open-to-sky court to read in the camera frame.
    const entranceDistance = courtyard.depth / 2 + 3.2;
    const entranceX = courtyard.x + entranceDistance * Math.sin(yaw);
    const entranceZ = courtyard.z + entranceDistance * Math.cos(yaw);
    const profiles = normalizeWorldPaths(scene.paths);
    let approach: { point: PathPoint; distance: number } | null = null;
    for (const profile of profiles) {
      const point = nearestOnPaths(profile.points, entranceX, entranceZ);
      if (!point) continue;
      const distance = Math.hypot(entranceX - point.x, entranceZ - point.z);
      if (!approach || distance < approach.distance) approach = { point, distance };
    }

    const standX = approach
      ? approach.point.x + ((entranceX - approach.point.x) / (approach.distance || 1)) * Math.min(0.8, approach.distance * 0.25)
      : entranceX;
    const standZ = approach
      ? approach.point.z + ((entranceZ - approach.point.z) / (approach.distance || 1)) * Math.min(0.8, approach.distance * 0.25)
      : entranceZ;
    return {
      id,
      labelAr: WORLD_VIEWPOINT_LABELS_AR[id],
      position: new THREE.Vector3(standX, 0, standZ),
      yaw: yawTowards(courtyard.x - standX, courtyard.z - standZ),
    };
  }

  if (id === "entry" || !path) return { ...entryPose, id };

  if (id === "road") {
    const point = approachPoint(path, 0.4);
    if (!point) return { ...entryPose, id };
    const stand = roadside(point, 2.6);
    // Aim well down the carriageway, not at the next animal.
    const targetX = point.x + point.dx * 18;
    const targetZ = point.z + point.dz * 18;
    return {
      id,
      labelAr: WORLD_VIEWPOINT_LABELS_AR[id],
      position: new THREE.Vector3(stand.x, 0, stand.z),
      yaw: yawTowards(targetX - stand.x, targetZ - stand.z),
    };
  }

  if (id === "landmark") {
    const landmark = primaryLandmark(scene);
    if (!landmark) return { ...entryPose, id };
    const nearest = nearestOnPaths(path, landmark.position.x, landmark.position.z);
    // A landmark has a footprint. Standing on the nearest road point can put
    // the lens inside a fortress wall, so back off along the road direction
    // until the whole silhouette fits, then face the centre.
    const radius = landmark.radius ?? 10;
    const awayX = nearest ? nearest.x - landmark.position.x : 0;
    const awayZ = nearest ? nearest.z - landmark.position.z : radius + 18;
    const awayLength = Math.hypot(awayX, awayZ) || 1;
    const standDistance = Math.max(awayLength * 1.15, radius + 14);
    const standX = landmark.position.x + (awayX / awayLength) * standDistance;
    const standZ = landmark.position.z + (awayZ / awayLength) * standDistance;
    const dx = landmark.position.x - standX;
    const dz = landmark.position.z - standZ;
    return {
      id,
      labelAr: WORLD_VIEWPOINT_LABELS_AR[id],
      position: new THREE.Vector3(standX, 0, standZ),
      yaw: yawTowards(dx, dz),
    };
  }

  // Landscape: stand on the shoulder of the approach and look diagonally
  // across the road. A perpendicular glance works in open sand but opens
  // against a house facade in the city; the diagonal keeps the route, the
  // open ground and the receding facades in one frame.
  const point = approachPoint(path, 0.72);
  if (!point) return { ...entryPose, id };
  const stand = roadside(point, 3.4);
  const aimX = point.dx + point.dz * 0.62;
  const aimZ = point.dz - point.dx * 0.62;
  return {
    id: "landscape",
    labelAr: WORLD_VIEWPOINT_LABELS_AR.landscape,
    position: new THREE.Vector3(stand.x, 0, stand.z),
    yaw: yawTowards(aimX, aimZ),
  };
}

/** Is this string a known viewpoint? */
export function isWorldViewpointId(
  value: string | null,
  scene?: WorldSceneConfig,
): value is WorldViewpointId {
  if (value === null) return false;
  const ids = scene ? getWorldViewpointIds(scene) : WORLD_VIEWPOINT_IDS;
  return (ids as readonly string[]).includes(value);
}
