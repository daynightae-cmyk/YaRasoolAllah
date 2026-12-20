/**
 * Kids Worlds sound policy.
 *
 * Modes:
 *   full        — all available sound cues
 *   voice-only  — default: recitation/adhkar by human voice only; short, gentle
 *                 success cues are allowed; instrumental music is never used
 *   mute        — nothing plays
 *
 * The seerah and sounds worlds are quiet by design: their success cue is a
 * single soft tone, never a three-note motif, and calm-night forces mute.
 */
import { isCalmNight } from "./motion";
import type { WorldId } from "./worlds.config";

export type SoundMode = "full" | "voice-only" | "mute";
export const SOUND_KEY = "yra-kw-sound";
export const SOUND_EVENT = "yra:kw-sound";
export const DEFAULT_SOUND_MODE: SoundMode = "voice-only";

let ctx: AudioContext | null = null;
const subscribers = new Set<() => void>();

export function isSoundMode(value: unknown): value is SoundMode {
  return value === "full" || value === "voice-only" || value === "mute";
}

export function effectiveMode(stored: SoundMode, calmNight: boolean): SoundMode {
  return calmNight ? "mute" : stored;
}

export function getMode(): SoundMode {
  try {
    if (typeof window === "undefined") return DEFAULT_SOUND_MODE;
    const saved = window.localStorage.getItem(SOUND_KEY);
    const mode = isSoundMode(saved) ? saved : DEFAULT_SOUND_MODE;
    return effectiveMode(mode, isCalmNight());
  } catch {
    return DEFAULT_SOUND_MODE;
  }
}

export function getStoredMode(): SoundMode {
  try {
    if (typeof window === "undefined") return DEFAULT_SOUND_MODE;
    const saved = window.localStorage.getItem(SOUND_KEY);
    return isSoundMode(saved) ? saved : DEFAULT_SOUND_MODE;
  } catch {
    return DEFAULT_SOUND_MODE;
  }
}

export function subscribeSoundMode(cb: () => void): () => void {
  subscribers.add(cb);
  return () => {
    subscribers.delete(cb);
  };
}

export function setMode(mode: SoundMode): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SOUND_KEY, mode);
      window.dispatchEvent(new Event(SOUND_EVENT));
    }
  } catch {
    // Storage unavailable — mode can still be applied in memory by the caller.
  }
  subscribers.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore a faulty subscriber.
    }
  });
}

export function nextSoundMode(current: SoundMode): SoundMode {
  if (current === "full") return "voice-only";
  if (current === "voice-only") return "mute";
  return "full";
}

export function musicForbidden(world: string | null | undefined): boolean {
  return world === "seerah" || world === "sounds";
}

export interface ChimeTone {
  freq: number;
  /** Offset in seconds from chime start. */
  at: number;
  /** Seconds. */
  dur: number;
  gain: number;
}

/** Pure tone table (testable without Web Audio). */
export function chimeTones(world?: string | null): ChimeTone[] {
  if (musicForbidden(world)) {
    // A single soft bell — reverent, never a jingle.
    return [{ freq: 523.25, at: 0, dur: 0.65, gain: 0.08 }];
  }
  return [
    { freq: 523.25, at: 0, dur: 0.55, gain: 0.12 },
    { freq: 659.25, at: 0.12, dur: 0.55, gain: 0.12 },
    { freq: 783.99, at: 0.24, dur: 0.55, gain: 0.12 },
  ];
}

function audioContext(): AudioContext | null {
  try {
    if (typeof window === "undefined") return null;
    if (ctx) return ctx;
    const Ctor =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    return ctx;
  } catch {
    return null;
  }
}

/** Gentle generated success cue. Never starts before a user gesture policy is satisfied. */
export function chime(opts?: { world?: WorldId | string | null }): void {
  const mode = getMode();
  if (mode === "mute") return;
  const context = audioContext();
  if (!context) return;
  try {
    void context.resume?.();
    const world =
      opts?.world ??
      (typeof document !== "undefined" ? document.documentElement.dataset.world : undefined);
    const now = context.currentTime;
    for (const tone of chimeTones(world)) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = "sine";
      osc.frequency.value = tone.freq;
      gain.gain.setValueAtTime(0, now + tone.at);
      gain.gain.linearRampToValueAtTime(tone.gain, now + tone.at + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + tone.at + tone.dur);
      osc.connect(gain).connect(context.destination);
      osc.start(now + tone.at);
      osc.stop(now + tone.at + tone.dur + 0.02);
    }
  } catch {
    // Sound is an enhancement, never a blocker.
  }
}

/** Must be called from a real user gesture (browsers block earlier starts). */
export function unlock(): void {
  const context = audioContext();
  if (!context) return;
  try {
    void context.resume?.();
  } catch {
    // Ignore.
  }
}
