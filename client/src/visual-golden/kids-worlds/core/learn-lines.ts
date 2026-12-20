/**
 * Exit Promise — "what I learned today".
 *
 * Each world registers how to turn a recorded event (kind + ref) into a real
 * learning sentence derived from the content the child actually touched.
 * Nothing here is a hard-coded generic line: if a world has not registered a
 * resolver, or the event ref is unknown, no line is invented.
 */
import type { ProgressEvent } from "./progress-core";
import type { WorldId } from "./worlds.config";

export type LearnLineResolver = (kind: string, ref: string) => string | null;

const registry = new Map<WorldId, LearnLineResolver>();

export function registerLearnLine(world: WorldId, fn: LearnLineResolver): void {
  registry.set(world, fn);
}

export function hasLearnLine(world: WorldId): boolean {
  return registry.has(world);
}

export function lookupLearnLine(world: WorldId, kind: string, ref: string): string | null {
  try {
    return registry.get(world)?.(kind, ref) ?? null;
  } catch {
    return null;
  }
}

/**
 * Most recent distinct learn lines from this session's events in this world
 * (up to `limit`, returned oldest-first so the newest reads last).
 */
export function learnLinesFor(
  world: WorldId,
  events: readonly ProgressEvent[],
  limit = 2,
): string[] {
  const lines: string[] = [];
  for (let i = events.length - 1; i >= 0 && lines.length < limit; i -= 1) {
    const event = events[i];
    if (event.world !== world) continue;
    const line = lookupLearnLine(world, event.kind, event.ref);
    if (line && !lines.includes(line)) lines.unshift(line);
  }
  return lines;
}
