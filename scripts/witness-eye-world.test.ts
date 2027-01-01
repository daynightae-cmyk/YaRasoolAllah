/**
 * Witness Eye — living-world contracts (Document E Phases 3–6, T-AU/T-AN matrix).
 *
 * Covers:
 *  - per-place audio profiles (15 scenes), oasis bed for khaybar, quiet zones, caps;
 *  - audio ledger transparency (procedural only, no speech/recitation);
 *  - real WorldAudio behaviour under a deterministic fake AudioContext
 *    (yieldToRecitation, visibilitychange, Sensory reduced, mute/volume, layers);
 *  - honest rig/clip reports (no clip PASS → no rigged AnimationMixer);
 *  - static GLB species stay static; no weapons/combat roles/forbidden names;
 *  - realism profiles for 15 scenes + Seerah pages;
 *  - 75/75 landmark interaction coverage;
 *  - single engine law (one renderer/loop/loader/audio/road).
 */
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";

import { WORLD_SCENES } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import {
  SCENE_AUDIO_PROFILES,
  getSceneAudioProfile,
  planSceneAudio,
  resolveStepSurface,
  listAudioAssetIds,
  EMITTER_CAPS,
} from "../client/src/visual-golden/components/seerah/world/population/AudioRegistry";
import {
  SCENE_REALISM_PROFILES,
  SEERAH_PAGE_REALISM_PROFILES,
} from "../client/src/visual-golden/components/seerah/world/population/RealismRegistry";
import {
  ANIMAL_SPECIES,
  AMBIENT_ANIMAL_FIGURES,
  DISTANT_GATHERINGS,
  NPC_ARCHETYPES,
  SCENE_POPULATION_PROFILES,
  createScenePopulationDefinitions,
  getDistantGathering,
  getPopulationProfile,
  isInsideExcludedZone,
  validateNoProminentIndividual,
} from "../client/src/visual-golden/components/seerah/world/population/PopulationRegistry";
import {
  CLIP_VALIDATION_REPORTS,
  canUseClip,
  listUsableRiggedAssets,
} from "../client/src/visual-golden/components/seerah/world/population/RigRegistry";
import {
  buildLandmarkInteractionBindings,
  landmarkInteractionCoverage,
} from "../client/src/visual-golden/components/seerah/world/population/LandmarkInteractions";
import { WorldAudio } from "../client/src/visual-golden/components/seerah/world/WorldAudio";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");
const worldDir = join(repoRoot, "client/src/visual-golden/components/seerah/world");

// ---------------------------------------------------------------------------
// Minimal deterministic Web Audio stub (one context per WorldAudio instance).
// ---------------------------------------------------------------------------
class FakeParam {
  value = 0;
  setTargetAtTime(v: number) { this.value = v; }
  setValueAtTime(v: number) { this.value = v; }
  cancelScheduledValues() { /* no-op */ }
}
class FakeNode {
  outputs: unknown[] = [];
  connect(dest: unknown) { this.outputs.push(dest); return dest; }
  disconnect() { this.outputs = []; }
}
class FakeGainNode extends FakeNode { gain = new FakeParam(); }
class FakeSourceNode extends FakeNode {
  buffer: unknown = null;
  loop = false;
  playbackRate = new FakeParam();
  onended: (() => void) | null = null;
  started = false;
  stopped = false;
  start() { this.started = true; }
  stop() { this.stopped = true; }
}
class FakePannerNode extends FakeNode {
  panningModel = "equalpower";
  distanceModel = "inverse";
  rolloffFactor = 1;
  refDistance = 1;
  maxDistance = 10000;
  coneInnerAngle = 360;
  coneOuterAngle = 360;
  coneOuterGain = 1;
  positionX = new FakeParam();
  positionY = new FakeParam();
  positionZ = new FakeParam();
}
class FakeConvolverNode extends FakeNode { buffer: unknown = null; }
class FakeBuffer {
  channels: Float32Array[];
  constructor(channels: number, length: number, public sampleRate: number) {
    this.channels = Array.from({ length: channels }, () => new Float32Array(length));
  }
  getChannelData(i: number) { return this.channels[i]; }
}
const audioContexts: FakeAudioContext[] = [];
class FakeAudioContext {
  state: "suspended" | "running" | "closed" = "suspended";
  sampleRate = 48000;
  currentTime = 0;
  destination = new FakeNode();
  listener: Record<string, unknown> = {
    positionX: new FakeParam(), positionY: new FakeParam(), positionZ: new FakeParam(),
    forwardX: new FakeParam(), forwardY: new FakeParam(), forwardZ: new FakeParam(),
    upX: new FakeParam(), upY: new FakeParam(), upZ: new FakeParam(),
  };
  sources: FakeSourceNode[] = [];
  constructor() { audioContexts.push(this); }
  createGain() { return new FakeGainNode(); }
  createBufferSource() { const s = new FakeSourceNode(); this.sources.push(s); return s; }
  createBuffer(channels: number, length: number, rate: number) { return new FakeBuffer(channels, length, rate); }
  createPanner() { return new FakePannerNode(); }
  createConvolver() { return new FakeConvolverNode(); }
  resume() { this.state = "running"; return Promise.resolve(); }
  suspend() { this.state = "suspended"; return Promise.resolve(); }
  close() { this.state = "closed"; return Promise.resolve(); }
}

