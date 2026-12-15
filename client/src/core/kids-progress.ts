export const KIDS_PROGRESS_STORAGE_KEY = "yra-kids-progress-v1";
export const KIDS_PROGRESS_UPDATED_EVENT = "yra:kids-progress-updated";

export const KIDS_LEARNING_WORLDS = [
  "quran",
  "prophets",
  "seerah",
  "games",
  "creative",
  "values",
  "sounds",
  "rewards",
] as const;

export type KidsLearningWorld = (typeof KIDS_LEARNING_WORLDS)[number];

export interface KidsProgressEvent {
  id: string;
  world: KidsLearningWorld;
  activityKey: string;
  kind: "completed";
  completedAt: string;
}

type StoragePort = Pick<Storage, "getItem" | "setItem">;

function localStoragePort(): StoragePort | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

function isWorld(value: unknown): value is KidsLearningWorld {
  return typeof value === "string" && KIDS_LEARNING_WORLDS.includes(value as KidsLearningWorld);
}

function isProgressEvent(value: unknown): value is KidsProgressEvent {
  if (!value || typeof value !== "object") return false;
  const event = value as Partial<KidsProgressEvent>;
  return (
    typeof event.id === "string" &&
    isWorld(event.world) &&
    typeof event.activityKey === "string" &&
    /^[a-z0-9][a-z0-9._-]{0,119}$/.test(event.activityKey) &&
    event.kind === "completed" &&
    typeof event.completedAt === "string" &&
    Number.isFinite(Date.parse(event.completedAt))
  );
}

export function readKidsProgress(storage: StoragePort | undefined = localStoragePort()): KidsProgressEvent[] {
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(KIDS_PROGRESS_STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isProgressEvent) : [];
  } catch {
    return [];
  }
}

/**
 * Append a single local completion marker. The stable ID makes retries
 * idempotent; this store deliberately awards no points or badges.
 */
export function recordKidsActivityCompletion(
  world: KidsLearningWorld,
  activityKey: string,
  storage: StoragePort | undefined = localStoragePort(),
): boolean {
  if (!isWorld(world) || !/^[a-z0-9][a-z0-9._-]{0,119}$/.test(activityKey) || !storage) return false;

  const existing = readKidsProgress(storage);
  const id = `${world}:${activityKey}:completed`;
  if (existing.some((event) => event.id === id)) return false;

  const next: KidsProgressEvent[] = [
    ...existing,
    { id, world, activityKey, kind: "completed", completedAt: new Date().toISOString() },
  ];
  try {
    storage.setItem(KIDS_PROGRESS_STORAGE_KEY, JSON.stringify(next));
    if (typeof window !== "undefined") {
      try {
        window.dispatchEvent(new Event(KIDS_PROGRESS_UPDATED_EVENT));
      } catch {
        // The persisted ledger remains successful even if notification is unavailable.
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function countKidsCompletedActivities(
  world?: KidsLearningWorld,
  storage: StoragePort | undefined = localStoragePort(),
): number {
  const events = readKidsProgress(storage);
  return world ? events.filter((event) => event.world === world).length : events.length;
}