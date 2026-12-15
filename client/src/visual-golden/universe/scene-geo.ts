/**
 * Eye of the Witness — P02 scene anchors.
 *
 * Coarse modern centroids for the scenes that name a real place. They exist so
 * the world core can report the traveller's approximate latitude/longitude and
 * so inter-scene straight-line distances can be measured in metres.
 *
 * Truth boundary:
 * - These are approximate modern reference points (city or landmark level),
 *   not historical survey data and not evidence of an exact historical site.
 * - A scene without an anchor returns `null`; the core never invents one.
 * - Values must not be used for navigation.
 */

import type { Wgs84Point } from "./geo";

export interface SceneGeoAnchor extends Wgs84Point {
  /** Coarse precision of the reference point. */
  precision: "city" | "landmark";
}

export const SCENE_GEO_DISCLOSURE_AR =
  "إحداثيات تقريبية لمراكز حديثة معروفة، للاتجاه وقياس المسافة فقط — ليست مساحية ولا تاريخية دقيقة.";

const anchor = (lat: number, lng: number, precision: SceneGeoAnchor["precision"]): SceneGeoAnchor => ({
  lat,
  lng,
  precision,
});

export const SCENE_GEO_ANCHORS: Readonly<Record<string, SceneGeoAnchor>> = Object.freeze({
  "badr-valley": anchor(23.78, 38.79, "landmark"),
  "uhud-mountain": anchor(24.5065, 39.6127, "landmark"),
  "khandaq-trench": anchor(24.478, 39.6, "city"),
  "madinah-walk": anchor(24.4672, 39.6111, "city"),
  "madinah-closing": anchor(24.4672, 39.6111, "city"),
  "hira-cave": anchor(21.4575, 39.859, "landmark"),
  "makkah-fath": anchor(21.4225, 39.8262, "city"),
  "makkah-dwellings": anchor(21.4225, 39.8262, "city"),
  "makkah-lanes": anchor(21.4225, 39.8262, "city"),
  "arafat-plain": anchor(21.3549, 39.9841, "landmark"),
  "khaybar-oasis": anchor(25.7, 39.3, "landmark"),
  "tabuk-plain": anchor(28.3838, 36.555, "city"),
});

export function getSceneGeoAnchor(sceneId: string): SceneGeoAnchor | null {
  return Object.prototype.hasOwnProperty.call(SCENE_GEO_ANCHORS, sceneId)
    ? SCENE_GEO_ANCHORS[sceneId]
    : null;
}
