/**
 * AudioRegistry — per-place sound maps for the 15 living worlds (Document D §2–§4).
 *
 * Everything here is PROCEDURAL (Web Audio synthesis inside the single
 * WorldAudio engine). No recorded files are shipped; any future recorded asset
 * must be declared in assets/audio-ledger.json with creator/sourceUrl/sha256.
 * No speech, recitation, sermon, talbiyah, chant or music is ever synthesised.
 */
import { WORLD_SCENES } from "../WorldSceneRegistry";
import { LANDMARK_BIBLE } from "./landmarkBible.generated";
import type { SurfaceKind } from "./population-types";

export type BedKind =
  | "wind-desert" | "wind-wadi" | "wind-mountain" | "wind-night"
  | "wind-town" | "wind-plain" | "wind-dawn" | "wind-soft"
  | "oasis";

export type EmitterLayer = "bed" | "human" | "animal" | "feature";

export interface SoundEmitterSpec {
  id: string;
  sceneId: string;
  landmarkId?: string;
  layer: EmitterLayer;
  assetId: string;
  position: [number, number, number];
  radiusMeters: number;
  maxDistanceMeters: number;
  attenuation: "linear" | "inverse" | "exponential";
  rolloffFactor: number;
  baseGain: number;
  reverbSend: number;
  randomizePitch?: number;
  schedule?: { minIntervalSec: number; maxIntervalSec: number; maxConcurrent: number };
  priority: number;
}

export interface ReverbZoneSpec {
  id: string;
  sceneId: string;
  landmarkId?: string;
  center: [number, number, number];
  radiusMeters: number;
  decaySec: number;
  wet: number;
}

export interface DuckingZoneSpec {
  id: string;
  sceneId: string;
  landmarkId?: string;
  center: [number, number];
  radiusMeters: number;
  gainDb: number;
}

export interface QuietZoneSpec {
  id: string;
  sceneId: string;
  landmarkId?: string;
  center: [number, number];
  radiusMeters: number;
  /** Overall gain offset inside the zone (dB). */
  masterDb: number;
  /** Human / animal layers silenced inside the zone. */
  silenceHumanAnimal: boolean;
  /** Footsteps muted inside the zone (hira cave mouth). */
  muteFootsteps?: boolean;
  labelAr: string;
}

export interface SceneAudioProfile {
  sceneId: string;
  bed: { kind: BedKind; assetId: string; gainDb: number };
  humanLayer: { enabled: boolean; gain: number; radiusMeters: number; assetId: string } | null;
  /**
   * Non-positional environmental texture. It is the second half of the
   * continuous bed (distant insects, grit, cloth or a far crowd tone), so a
   * visitor hears at least three honest layers from the entry point even
   * before walking into the range of a point emitter. Never speech or music.
   */
  texture: { assetId: string; gain: number } | null;
  emitters: SoundEmitterSpec[];
  reverbZones: ReverbZoneSpec[];
  duckingZones: DuckingZoneSpec[];
  quietZones: QuietZoneSpec[];
  surfaces: { default: SurfaceKind };
  gatheringBedId?: string;
  defaultGainDb: number;
}

const BED_ASSET: Record<BedKind, string> = {
  "wind-desert": "aud.bed.wind_desert",
  "wind-wadi": "aud.bed.wind_wadi",
  "wind-mountain": "aud.bed.wind_mountain",
  "wind-night": "aud.bed.wind_night",
  "wind-town": "aud.bed.wind_town",
  "wind-plain": "aud.bed.wind_plain",
  "wind-dawn": "aud.bed.wind_dawn",
  "wind-soft": "aud.bed.wind_soft",
  "oasis": "ambience-oasis",
};

interface SceneAudioRule {
  bed: BedKind;
  bedGainDb: number;
  defaultGainDb: number;
  humanGain: number;
  humanAsset: string;
  humanRadius: number;
  reverb: { decaySec: number; wet: number; radiusMeters: number };
  gatheringBedId?: string;
  surfaceDefault: SurfaceKind;
}