const listeners = new Map<string, Set<(e: unknown) => void>>();
const docStub = {
  hidden: false,
  addEventListener(type: string, fn: (e: unknown) => void) {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type)!.add(fn);
  },
  removeEventListener(type: string, fn: (e: unknown) => void) { listeners.get(type)?.delete(fn); },
};
const winStub = {
  AudioContext: FakeAudioContext,
  addEventListener(type: string, fn: (e: unknown) => void) {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type)!.add(fn);
  },
  removeEventListener(type: string, fn: (e: unknown) => void) { listeners.get(type)?.delete(fn); },
  dispatchEvent(event: { type: string; detail?: unknown }) {
    for (const fn of listeners.get(event.type) ?? []) fn(event);
    return true;
  },
};
class FakeCustomEvent {
  type: string;
  detail: unknown;
  constructor(type: string, init?: { detail?: unknown }) { this.type = type; this.detail = init?.detail; }
}
const g = globalThis as Record<string, unknown>;
let savedWindow: unknown; let savedDocument: unknown; let savedCustomEvent: unknown;
before(() => {
  savedWindow = g.window; savedDocument = g.document; savedCustomEvent = g.CustomEvent;
  g.window = winStub; g.document = docStub; g.CustomEvent = FakeCustomEvent;
});
after(() => {
  g.window = savedWindow; g.document = savedDocument; g.CustomEvent = savedCustomEvent;
  listeners.clear();
});

function playerAt(x: number, z: number) {
  return { position: new THREE.Vector3(x, 2, z), velocity: new THREE.Vector3(), yaw: 0, pitch: 0, onGround: true, sprinting: false, crouching: false };
}

async function bootAudio(sceneId: string, tier: "high" | "balanced" | "low" = "high") {
  const audio = new WorldAudio();
  await audio.initialize({ sceneId, graphicsTier: tier, audioProfile: getSceneAudioProfile(sceneId) });
  audio.onUserGesture();
  await Promise.resolve();
  return audio;
}

// ---------------------------------------------------------------------------
// T-AU — audio registry & ledger
// ---------------------------------------------------------------------------
describe("Witness Eye audio registry (T-AU-01/06/07/08/12)", () => {
  it("defines a complete per-place profile for all 15 scenes", () => {
    assert.equal(Object.keys(SCENE_AUDIO_PROFILES).length, 15);
    for (const scene of WORLD_SCENES) {
      const profile = getSceneAudioProfile(scene.id)!;
      assert.ok(profile, `audio profile missing for ${scene.id}`);
      assert.ok(profile.bed.assetId, `${scene.id} bed asset`);
      const layers = 1 + (profile.humanLayer ? 1 : 0) + profile.emitters.length;
      assert.ok(layers >= 3, `${scene.id} has ${layers} audio layers (needs ≥3 incl. bed)`);
      assert.ok(profile.texture && profile.texture.gain > 0, `${scene.id} needs a non-positional environmental texture`);
      assert.ok(profile.reverbZones.length === 1, `${scene.id} has exactly one shared reverb zone`);
      assert.ok(profile.emitters.length <= EMITTER_CAPS["desktop-high"], `${scene.id} emitter ceiling`);
    }
  });

  it("wires the oasis bed and a point water emitter at lm-khaybar-pool (T-AU-06)", () => {
    const profile = getSceneAudioProfile("khaybar-oasis")!;
    assert.equal(profile.bed.assetId, "ambience-oasis", "khaybar-oasis must use ambience-oasis as its bed");
    const water = profile.emitters.find((e) => e.assetId === "aud.feature.water");
    assert.ok(water, "water emitter must exist");
    assert.equal(water!.landmarkId, "lm-khaybar-pool");
    const pool = WORLD_SCENES.find((s) => s.id === "khaybar-oasis")!.landmarks!.find((l) => l.id === "lm-khaybar-pool")!;
    assert.ok(Math.hypot(water!.position[0] - pool.position.x, water!.position[2] - pool.position.z) < 0.01, "water emitter sits at the pool");
    assert.equal(water!.attenuation, "linear");
    assert.ok(water!.maxDistanceMeters >= 30);
  });

  it("keeps hira cave silent inside 20 m and the closing scene quiet", () => {
    const hira = getSceneAudioProfile("hira-cave")!;
    const cave = WORLD_SCENES.find((s) => s.id === "hira-cave")!.landmarks!.find((l) => l.kind === "cave-entrance")!;
    const quiet = hira.quietZones.find((q) => q.radiusMeters >= 20);
    assert.ok(quiet, "hira needs a ≥20 m quiet zone");
    assert.equal(quiet!.silenceHumanAnimal, true);
    assert.equal(quiet!.muteFootsteps, true);
    assert.equal(quiet!.masterDb, -6);
    assert.equal(hira.humanLayer, null, "no human layer in hira");
    for (const e of hira.emitters) {
      if (e.layer === "human" || e.layer === "animal") {
        const dist = Math.hypot(e.position[0] - cave.position.x, e.position[2] - cave.position.z);
        assert.ok(dist > 20, `${e.id} human/animal emitter at ${dist.toFixed(1)} m from the cave`);
      }
    }
    const closing = getSceneAudioProfile("madinah-closing")!;
    assert.ok(closing.defaultGainDb <= -6, "closing scene trims overall gain by -6 dB");
    assert.equal(closing.quietZones.some((q) => q.silenceHumanAnimal), false, "closing keeps quiet human presence (background only)");
    assert.equal(closing.emitters.some((e) => e.assetId === "aud.feature.fire"), false, "no fire in the closing scene");
    assert.equal(closing.duckingZones.some((d) => d.gainDb === -7), true, "arcade ducking -7 dB");
  });

  it("caps emitters and layers per tier and under Sensory reduced (T-AU-04 data)", () => {
    for (const scene of WORLD_SCENES) {
      for (const tier of ["desktop-high", "balanced", "mobile-low"] as const) {
        const plan = planSceneAudio(scene.id, tier)!;
        assert.ok(plan.emitters.length <= EMITTER_CAPS[tier]);
        if (tier === "mobile-low") assert.ok(plan.emitters.length <= 1, "mobile-low: bed + one emitter");
      }
      const reduced = planSceneAudio(scene.id, "desktop-high", true)!;
      assert.ok(reduced.emitters.length <= 1, "sensory reduced keeps at most one feature emitter");
      assert.ok(reduced.emitters.every((e) => e.layer === "feature"), "no human/animal emitters under sensory reduced");
      assert.equal(reduced.maxLayers, 2);
    }
  });

  it("routes footsteps by surface instead of a hard-coded sand", () => {
    const surfaces = new Set<string>();
    for (const scene of WORLD_SCENES) {
      const lm = scene.landmarks![0];
      surfaces.add(resolveStepSurface(scene.id, lm.position.x, lm.position.z));
    }
    assert.ok(surfaces.size >= 3, `expected multiple surfaces, got ${[...surfaces].join(",")}`);
    const pool = WORLD_SCENES.find((s) => s.id === "khaybar-oasis")!.landmarks!.find((l) => l.kind === "oasis-pool")!;
    assert.equal(resolveStepSurface("khaybar-oasis", pool.position.x + 1, pool.position.z), "mud");
    const mosque = WORLD_SCENES.find((s) => s.id === "madinah-walk")!.landmarks!.find((l) => l.kind === "mosque-arcade")!;
    assert.equal(resolveStepSurface("madinah-walk", mosque.position.x, mosque.position.z), "stone");
    assert.equal(resolveStepSurface("madinah-walk", 250, 250), "soil");
  });

  it("documents every procedural asset in assets/audio-ledger.json (T-AU-08)", () => {
    const ledger = JSON.parse(read("assets/audio-ledger.json")) as { schemaVersion: string; assets: Array<Record<string, unknown>> };
    assert.equal(ledger.schemaVersion, "1.0.0");
    const ids = new Set(ledger.assets.map((a) => a.id as string));
    for (const id of listAudioAssetIds()) {
      assert.ok(ids.has(id), `audio asset ${id} missing from ledger`);
    }
    for (const legacy of ["ambience-desert-wind", "ambience-camp", "ambience-market", "ambience-oasis"]) {
      assert.ok(ids.has(legacy), `legacy recipe ${legacy} missing from ledger`);
    }
    for (const asset of ledger.assets) {
      assert.equal(asset.speech, false, `${asset.id}: speech must be false`);
      assert.ok(asset.kind === "procedural" || asset.kind === "recorded");
      if (asset.kind === "recorded") {
        assert.ok(asset.creator && asset.sourceUrl && asset.sha256, `${asset.id}: recorded assets need creator/sourceUrl/sha256`);
      }
      assert.doesNotMatch(String(asset.id), /speech|recitation|sermon|talbiyah|chant|music|song/i);
      assert.equal(asset.religiousReview, "PASS");
    }
    assert.ok(ledger.assets.length >= 35);
  });
});

