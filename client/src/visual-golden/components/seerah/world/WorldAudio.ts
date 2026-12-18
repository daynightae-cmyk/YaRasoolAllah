/**
 * WorldAudio — the single opt-in spatial audio engine for the Living Seerah World.
 *
 * Everything is SYNTHESIZED with the Web Audio API inside this one class (one
 * AudioContext per world, owned here). No external audio files are fetched, no
 * speech / recitation / sermon / talbiyah / chant / music is ever generated.
 *
 * Layers (Document D):
 *  - BED        scene wind / place bed (per-scene synth variant + dB trim)
 *  - HUMAN      unintelligible murmur (camp / market / oasis / quiet / mosque presence)
 *  - ANIMAL     spatial one-shots (camel, sheep/goat, donkey, horse, far birds)
 *  - FEATURE    water, palm, fire, cloth, cave echo, rock wind, quill, scribe
 *  - SURFACE    footsteps for 7 surfaces (sand/gravel/rock/mud/stone/wood/soil)
 *
 * Controls: mute (M), master volume, Sensory reduced, yieldToRecitation(),
 * visibilitychange pause/resume, quiet/ducking zones, shared reverb send.
 *
 * No music, no recitation, no invented speech — neutral environmental sound.
 */
import * as THREE from "three";
import type { WorldAudioZone, WorldPlayerState, WorldGraphicsTier } from "./world-types";
import {
  EMITTER_CAPS,
  SCENE_AUDIO_PROFILES,
  STEP_SURFACES,
  getSceneAudioProfile,
  planSceneAudio,
  type BedKind,
  type SceneAudioProfile,
  type SoundEmitterSpec,
} from "./population/AudioRegistry";
import type { PopulationTier, SurfaceKind } from "./population/population-types";

type AudioEngineState = "suspended" | "running" | "closed";

const CROSSFADE_TIME = 2.5;
const MAX_ONESHOTS = 12;
const BED_SECONDS = 6;
const YIELD_FADE_SEC = 1.0;

const dbToGain = (db: number) => Math.pow(10, db / 20);

export interface ActiveLayerInfo {
  id: string;
  layer: "bed" | "human" | "animal" | "feature";
  gain: number;
  source: "procedural" | "recorded";
}

interface EmitterRuntime {
  spec: SoundEmitterSpec;
  source: AudioBufferSourceNode;
  gain: GainNode;
  panner: PannerNode | null;
  send: GainNode | null;
  currentGain: number;
  active: boolean;
}

interface ActiveOneShot {
  id: number;
  source: AudioBufferSourceNode;
  gain: GainNode;
  panner: PannerNode | null;
}

interface ScheduleState {
  nextAt: number;
  active: number;
}

export interface WorldAudioInitOptions {
  zones?: WorldAudioZone[];
  graphicsTier?: WorldGraphicsTier;
  reducedMotion?: boolean;
  sceneId?: string;
  audioProfile?: SceneAudioProfile | null;
}

export class WorldAudio {
  private context: AudioContext | null = null;
  private state: AudioEngineState = "suspended";
  private masterGain: GainNode | null = null;
  private yieldGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbWet: GainNode | null = null;

  private zones: WorldAudioZone[] = [];
  private currentZone: string | null = null;
  private sceneId: string | null = null;
  private sceneProfile: SceneAudioProfile | null = null;
  private tier: PopulationTier = "balanced";

  private bed: { source: AudioBufferSourceNode; gain: GainNode; kind: BedKind; assetId: string; baseGain: number } | null = null;
  private humanLayer: { source: AudioBufferSourceNode; gain: GainNode; assetId: string; baseGain: number } | null = null;
  private textureLayer: { source: AudioBufferSourceNode; gain: GainNode; assetId: string; baseGain: number } | null = null;
  private emitters: EmitterRuntime[] = [];
  private emitterSchedule = new Map<string, ScheduleState>();

  private oneShots: ActiveOneShot[] = [];
  private oneShotId = 0;
  private windIntensity = 0.4;
  private lastGustVoice = 0;
  private readonly listenerPosition = new THREE.Vector3();

  private masterVolume = 0.9;
  private muted = false;
  private userGestureReceived = false;
  private reducedMotion = false;
  private sensoryReduced = false;
  private yielding = false;
  private yieldingSources = new Set<string>();
  private visibilityHandler: (() => void) | null = null;
  private graphicsTier: WorldGraphicsTier = "balanced";

  private bufferCache = new Map<string, AudioBuffer>();
  private disposed = false;

  // ==================== Lifecycle ====================

  async initialize(options: WorldAudioInitOptions = {}): Promise<void> {
    if (this.context || this.disposed) return;
    this.zones = options.zones ?? [];
    this.graphicsTier = options.graphicsTier ?? "balanced";
    this.reducedMotion = options.reducedMotion ?? false;
    this.tier = this.graphicsTier === "high" ? "desktop-high" : this.graphicsTier === "low" ? "mobile-low" : "balanced";
    if (options.sceneId) {
      this.sceneId = options.sceneId;
      this.sceneProfile = options.audioProfile ?? getSceneAudioProfile(options.sceneId);
    }

    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) throw new Error("Web Audio API not supported");

    this.context = new Ctor();
    this.masterGain = this.context.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
    this.masterGain.connect(this.context.destination);

    this.yieldGain = this.context.createGain();
    this.yieldGain.gain.value = 1;
    this.yieldGain.connect(this.masterGain);

    this.ambienceGain = this.context.createGain();
    this.ambienceGain.gain.value = 1;
    this.ambienceGain.connect(this.yieldGain);

    this.sfxGain = this.context.createGain();
    this.sfxGain.gain.value = 1;
    this.sfxGain.connect(this.yieldGain);

    // Shared reverb send (one convolver per scene; impulse synthesised in code).
    this.reverbConvolver = this.context.createConvolver();
    this.reverbWet = this.context.createGain();
    this.reverbWet.gain.value = 0.9;
    this.reverbConvolver.connect(this.reverbWet).connect(this.ambienceGain);
    this.configureReverb();