export const SCENE_AUDIO_RULES: Record<string, SceneAudioRule> = {
  "desert-camp": { bed: "wind-desert", bedGainDb: 0, defaultGainDb: 0, humanGain: 0.42, humanAsset: "aud.human.murmur_camp", humanRadius: 18, reverb: { decaySec: 0.6, wet: 0.06, radiusMeters: 70 }, surfaceDefault: "sand" },
  "badr-valley": { bed: "wind-wadi", bedGainDb: 0, defaultGainDb: 0, humanGain: 0.3, humanAsset: "aud.human.murmur_camp", humanRadius: 16, reverb: { decaySec: 1.2, wet: 0.2, radiusMeters: 64 }, gatheringBedId: "aud.gathering.far", surfaceDefault: "gravel" },
  "uhud-mountain": { bed: "wind-mountain", bedGainDb: 0, defaultGainDb: 0, humanGain: 0.16, humanAsset: "aud.human.murmur_quiet", humanRadius: 14, reverb: { decaySec: 1.6, wet: 0.18, radiusMeters: 64 }, gatheringBedId: "aud.gathering.far", surfaceDefault: "rock" },
  "khandaq-trench": { bed: "wind-night", bedGainDb: 0, defaultGainDb: 0, humanGain: 0.24, humanAsset: "aud.human.murmur_quiet", humanRadius: 12, reverb: { decaySec: 1.1, wet: 0.16, radiusMeters: 56 }, gatheringBedId: "aud.gathering.night", surfaceDefault: "mud" },
  "madinah-walk": { bed: "wind-town", bedGainDb: 0, defaultGainDb: 0, humanGain: 0.44, humanAsset: "aud.human.murmur_market", humanRadius: 20, reverb: { decaySec: 0.4, wet: 0.12, radiusMeters: 60 }, surfaceDefault: "soil" },
  "hira-cave": { bed: "wind-dawn", bedGainDb: -6, defaultGainDb: -6, humanGain: 0, humanAsset: "aud.human.murmur_quiet", humanRadius: 0, reverb: { decaySec: 2.4, wet: 0.3, radiusMeters: 10 }, surfaceDefault: "rock" },
  "hijrah-road": { bed: "wind-night", bedGainDb: 0, defaultGainDb: 0, humanGain: 0.3, humanAsset: "aud.human.murmur_camp", humanRadius: 16, reverb: { decaySec: 0.5, wet: 0.05, radiusMeters: 80 }, surfaceDefault: "sand" },
  "khaybar-oasis": { bed: "oasis", bedGainDb: 0, defaultGainDb: 0, humanGain: 0.38, humanAsset: "aud.human.murmur_oasis", humanRadius: 17, reverb: { decaySec: 0.8, wet: 0.14, radiusMeters: 64 }, surfaceDefault: "soil" },
  "hunayn-valley": { bed: "wind-wadi", bedGainDb: 0, defaultGainDb: 0, humanGain: 0.2, humanAsset: "aud.human.murmur_quiet", humanRadius: 12, reverb: { decaySec: 1.4, wet: 0.22, radiusMeters: 60 }, surfaceDefault: "gravel" },
  "tabuk-plain": { bed: "wind-plain", bedGainDb: 0, defaultGainDb: 0, humanGain: 0.28, humanAsset: "aud.human.murmur_camp", humanRadius: 14, reverb: { decaySec: 0.5, wet: 0.05, radiusMeters: 80 }, surfaceDefault: "sand" },
  "makkah-fath": { bed: "wind-town", bedGainDb: 0, defaultGainDb: 0, humanGain: 0.4, humanAsset: "aud.human.murmur_market", humanRadius: 18, reverb: { decaySec: 0.45, wet: 0.13, radiusMeters: 56 }, gatheringBedId: "aud.gathering.far", surfaceDefault: "soil" },
  "makkah-dwellings": { bed: "wind-town", bedGainDb: -3, defaultGainDb: -3, humanGain: 0.24, humanAsset: "aud.human.murmur_quiet", humanRadius: 12, reverb: { decaySec: 0.4, wet: 0.1, radiusMeters: 52 }, surfaceDefault: "soil" },
  "makkah-lanes": { bed: "wind-town", bedGainDb: 0, defaultGainDb: 0, humanGain: 0.3, humanAsset: "aud.human.murmur_quiet", humanRadius: 13, reverb: { decaySec: 0.35, wet: 0.15, radiusMeters: 48 }, surfaceDefault: "soil" },
  "arafat-plain": { bed: "wind-plain", bedGainDb: 0, defaultGainDb: 0, humanGain: 0.2, humanAsset: "aud.human.murmur_quiet", humanRadius: 15, reverb: { decaySec: 0.5, wet: 0.05, radiusMeters: 80 }, gatheringBedId: "aud.gathering.plain", surfaceDefault: "sand" },
  "madinah-closing": { bed: "wind-soft", bedGainDb: -6, defaultGainDb: -6, humanGain: 0.12, humanAsset: "aud.human.murmur_quiet", humanRadius: 10, reverb: { decaySec: 0.8, wet: 0.08, radiusMeters: 50 }, surfaceDefault: "soil" },
};

