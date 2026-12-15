/**
 * Eye of the Witness — P02 world coordinates.
 *
 * The living world is authored in metres around a local scene origin. The
 * archive, the atlas and every future map surface speak WGS84. This module is
 * the single conversion between the two frames, so no scene has to invent its
 * own trigonometry.
 *
 * The conversion is a local tangent-plane (East–North–Up) approximation of the
 * WGS84 ellipsoid, evaluated at the scene origin. It is exact for the scale the
 * world is built at (metres to a few kilometres) and remains useful for
 * orientation at regional scale; it is deliberately not a survey-grade
 * projection and must not be presented as one.
 *
 * Axis convention (Three.js):
 *   +x → east, −z → north, +y → up.
 */

export interface Wgs84Point {
  /** Decimal degrees, positive north. */
  lat: number;
  /** Decimal degrees, positive east. */
  lng: number;
  /** Metres above the ellipsoid. Optional; treated as 0 when absent. */
  alt?: number;
}

export interface LocalEnuPoint {
  /** Metres east of the origin. */
  east: number;
  /** Metres north of the origin. */
  north: number;
  /** Metres above the origin. */
  up: number;
}

/** WGS84 semi-major axis, metres. */
export const WGS84_A = 6378137;
/** WGS84 flattening. */
export const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * (2 - WGS84_F);

const toRad = (degrees: number) => (degrees * Math.PI) / 180;
const toDeg = (radians: number) => (radians * 180) / Math.PI;

/** Prime-vertical radius of curvature at a latitude, metres. */
function primeVerticalRadius(latRad: number): number {
  const sin = Math.sin(latRad);
  return WGS84_A / Math.sqrt(1 - WGS84_E2 * sin * sin);
}

/** Meridional radius of curvature at a latitude, metres. */
function meridionalRadius(latRad: number): number {
  const sin = Math.sin(latRad);
  const denom = 1 - WGS84_E2 * sin * sin;
  return (WGS84_A * (1 - WGS84_E2)) / Math.pow(denom, 1.5);
}

function assertFinitePoint(point: Wgs84Point, label: string): void {
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) {
    throw new Error(`${label} must have finite lat/lng`);
  }
  if (point.lat < -90 || point.lat > 90) {
    throw new Error(`${label}.lat is outside [-90, 90]`);
  }
}

/** Project a WGS84 point into the local ENU frame of `origin`. */
export function wgs84ToLocalEnu(point: Wgs84Point, origin: Wgs84Point): LocalEnuPoint {
  assertFinitePoint(point, "point");
  assertFinitePoint(origin, "origin");
  const latRad = toRad(origin.lat);
  const dLat = toRad(point.lat - origin.lat);
  const dLng = toRad(point.lng - origin.lng);
  return {
    east: dLng * primeVerticalRadius(latRad) * Math.cos(latRad),
    north: dLat * meridionalRadius(latRad),
    up: (point.alt ?? 0) - (origin.alt ?? 0),
  };
}

/** Inverse of {@link wgs84ToLocalEnu} for the same origin. */
export function localEnuToWgs84(local: LocalEnuPoint, origin: Wgs84Point): Wgs84Point {
  assertFinitePoint(origin, "origin");
  if (!Number.isFinite(local.east) || !Number.isFinite(local.north) || !Number.isFinite(local.up)) {
    throw new Error("local ENU coordinates must be finite");
  }
  const latRad = toRad(origin.lat);
  const prime = primeVerticalRadius(latRad);
  const meridional = meridionalRadius(latRad);
  return {
    lat: origin.lat + toDeg(local.north / meridional),
    lng: origin.lng + toDeg(local.east / (prime * Math.cos(latRad))),
    alt: (origin.alt ?? 0) + local.up,
  };
}

/** Horizontal distance between two local ENU points, metres. */
export function enuHorizontalDistance(a: LocalEnuPoint, b: LocalEnuPoint): number {
  const east = a.east - b.east;
  const north = a.north - b.north;
  return Math.hypot(east, north);
}

/** Great-circle distance on the WGS84 mean sphere, metres. */
export function haversineMeters(a: Wgs84Point, b: Wgs84Point): number {
  assertFinitePoint(a, "a");
  assertFinitePoint(b, "b");
  const meanRadius = 6371008.8;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * meanRadius * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Three.js world position (x, z) → ENU (east, north), metres. */
export function threePositionToEnu(x: number, z: number): { east: number; north: number } {
  return { east: x, north: -z };
}

/** ENU (east, north) → Three.js world position (x, z), metres. */
export function enuToThreePosition(east: number, north: number): { x: number; z: number } {
  return { x: east, z: -north };
}

/**
 * Convert a Three.js world position in a scene to WGS84 using the scene's
 * origin anchor. Returns `null` when the scene has no anchor.
 */
export function threePositionToWgs84(
  position: { x: number; z: number },
  origin: Wgs84Point,
): Wgs84Point {
  const enu = threePositionToEnu(position.x, position.z);
  return localEnuToWgs84({ ...enu, up: 0 }, origin);
}