    this.state = this.context.state === "running" ? "running" : "suspended";

    // visibilitychange: suspend when hidden, resume only after a gesture.
    if (typeof document !== "undefined") {
      this.visibilityHandler = () => {
        if (!this.context || this.disposed) return;
        if (document.hidden) {
          void this.context.suspend().catch(() => undefined);
        } else if (this.userGestureReceived && !this.muted && !this.yielding) {
          void this.context.resume().then(() => {
            if (this.context) this.state = this.context.state === "running" ? "running" : "suspended";
          }).catch(() => undefined);
        }
      };
      document.addEventListener("visibilitychange", this.visibilityHandler);
    }
  }

  /** Unlock audio after a user gesture (canvas click / key press). */
  onUserGesture(): void {
    this.userGestureReceived = true;
    if (this.context?.state === "suspended") {
      this.context.resume().then(() => {
        this.state = "running";
        if (this.currentZone) {
          const zoneId = this.currentZone;
          this.currentZone = null;
          void this.playAmbienceZone(zoneId);
        }
        this.startSceneLayers();
      }).catch(() => undefined);
    } else if (this.context?.state === "running") {
      this.state = "running";
      this.startSceneLayers();
    }
  }

  /** Attach a scene audio profile after construction (or switch scene). */
  setSceneProfile(sceneId: string, profile?: SceneAudioProfile | null): void {
    if (this.disposed) return;
    this.sceneId = sceneId;
    this.sceneProfile = profile ?? getSceneAudioProfile(sceneId);
    this.configureReverb();
    if (this.canPlay()) this.startSceneLayers();
  }

  setGraphicsTier(tier: WorldGraphicsTier): void {
    this.graphicsTier = tier;
    this.tier = tier === "high" ? "desktop-high" : tier === "low" ? "mobile-low" : "balanced";
    if (this.canPlay()) this.startSceneLayers();
  }

  // ==================== Synthesis primitives ====================

  private rng(seed: number): () => number {
    let value = seed >>> 0;
    return () => {
      value = (value + 0x6d2b79f5) >>> 0;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  private lowpassNoise(data: Float32Array, cutoff: number, random: () => number): void {
    const alpha = Math.min(1, cutoff);
    let prev = 0;
    for (let i = 0; i < data.length; i++) {
      const white = random() * 2 - 1;
      prev += alpha * (white - prev);
      data[i] = prev;
    }
  }

  private highpassNoise(data: Float32Array, cutoff: number, random: () => number): void {
    // Band-ish noise: white minus slow lowpass.
    let prev = 0;
    const alpha = Math.min(1, cutoff);
    for (let i = 0; i < data.length; i++) {
      const white = random() * 2 - 1;
      prev += alpha * (white - prev);
      data[i] = white - prev;
    }
  }

  private loopSeam(data: Float32Array, rate: number): void {
    const seam = Math.floor(rate * 0.15);
    const length = data.length;
    for (let i = 0; i < seam; i++) {
      const w = i / seam;
      const head = data[i];
      const tail = data[length - seam + i];
      data[length - seam + i] = tail * (1 - w) + head * w;
    }
  }

  private getBedBuffer(kind: BedKind): AudioBuffer | null {
    if (!this.context) return null;
    const key = `bed-${kind}`;
    const cached = this.bufferCache.get(key);
    if (cached) return cached;
    const rate = this.context.sampleRate;
    const length = Math.floor(rate * BED_SECONDS);
    const buffer = this.context.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    const random = this.rng(kind.length * 7919 + 13);
    const t = (i: number) => i / rate;

    switch (kind) {
      case "wind-desert":
        this.lowpassNoise(data, 0.045, random);
        for (let i = 0; i < length; i++) {
          const time = t(i);
          const gust = 0.55 + 0.3 * Math.sin((time / BED_SECONDS) * Math.PI * 2) + 0.15 * Math.sin((time / BED_SECONDS) * Math.PI * 6 + 1.3);
          data[i] *= gust * 2.4;
        }
        break;
      case "wind-wadi":
        this.lowpassNoise(data, 0.07, random);
        for (let i = 0; i < length; i++) {
          const time = t(i);
          const gust = 0.5 + 0.34 * Math.sin((time / BED_SECONDS) * Math.PI * 2 + 0.7) + 0.16 * Math.sin(time * 1.3);
          data[i] *= gust * 2.1;
        }
        break;
      case "wind-mountain":
        this.lowpassNoise(data, 0.1, random);
        for (let i = 0; i < length; i++) {
          const time = t(i);
          const whistle = 0.55 + 0.3 * Math.sin(time * 2.1) + 0.15 * Math.sin(time * 5.3 + 0.4);
          data[i] *= whistle * 2.0;
        }
        break;
      case "wind-night":
        this.lowpassNoise(data, 0.03, random);
        for (let i = 0; i < length; i++) {
          const time = t(i);
          const gust = 0.55 + 0.28 * Math.sin((time / BED_SECONDS) * Math.PI * 2 + 2.1) + 0.12 * Math.sin(time * 0.9);
          data[i] *= gust * 2.6;
        }
        break;
      case "wind-town":
        this.lowpassNoise(data, 0.035, random);
        for (let i = 0; i < length; i++) {
          const time = t(i);
          const gust = 0.62 + 0.2 * Math.sin((time / BED_SECONDS) * Math.PI * 2) + 0.1 * Math.sin(time * 1.7);
          data[i] *= gust * 1.7;
        }
        break;
      case "wind-plain":
        this.lowpassNoise(data, 0.05, random);
        for (let i = 0; i < length; i++) {
          const time = t(i);
          const swell = 0.55 + 0.32 * Math.sin((time / BED_SECONDS) * Math.PI * 2 + 0.4);
          data[i] *= swell * 2.3;
        }
        break;
      case "wind-dawn":
        this.lowpassNoise(data, 0.04, random);
        this.highpassNoise(data, 0.3, random);
        for (let i = 0; i < length; i++) {
          const time = t(i);
          data[i] *= (0.5 + 0.22 * Math.sin(time * 0.7)) * 1.5;
        }
        break;
      case "wind-soft":
        this.lowpassNoise(data, 0.024, random);
        for (let i = 0; i < length; i++) {
          const time = t(i);
          data[i] *= (0.6 + 0.16 * Math.sin(time * 0.5)) * 1.5;
        }
        break;
      case "oasis":
        // Oasis bed: brighter water-like shimmer with a fast soft ripple.
        this.lowpassNoise(data, 0.2, random);
        for (let i = 0; i < length; i++) {
          const time = t(i);
          const ripple = 0.65 + 0.35 * Math.sin(time * 9 + Math.sin(time * 2.3) * 3);
          data[i] *= ripple * 1.5;
        }
        break;
    }
    this.loopSeam(data, rate);
    this.bufferCache.set(key, buffer);
    return buffer;
  }

  /** Loopable synth textures for human / feature emitters. */
  private getLoopBuffer(assetId: string): AudioBuffer | null {
    if (!this.context) return null;
    const key = `loop-${assetId}`;
    const cached = this.bufferCache.get(key);
    if (cached) return cached;
    const rate = this.context.sampleRate;
    const seconds = assetId.includes("cave") || assetId.includes("murmur") || assetId.includes("gathering") ? BED_SECONDS : 4;
    const length = Math.floor(rate * seconds);
    const buffer = this.context.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    const random = this.rng(assetId.length * 977 + assetId.charCodeAt(assetId.length - 1) * 31);
    const t = (i: number) => i / rate;

    if (assetId === "aud.feature.water") {
      // Bubbling trickle: bright filtered noise + sparse droplet pings.
      this.lowpassNoise(data, 0.28, random);
      for (let i = 0; i < length; i++) {
        const time = t(i);
        data[i] *= (0.55 + 0.35 * Math.sin(time * 7.3 + Math.sin(time * 2.1) * 2.2)) * 1.7;
      }
      for (let k = 0; k < 34; k++) {
        const at = Math.floor(random() * (length - 900));
        const f = 900 + random() * 1400;
        for (let j = 0; j < 700 && at + j < length; j++) {
          const env = Math.exp(-j / 120);
          data[at + j] += Math.sin((2 * Math.PI * f * j) / rate) * env * 0.09;
        }
      }
    } else if (assetId === "aud.feature.palm") {
      this.lowpassNoise(data, 0.16, random);
      for (let i = 0; i < length; i++) {
        const time = t(i);
        data[i] *= (0.45 + 0.3 * Math.sin(time * 2.3) + 0.16 * Math.sin(time * 5.7 + 1.1)) * 1.9;
      }
    } else if (assetId === "aud.feature.rock_wind") {
      this.lowpassNoise(data, 0.075, random);
      for (let i = 0; i < length; i++) {
        const time = t(i);
        data[i] *= (0.5 + 0.3 * Math.sin(time * 1.9 + 0.5) + 0.12 * Math.sin(time * 6.4)) * 2.2;
      }
    } else if (assetId === "aud.feature.cave_echo") {
      this.lowpassNoise(data, 0.02, random);
      for (let i = 0; i < length; i++) {
        const time = t(i);
        data[i] *= (0.55 + 0.25 * Math.sin(time * 0.8 + 0.3)) * 2.2;
      }
    } else if (assetId === "aud.feature.quill") {
      // Sparse soft scratching strokes (no words).
      for (let i = 0; i < length; i++) data[i] = 0;
      for (let k = 0; k < 12; k++) {
        const at = Math.floor(random() * (length - 3000));
        const dur = 500 + Math.floor(random() * 900);
        for (let j = 0; j < dur && at + j < length; j++) {
          const env = Math.sin((j / dur) * Math.PI);
          data[at + j] += (random() * 2 - 1) * env * 0.22;
        }
      }
    } else if (assetId.startsWith("aud.texture.")) {
      // Scene-wide environmental texture (non-spatial). Two slow, unrelated
      // noise bands give air/grit/cloth movement without any pitched material.
      // Deterministic per scene so a reload sounds the same in the same place.
      this.lowpassNoise(data, 0.045 + (assetId.length % 5) * 0.006, random);
      const drift = 0.7 + (assetId.charCodeAt(assetId.length - 1) % 7) * 0.12;
      const fine = random() * 2 - 1;
      for (let i = 0; i < length; i++) {
        const time = t(i);
        const slow = 0.55 + 0.22 * Math.sin(time * drift + fine) + 0.1 * Math.sin(time * drift * 2.7 + 1.1);
        data[i] = data[i] * slow * 1.4 + (random() * 2 - 1) * 0.012;
      }
    } else if (assetId.startsWith("aud.gathering")) {
      // Far crowd/column bed: unintelligible low murmur + soft footfall pulse.
      this.lowpassNoise(data, 0.06, random);
      for (let i = 0; i < length; i++) {
        const time = t(i);
        const pulse = 0.55 + 0.2 * Math.sin(time * 2.6) + 0.12 * Math.sin(time * 0.9 + 1.3);
        data[i] *= pulse * 1.8;
      }
    } else if (assetId === "aud.human.murmur_market") {
      this.lowpassNoise(data, 0.11, random);
      for (let i = 0; i < length; i++) {
        const time = t(i);
        data[i] *= (0.55 + 0.25 * Math.sin(time * 4.1 + Math.sin(time * 1.3) * 2) + 0.12 * Math.sin(time * 9.3)) * 1.9;
      }
    } else if (assetId === "aud.human.murmur_oasis") {
      this.lowpassNoise(data, 0.09, random);
      for (let i = 0; i < length; i++) {
        const time = t(i);
        data[i] *= (0.5 + 0.24 * Math.sin(time * 2.9 + Math.sin(time * 1.1) * 1.6)) * 1.7;
      }
    } else if (assetId === "aud.human.mosque_presence") {
      this.lowpassNoise(data, 0.055, random);
      for (let i = 0; i < length; i++) {
        const time = t(i);
        data[i] *= (0.5 + 0.18 * Math.sin(time * 1.4 + 0.4)) * 1.5;
      }
    } else {
      // camp / quiet murmur
      this.lowpassNoise(data, assetId.includes("quiet") ? 0.05 : 0.085, random);
      for (let i = 0; i < length; i++) {
        const time = t(i);
        data[i] *= (0.5 + 0.22 * Math.sin(time * 2.2 + Math.sin(time * 1.5) * 1.5)) * 1.6;
      }
    }
    this.loopSeam(data, rate);
    this.bufferCache.set(key, buffer);
    return buffer;
  }

  private getFootstepBuffer(surface: SurfaceKind): AudioBuffer | null {
    if (!this.context) return null;
    const key = `step-${surface}`;
    const cached = this.bufferCache.get(key);
    if (cached) return cached;
    const def = STEP_SURFACES.find((s) => s.surface === surface) ?? STEP_SURFACES[0];
    const rate = this.context.sampleRate;
    const length = Math.floor(rate * 0.16);
    const buffer = this.context.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    const random = this.rng(surface.length * 131 + def.lowpass * 1000);
    this.lowpassNoise(data, def.lowpass, random);
    for (let i = 0; i < length; i++) {
      const env = Math.exp(-i / (length * def.decay));
      data[i] *= env * def.gain;
    }
    this.bufferCache.set(key, buffer);
    return buffer;
  }

  private getClothBuffer(): AudioBuffer | null {
    if (!this.context) return null;
    const cached = this.bufferCache.get("cloth");
    if (cached) return cached;
    const rate = this.context.sampleRate;
    const length = Math.floor(rate * 0.4);
    const buffer = this.context.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    const random = this.rng(777);
    this.lowpassNoise(data, 0.25, random);
    for (let i = 0; i < length; i++) {
      const time = i / rate;
      const flap = Math.sin(time * 22) * 0.5 + 0.5;
      data[i] *= Math.exp(-time * 5) * flap * 1.6;
    }
    this.bufferCache.set("cloth", buffer);
    return buffer;
  }

  private getGustBuffer(): AudioBuffer | null {
    if (!this.context) return null;
    const cached = this.bufferCache.get("gust");
    if (cached) return cached;
    const rate = this.context.sampleRate;
    const length = Math.floor(rate * 1.4);
    const buffer = this.context.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    const random = this.rng(555);
    this.lowpassNoise(data, 0.06, random);
    for (let i = 0; i < length; i++) {
      const time = i / length;
      data[i] *= Math.sin(time * Math.PI) * 2.2;
    }
    this.bufferCache.set("gust", buffer);
    return buffer;
  }

  /** Short synthesized animal / feature one-shots. Soft, never cartoonish or loud. */
  private getOneShotBuffer(assetId: string): AudioBuffer | null {
    if (!this.context) return null;
    const key = `oneshot-${assetId}`;
    const cached = this.bufferCache.get(key);
    if (cached) return cached;
    const rate = this.context.sampleRate;
    const spec: Record<string, { dur: number; kind: "grunt" | "bleat" | "snort" | "chirp" | "tick" | "donkey" }> = {
      "aud.animal.camel": { dur: 0.7, kind: "grunt" },
      "aud.animal.sheep_goat": { dur: 0.55, kind: "bleat" },
      "aud.animal.horse": { dur: 0.3, kind: "snort" },
      "aud.animal.donkey": { dur: 0.55, kind: "donkey" },
      "aud.animal.birds": { dur: 0.16, kind: "chirp" },
      "aud.feature.fire": { dur: 0.12, kind: "tick" },
    };
    const s = spec[assetId] ?? { dur: 0.2, kind: "tick" as const };
    const length = Math.floor(rate * s.dur);
    const buffer = this.context.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    const random = this.rng(assetId.length * 733 + 17);
    for (let i = 0; i < length; i++) {
      const time = i / rate;
      const u = i / length;
      let value = 0;
      if (s.kind === "grunt") {
        const f = 96 + 22 * Math.sin(u * Math.PI);
        value = Math.sin(2 * Math.PI * f * time + Math.sin(time * 27) * 1.4) * Math.sin(u * Math.PI) * 0.5;
      } else if (s.kind === "bleat") {
        const f = 230 + 40 * Math.sin(u * Math.PI);
        const vib = 1 + 0.06 * Math.sin(2 * Math.PI * 7 * time);
        value = Math.sin(2 * Math.PI * f * vib * time) * Math.sin(u * Math.PI) * 0.38;
      } else if (s.kind === "snort") {
        value = (random() * 2 - 1) * Math.exp(-u * 4) * 0.42;
      } else if (s.kind === "donkey") {
        const f = 170 - 40 * u;
        value = Math.sin(2 * Math.PI * f * time) * Math.sin(u * Math.PI) * 0.3;
      } else if (s.kind === "chirp") {
        const f = 2300 + 900 * u;
        value = Math.sin(2 * Math.PI * f * time) * Math.sin(u * Math.PI) * 0.28;
      } else {
        value = (random() * 2 - 1) * Math.exp(-u * 7) * 0.6;
      }
      data[i] = value;
    }
    this.bufferCache.set(key, buffer);
    return buffer;
  }

  private configureReverb(): void {
    if (!this.context || !this.reverbConvolver) return;
    const zone = this.sceneProfile?.reverbZones[0];
    const decay = zone?.decaySec ?? 0.6;
    const rate = this.context.sampleRate;
    const length = Math.max(1, Math.floor(rate * Math.min(3, Math.max(0.2, decay))));
    const impulse = this.context.createBuffer(2, length, rate);
    const random = this.rng(Math.round(decay * 1000) + 7);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, 2.4);
        data[i] = (random() * 2 - 1) * env * 0.6;
      }
    }
    this.reverbConvolver.buffer = impulse;
    if (this.reverbWet) this.reverbWet.gain.value = Math.min(0.5, (zone?.wet ?? 0.08) * 1.6);
  }

  // ==================== Scene layers ====================

  private canPlay(): boolean {
    return Boolean(
      this.context &&
      this.masterGain &&
      this.userGestureReceived &&
      !this.muted &&
      !this.disposed &&
      this.context.state === "running",
    );
  }

  private stopSceneLayers(): void {
    if (this.bed) {
      try { this.bed.source.stop(); } catch { /* ignore */ }
      try { this.bed.source.disconnect(); this.bed.gain.disconnect(); } catch { /* ignore */ }
      this.bed = null;
    }
    if (this.humanLayer) {
      try { this.humanLayer.source.stop(); } catch { /* ignore */ }
      try { this.humanLayer.source.disconnect(); this.humanLayer.gain.disconnect(); } catch { /* ignore */ }
      this.humanLayer = null;
    }
    if (this.textureLayer) {
      try { this.textureLayer.source.stop(); } catch { /* ignore */ }
      try { this.textureLayer.source.disconnect(); this.textureLayer.gain.disconnect(); } catch { /* ignore */ }
      this.textureLayer = null;
    }
    for (const e of this.emitters) {
      try { e.source.stop(); } catch { /* ignore */ }
      try { e.source.disconnect(); e.gain.disconnect(); e.panner?.disconnect(); e.send?.disconnect(); } catch { /* ignore */ }
    }
    this.emitters = [];
    this.emitterSchedule.clear();
  }

  /** Build (or rebuild) the loop layers from the scene audio plan. */
  private startSceneLayers(): void {
    if (!this.context || !this.ambienceGain || this.disposed) return;
    if (!this.canPlay() || !this.sceneProfile) return;
    this.stopSceneLayers();
    const profile = this.sceneProfile;
    const plan = planSceneAudio(profile.sceneId, this.tier, this.sensoryReduced);
    if (!plan) return;

    // BED
    const bedBuffer = this.getBedBuffer(profile.bed.kind);
    if (bedBuffer) {
      const source = this.context.createBufferSource();
      source.buffer = bedBuffer;
      source.loop = true;
      const gain = this.context.createGain();
      const baseGain = Math.max(0.02, dbToGain(profile.bed.gainDb + profile.defaultGainDb) * 0.55 * (this.sensoryReduced ? 0.85 : 1));
      gain.gain.value = baseGain;
      source.connect(gain).connect(this.ambienceGain);
      source.start(0);
      this.bed = { source, gain, kind: profile.bed.kind, assetId: profile.bed.assetId, baseGain };
    }

    // HUMAN murmur layer (disabled under sensory reduced / hira no-human scenes)
    if (!this.sensoryReduced && profile.humanLayer?.enabled) {
      const buffer = this.getLoopBuffer(profile.humanLayer.assetId);
      if (buffer) {
        const source = this.context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const gain = this.context.createGain();
        // Start the non-verbal human ambience at its real entry gain when the
        // current scene allows it. Starting at zero and relying only on the
        // next animation tick made FAR scenes briefly report just bed+texture
        // (and some suspended/headless clocks could hold the gain at zero).
        const entryZones = this.zoneState(this.listenerPosition);
        const entryHumanAllowed = !this.sensoryReduced && !entryZones.quietHuman && !this.yielding;
        gain.gain.value = entryHumanAllowed
          ? profile.humanLayer.gain * dbToGain(entryZones.masterDb)
          : 0;
        source.connect(gain).connect(this.ambienceGain);
        source.start(0);
        this.humanLayer = { source, gain, assetId: profile.humanLayer.assetId, baseGain: profile.humanLayer.gain };
      }
    }

    // Non-positional environmental texture — always present, quieter than the
    // bed, and never speech/music. Guarantees an honest third layer at entry.
    const textureBuffer = profile.texture ? this.getLoopBuffer(profile.texture.assetId) : null;
    if (textureBuffer && profile.texture) {
      const source = this.context.createBufferSource();
      source.buffer = textureBuffer;
      source.loop = true;
      const gain = this.context.createGain();
      gain.gain.value = profile.texture.gain * (this.sensoryReduced ? 0.35 : 0.6);
      source.connect(gain).connect(this.ambienceGain);
      source.start(0);
      this.textureLayer = { source, gain, assetId: profile.texture.assetId, baseGain: profile.texture.gain };
    }

    // EMITTERS (loops for human/feature; animals are scheduled one-shots)
    for (const spec of plan.emitters) {
      if (spec.layer === "animal") {
        this.emitterSchedule.set(spec.id, { nextAt: 2 + Math.random() * 4, active: 0 });
        continue;
      }
      const buffer = this.getLoopBuffer(spec.assetId);
      if (!buffer) continue;
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = this.context.createGain();
      gain.gain.value = 0;
      const panner = this.createPanner(spec.attenuation, spec.rolloffFactor, 4, spec.maxDistanceMeters);
      panner.positionX.value = spec.position[0];
      panner.positionY.value = spec.position[1];
      panner.positionZ.value = spec.position[2];
      source.connect(gain).connect(panner).connect(this.ambienceGain);
      let send: GainNode | null = null;
      if (this.reverbConvolver && spec.reverbSend > 0) {
        send = this.context.createGain();
        send.gain.value = spec.reverbSend;
        panner.connect(send).connect(this.reverbConvolver);
      }
      source.start(0);
      this.emitters.push({ spec, source, gain, panner, send, currentGain: 0, active: false });
    }
    this.refreshLayerGains();
  }

  // ==================== Reverb zones / ambience zones ====================

  private createPanner(
    model: "linear" | "inverse" | "exponential",
    rolloff: number,
    refDistance: number,
    maxDistance: number,
  ): PannerNode {
    const panner = this.context!.createPanner();
    panner.panningModel = "HRTF";
    panner.distanceModel = model;
    panner.rolloffFactor = rolloff;
    panner.refDistance = refDistance;
    panner.maxDistance = maxDistance;
    panner.coneInnerAngle = 360;
    panner.coneOuterAngle = 360;
    panner.coneOuterGain = 1;
    return panner;
  }

  /** Play ambience for a registry audio zone (legacy zone crossfade path). */
  async playAmbienceZone(zoneId: string): Promise<void> {
    if (!this.context || this.disposed) return;
    if (this.currentZone === zoneId) return;
    const zone = this.zones.find((z) => z.id === zoneId);
    if (!zone) return;
    this.currentZone = zoneId;
    if (this.canPlay() && !this.sceneProfile) this.startSceneLayers();
  }

  setWindIntensity(intensity: number): void {
    if (!this.context || this.disposed) return;
    const clamped = Math.max(0, Math.min(1.5, intensity));
    this.windIntensity = clamped;
    if (this.bed && this.canPlay()) {
      const factor = 0.5 + clamped * 0.7;
      this.bed.gain.gain.setTargetAtTime(this.bed.baseGain * factor * this.zoneBedFactor(), this.context.currentTime, 0.5);
    }
    const now = this.context.currentTime;
    if (clamped > 0.85 && now - this.lastGustVoice > 8 && !this.yielding) {
      this.lastGustVoice = now;
      void this.playEnvironmental("wind", this.listenerPosition);
    }
  }

  /** Update zone / ducking / quiet / emitter gains from player position (call each frame). */
  updateZones(playerState: WorldPlayerState): void {
    if (!this.context || this.disposed) return;
    const pos = playerState.position;
    let bestZone: WorldAudioZone | null = null;
    let bestPriority = -1;
    for (const zone of this.zones) {
      const expanded = zone.bounds.clone().expandByScalar(zone.fadeDistance);
      if (expanded.containsPoint(pos) && zone.priority > bestPriority) {
        bestPriority = zone.priority;
        bestZone = zone;
      }
    }
    if (bestZone && bestZone.id !== this.currentZone) {
      void this.playAmbienceZone(bestZone.id);
    }
    this.refreshLayerGains();
  }

  private zoneState(pos: THREE.Vector3): { duckFactor: number; quietHuman: boolean; quietAnimal: boolean; masterDb: number; muteSteps: boolean } {
    let duckFactor = 1;
    let quietHuman = false;
    let quietAnimal = false;
    let masterDb = 0;
    let muteSteps = false;
    const profile = this.sceneProfile;
    if (!profile) return { duckFactor, quietHuman, quietAnimal, masterDb, muteSteps };
    for (const dz of profile.duckingZones) {
      if (Math.hypot(pos.x - dz.center[0], pos.z - dz.center[1]) <= dz.radiusMeters) {
        duckFactor *= dbToGain(dz.gainDb);
      }
    }
    for (const qz of profile.quietZones) {
      if (Math.hypot(pos.x - qz.center[0], pos.z - qz.center[1]) <= qz.radiusMeters) {
        if (qz.masterDb < masterDb) masterDb = qz.masterDb;
        if (qz.silenceHumanAnimal) { quietHuman = true; quietAnimal = true; }
        if (qz.muteFootsteps) muteSteps = true;
      }
    }
    return { duckFactor, quietHuman, quietAnimal, masterDb, muteSteps };
  }

  private zoneBedFactor(): number {
    if (!this.sceneProfile) return 1;
    const st = this.zoneState(this.listenerPosition);
    return dbToGain(st.masterDb);
  }

  private refreshLayerGains(): void {
    if (!this.context || !this.sceneProfile || !this.bed) return;
    const now = this.context.currentTime;
    const pos = this.listenerPosition;
    const st = this.zoneState(pos);
    const windFactor = 0.5 + this.windIntensity * 0.7;
    this.bed.gain.gain.setTargetAtTime(this.bed.baseGain * windFactor * dbToGain(st.masterDb), now, 0.35);
    if (this.humanLayer) {
      const base = this.humanLayer.baseGain * dbToGain(st.masterDb);
      const humanAllowed = !this.sensoryReduced && !st.quietHuman && !this.yielding;
      this.humanLayer.gain.gain.setTargetAtTime(humanAllowed ? base : 0, now, 0.3);
    }
    if (this.textureLayer) {
      const factor = this.sensoryReduced ? 0.35 : 1;
      this.textureLayer.gain.gain.setTargetAtTime(
        this.yielding ? 0 : this.textureLayer.baseGain * factor * dbToGain(st.masterDb),
        now,
        0.4,
      );
    }
    for (const e of this.emitters) {
      const dist = Math.hypot(pos.x - e.spec.position[0], pos.z - e.spec.position[2]);
      const inRange = dist <= e.spec.radiusMeters;
      const silenced = e.spec.layer === "human" && (st.quietHuman || this.sensoryReduced);
      const gainTarget = inRange && !silenced && !this.yielding ? e.spec.baseGain * dbToGain(st.masterDb) * (e.spec.assetId === "aud.feature.palm" || e.spec.assetId === "aud.feature.rock_wind" ? 0.55 + this.windIntensity * 0.6 : 1) : 0;
      e.active = inRange && !silenced && !this.yielding;
      e.currentGain = gainTarget;
      e.gain.gain.setTargetAtTime(gainTarget, now, 0.25);
    }
  }

  // ==================== One-shots ====================

  private playBuffer(buffer: AudioBuffer, position: THREE.Vector3 | undefined, volume: number, pitch: number, spatial: boolean, kind: "step" | "env" = "env"): void {
    if (!this.canPlay() || !this.sfxGain) return;
    if (this.reducedMotion || this.yielding) return;
    // Sensory reduced: no random/environmental one-shots; footsteps remain soft.
    if (this.sensoryReduced && kind === "env") return;
    const source = this.context!.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    const gain = this.context!.createGain();
    gain.gain.value = volume;
    let panner: PannerNode | null = null;
    if (spatial && position) {
      panner = this.createPanner("linear", 1, 1.5, 30);
      panner.positionX.value = position.x;
      panner.positionY.value = position.y;
      panner.positionZ.value = position.z;
      source.connect(panner).connect(gain).connect(this.sfxGain);
    } else {
      source.connect(gain).connect(this.sfxGain);
    }
    const entry: ActiveOneShot = { id: ++this.oneShotId, source, gain, panner };
    this.oneShots.push(entry);
    if (this.oneShots.length > MAX_ONESHOTS) {
      const old = this.oneShots.shift();
      if (old) this.releaseOneShot(old);
    }
    source.onended = () => {
      this.releaseOneShot(entry);
      this.oneShots = this.oneShots.filter((s) => s !== entry);
    };
    source.start(0);
  }

  private releaseOneShot(s: ActiveOneShot): void {
    try { s.source.stop(); } catch { /* already ended */ }
    try { s.source.disconnect(); } catch { /* ignore */ }
    try { s.gain.disconnect(); } catch { /* ignore */ }
    try { s.panner?.disconnect(); } catch { /* ignore */ }
  }

  /** Footstep with surface-specific timbre (7 surfaces). Muted inside quiet zones. */
  async playFootstep(position: THREE.Vector3, material: SurfaceKind): Promise<void> {
    if (this.sceneProfile) {
      const st = this.zoneState(position);
      if (st.muteSteps) return;
    }
    const buffer = this.getFootstepBuffer(material);
    if (!buffer) return;
    const vol = this.sensoryReduced ? 0.35 : 0.5;
    this.playBuffer(buffer, position, vol, 0.9 + Math.random() * 0.2, true, "step");
  }

  /** Environmental one-shot: cloth flutter, wind gust, fire tick, or camel rustle. */
  async playEnvironmental(type: "cloth" | "camel" | "wind" | "fire", position: THREE.Vector3): Promise<void> {
    let buffer: AudioBuffer | null;
    if (type === "wind") buffer = this.getGustBuffer();
    else if (type === "fire") buffer = this.getOneShotBuffer("aud.feature.fire");
    else buffer = this.getClothBuffer();
    if (!buffer) return;
    this.playBuffer(buffer, type === "wind" ? undefined : position, 0.4, 0.95 + Math.random() * 0.1, type !== "wind");
  }

  /** Called each frame by the world: schedules animal one-shots around the listener. */
  update(deltaSeconds: number): void {
    if (!this.context || this.disposed || !this.sceneProfile) return;
    if (!this.canPlay() || this.yielding || this.sensoryReduced || this.reducedMotion) return;
    const profile = this.sceneProfile;
    const plan = planSceneAudio(profile.sceneId, this.tier, this.sensoryReduced);
    if (!plan) return;
    const now = this.context.currentTime;
    for (const spec of plan.emitters) {
      if (spec.layer !== "animal" || !spec.schedule) continue;
      const state = this.emitterSchedule.get(spec.id);
      if (!state) continue;
      if (state.nextAt <= 0) { state.nextAt = 1.5 + Math.random() * 4; continue; }
      state.nextAt -= deltaSeconds;
      if (state.nextAt > 0) continue;
      const dist = Math.hypot(this.listenerPosition.x - spec.position[0], this.listenerPosition.z - spec.position[2]);
      const minI = spec.schedule.minIntervalSec;
      const maxI = spec.schedule.maxIntervalSec;
      state.nextAt = minI + Math.random() * (maxI - minI);
      if (dist > spec.radiusMeters * 1.4) continue;
      const buffer = this.getOneShotBuffer(spec.assetId);
      if (!buffer) continue;
      const st = this.zoneState(this.listenerPosition);
      if (st.quietAnimal) continue;
      const pos = new THREE.Vector3(spec.position[0], spec.position[1], spec.position[2]);
      const gain = spec.baseGain * dbToGain(st.masterDb) * (1 - Math.min(1, dist / spec.maxDistanceMeters));
      this.playBuffer(buffer, pos, Math.max(0.02, gain), 1 + (Math.random() - 0.5) * (spec.randomizePitch ?? 0.08) * 2, true);
    }
  }

  // ==================== Listener / controls ====================

  updateListener(playerState: WorldPlayerState): void {
    if (!this.context || this.disposed) return;
    this.listenerPosition.copy(playerState.position);
    const listener = this.context.listener;
    const pos = playerState.position;
    const cosPitch = Math.cos(playerState.pitch);
    if (listener.positionX) {
      listener.positionX.value = pos.x;
      listener.positionY.value = pos.y + 1.6;
      listener.positionZ.value = pos.z;
      listener.forwardX.value = -Math.sin(playerState.yaw) * cosPitch;
      listener.forwardY.value = Math.sin(playerState.pitch);
      listener.forwardZ.value = -Math.cos(playerState.yaw) * cosPitch;
      listener.upX.value = 0;
      listener.upY.value = 1;
      listener.upZ.value = 0;
    } else {
      listener.setPosition(pos.x, pos.y + 1.6, pos.z);
      listener.setOrientation(
        -Math.sin(playerState.yaw) * cosPitch, Math.sin(playerState.pitch), -Math.cos(playerState.yaw) * cosPitch,
        0, 1, 0,
      );
    }
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = THREE.MathUtils.clamp(volume, 0, 1);
    if (this.masterGain) this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.context) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.context.currentTime, 0.05);
    }
    if (!muted && this.currentZone && !this.bed) {
      const zoneId = this.currentZone;
      this.currentZone = null;
      void this.playAmbienceZone(zoneId);
    }
    if (!muted && this.userGestureReceived) this.startSceneLayers();
  }

  isMuted(): boolean {
    return this.muted;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      for (const s of this.oneShots) this.releaseOneShot(s);
      this.oneShots = [];
    }
  }

  /**
   * Sensory reduced: bed + at most one nearest feature emitter, no human/animal
   * layers, no random one-shots, softer footsteps.
   */
  setSensoryReduced(enabled: boolean): void {
    if (this.sensoryReduced === enabled) return;
    this.sensoryReduced = enabled;
    if (enabled) {
      for (const s of this.oneShots) this.releaseOneShot(s);
      this.oneShots = [];
    }
    if (this.canPlay() && this.sceneProfile) this.startSceneLayers();
  }

  isSensoryReduced(): boolean {
    return this.sensoryReduced;
  }

  /**
   * Priority yield for documented recitation / narration. All world layers fade
   * to silence within ~1.2 s and one-shots are blocked until every source releases.
   */
  yieldToRecitation(sourceId: string, _reason: "quran" | "documented-narration" = "quran"): void {
    if (this.disposed) return;
    this.yieldingSources.add(sourceId);
    this.yielding = true;
    if (this.context && this.yieldGain) {
      const now = this.context.currentTime;
      this.yieldGain.gain.cancelScheduledValues(now);
      this.yieldGain.gain.setTargetAtTime(0, now, YIELD_FADE_SEC / 3);
    }
    for (const s of this.oneShots) this.releaseOneShot(s);
    this.oneShots = [];
  }

  releaseRecitationYield(sourceId: string): void {
    if (this.disposed) return;
    this.yieldingSources.delete(sourceId);
    if (this.yieldingSources.size > 0) return;
    this.yielding = false;
    if (this.context && this.yieldGain) {
      const now = this.context.currentTime;
      this.yieldGain.gain.cancelScheduledValues(now);
      this.yieldGain.gain.setTargetAtTime(1, now, 0.5);
    }
  }

  isYielding(): boolean {
    return this.yielding;
  }

  /** Active layers for HUD / diagnostics / evidence (computed from live state). */
  getActiveLayers(): ActiveLayerInfo[] {
    const layers: ActiveLayerInfo[] = [];
    if (!this.sceneProfile) return layers;
    if (this.bed) layers.push({ id: this.bed.assetId, layer: "bed", gain: Number(this.bed.gain.gain.value.toFixed(3)), source: "procedural" });
    if (this.humanLayer && this.humanLayer.gain.gain.value > 0.005) {
      layers.push({ id: this.humanLayer.assetId, layer: "human", gain: Number(this.humanLayer.gain.gain.value.toFixed(3)), source: "procedural" });
    }
    if (this.textureLayer && this.textureLayer.gain.gain.value > 0.005) {
      layers.push({ id: this.textureLayer.assetId, layer: "feature", gain: Number(this.textureLayer.gain.gain.value.toFixed(3)), source: "procedural" });
    }
    for (const e of this.emitters) {
      if (e.currentGain > 0.005) layers.push({ id: e.spec.assetId, layer: e.spec.layer, gain: Number(e.currentGain.toFixed(3)), source: "procedural" });
    }
    return layers;
  }

  /** Change the bed asset directly (e.g. oasis bed for khaybar). */
  setAmbienceBed(assetId: string, _opts?: { crossfadeSec?: number }): void {
    if (!this.context || this.disposed) return;
    const kind = (Object.entries({
      "aud.bed.wind_desert": "wind-desert", "aud.bed.wind_wadi": "wind-wadi", "aud.bed.wind_mountain": "wind-mountain",
      "aud.bed.wind_night": "wind-night", "aud.bed.wind_town": "wind-town", "aud.bed.wind_plain": "wind-plain",
      "aud.bed.wind_dawn": "wind-dawn", "aud.bed.wind_soft": "wind-soft", "ambience-oasis": "oasis",
    }).find(([k]) => k === assetId)?.[1] ?? null) as BedKind | null;
    if (!kind || !this.ambienceGain) return;
    if (this.bed) {
      try { this.bed.source.stop(); } catch { /* ignore */ }
      try { this.bed.source.disconnect(); this.bed.gain.disconnect(); } catch { /* ignore */ }
      this.bed = null;
    }
    const buffer = this.getBedBuffer(kind);
    if (!buffer) return;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = this.context.createGain();
    const baseGain = Math.max(0.02, (this.sceneProfile ? dbToGain(this.sceneProfile.defaultGainDb) : 1) * 0.55);
    gain.gain.value = baseGain;
    source.connect(gain).connect(this.ambienceGain);
    source.start(0);
    this.bed = { source, gain, kind, assetId, baseGain };
  }

  /** Optional time-of-day trim: night scenes get a slightly softer, lower bed. */
  setTimeOfDay(hour: number): void {
    if (!this.context || !this.bed) return;
    const night = hour < 5 || hour > 20;
    const trim = night ? 0.85 : 1;
    this.bed.gain.gain.setTargetAtTime(this.bed.baseGain * trim * (0.5 + this.windIntensity * 0.7) * this.zoneBedFactor(), this.context.currentTime, 1.2);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.visibilityHandler && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
      this.visibilityHandler = null;
    }
    this.stopSceneLayers();
    for (const s of this.oneShots) this.releaseOneShot(s);
    this.oneShots = [];
    try { this.reverbConvolver?.disconnect(); } catch { /* ignore */ }
    try { this.reverbWet?.disconnect(); } catch { /* ignore */ }
    try { this.ambienceGain?.disconnect(); } catch { /* ignore */ }
    try { this.sfxGain?.disconnect(); } catch { /* ignore */ }
    try { this.yieldGain?.disconnect(); } catch { /* ignore */ }
    try { this.masterGain?.disconnect(); } catch { /* ignore */ }
    this.reverbConvolver = null;
    this.reverbWet = null;
    this.ambienceGain = null;
    this.sfxGain = null;
    this.yieldGain = null;
    this.masterGain = null;
    if (this.context) {
      try { void this.context.close(); } catch { /* ignore */ }
      this.context = null;
    }
    this.bufferCache.clear();
    this.state = "closed";
  }

  getState(): {
    state: AudioEngineState;
    currentZone: string | null;
    activeOneShots: number;
    unlocked: boolean;
    sceneId: string | null;
    bedAssetId: string | null;
    sensoryReduced: boolean;
    yielding: boolean;
    activeLayers: number;
    emitterCap: number;
  } {
    return {
      state: this.context ? (this.context.state === "running" ? "running" : "suspended") : this.state,
      currentZone: this.currentZone,
      activeOneShots: this.oneShots.length,
      unlocked: this.userGestureReceived,
      sceneId: this.sceneId,
      bedAssetId: this.bed?.assetId ?? this.sceneProfile?.bed.assetId ?? null,
      sensoryReduced: this.sensoryReduced,
      yielding: this.yielding,
      activeLayers: this.getActiveLayers().length,
      emitterCap: EMITTER_CAPS[this.tier],
    };
  }
}

export { SCENE_AUDIO_PROFILES };
