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

/** The longest authored path of a scene. */
function longestPath(scene: WorldSceneConfig): ReadonlyArray<readonly [number, number]> | null {
  let longest: ReadonlyArray<readonly [number, number]> | null = null;
  let longestLength = -1;
  for (const profile of normalizeWorldPaths(scene.paths)) {
    const length = polylineLength(profile.points);
    if (length > longestLength) {
      longestLength = length;
      longest = profile.points;
    }
  }
  return longest;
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

  const path = longestPath(scene);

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
    const point = pointAlong(path, 0.4);
    if (!point) return { ...entryPose, id };
    return {
      id,
      labelAr: WORLD_VIEWPOINT_LABELS_AR[id],
      position: new THREE.Vector3(point.x, 0, point.z),
      yaw: yawTowards(point.dx, point.dz),
    };
  }

  if (id === "landmark") {
    const landmark = primaryLandmark(scene);
    if (!landmark) return { ...entryPose, id };
    const nearest = nearestOnPaths(path, landmark.position.x, landmark.position.z);
    // Stand on the road, a few metres back from the landmark, and face it.
    const standX = nearest
      ? nearest.x + (nearest.x - landmark.position.x) * 0.25
      : landmark.position.x;
    const standZ = nearest
      ? nearest.z + (nearest.z - landmark.position.z) * 0.25
      : landmark.position.z + (landmark.radius ?? 10) + 8;
    const dx = landmark.position.x - standX;
    const dz = landmark.position.z - standZ;
    return {
      id,
      labelAr: WORLD_VIEWPOINT_LABELS_AR[id],
      position: new THREE.Vector3(standX, 0, standZ),
      yaw: yawTowards(dx, dz),
    };
  }

  // Landscape: stand late on the route and look across the open terrain.
  const point = pointAlong(path, 0.72);
  if (!point) return { ...entryPose, id };
  return {
    id: "landscape",
    labelAr: WORLD_VIEWPOINT_LABELS_AR.landscape,
    position: new THREE.Vector3(point.x, 0, point.z),
    yaw: yawTowards(-point.dz, point.dx),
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
