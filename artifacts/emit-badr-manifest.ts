/**
 * One-off P03 migration emitter: serialise the existing Badr code config into
 * the scene-package manifest. Not shipped; run from the repository root.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { SCENE_BADR_VALLEY as scene } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";

const vec = (v: { x: number; y: number; z: number }) => [v.x, v.y, v.z] as [number, number, number];
const box = (b: { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } }) => ({
  min: vec(b.min),
  max: vec(b.max),
});
const hex = (c: { getHexString: () => string }) => `#${c.getHexString()}`;
const point = (p: typeof scene.exits[number]) => ({
  id: p.id,
  position: vec(p.position),
  radius: p.radius,
  kind: p.kind,
  labelAr: p.labelAr,
  descriptionAr: p.descriptionAr,
  ...(p.targetRef ? { targetRef: p.targetRef } : {}),
});

if (!scene.authoredMountains) throw new Error("expected authoredMountains on badr");
if (!scene.wadiProfile) throw new Error("expected wadiProfile on badr");
if (!scene.environment) throw new Error("expected environment on badr");

const manifest = {
  id: scene.id,
  schemaVersion: "1.0.0",
  status: "draft",
  names: { ar: scene.nameAr, en: "Badr Valley" },
  copy: { descriptionAr: scene.descriptionAr, disclosureAr: scene.disclosureAr },
  historyRecordId: "badr",
  region: "al-hijaz",
  origin: { lat: 23.78, lon: 38.79, elevM: null, confidenceM: null },
  period: {
    uncertainty: "P03 migration does not assert a date; the governed history record remains authoritative.",
  },
  terrain: {
    tiles: "procedural:badr-valley",
    reconstructionNotes:
      "Interpretive procedural wadi; authored in code before P03 and migrated without value changes. Not a surveyed reconstruction.",
  },
  populations: [],
  props: (scene.props ?? []).map((prop) => ({
    id: prop.id,
    type: prop.type,
    assetId: null,
    position: vec(prop.position),
  })),
  environment: {
    windProfile: "desert-breeze",
    skyProfile: "clear-morning",
    timeOfDayRange: [scene.environment.startHour ?? 0, scene.environment.startHour ?? 0],
    weatherDocumented: false,
  },
  cameraPresets: [],
  audioZones: scene.audioZones.map((zone) => ({ id: zone.id, ambienceId: zone.ambienceId, priority: zone.priority })),
  streaming: {
    criticalAssets: [],
    deferredAssets: [],
    neighbors: scene.exits
      .filter((exit) => exit.targetRef?.type === "scene")
      .map((exit) => exit.targetRef!.id),
  },
  reconstructionFlags: ["artistic-reconstruction", "no-figures", "non-graphic"],
  reviews: { historical: "pending", visual: "pending" },
  runtime: {
    three: {
      engine: "three",
      seed: scene.seed,
      biome: scene.biome ?? "wadi",
      bounds: scene.bounds,
      environment: scene.environment,
      skyColor: scene.skyColor,
      fogColor: scene.fogColor,
      fogNear: scene.fogNear,
      fogFar: scene.fogFar,
      sunPosition: vec(scene.sunPosition),
      sunColor: scene.sunColor,
      sunIntensity: scene.sunIntensity,
      groundColor: scene.groundColor,
      groundRoughness: scene.groundRoughness,
      groundMetalness: scene.groundMetalness,
      rockColor: scene.rockColor,
      entryPosition: vec(scene.entryPosition),
      entryYaw: scene.entryYaw,
      wadiProfile: scene.wadiProfile,
      authoredMountains: scene.authoredMountains,
      paths: scene.paths ?? [],
      landmarks: (scene.landmarks ?? []).map((landmark) => ({ ...landmark, position: vec(landmark.position) })),
      exits: scene.exits.map(point),
      interactions: scene.interactions.map(point),
      audioZones: scene.audioZones.map((zone) => ({
        id: zone.id,
        ambienceId: zone.ambienceId,
        fadeDistance: zone.fadeDistance,
        priority: zone.priority,
        bounds: box(zone.bounds),
      })),
      lifeEntities: scene.lifeEntities.map((entity) => ({
        id: entity.id,
        animationType: entity.animationType,
        animationSpeed: entity.animationSpeed,
        cullDistance: entity.cullDistance,
        position: vec(entity.position!),
      })),
      props: (scene.props ?? []).map((prop) => ({ id: prop.id, type: prop.type, position: vec(prop.position) })),
      importedProps: (scene.importedProps ?? []).map((prop) => ({
        id: prop.id,
        kind: prop.kind,
        position: vec(prop.position),
        yaw: prop.yaw ?? 0,
      })),
      livingProps: (scene.livingProps ?? []).map((prop) => ({
        id: prop.id,
        kind: prop.kind,
        position: vec(prop.position),
        yaw: prop.yaw ?? 0,
      })),
      particles: scene.particles.map((particle) => ({
        id: particle.id,
        count: particle.count,
        area: box(particle.area),
        particleSize: particle.particleSize,
        color: Array.isArray(particle.color) ? particle.color.map(hex) : hex(particle.color),
        opacity: particle.opacity,
        velocity: vec(particle.velocity),
        turbulence: particle.turbulence,
        lifetime: particle.lifetime,
        spawnRate: particle.spawnRate,
      })),
      ...(scene.canonicalRef ? { canonicalRef: scene.canonicalRef } : {}),
    },
  },
};

const out = resolve("scene-packages/badr-valley/scene.manifest.json");
mkdirSync(resolve("scene-packages/badr-valley"), { recursive: true });
writeFileSync(out, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(`wrote ${out}`);