// ---------------------------------------------------------------------------
// WorldAudio behaviour
// ---------------------------------------------------------------------------
describe("WorldAudio behaviour (T-AU-02/03/04/05/06/07)", () => {
  it("starts silent until a gesture, then builds bed + layers for the scene", async () => {
    const audio = await bootAudio("khaybar-oasis", "high");
    const state = audio.getState();
    assert.equal(state.unlocked, true);
    assert.equal(state.bedAssetId, "ambience-oasis");
    assert.equal(state.sceneId, "khaybar-oasis");
    const layers = audio.getActiveLayers();
    assert.ok(layers.some((l) => l.layer === "bed" && l.id === "ambience-oasis"));
    assert.ok(layers.some((l) => l.id === "aud.texture.khaybar-oasis"), "scene-wide texture is audible from entry");
    assert.ok(layers.length >= 3, `expected ≥3 audible layers at entry, got ${layers.length}`);
    assert.ok(layers.every((l) => l.source === "procedural"));
    audio.dispose();
  });

  it("keeps three audible entry layers in the FAR Makkah-Fath scene", async () => {
    const audio = await bootAudio("makkah-fath", "balanced");
    const layers = audio.getActiveLayers();
    assert.ok(layers.some((layer) => layer.layer === "bed"));
    assert.ok(layers.some((layer) => layer.id === "aud.texture.makkah-fath"), "the non-verbal scene texture is audible at entry");
    assert.ok(layers.some((layer) => layer.layer === "human" && layer.gain > 0.005), "quiet non-verbal crowd ambience starts immediately in the FAR scene");
    assert.ok(layers.length >= 3, `expected ≥3 active layers at entry, got ${layers.length}`);
    audio.dispose();
  });

  it("activates the water emitter near the pool and drops it when far away", async () => {
    const audio = await bootAudio("khaybar-oasis", "high");
    const pool = WORLD_SCENES.find((s) => s.id === "khaybar-oasis")!.landmarks!.find((l) => l.id === "lm-khaybar-pool")!;
    audio.updateListener(playerAt(pool.position.x + 3, pool.position.z));
    audio.updateZones(playerAt(pool.position.x + 3, pool.position.z));
    audio.update(0.016);
    assert.ok(audio.getActiveLayers().some((l) => l.id === "aud.feature.water" && l.gain > 0.05), "water layer audible at the pool");
    audio.updateListener(playerAt(pool.position.x + 80, pool.position.z + 80));
    audio.updateZones(playerAt(pool.position.x + 80, pool.position.z + 80));
    assert.equal(audio.getActiveLayers().some((l) => l.id === "aud.feature.water"), false, "water layer drops out of range");
    audio.dispose();
  });

  it("yields completely to documented recitation within ~1 s and resumes on release (T-AU-02)", async () => {
    const audio = await bootAudio("madinah-walk", "high");
    assert.equal(audio.isYielding(), false);
    audio.yieldToRecitation("quran", "quran");
    assert.equal(audio.isYielding(), true);
    assert.equal(audio.getState().yielding, true);
    await audio.playEnvironmental("cloth", new THREE.Vector3(0, 2, 0));
    assert.equal(audio.getState().activeOneShots, 0, "one-shots are blocked while yielding");
    audio.yieldToRecitation("documented-narration");
    audio.releaseRecitationYield("quran");
    assert.equal(audio.isYielding(), true, "still yielded while another source is active");
    audio.releaseRecitationYield("documented-narration");
    assert.equal(audio.isYielding(), false);
    audio.dispose();
  });

  it("pauses on visibilitychange and resumes only after a gesture (T-AU-03)", async () => {
    const audio = await bootAudio("desert-camp", "high");
    const ctx = audioContexts[audioContexts.length - 1];
    assert.equal(ctx.state, "running");
    docStub.hidden = true;
    for (const fn of listeners.get("visibilitychange") ?? []) fn({});
    await Promise.resolve();
    assert.equal(ctx.state, "suspended");
    docStub.hidden = false;
    for (const fn of listeners.get("visibilitychange") ?? []) fn({});
    await Promise.resolve();
    assert.equal(ctx.state, "running");
    audio.dispose();
    assert.equal((listeners.get("visibilitychange") ?? new Set()).size, 0, "listener removed on dispose");
  });

  it("Sensory reduced keeps bed + one feature and blocks one-shots (T-AU-04)", async () => {
    const audio = await bootAudio("madinah-walk", "high");
    audio.updateListener(playerAt(0, 30));
    audio.updateZones(playerAt(0, 30));
    audio.setSensoryReduced(true);
    assert.equal(audio.getState().sensoryReduced, true);
    const layers = audio.getActiveLayers();
    assert.ok(layers.some((l) => l.layer === "bed"));
    assert.ok(layers.filter((l) => l.layer !== "bed").length <= 1, "at most one non-bed layer under Sensory reduced");
    assert.equal(layers.some((l) => l.layer === "human" || l.layer === "animal"), false);
    await audio.playEnvironmental("cloth", new THREE.Vector3(0, 2, 0));
    assert.equal(audio.getState().activeOneShots, 0);
    audio.setSensoryReduced(false);
    assert.equal(audio.getState().sensoryReduced, false);
    audio.dispose();
  });

  it("mute, master volume and surface footsteps behave (T-AU-05)", async () => {
    const audio = await bootAudio("desert-camp", "high");
    audio.setMasterVolume(0.5);
    assert.equal(audio.getMasterVolume(), 0.5);
    audio.setMuted(true);
    assert.equal(audio.isMuted(), true);
    audio.setMuted(false);
    assert.equal(audio.isMuted(), false);
    for (const surface of ["sand", "gravel", "rock", "mud", "stone", "wood", "soil"] as const) {
      await audio.playFootstep(new THREE.Vector3(0, 2, 0), surface);
    }
    assert.ok(audio.getState().activeOneShots >= 1, "footstep one-shot recorded");
    audio.dispose();
  });

  it("keeps hira cave footsteps muted inside the 20 m quiet zone (T-AU-07)", async () => {
    const audio = await bootAudio("hira-cave", "high");
    const cave = WORLD_SCENES.find((s) => s.id === "hira-cave")!.landmarks!.find((l) => l.kind === "cave-entrance")!;
    await audio.playFootstep(new THREE.Vector3(cave.position.x, 2, cave.position.z), "rock");
    assert.equal(audio.getState().activeOneShots, 0, "footsteps muted at the cave mouth");
    await audio.playFootstep(new THREE.Vector3(cave.position.x + 40, 2, cave.position.z + 40), "rock");
    assert.equal(audio.getState().activeOneShots, 1, "footsteps audible away from the cave");
    assert.equal(audio.getState().bedAssetId, "aud.bed.wind_dawn");
    audio.dispose();
  });

  it("sets the ambience bed on demand and exposes single-engine state", async () => {
    const audio = await bootAudio("desert-camp", "balanced");
    audio.setAmbienceBed("ambience-oasis");
    assert.equal(audio.getState().bedAssetId, "ambience-oasis");
    audio.setWindIntensity(1.1);
    audio.setTimeOfDay(22);
    assert.equal(audio.getState().emitterCap, EMITTER_CAPS.balanced);
    audio.dispose();
    assert.equal(audio.getState().state, "closed");
  });
});

