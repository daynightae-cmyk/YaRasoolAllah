import { writeFileSync, mkdirSync } from "node:fs";
import { WORLD_SCENES } from "../../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";

const scenes = WORLD_SCENES.map((s: any) => ({
  id: s.id,
  nameAr: s.nameAr,
  canonicalRef: s.canonicalRef,
  biome: s.biome,
  bounds: s.bounds,
  startHour: s.startHour,
  climate: s.climate,
  seed: s.seed,
  entryPosition: s.entryPosition ? [s.entryPosition.x, s.entryPosition.y, s.entryPosition.z] : null,
  entryYaw: s.entryYaw ?? null,
  descriptionAr: s.descriptionAr,
  disclosureAr: s.disclosureAr,
  landmarks: (s.landmarks ?? []).map((l: any) => ({
    id: l.id, kind: l.kind, nameAr: l.nameAr, position: [l.position.x, l.position.y, l.position.z], radius: l.radius, count: l.count, yaw: l.yaw,
  })),
  audioZones: (s.audioZones ?? []).map((z: any) => ({ id: z.id, ambienceId: z.ambienceId, priority: z.priority, fadeDistance: z.fadeDistance, center: [ (z.bounds.min.x+z.bounds.max.x)/2, (z.bounds.min.y+z.bounds.max.y)/2, (z.bounds.min.z+z.bounds.max.z)/2 ], min: [z.bounds.min.x,z.bounds.min.y,z.bounds.min.z], max: [z.bounds.max.x,z.bounds.max.y,z.bounds.max.z] })),
  interactions: (s.interactions ?? []).map((p: any) => ({ id: p.id, kind: p.kind, labelAr: p.labelAr, descriptionAr: p.descriptionAr, position: [p.position.x, p.position.y, p.position.z], radius: p.radius, targetRef: p.targetRef ?? null })),
  exits: (s.exits ?? []).map((p: any) => ({ id: p.id, labelAr: p.labelAr, position: [p.position.x, p.position.y, p.position.z], radius: p.radius, targetRef: p.targetRef ?? null })),
  paths: (s.paths ?? []).map((p: any) => ({ points: p.points, width: p.width, kind: p.kind })),
  props: (s.props ?? []).map((p: any) => ({ id: p.id, type: p.type, position: [p.position.x, p.position.y, p.position.z] })),
  livingProps: (s.livingProps ?? []).map((p: any) => ({ id: p.id, kind: p.kind, position: [p.position.x, p.position.y, p.position.z], yaw: p.yaw ?? 0 })),
  lifeEntities: (s.lifeEntities ?? []).map((p: any) => ({ id: p.id, kind: p.kind ?? null, position: p.position ? [p.position.x, p.position.y, p.position.z] : null })),
  importedProps: (s.importedProps ?? []).map((p: any) => ({ id: p.id, kind: p.kind, position: [p.position.x, p.position.y, p.position.z] })),
}));

const total = {
  scenes: scenes.length,
  landmarks: scenes.reduce((a, s) => a + s.landmarks.length, 0),
  audioZones: scenes.reduce((a, s) => a + s.audioZones.length, 0),
  interactions: scenes.reduce((a, s) => a + s.interactions.length, 0),
  exits: scenes.reduce((a, s) => a + s.exits.length, 0),
  paths: scenes.reduce((a, s) => a + s.paths.length, 0),
  props: scenes.reduce((a, s) => a + s.props.length, 0),
  livingProps: scenes.reduce((a, s) => a + s.livingProps.length, 0),
  lifeEntities: scenes.reduce((a, s) => a + s.lifeEntities.length, 0),
  importedProps: scenes.reduce((a, s) => a + s.importedProps.length, 0),
  audioZoneIds: [...new Set(scenes.flatMap((s) => s.audioZones.map((z: any) => z.ambienceId)))],
  landmarkKinds: scenes.flatMap((s) => s.landmarks).reduce((acc: Record<string, number>, l: any) => { acc[l.kind] = (acc[l.kind] ?? 0) + 1; return acc; }, {}),
  perScene: scenes.map((s) => ({ id: s.id, landmarks: s.landmarks.length, interactions: s.interactions.length, audioZones: s.audioZones.length, exits: s.exits.length, paths: s.paths.length, lifeEntities: s.lifeEntities.length, livingProps: s.livingProps.length })),
};
const outDir = "docs/evidence/witness-eye-20261216/forensic";
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/registry-facts.json`, JSON.stringify({ generatedAt: new Date().toISOString(), total, scenes }, null, 2), "utf8");
console.log(JSON.stringify({ ...total, perScene: undefined, audioZoneIds: undefined }, null, 1));
