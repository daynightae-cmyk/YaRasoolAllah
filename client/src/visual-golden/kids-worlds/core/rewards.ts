/**
 * Date-seed economy (V2).
 *
 * The table is fixed and published. A reward is granted at most once per
 * (kind + ref) per local calendar day (YYYY-MM-DD via localDayKey / D22).
 * Daily keys are persisted in localStorage (`yra-kw-awarded-YYYY-MM-DD`) and
 * old days are purged automatically, AND we also check the event ledger so
 * reloading or opening a new tab/session can never farm the same reward twice.
 */
import {
  alreadyAwardedToday,
  localDayKey,
  type ProgressEvent,
} from "./progress-core";
import { progressStore, type ProgressStore, type StoragePort } from "./useKidsProgress";
import type { WorldId } from "./worlds.config";

export const REWARD_TABLE = {
  "story.finished": 2,
  "game.won": 3,
  "game.tried": 1,
  "ayah.memorized": 3,
  "dua.recited": 1,
  "scenario.done": 2,
  "creation.saved": 2,
  "deed.confirmed": 3,
  "calm.done": 1,
} as const;

export type RewardKind = keyof typeof REWARD_TABLE;

const AWARDED_PREFIX = "yra-kw-awarded-";
const AWARDED_KEY = (at: number) => `${AWARDED_PREFIX}${localDayKey(at)}`;

function browserStorage(): StoragePort | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function readSeenDaySet(storage: StoragePort | null, key: string): Set<string> {
  if (!storage) return new Set();
  try {
    const raw = storage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === "string"))
      : new Set();
  } catch {
    return new Set();
  }
}

function purgeOldAwardedKeys(storage: StoragePort | null, keepKey: string): void {
  if (!storage || typeof storage.length !== "number" || typeof storage.key !== "function") return;
  try {
    for (let i = storage.length - 1; i >= 0; i -= 1) {
      const k = storage.key(i);
      if (k && k.startsWith(AWARDED_PREFIX) && k !== keepKey) {
        storage.removeItem?.(k);
      }
    }
  } catch {
    // Cleanup is best-effort.
  }
}

export function rewardFor(kind: RewardKind): number {
  return REWARD_TABLE[kind] ?? 0;
}

/**
 * Grant a reward through the given store. Returns the seeds granted (0 when
 * the same kind+ref was already rewarded today in either the daily key or the
 * event ledger).
 */
export function awardInStore(
  store: ProgressStore,
  world: WorldId,
  kind: RewardKind,
  ref: string,
  at: number = Date.now(),
  storage: StoragePort | null = browserStorage(),
): number {
  const key = AWARDED_KEY(at);
  const seen = readSeenDaySet(storage, key);
  const token = `${kind}|${ref}`;
  if (seen.has(token)) return 0;

  const progress = store.get();
  if (alreadyAwardedToday(progress.events, kind, ref, at)) {
    seen.add(token);
    try {
      purgeOldAwardedKeys(storage, key);
      storage?.setItem(key, JSON.stringify([...seen]));
    } catch {
      // Storage unavailable.
    }
    return 0;
  }

  seen.add(token);
  try {
    purgeOldAwardedKeys(storage, key);
    storage?.setItem(key, JSON.stringify([...seen]));
  } catch {
    // Storage unavailable — memory ledger still guards this session.
  }
  const n = rewardFor(kind);
  store.record(world, kind, ref, n, at);
  return n;
}

export function award(world: WorldId, kind: RewardKind, ref: string): number {
  return awardInStore(progressStore, world, kind, ref);
}

/** Log a non-rewarded event (e.g. "station.opened") for the session ledger. */
export function logEvent(
  store: ProgressStore,
  world: WorldId,
  kind: string,
  ref: string,
  at: number = Date.now(),
): ProgressEvent {
  return store.record(world, kind, ref, 0, at);
}
