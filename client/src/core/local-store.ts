/**
 * Local (visitor) progress store.
 *
 * Used when the child is not logged in. All writes are append-only and
 * idempotent (a stable event id prevents double counting on retry). When the
 * child logs in, the same logical API can be backed by Supabase/RPC without
 * changing the call sites in the worlds.
 *
 * This deliberately awards points and badges only for verified, completed
 * activities — never for random taps.
 */

import type {
  ChildProfile,
  ProgressEvent,
  ProgressKind,
  PointsLedgerEntry,
  RecordProgressResult,
  World,
} from "./types";
import {
  ALL_WORLDS,
  LOCAL_PROGRESS_STORAGE_KEY,
  LOCAL_POINTS_STORAGE_KEY,
  LOCAL_BADGES_STORAGE_KEY,
} from "./types";

type StoragePort = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): StoragePort | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

function jsonOf<T>(raw: string | null, fallback: T): T {
  try {
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function makeId(world: World, activityKey: string, kind: ProgressKind): string {
  return `${world}:${activityKey}:${kind}`;
}

/** In-memory cache keyed by storage port identity for the current session. */
const profileCache = new WeakMap<StoragePort, ChildProfile | null>();

/**
 * Legacy kids-hub ledger key (`client/src/core/kids-progress.ts`). Its records
 * are `{ id, world, activityKey, kind: "completed", completedAt }` — no
 * childId, no score. Older builds of this module used the same key, so both
 * shapes could share one array. They are split once below.
 */
const LEGACY_KIDS_PROGRESS_STORAGE_KEY = "yra-kids-progress-v1";

/** One migration attempt per storage instance per session. */
const migratedProgressStores = new WeakSet<StoragePort>();

/**
 * Move core-shaped events written under the legacy shared key into the core
 * key, leaving legacy kids-hub records untouched. Fail closed: a parse or
 * write error leaves both keys exactly as they were.
 */
function migrateLegacyProgressRecords(storage: StoragePort): void {
  if (migratedProgressStores.has(storage)) return;
  migratedProgressStores.add(storage);
  try {
    const raw = storage.getItem(LEGACY_KIDS_PROGRESS_STORAGE_KEY);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;
    const coreRecords = parsed.filter(isValidProgressEvent);
    if (coreRecords.length === 0) return;

    const existingRaw = jsonOf<unknown>(
      storage.getItem(LOCAL_PROGRESS_STORAGE_KEY),
      [],
    );
    const existing = Array.isArray(existingRaw)
      ? existingRaw.filter(isValidProgressEvent)
      : [];
    const seen = new Set(existing.map((event) => `${event.id}|${event.childId}`));
    const merged = [...existing];
    for (const record of coreRecords) {
      const key = `${record.id}|${record.childId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(record);
    }
    storage.setItem(LOCAL_PROGRESS_STORAGE_KEY, JSON.stringify(merged));
    const legacyRecords = parsed.filter((value) => !isValidProgressEvent(value));
    storage.setItem(LEGACY_KIDS_PROGRESS_STORAGE_KEY, JSON.stringify(legacyRecords));
  } catch {
    // Fail closed: keep every byte where it was.
  }
}

export function readChildProfile(
  storage: StoragePort | undefined = defaultStorage(),
): ChildProfile | null {
  if (!storage) return null;
  const cached = profileCache.get(storage);
  if (cached !== undefined) return cached;
  const raw = storage.getItem("yra-child-profile-v1");
  const profile: ChildProfile | null = jsonOf(raw, null);
  profileCache.set(storage, profile);
  return profile;
}

export function writeChildProfile(
  profile: ChildProfile,
  storage: StoragePort | undefined = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem("yra-child-profile-v1", JSON.stringify(profile));
    profileCache.set(storage, profile);
  } catch {
    return false;
  }
  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(new Event("yra:core-profile-updated"));
    } catch {
      // Notification is best-effort.
    }
  }
  return true;
}

/** Stable id for the local (not signed-in) visitor child. */
export const VISITOR_CHILD_ID = "yra-visitor-child-v1";

/**
 * Return the stored local child profile id, creating the visitor profile on
 * first use. Never blocks: if storage is unavailable the stable visitor id is
 * still returned so call sites can keep a consistent event namespace.
 */
export function ensureLocalChildId(
  storage: StoragePort | undefined = defaultStorage(),
): string {
  const existing = readChildProfile(storage);
  if (existing && typeof existing.id === "string" && existing.id.length > 0) {
    return existing.id;
  }
  const profile: ChildProfile = {
    id: VISITOR_CHILD_ID,
    parentUserId: VISITOR_CHILD_ID,
    nickname: "الطفل",
    ageBand: "7-9",
    avatarKey: null,
    createdAt: new Date().toISOString(),
  };
  writeChildProfile(profile, storage);
  return VISITOR_CHILD_ID;
}

export function readProgressEvents(
  storage: StoragePort | undefined = defaultStorage(),
): ProgressEvent[] {
  if (!storage) return [];
  migrateLegacyProgressRecords(storage);
  const raw = storage.getItem(LOCAL_PROGRESS_STORAGE_KEY);
  const events = jsonOf<ProgressEvent[]>(raw, []);
  return Array.isArray(events) ? events.filter(isValidProgressEvent) : [];
}

function isValidProgressEvent(value: unknown): value is ProgressEvent {
  if (!value || typeof value !== "object") return false;
  const e = value as Partial<ProgressEvent>;
  return (
    typeof e.id === "string" &&
    typeof e.childId === "string" &&
    ALL_WORLDS.includes(e.world as World) &&
    typeof e.activityKey === "string" &&
    /^[a-z0-9][a-z0-9._-]{0,119}$/.test(e.activityKey) &&
    (e.kind === "completed" || e.kind === "reviewed" || e.kind === "perfect") &&
    Number.isFinite(e.score) &&
    typeof e.createdAt === "string" &&
    Number.isFinite(Date.parse(e.createdAt))
  );
}

export function readPointsLedger(
  storage: StoragePort | undefined = defaultStorage(),
): PointsLedgerEntry[] {
  if (!storage) return [];
  const raw = storage.getItem(LOCAL_POINTS_STORAGE_KEY);
  const entries = jsonOf<PointsLedgerEntry[]>(raw, []);
  return Array.isArray(entries) ? entries : [];
}

export function readEarnedBadges(
  storage: StoragePort | undefined = defaultStorage(),
): string[] {
  if (!storage) return [];
  const raw = storage.getItem(LOCAL_BADGES_STORAGE_KEY);
  const keys = jsonOf<string[]>(raw, []);
  return Array.isArray(keys) ? keys.filter((k) => typeof k === "string") : [];
}

/**
 * Record a single verified progress event.
 * - Idempotent: the same (child, world, activityKey, kind) is stored once.
 * - Append-only: never mutates existing events or ledger rows.
 * - Returns the points awarded this call (0 if already recorded) and any
 *   newly earned badge keys.
 */
export function recordProgress(
  childId: string,
  event: Omit<ProgressEvent, "id" | "childId" | "createdAt">,
  storage: StoragePort | undefined = defaultStorage(),
): RecordProgressResult {
  if (!storage) return { points: 0, newBadges: [], stored: false };

  const id = makeId(event.world, event.activityKey, event.kind);
  const existing = readProgressEvents(storage);
  if (existing.some((e) => e.id === id && e.childId === childId)) {
    return { points: 0, newBadges: [], stored: false };
  }

  const now = new Date().toISOString();
  const nextEvent: ProgressEvent = {
    id,
    childId,
    ...event,
    createdAt: now,
  };
  const nextEvents = [...existing, nextEvent];
  try {
    storage.setItem(LOCAL_PROGRESS_STORAGE_KEY, JSON.stringify(nextEvents));
  } catch {
    return { points: 0, newBadges: [], stored: false };
  }

  const points = event.score;
  let newBadges: string[] = [];
  if (points > 0) {
    const ledger = readPointsLedger(storage);
    const nextLedger = [
      ...ledger,
      {
        id: `${id}:ledger`,
        childId,
        delta: points,
        reason: `${event.world}.${event.activityKey}`,
        sourceEventId: id,
        createdAt: now,
      },
    ];
    try {
      storage.setItem(LOCAL_POINTS_STORAGE_KEY, JSON.stringify(nextLedger));
    } catch {
      // Ledger write failed; event remains recorded but points not awarded.
      return { points: 0, newBadges: [], stored: true };
    }
  }

  // Badge evaluation is intentionally lightweight here; worlds pass their own
  // badge rules via `evaluateBadges` in badges-engine.ts.
  newBadges = [];

  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(new Event("yra:core-progress-updated"));
    } catch {
      // Notification failure does not roll back the stored ledger.
    }
  }

  return { points, newBadges, stored: true };
}

/* ------------------------------------------------------------------ */
/* Sync-facing writers (kids-core-sync bridge)                         */
/* ------------------------------------------------------------------ */

function dispatchCoreProgressUpdated(): void {
  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(new Event("yra:core-progress-updated"));
    } catch {
      // Notification failure does not roll back the stored ledger.
    }
  }
}

/** Replace the local progress ledger (used by the signed-in sync bridge). */
export function replaceProgressEvents(
  events: ProgressEvent[],
  storage: StoragePort | undefined = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(LOCAL_PROGRESS_STORAGE_KEY, JSON.stringify(events.filter(isValidProgressEvent)));
  } catch {
    return false;
  }
  dispatchCoreProgressUpdated();
  return true;
}

/** Replace the local points ledger (sync bridge). */
export function replacePointsLedger(
  entries: PointsLedgerEntry[],
  storage: StoragePort | undefined = defaultStorage(),
): boolean {
  if (!storage) return false;
  const clean = entries.filter(
    (e) => e && typeof e.id === "string" && typeof e.childId === "string" && Number.isFinite(e.delta),
  );
  try {
    storage.setItem(LOCAL_POINTS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    return false;
  }
  dispatchCoreProgressUpdated();
  return true;
}

/** Replace the persisted earned-badge keys (sync bridge). */
export function replaceEarnedBadges(
  keys: string[],
  storage: StoragePort | undefined = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(LOCAL_BADGES_STORAGE_KEY, JSON.stringify(keys.filter((k) => typeof k === "string")));
  } catch {
    return false;
  }
  dispatchCoreProgressUpdated();
  return true;
}

/**
 * Rewrite the childId of every locally stored progress/points row from one
 * id to another. Used when a visitor profile is adopted by a signed-in
 * server profile: what the child already earned locally follows into the
 * server-owned identity instead of being orphaned under the visitor id.
 */
export function remapLocalChildIds(
  fromId: string,
  toId: string,
  storage: StoragePort | undefined = defaultStorage(),
): boolean {
  if (!storage || fromId === toId) return false;
  let changed = false;
  try {
    const events = readProgressEvents(storage).map((e) => {
      if (e.childId !== fromId) return e;
      changed = true;
      return { ...e, childId: toId };
    });
    if (changed) storage.setItem(LOCAL_PROGRESS_STORAGE_KEY, JSON.stringify(events));
    const ledger = readPointsLedger(storage).map((e) => {
      if (e.childId !== fromId) return e;
      changed = true;
      return { ...e, childId: toId };
    });
    if (changed) storage.setItem(LOCAL_POINTS_STORAGE_KEY, JSON.stringify(ledger));
  } catch {
    return changed;
  }
  return changed;
}