const REFLECTION_DUCK_DB: Record<string, number> = {
  "badr-valley": -6, "uhud-mountain": -6, "khandaq-trench": -6, "arafat-plain": -5, "hunayn-valley": -4, "tabuk-plain": -5,
};

function buildSceneAudioProfile(sceneId: string): SceneAudioProfile {
  const scene = WORLD_SCENES.find((s) => s.id === sceneId);
  const rule = SCENE_AUDIO_RULES[sceneId];
  if (!scene || !rule) throw new Error(`Missing audio rule for ${sceneId}`);
  const emitters: SoundEmitterSpec[] = [];
  const ducking: DuckingZoneSpec[] = [];
  const quiet: QuietZoneSpec[] = [];
  let serial = 0;
  const nextId = (prefix: string) => `em-${sceneId}-${prefix}-${serial++}`;

  for (const entry of LANDMARK_BIBLE) {
    if (entry.sceneId !== sceneId) continue;
    const [x, y, z] = (() => {
      const lm = (scene.landmarks ?? []).find((l) => l.id === entry.id);
      return lm ? [lm.position.x, lm.position.y, lm.position.z] : [entry.x, 2, entry.z];
    })();
    const layers = entry.sound.layers;
    const kind = entry.kind;

    const sceneHasPool = (scene.landmarks ?? []).some((l) => l.kind === "oasis-pool");
    if (kind === "oasis-pool" || (layers.includes("water") && !sceneHasPool)) {
      emitters.push({ id: nextId("water"), sceneId, landmarkId: entry.id, layer: "feature", assetId: "aud.feature.water", position: [x, y + 0.2, z], radiusMeters: 20, maxDistanceMeters: 36, attenuation: "linear", rolloffFactor: 1, baseGain: 0.55, reverbSend: 0.15, priority: 1 });
    }
    if (kind === "palm-grove" || layers.includes("palm")) {
      emitters.push({ id: nextId("palm"), sceneId, landmarkId: entry.id, layer: "feature", assetId: "aud.feature.palm", position: [x, y + 4, z], radiusMeters: 16, maxDistanceMeters: 32, attenuation: "exponential", rolloffFactor: 1.2, baseGain: 0.3, reverbSend: 0.08, priority: 5 });
    }
    if (layers.includes("market")) {
      emitters.push({ id: nextId("market"), sceneId, landmarkId: entry.id, layer: "human", assetId: "aud.human.murmur_market", position: [x, y + 1.5, z], radiusMeters: 18, maxDistanceMeters: 34, attenuation: "linear", rolloffFactor: 1, baseGain: 0.42, reverbSend: 0.1, priority: 2 });
    } else if (layers.includes("human") && entry.human.high > 0 && rule.humanGain > 0) {
      emitters.push({ id: nextId("human"), sceneId, landmarkId: entry.id, layer: "human", assetId: rule.humanAsset, position: [x, y + 1.5, z], radiusMeters: 14, maxDistanceMeters: 28, attenuation: "linear", rolloffFactor: 1, baseGain: Math.min(0.4, rule.humanGain), reverbSend: 0.08, priority: 4 });
    }
    if (layers.includes("animal") || entry.animal.high > 0) {
      const sp = entry.animal.species;
      const assetId = sp.includes("camel-dromedary") ? "aud.animal.camel" : sp.includes("donkey") ? "aud.animal.donkey" : sp.includes("arabian-horse") ? "aud.animal.horse" : sp.includes("sheep") || sp.includes("goat") ? "aud.animal.sheep_goat" : "aud.animal.birds";
      emitters.push({ id: nextId("animal"), sceneId, landmarkId: entry.id, layer: "animal", assetId, position: [x, y + 1, z], radiusMeters: 16, maxDistanceMeters: 36, attenuation: "exponential", rolloffFactor: 1.5, baseGain: 0.26, reverbSend: 0.08, randomizePitch: 0.08, schedule: { minIntervalSec: 4, maxIntervalSec: 10, maxConcurrent: 2 }, priority: 6 });
    }
    if (layers.includes("rock")) {
      emitters.push({ id: nextId("rock"), sceneId, landmarkId: entry.id, layer: "feature", assetId: "aud.feature.rock_wind", position: [x, y + 2, z], radiusMeters: 18, maxDistanceMeters: 34, attenuation: "exponential", rolloffFactor: 1.4, baseGain: 0.24, reverbSend: 0.18, priority: 7 });
    }
    if (layers.includes("cloth") && kind === "market-stalls") {
      emitters.push({ id: nextId("cloth"), sceneId, landmarkId: entry.id, layer: "feature", assetId: "aud.feature.cloth", position: [x, y + 2, z], radiusMeters: 12, maxDistanceMeters: 24, attenuation: "exponential", rolloffFactor: 1.6, baseGain: 0.2, reverbSend: 0.05, priority: 8 });
    }
    if (kind === "cave-entrance") {
      emitters.push({ id: nextId("cave"), sceneId, landmarkId: entry.id, layer: "feature", assetId: "aud.feature.cave_echo", position: [x, y + 1, z], radiusMeters: 6, maxDistanceMeters: 15, attenuation: "exponential", rolloffFactor: 2, baseGain: 0.16, reverbSend: 0.3, priority: 3 });
    }
    if (kind === "library-portico") {
      emitters.push({ id: nextId("scribe"), sceneId, landmarkId: entry.id, layer: "feature", assetId: "aud.feature.quill", position: [x, y + 1, z], radiusMeters: 8, maxDistanceMeters: 16, attenuation: "exponential", rolloffFactor: 1.8, baseGain: 0.16, reverbSend: 0.08, priority: 9 });
    }
    if (kind === "mosque-arcade") {
      emitters.push({ id: nextId("mosque"), sceneId, landmarkId: entry.id, layer: "human", assetId: "aud.human.mosque_presence", position: [x, y + 1.5, z], radiusMeters: 15, maxDistanceMeters: 26, attenuation: "linear", rolloffFactor: 1, baseGain: sceneId === "madinah-closing" ? 0.14 : 0.28, reverbSend: 0.16, priority: 2 });
    }
    if (layers.includes("fire") && !entry.sound.text.includes("لا نار")) {
      // fire emitters come from scene props below (real campfire positions), not landmarks
    }
    if (entry.quiet === "reflection") {
      ducking.push({ id: `duck-${entry.id}`, sceneId, landmarkId: entry.id, center: [entry.x, entry.z], radiusMeters: entry.id.includes("badr") || entry.id.includes("khandaq") ? 12 : entry.id.includes("uhud") ? 15 : 12, gainDb: REFLECTION_DUCK_DB[sceneId] ?? -5 });
    }
  }

  // Campfire emitters at authored prop positions.
  for (const prop of scene.props ?? []) {
    if (prop.type === "campfire" && sceneId !== "hira-cave" && sceneId !== "madinah-closing") {
      emitters.push({ id: nextId("fire"), sceneId, layer: "feature", assetId: "aud.feature.fire", position: [prop.position.x, prop.position.y + 0.5, prop.position.z], radiusMeters: 12, maxDistanceMeters: 28, attenuation: "exponential", rolloffFactor: 2, baseGain: 0.4, reverbSend: 0.06, priority: 3 });
    }
  }
  // Always-available distant birds (sound only, no meshes) for open scenes.
  if (["hira-cave", "uhud-mountain", "hunayn-valley", "tabuk-plain", "arafat-plain", "khaybar-oasis"].includes(sceneId)) {
    emitters.push({ id: nextId("birds"), sceneId, layer: "animal", assetId: "aud.animal.birds", position: [scene.entryPosition.x + 26, 14, scene.entryPosition.z - 30], radiusMeters: 40, maxDistanceMeters: 90, attenuation: "linear", rolloffFactor: 0.5, baseGain: sceneId === "hira-cave" ? 0.12 : 0.18, reverbSend: 0.05, randomizePitch: 0.1, schedule: { minIntervalSec: 6, maxIntervalSec: 16, maxConcurrent: 2 }, priority: 10 });
  }

  // Reverb zone (one per scene — shared convolver inside WorldAudio).
  const reverbZones: ReverbZoneSpec[] = [{
    id: `reverb-${sceneId}`, sceneId,
    landmarkId: sceneId === "hira-cave" ? "lm-hira-cave" : undefined,
    center: [scene.entryPosition.x, scene.entryPosition.y + 2, scene.entryPosition.z],
    radiusMeters: rule.reverb.radiusMeters, decaySec: rule.reverb.decaySec, wet: rule.reverb.wet,
  }];

  // Quiet zones.
  if (sceneId === "hira-cave") {
    const cave = (scene.landmarks ?? []).find((l) => l.kind === "cave-entrance");
    if (cave) {
      quiet.push({ id: "quiet-hira-cave", sceneId, landmarkId: cave.id, center: [cave.position.x, cave.position.z], radiusMeters: 20, masterDb: -6, silenceHumanAnimal: true, muteFootsteps: true, labelAr: "صمت مُصمَّم داخل 20 م من فتحة الكهف" });
    }
  }
  if (sceneId === "madinah-closing") {
    const arcade = (scene.landmarks ?? []).find((l) => l.kind === "mosque-arcade");
    if (arcade) {
      ducking.push({ id: "duck-closing-arcade", sceneId, landmarkId: arcade.id, center: [arcade.position.x, arcade.position.z], radiusMeters: 15, gainDb: -7 });
    }
    quiet.push({ id: "quiet-closing", sceneId, center: [0, 0], radiusMeters: 180, masterDb: -6, silenceHumanAnimal: false, labelAr: "سكينة ختامية — حركة بشرية هادئة في الخلفية فقط" });
  }
  // Mosque ducking (not a forbidden zone; quiet respect only).
  const mosque = (scene.landmarks ?? []).find((l) => l.kind === "mosque-arcade" && sceneId === "madinah-walk");
  if (mosque) {
    ducking.push({ id: "duck-madinah-mosque", sceneId, landmarkId: mosque.id, center: [mosque.position.x, mosque.position.z], radiusMeters: 15, gainDb: -7 });
    const scribeEast = (scene.landmarks ?? []).find((l) => l.kind === "library-portico");
    if (scribeEast) ducking.push({ id: "duck-scribes", sceneId, landmarkId: scribeEast.id, center: [scribeEast.position.x, scribeEast.position.z], radiusMeters: 8, gainDb: -4 });
  }

  // Sort emitters by priority and cap at the desktop-high ceiling (8).
  emitters.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  const capped = emitters.slice(0, 8);

  return {
    sceneId,
    bed: { kind: rule.bed, assetId: BED_ASSET[rule.bed], gainDb: rule.bedGainDb },
    humanLayer: rule.humanGain > 0 ? { enabled: true, gain: rule.humanGain, radiusMeters: rule.humanRadius, assetId: rule.humanAsset } : null,
    // A quiet, scene-wide environmental texture: grit, cloth or distant air.
    // It is deliberately non-speech, non-music and lower than the bed.
    texture: {
      assetId: `aud.texture.${sceneId}`,
      gain: sceneId === "hira-cave" ? 0.045 : sceneId === "madinah-closing" ? 0.05 : 0.1,
    },
    emitters: capped,
    reverbZones,
    duckingZones: ducking,
    quietZones: quiet,
    surfaces: { default: rule.surfaceDefault },
    gatheringBedId: rule.gatheringBedId,
    defaultGainDb: rule.defaultGainDb,
  };
}

