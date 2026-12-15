/**
 * SceneManifest → SceneSubject adapter (P03a).
 *
 * The scene package owns the stable subject IDs; this adapter is the single
 * place that derives them from the authored manifest. It lives in the scene
 * layer (it imports the manifest schema and the world package) so the
 * dependency direction stays `scene -> history` only.
 */
import { parseSceneManifest, type SceneManifest } from "@shared/seerah/scene-manifest";
import {
  SceneSubjectIndex,
  sceneSubjectId,
  type SceneSubject,
  type SceneSubjectCategory,
} from "@shared/seerah/subject-index";

/** Derive every stable scene subject from a validated manifest. */
export function sceneSubjectsFromManifest(manifest: SceneManifest): SceneSubject[] {
  const sceneId = manifest.id;
  const three = manifest.runtime.three;
  const subjects: SceneSubject[] = [];
  const push = (category: SceneSubjectCategory, localId: string, label: string): void => {
    subjects.push({ category, sceneId, localId, label, id: sceneSubjectId(category, sceneId, localId) });
  };

  // Anchors: interactive stations, landmarks, life entities, imported props and
  // audio zones are all stable scene anchors the Source Lens can highlight.
  for (const entry of [...three.exits, ...three.interactions]) push("anchor", entry.id, `${entry.kind}: ${entry.labelAr}`);
  for (const landmark of three.landmarks) push("anchor", landmark.id, `landmark: ${landmark.kind}`);
  for (const life of three.lifeEntities) push("anchor", life.id, `life: ${life.animationType}`);
  for (const prop of three.importedProps) push("anchor", prop.id, `imported: ${prop.kind}`);
  for (const zone of three.audioZones) push("anchor", zone.id, `audio: ${zone.ambienceId}`);

  // Props: static and living placed props.
  for (const prop of three.props) push("prop", prop.id, `prop: ${prop.type}`);
  for (const prop of three.livingProps) push("prop", prop.id, `living: ${prop.kind}`);

  // Population groups and camera anchors.
  for (const group of manifest.populations) push("group", group.id, `population: ${group.kind}`);
  for (const preset of manifest.cameraPresets) push("camera", preset.id, `camera: ${preset.mode}`);

  return subjects;
}

/** Build the immutable subject index for a raw manifest object. */
export function sceneSubjectIndexFromManifest(raw: unknown): SceneSubjectIndex {
  const manifest = parseSceneManifest(raw);
  return new SceneSubjectIndex(manifest.id, sceneSubjectsFromManifest(manifest));
}
