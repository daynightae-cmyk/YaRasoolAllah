/**
 * Manifest → WorldSceneConfig adapter (P03).
 *
 * The manifest is the authored source for `badr-valley`; this adapter is the
 * only place that converts its engine-neutral JSON (arrays, strings) into the
 * live Three.js types the existing world already consumes. Values are copied,
 * never invented: every field maps 1:1 to the pre-migration code config, and
 * the P02a tour is the runtime regression proof.
 */
import * as THREE from "three";
import { parseSceneManifest, type SceneManifest } from "@shared/seerah/scene-manifest";
import type { WorldSceneConfig, WorldInteractionPoint } from "./world-types";

const vec3 = (value: readonly [number, number, number]): THREE.Vector3 =>
  new THREE.Vector3(value[0], value[1], value[2]);

const box3 = (min: readonly [number, number, number], max: readonly [number, number, number]): THREE.Box3 =>
  new THREE.Box3(vec3(min), vec3(max));

const color = (value: string | string[]): THREE.Color | THREE.Color[] =>
  Array.isArray(value) ? value.map((entry) => new THREE.Color(entry)) : new THREE.Color(value);

function interaction(point: SceneManifest["runtime"]["three"]["exits"][number]): WorldInteractionPoint {
  return {
    id: point.id,
    position: vec3(point.position),
    radius: point.radius,
    kind: point.kind,
    labelAr: point.labelAr,
    descriptionAr: point.descriptionAr,
    ...(point.targetRef ? { targetRef: point.targetRef } : {}),
  };
}

export function sceneManifestToWorldScene(raw: unknown): WorldSceneConfig {
  const manifest = parseSceneManifest(raw);
  const three = manifest.runtime.three;

  return {
    id: manifest.id,
    nameAr: manifest.names.ar,
    descriptionAr: manifest.copy.descriptionAr,
    seed: three.seed,
    biome: three.biome,
    bounds: { ...three.bounds },
    skyColor: three.skyColor,
    fogColor: three.fogColor,
    fogNear: three.fogNear,
    fogFar: three.fogFar,
    sunPosition: vec3(three.sunPosition),
    sunColor: three.sunColor,
    sunIntensity: three.sunIntensity,
    groundColor: three.groundColor,
    groundRoughness: three.groundRoughness,
    groundMetalness: three.groundMetalness,
    rockColor: three.rockColor,
    entryPosition: vec3(three.entryPosition),
    entryYaw: three.entryYaw,
    ...(three.wadiProfile ? { wadiProfile: { ...three.wadiProfile } } : {}),
    ...(three.environment ? { environment: { ...three.environment } } : {}),
    authoredMountains: three.authoredMountains.map((mountain) => ({ ...mountain })),
    paths: three.paths.map((path) =>
      Array.isArray(path)
        ? path.map((point) => [point[0], point[1]] as [number, number])
        : { ...path, points: path.points.map((point) => [point[0], point[1]] as [number, number]) },
    ),
    landmarks: three.landmarks.map((landmark) => ({
      ...landmark,
      position: vec3(landmark.position),
    })),
    exits: three.exits.map(interaction),
    interactions: three.interactions.map(interaction),
    audioZones: three.audioZones.map((zone) => ({
      id: zone.id,
      bounds: box3(zone.bounds.min, zone.bounds.max),
      ambienceId: zone.ambienceId,
      fadeDistance: zone.fadeDistance,
      priority: zone.priority,
    })),
    lifeEntities: three.lifeEntities.map((entity) => ({
      id: entity.id,
      animationType: entity.animationType,
      animationSpeed: entity.animationSpeed,
      cullDistance: entity.cullDistance,
      position: vec3(entity.position),
    })),
    props: three.props.map((prop) => ({ ...prop, position: vec3(prop.position) })),
    importedProps: three.importedProps.map((prop) => ({
      ...prop,
      yaw: prop.yaw ?? 0,
      position: vec3(prop.position),
    })),
    livingProps: three.livingProps.map((prop) => ({
      ...prop,
      yaw: prop.yaw ?? 0,
      position: vec3(prop.position),
    })),
    particles: three.particles.map((particle) => ({
      ...particle,
      area: box3(particle.area.min, particle.area.max),
      color: color(particle.color),
      velocity: vec3(particle.velocity),
    })),
    disclosureAr: manifest.copy.disclosureAr,
    ...(three.canonicalRef ? { canonicalRef: { ...three.canonicalRef } } : {}),
    manifest: {
      id: manifest.id,
      schemaVersion: manifest.schemaVersion,
    },
  };
}