// ---------------------------------------------------------------------------
// T-AN — rigs, animals, realism
// ---------------------------------------------------------------------------
describe("Witness Eye animation honesty (T-AN-01/03/04/08)", () => {
  it("never reports a usable rigged clip without a PASS ClipValidationReport", () => {
    const reports = Object.values(CLIP_VALIDATION_REPORTS).flat();
    assert.ok(reports.length >= 2, "both animated candidates are reported");
    assert.ok(reports.every((r) => r.verdict !== "PASS"), "no clip passed validation");
    assert.equal(canUseClip(reports[0]), false);
    assert.deepEqual(listUsableRiggedAssets(), []);
    const horseTrot = reports.find((r) => r.assetId === "GLB-028")!;
    assert.equal(horseTrot.hasSkin, false);
    assert.equal(horseTrot.tracks, 1);
    assert.equal(horseTrot.verdict, "FAIL");
    const highlander = reports.find((r) => r.assetId === "GLB-008")!;
    assert.equal(highlander.hasSkin, true);
    assert.equal(highlander.boneCount, 101);
    assert.equal(highlander.verdict, "FAIL", "human rider → rejected");
  });

  it("labels the seven screened species honestly: static or procedural-sway only", () => {
    const staticIds = ["camel-dromedary", "arabian-horse", "horse-foal", "donkey", "goat", "sheep"];
    for (const id of staticIds) {
      const sp = ANIMAL_SPECIES[id];
      assert.ok(sp, `species ${id}`);
      assert.equal(sp.motionMode, "static", `${id} must be static`);
      assert.equal(sp.staticGlb, true);
      assert.match(sp.labelAr, /ثابت/);
      assert.ok(sp.terrain.maxSlopeDeg > 0 && sp.terrain.maxSlopeDeg <= 30);
      assert.ok(sp.allowedScenes.length > 0);
    }
    assert.equal(ANIMAL_SPECIES["date-palm"].motionMode, "procedural-sway");
    for (const fig of AMBIENT_ANIMAL_FIGURES) {
      assert.equal(fig.motionMode, "procedural-rig");
      assert.doesNotMatch(fig.labelAr, /هيكلي|skeletal/);
    }
    for (const scene of WORLD_SCENES) {
      for (const tier of ["desktop-high", "balanced", "mobile-low"] as const) {
        const defs = createScenePopulationDefinitions(scene, tier);
        const animals = defs.filter((d) => d.kind !== "human");
        assert.ok(animals.every((a) => ["camel", "horse", "sheep", "goat", "bird"].includes(a.kind)), `${scene.id}: only allowed ambient kinds`);
        assert.ok(animals.every((a) => a.motionMode !== "rigged-loop" && a.motionMode !== "rigged-fsm"), "no rigged animal is claimed");
      }
    }
  });

  it("forbids combat/weapons roles and clip names across the population registry", () => {
    const archetypeText = JSON.stringify(NPC_ARCHETYPES);
    assert.doesNotMatch(archetypeText, /infantry_unit|cavalry_unit|rearing|attack|gallop|death|spear|shield|sword|victory|weapon/i);
    // Population roles/activities never include combat or weapon vocabulary.
    const roleText = JSON.stringify(Object.values(SCENE_POPULATION_PROFILES).map((p) => ({
      zones: p.activityZones.map((z) => ({ roles: z.roles, activities: z.activities })),
      routes: p.routes.map((r) => ({ roles: r.allowedRoles, species: r.allowedSpecies })),
      caps: Object.values(p.landmarkCaps).map((c) => ({ roles: c.roles, species: c.species })),
    })));
    assert.doesNotMatch(roleText, /infantry|cavalry|soldier|weapon|spear|shield|sword|archer|fight|combat/i);
    assert.doesNotMatch(JSON.stringify(CLIP_VALIDATION_REPORTS), /"verdict":"PASS"/);
  });
});

