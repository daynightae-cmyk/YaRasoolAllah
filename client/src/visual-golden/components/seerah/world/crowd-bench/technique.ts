/**
 * Crowd technique driver interface (P05a).
 *
 * Every candidate technique implements this interface so the benchmark runner
 * can drive it uniformly: build a population, advance time, and report honest
 * per-frame counters. The interface is intentionally small — the benchmark
 * measures *behaviour*, so a technique must not keep hidden per-frame work out
 * of `update()`.
 */
import type * as THREE from "three";

export interface TechniqueContext {
  scene: THREE.Scene;
  /** Deterministic seed for placement/phase (the harness supplies it). */
  seed: number;
  /** Spawn area in metres (a square centred on the origin). */
  areaMeters: number;
}

export interface CrowdTechnique {
  /** Stable candidate id, e.g. "T1". */
  readonly id: string;
  /** Human name for diagnostics. */
  readonly name: string;
  /** Build the population. Idempotent for a given population. */
  setPopulation(population: number): void;
  /** Advance all simulation/animation by `deltaMs` at absolute time `elapsedMs`. */
  update(deltaMs: number, elapsedMs: number): void;
  /** Entities currently represented (drawn) this frame. */
  objectCount(): number;
  /** Technique-specific diagnostics (e.g. bake size, draw groups). */
  diagnostics(): Record<string, number | string>;
  dispose(): void;
  init(context: TechniqueContext): void | Promise<void>;
}

/** Deterministic 32-bit LCG so placements are identical across runs. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

/** Deterministic spawn transform for entity `index` of `population`. */
export function spawnTransform(seed: number, index: number, population: number, areaMeters: number): { x: number; z: number; yaw: number } {
  const rand = seededRandom(seed + index * 2654435761);
  const columns = Math.ceil(Math.sqrt(population));
  const col = index % columns;
  const row = Math.floor(index / columns);
  const spacing = areaMeters / Math.max(1, columns);
  const jitter = spacing * 0.18;
  return {
    x: (col - (columns - 1) / 2) * spacing + (rand() - 0.5) * jitter,
    z: (row - (columns - 1) / 2) * spacing + (rand() - 0.5) * jitter,
    yaw: rand() * Math.PI * 2,
  };
}