export const SCENE_AUDIO_PROFILES: Record<string, SceneAudioProfile> = Object.fromEntries(
  WORLD_SCENES.map((scene) => [scene.id, buildSceneAudioProfile(scene.id)]),
);

export function getSceneAudioProfile(sceneId: string): SceneAudioProfile | null {
  return SCENE_AUDIO_PROFILES[sceneId] ?? null;
}

export const EMITTER_CAPS = { "desktop-high": 8, balanced: 5, "mobile-low": 3 } as const;

/**
 * Pure planning helper used by WorldAudio and by the contract tests:
 * picks the emitters active for a tier / sensory-reduced mode.
 */
export function planSceneAudio(
  sceneId: string,
  tier: "desktop-high" | "balanced" | "mobile-low",
  sensoryReduced = false,
): { bedAssetId: string; emitters: SoundEmitterSpec[]; maxLayers: number } | null {
  const profile = SCENE_AUDIO_PROFILES[sceneId];
  if (!profile) return null;
  if (sensoryReduced) {
    const nearestFeature = profile.emitters.find((e) => e.layer === "feature") ?? null;
    return { bedAssetId: profile.bed.assetId, emitters: nearestFeature ? [nearestFeature] : [], maxLayers: 2 };
  }
  const cap = EMITTER_CAPS[tier];
  // Mobile-low keeps the bed + the single highest-priority feature emitter only.
  const emitters = tier === "mobile-low"
    ? profile.emitters.slice(0, 1)
    : profile.emitters.slice(0, cap);
  return { bedAssetId: profile.bed.assetId, emitters, maxLayers: tier === "desktop-high" ? 5 : tier === "balanced" ? 3 : 2 };
}