describe("Witness Eye realism profiles", () => {
  it("covers all 15 scenes with sound/lighting/shadows/fog/dust/wind/motion", () => {
    assert.equal(Object.keys(SCENE_REALISM_PROFILES).length, 15);
    for (const scene of WORLD_SCENES) {
      const p = SCENE_REALISM_PROFILES[scene.id];
      assert.ok(p, `realism profile missing for ${scene.id}`);
      assert.ok(p.soundscape.length >= 3, `${scene.id} soundscape`);
      assert.ok(p.lighting.length > 10 && p.shadows.length > 10);
      assert.ok(p.fog.color.startsWith("#") && p.fog.densityNote.length > 3);
      assert.ok(p.dust.densityNote.length > 3 && p.dust.windCoupling > 0);
      assert.ok(p.wind.strengthNote.length > 3 && p.wind.gustPattern.length > 3);
      assert.ok(p.naturalMotion.length >= 3);
    }
    assert.match(SCENE_REALISM_PROFILES["hira-cave"].naturalMotion.join(" "), /لا شيء يتحرك داخل 20م/);
    assert.match(SCENE_REALISM_PROFILES["madinah-closing"].lighting, /بلا ظل مميز|منتشر/);
  });

  it("applies realism profiles to every Seerah page and chapter section", () => {
    const required = ["hub", "database", "aws", "terrain", "world",
      "chapter-birth-and-upbringing", "chapter-prophethood-beginning", "chapter-secret-public-dawah",
      "chapter-hijra-to-madinah", "chapter-establishing-state", "chapter-battles-conquests",
      "chapter-farewell-hajj", "chapter-prophet-death"];
    for (const id of required) {
      const p = SEERAH_PAGE_REALISM_PROFILES[id];
      assert.ok(p, `page realism profile missing: ${id}`);
      assert.equal(p.palette.length, 3);
      assert.ok(p.lighting.length > 4 && p.fog.length > 3);
      assert.ok(p.motion.length >= 1 && p.soundscape.length >= 1);
    }
    const page = read("client/src/visual-golden/pages/SeerahPage.tsx");
    assert.match(page, /SeerahRealismLayer profileId=\{`chapter-\$\{chapter\.id\}`\}/);
    for (const file of ["SeerahDatabasePage", "SeerahAwsPage", "SeerahTerrainStudio"]) {
      assert.match(read(`client/src/visual-golden/pages/${file}.tsx`), /SeerahRealismLayer/, `${file} must mount the realism layer`);
    }
  });
});

