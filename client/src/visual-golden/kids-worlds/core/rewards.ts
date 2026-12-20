/**
 * Date-seed economy.
 *
 * The table is fixed and published. A reward is granted at most once per
 * (kind + ref) per local day. Enforcement reads the real event ledger itself
 * (not only sessionStorage), so reloading the page cannot farm the same
 * reward twice on the same day.
 */
import {
  alreadyAwardedToday,
  type ProgressEvent,
} from "./progress-core";
import { progressStore, type ProgressStore } from "./useKidsProgress";
import type { WorldId } from "./worlds.config";

export const REWARD_TABLE = {
  "story.finished": 2,
  "game.won": 3,
  "game.tried": 1,
  "ayah.memorized": 3,
  "dua.recited": 1,
  "scenario.done": 2,
  "creation.saved": 2,
  "deed.confirmed": 2,
} as const;

export type RewardKind = keyof typeof REWARD_TABLE;

export function rewardFor(kind: RewardKind): number {
  return REWARD_TABLE[kind] ?? 0;
}

/**
 * Grant a reward through the given store. Returns the seeds granted (0 when
 * the same kind+ref was already rewarded today).
 */
export function awardInStore(
  store: ProgressStore,
  world: WorldId,
  kind: RewardKind,
  ref: string,
  at: number = Date.now(),
): number {
  const progress = store.get();
  if (alreadyAwardedToday(progress.events, kind, ref, at)) return 0;
  const n = rewardFor(kind);
  store.record(world, kind, ref, n, at);
  return n;
}

export function award(world: WorldId, kind: RewardKind, ref: string): number {
  return awardInStore(progressStore, world, kind, ref);
}

/** Log a non-rewarded event (e.g. "station.opened") for the session ledger. */
export function logEvent(store: ProgressStore, world: WorldId, kind: string, ref: string, at: number = Date.now()): ProgressEvent {
  return store.record(world, kind, ref, 0, at);
}