/** Surface routing for footsteps (replaces the old hard-coded "sand"). */
export function resolveStepSurface(sceneId: string, x: number, z: number): SurfaceKind {
  const scene = WORLD_SCENES.find((s) => s.id === sceneId);
  const profile = SCENE_AUDIO_PROFILES[sceneId];
  if (!scene || !profile) return "sand";
  // Specific surfaces win over broad ground covers when their zones overlap
  // (e.g. the pool's mud margin inside the grove's soil).
  const SURFACE_PRIORITY: Record<string, number> = {
    "oasis-pool": 6, "mosque-arcade": 5, "stone-fortress": 5, "library-portico": 4,
    "mud-wall": 3, "rock-outcrop": 3, "waypoint-cairn": 2, "market-stalls": 1,
    "street-props": 1, "palm-grove": 0,
  };
  let best: { surface: SurfaceKind; score: number } | null = null;
  for (const lm of scene.landmarks ?? []) {
    const d = Math.hypot(x - lm.position.x, z - lm.position.z);
    const r = (lm.radius ?? 4) * 1.15 + 1.5;
    if (d > r) continue;
    let surface: SurfaceKind | null = null;
    switch (lm.kind) {
      case "oasis-pool": surface = "mud"; break;
      case "stone-fortress": surface = "stone"; break;
      case "mosque-arcade": surface = "stone"; break;
      case "library-portico": surface = "wood"; break;
      case "mud-wall": surface = "mud"; break;
      case "market-stalls": surface = "soil"; break;
      case "palm-grove": surface = "soil"; break;
      case "rock-outcrop": surface = "rock"; break;
      case "waypoint-cairn": surface = "gravel"; break;
      case "street-props": surface = "soil"; break;
      default: surface = null;
    }
    if (!surface) continue;
    const score = (SURFACE_PRIORITY[lm.kind] ?? 0) * 1000 - d;
    if (!best || score > best.score) best = { surface, score };
  }
  return best?.surface ?? profile.surfaces.default;
}