// ---------------------------------------------------------------------------
// Phase 5 — 75 landmark interactions
// ---------------------------------------------------------------------------
describe("Witness Eye 75-landmark interaction coverage", () => {
  it("gives every one of the 75 landmarks at least one working interaction", () => {
    const coverage = landmarkInteractionCoverage(WORLD_SCENES);
    assert.equal(coverage.total, 75);
    assert.equal(coverage.covered, 75);
    assert.ok(coverage.generated > 0, "some landmarks receive generated interactions");
    for (const scene of WORLD_SCENES) {
      const bindings = buildLandmarkInteractionBindings(scene);
      for (const b of bindings) {
        assert.ok(b.point.id.startsWith("lm-point-"));
        assert.ok(b.point.labelAr.length > 4 && b.point.descriptionAr.length > 10);
        assert.ok(["info", "narrative", "ambience"].includes(b.point.kind));
        assert.ok(b.point.targetRef, "generated points carry a governed target ref");
        assert.ok(b.point.radius >= 2.8);
      }
    }
  });

  it("binds generated narrative context to seerahData verbatim (no invented text)", () => {
    const source = read("client/src/data/seerahData.ts");
    for (const scene of WORLD_SCENES) {
      for (const b of buildLandmarkInteractionBindings(scene)) {
        if (b.eventTitle) assert.ok(source.includes(b.eventTitle), `event title "${b.eventTitle}" must exist verbatim in seerahData`);
        if (b.eventDescription) assert.ok(source.includes(b.eventDescription), `event description must exist verbatim in seerahData (${scene.id}/${b.landmarkId})`);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Distant gathering layer + scene population profile policy
// ---------------------------------------------------------------------------
describe("Witness Eye near-field Makkah settlement", () => {
  it("keeps four mud-brick house fronts visible from the Fath arrival without blocking the road", () => {
    const scene = WORLD_SCENES.find((candidate) => candidate.id === "makkah-fath");
    assert.ok(scene, "makkah-fath scene must exist");
    const nearField = (scene!.structures ?? []).filter((structure) => {
      const distance = Math.hypot(
        structure.x - scene!.entryPosition.x,
        structure.z - scene!.entryPosition.z,
      );
      return distance <= 48 && Math.abs(structure.x - scene!.entryPosition.x) >= 14;
    });
    assert.ok(
      nearField.length >= 4,
      `expected 4+ near-field houses at the Makkah Fath arrival; found ${nearField.length}`,
    );
  });
});

describe("Witness Eye near-field animal visibility", () => {
  it("places existing caravan animals within arrival sight while keeping them outside the road corridor", () => {
    const required = [
      { sceneId: "desert-camp", propId: "lp-camp-camel", maxDistance: 36 },
      { sceneId: "makkah-fath", propId: "lp-fath-camel", maxDistance: 32 },
      { sceneId: "hijrah-road", propId: "lp-hijrah-camel", maxDistance: 34 },
      { sceneId: "hijrah-road", propId: "lp-hijrah-horse", maxDistance: 43 },
    ] as const;

    for (const item of required) {
      const scene = WORLD_SCENES.find((candidate) => candidate.id === item.sceneId);
      assert.ok(scene, `scene ${item.sceneId} must exist`);
      const prop = scene!.livingProps?.find((candidate) => candidate.id === item.propId);
      assert.ok(prop, `${item.sceneId}/${item.propId} must remain a registered living prop`);

      const distance = Math.hypot(
        prop!.position.x - scene!.entryPosition.x,
        prop!.position.z - scene!.entryPosition.z,
      );
      assert.ok(
        distance <= item.maxDistance,
        `${item.propId} is ${distance.toFixed(1)}m from the entry; expected ≤${item.maxDistance}m`,
      );
      assert.ok(
        Math.abs(prop!.position.x) >= 12,
        `${item.propId} must stay outside the main road corridor (|x| ≥ 12m)`,
      );
      assert.ok(
        ["camel-dromedary", "camel-dromedary-lowpoly", "arabian-horse", "black-horse"].includes(prop!.kind),
        `${item.propId} must resolve to an approved static caravan animal`,
      );
    }
  });
});

describe("Witness Eye distant gathering and population profile policy", () => {
  it("registers exactly the eight permitted distant-gathering scenes", () => {
    const sceneIds = Object.values(DISTANT_GATHERINGS).map((g) => g.sceneId).sort();
    assert.deepEqual(sceneIds, [
      "arafat-plain", "badr-valley", "hijrah-road", "hunayn-valley", "khandaq-trench", "makkah-fath", "tabuk-plain", "uhud-mountain",
    ]);
  });

  it("keeps every distant gathering beyond 80 m, identity-free and non-combatant while allowing owner-authorized weapons and banners", () => {
    for (const gathering of Object.values(DISTANT_GATHERINGS)) {
      assert.ok(gathering.distanceMeters[0] >= 80, `${gathering.sceneId} gathering must start at or beyond 80 m`);
      assert.ok(gathering.countRange["desktop-high"][0] >= 6, `${gathering.sceneId} gathering must carry a readable distant layer`);
      assert.ok(gathering.forbidden.includes("prominent-individual"));
      assert.ok(gathering.forbidden.includes("combat"));
      assert.ok(gathering.forbidden.includes("blood"));
      // Owner decision 2026-12-20: weapons and banners are authorized.
      assert.equal(gathering.forbidden.includes("weapons-display"), false);
      assert.equal(gathering.forbidden.includes("victory-flags"), false);
    }
  });

  it("exposes a resolvable gathering definition for every registered gathering scene", () => {
    for (const gathering of Object.values(DISTANT_GATHERINGS)) {
      const resolved = getDistantGathering(gathering.sceneId);
      assert.ok(resolved, `${gathering.sceneId} must resolve a distant gathering definition`);
      assert.equal(resolved?.sceneId, gathering.sceneId);
      assert.equal(resolved?.id, gathering.id);
    }
  });

  it("gives every one of the 15 scenes a population profile with an anonymous-contextual policy", () => {
    assert.equal(WORLD_SCENES.length, 15);
    for (const scene of WORLD_SCENES) {
      const profile = getPopulationProfile(scene.id);
      assert.ok(profile, `${scene.id} must declare a population profile`);
      assert.equal(profile?.policy, "anonymous-contextual");
      assert.ok(Object.keys(profile?.tiers ?? {}).length >= 3, `${scene.id} must declare the three quality tiers`);
    }
  });

  it("flags a human standing inside the hira-cave sacred quiet radius", () => {
    const profile = getPopulationProfile("hira-cave");
    assert.ok(profile);
    assert.equal(profile?.backgroundOnly, false);

    const quiet = (profile?.excludedZones ?? []).find((z) => z.reason === "sacred_quiet");
    assert.ok(quiet, "hira-cave declares a sacred-quiet exclusion zone");
    assert.equal(quiet?.radius, 20, "the hira-cave sacred quiet radius is 20 m");
    assert.equal(quiet?.landmarkId, "lm-hira-cave");

    const inside = isInsideExcludedZone(quiet!.center[0], quiet!.center[1], profile!);
    assert.ok(inside, "the cave-mouth centre must count as inside the sacred quiet zone");
    assert.ok(!isInsideExcludedZone(quiet!.center[0] + 25, quiet!.center[1], profile!), "25 m from the cave mouth is outside the sacred quiet zone");
  });

  it("flags a centre-stage figure and a prominent individual in a background-only scene", () => {
    const profile = getPopulationProfile("madinah-closing");
    assert.ok(profile);
    assert.equal(profile?.backgroundOnly, true, "the closing scene is background-only");
    assert.ok((profile?.backgroundMinRadius ?? 0) >= 36, "the closing scene keeps its figures at the outer edge");

    const central = validateNoProminentIndividual(
      [{ kind: "human", position: [0, 0], scale: 1, zoneId: "z1", religiousReview: "PASS" } as never],
      profile!,
    );
    assert.ok(!central.ok, "a figure at the centre of the closing scene must be a violation");
    assert.ok(central.violations.some((v) => v.includes("backgroundOnly")));

    const edge = validateNoProminentIndividual(
      [{ kind: "human", position: [profile!.backgroundMinRadius! + 10, 0], scale: 1, zoneId: "z1", religiousReview: "PASS" } as never],
      profile!,
    );
    assert.ok(edge.ok, `an edge figure in the closing scene must pass: ${edge.violations.join("; ")}`);
  });

  it("keeps the closing figures on the background ring and inside the arrival radius", () => {
    const scene = WORLD_SCENES.find((s) => s.id === "madinah-closing");
    assert.ok(scene, "madinah-closing must exist");
    const profile = getPopulationProfile("madinah-closing");
    assert.ok(profile);
    const minRadius = profile!.backgroundMinRadius!;

    for (const tier of ["desktop-high", "balanced", "mobile-low"] as const) {
      const activeRadius = profile!.tiers[tier].activeRadiusMeters;
      const humans = createScenePopulationDefinitions(scene!, tier).filter((d) => d.kind === "human");
      assert.ok(humans.length >= 2, `madinah-closing must place at least 2 quiet figures at ${tier}`);
      assert.ok(humans.length <= 4, `madinah-closing must place at most 4 quiet figures at ${tier}`);

      for (const human of humans) {
        const fromCentre = Math.hypot(human.position[0], human.position[1]);
        const fromEntry = Math.hypot(
          human.position[0] - scene!.entryPosition.x,
          human.position[1] - scene!.entryPosition.z,
        );
        // Owner exception (2026-12-16): authored mosque enter/exit walkers
        // approach the mosque inside the central radius by design; every
        // other figure stays on the background ring.
        if (human.zoneId !== "mosque-enter-exit") {
          assert.ok(
            fromCentre >= minRadius,
            `closing figure at ${tier} is ${fromCentre.toFixed(1)} m from the centre (minimum ${minRadius} m)`,
          );
        }
        assert.ok(
          fromEntry <= activeRadius,
          `closing figure at ${tier} is ${fromEntry.toFixed(1)} m from the arrival point (active radius ${activeRadius} m)`,
        );
      }

      // Two quiet figures must not stand on the same spot.
      for (let i = 0; i < humans.length; i++) {
        for (let j = i + 1; j < humans.length; j++) {
          const gap = Math.hypot(
            humans[i].position[0] - humans[j].position[0],
            humans[i].position[1] - humans[j].position[1],
          );
          assert.ok(gap >= 3, `closing figures at ${tier} overlap (gap ${gap.toFixed(1)} m)`);
        }
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Single engine law + asset governance
// ---------------------------------------------------------------------------
describe("Witness Eye single-engine law (T-AN-07 / T-AU-09)", () => {
  it("keeps one renderer, one loop, one audio engine, one loader path and one road engine", () => {
    const runtimeFiles = readdirSync(worldDir).filter((f) => /\.(ts|tsx)$/.test(f));
    for (const file of runtimeFiles) {
      const src = readFileSync(join(worldDir, file), "utf8");
      assert.doesNotMatch(src, /new THREE\.WebGLRenderer|new WebGLRenderer/, `${file} must not create a renderer`);
      assert.doesNotMatch(src, /requestAnimationFrame/, `${file} must not own a frame loop`);
      assert.doesNotMatch(src, /speechSynthesis|new Audio\(/, `${file} must not synthesize speech or HTML audio`);
      if (file !== "WorldImportedProps.ts") {
        assert.doesNotMatch(src, /new GLTFLoader/, `${file} must use the shared world-assets loader`);
      }
      if (file !== "WorldAudio.ts") {
        assert.doesNotMatch(src, /new AudioContext|new \(window as unknown as \{ webkitAudioContext/, `${file} must not create a second AudioContext`);
      }
      if (file !== "WorldRoads.ts") {
        assert.doesNotMatch(src, /function createWorldRoads|new CatmullRomCurve3/, `${file} must not build a second road engine`);
      }
    }
    const ambientDir = join(worldDir, "ambient");
    for (const file of readdirSync(ambientDir).filter((f) => f.endsWith(".ts"))) {
      const src = readFileSync(join(ambientDir, file), "utf8");
      assert.doesNotMatch(src, /new GLTFLoader|new THREE\.WebGLRenderer|requestAnimationFrame|new AudioContext/, `${file} violates the single-engine law`);
    }
    const populationDir = join(worldDir, "population");
    for (const file of readdirSync(populationDir).filter((f) => /\.(ts|tsx)$/.test(f))) {
      const src = readFileSync(join(populationDir, file), "utf8");
      assert.doesNotMatch(src, /new THREE\.WebGLRenderer|requestAnimationFrame|new AudioContext|new GLTFLoader|new Audio\(|speechSynthesis/, `${file} violates the single-engine law`);
    }
    // WorldAudio remains fully procedural.
    const audio = read("client/src/visual-golden/components/seerah/world/WorldAudio.ts");
    assert.doesNotMatch(audio, /decodeAudioData|fetch\(|\/audio\//);
    assert.match(audio, /yieldToRecitation/);
    assert.match(audio, /releaseRecitationYield/);
    assert.match(audio, /setSensoryReduced/);
    assert.match(audio, /getActiveLayers/);
    assert.match(audio, /visibilitychange/);
    assert.match(audio, /setAmbienceBed/);
    // World integration passes the scene audio profile, surface routing and population spawner.
    const world = read("client/src/visual-golden/components/seerah/world/LivingSeerahWorld.tsx");
    assert.match(world, /audioProfile: getSceneAudioProfile\(config\.id\)/);
    assert.match(world, /resolveStepSurface\(config\.id/);
    assert.match(world, /ambient\.spawnScenePopulation\(/);
    assert.match(world, /buildLandmarkInteractionBindings\(config\)/);
    assert.match(world, /subscribeRecitationYield\(audio/);
  });

  it("keeps the audited asset ledger coherent (49 shipped static assets: rights attested 2026-12-17 + sanitized GLB-005 derivative 2026-12-18 + owner-supplied optimized batch 2027-01-01; GLB-048 never shipped)", () => {
    const manifest = JSON.parse(read("client/public/assets/3d/living-world/manifest.json")) as { assets: Array<{ id: string; file: string; static: boolean; animations: number; skins: number; scenes: string[] }> };
    // 2026-12-17: owner provenance attestation (models are free, publicly
    // distributed) unlocked batches 2 and 3. 15 → 32 → 34 static assets, all
    // animation/skin-free; the religious/historical screen is unchanged and
    // the technically broken GLB-048 stays out of the build. 2026-12-18 adds
    // the single religiously sanitized GLB-005 derivative (`kaaba-sanctuary`)
    // scoped to makkah-fath only → 35. 2027-01-01 adds the owner-supplied
    // optimized batch (14 GLBs: animals/vegetation/market/tent) → 49.
    assert.equal(manifest.assets.length, 49);
    const kaaba = manifest.assets.find((a) => a.id === "kaaba-sanctuary");
    assert.ok(kaaba, "sanitized kaaba-sanctuary derivative ships");
    assert.deepEqual(kaaba!.scenes, ["makkah-fath"], "kaaba-sanctuary is scoped to makkah-fath only");
    assert.equal(manifest.assets.some((a) => /3865b36c/.test(a.file)), false, "GLB-048 must never be shipped");
    for (const a of manifest.assets) {
      assert.equal(a.static, true);
      assert.equal(a.animations, 0);
      assert.equal(a.skins, 0);
      assert.ok(existsSync(join(repoRoot, "client/public", a.file.replace(/^\//, ""))), `${a.file} exists`);
    }
    const matrixPath = "docs/evidence/witness-eye-20261216/asset-audit/WITNESS_EYE_ASSET_POPULATION_MATRIX_UPDATED.csv";
    assert.ok(existsSync(join(repoRoot, matrixPath)), "updated 54-row matrix exists");
    const csv = read(matrixPath);
    const lines = csv.trim().split(/\r?\n/);
    assert.equal(lines.length - 1, 54, "54 asset rows");
    assert.match(csv, /GLB-048[^\n]*QUARANTINED_TECHNICAL/);
    assert.match(csv, /GLB-046[^\n]*INTEGRATED_AS_BEDOUIN_TENT/);
  });
});