/** All procedural audio asset ids referenced by the registry (for the ledger test). */
export function listAudioAssetIds(): string[] {
  const ids = new Set<string>();
  for (const p of Object.values(SCENE_AUDIO_PROFILES)) {
    ids.add(p.bed.assetId);
    if (p.humanLayer) ids.add(p.humanLayer.assetId);
    for (const e of p.emitters) ids.add(e.assetId);
    if (p.gatheringBedId) ids.add(p.gatheringBedId);
  }
  return [...ids].sort();
}

export const STEP_SURFACES: Array<{ surface: SurfaceKind; labelAr: string; lowpass: number; decay: number; gain: number }> = [
  { surface: "sand", labelAr: "رمل", lowpass: 0.1, decay: 0.24, gain: 1.9 },
  { surface: "gravel", labelAr: "حصى", lowpass: 0.22, decay: 0.2, gain: 2.2 },
  { surface: "rock", labelAr: "صخر", lowpass: 0.32, decay: 0.16, gain: 2.5 },
  { surface: "mud", labelAr: "طين", lowpass: 0.07, decay: 0.3, gain: 1.6 },
  { surface: "stone", labelAr: "حجر", lowpass: 0.38, decay: 0.15, gain: 2.7 },
  { surface: "wood", labelAr: "خشب", lowpass: 0.28, decay: 0.18, gain: 2.3 },
  { surface: "soil", labelAr: "تراب", lowpass: 0.14, decay: 0.22, gain: 2.0 },
];
