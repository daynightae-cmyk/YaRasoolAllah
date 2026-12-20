/**
 * Kids Worlds progress store (browser, localStorage) + React binding (V2).
 *
 * Every number shown to a child is derived from this ledger. Writes are
 * defensive: full/disabled storage degrades to an in-memory ledger (`memoryOnly`)
 * and never crashes a world (D12).
 */
import { useSyncExternalStore } from "react";
import {
  KIDS_WORLDS_PROGRESS_KEY,
  KIDS_WORLDS_STORAGE_EVENT,
  addBadges,
  appendEvent,
  appendGalleryItem,
  emptyProgress,
  eventsSince,
  sanitizeProgress,
  setMemorizedEntry,
  type GalleryItem,
  type KidsProgress,
  type MemorizedEntry,
  type ProgressEvent,
} from "./progress-core";
import type { WorldId } from "./worlds.config";

export type StoragePort = Pick<Storage, "getItem" | "setItem"> & {
  removeItem?: (key: string) => void;
  length?: number;
  key?: (index: number) => string | null;
};

function defaultStorage(): StoragePort | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export interface ProgressStore {
  get(): KidsProgress;
  isMemoryOnly(): boolean;
  subscribe(cb: () => void): () => void;
  record(world: WorldId, kind: string, ref: string, dates?: number, now?: number): ProgressEvent;
  saveGallery(item: GalleryItem): boolean;
  memorize(ref: string, entry: MemorizedEntry): void;
  addBadge(id: string): void;
  replace(next: KidsProgress): void;
  clear(): void;
  exportJson(): string;
  reload(): void;
}

export function createProgressStore(
  storage: StoragePort | null = defaultStorage(),
  now: () => number = Date.now,
): ProgressStore {
  const subscribers = new Set<() => void>();
  let memoryOnly = storage === null;

  const load = (): KidsProgress => {
    if (!storage) {
      memoryOnly = true;
      return emptyProgress();
    }
    try {
      const raw = storage.getItem(KIDS_WORLDS_PROGRESS_KEY);
      if (!raw) return emptyProgress();
      return sanitizeProgress(JSON.parse(raw));
    } catch {
      memoryOnly = true;
      return emptyProgress();
    }
  };

  let cache: KidsProgress = load();

  const emit = () => {
    for (const cb of subscribers) {
      try {
        cb();
      } catch {
        // A faulty subscriber must never block persistence for the others.
      }
    }
    if (typeof window !== "undefined") {
      try {
        window.dispatchEvent(new Event(KIDS_WORLDS_STORAGE_EVENT));
      } catch {
        // Notification is best-effort.
      }
    }
  };

  const commit = (next: KidsProgress) => {
    cache = next;
    if (storage && !memoryOnly) {
      try {
        storage.setItem(KIDS_WORLDS_PROGRESS_KEY, JSON.stringify(next));
      } catch {
        memoryOnly = true;
      }
    }
    emit();
  };

  return {
    get: () => cache,
    isMemoryOnly: () => memoryOnly,
    subscribe(cb) {
      subscribers.add(cb);
      return () => {
        subscribers.delete(cb);
      };
    },
    record(world, kind, ref, dates = 0, at = now()) {
      const event: ProgressEvent = { t: Math.floor(at), world, kind, ref };
      commit(appendEvent(cache, event, dates));
      return event;
    },
    saveGallery(item) {
      if (!item.id || !item.data) return false;
      commit(appendGalleryItem(cache, { ...item, t: Math.floor(item.t || now()) }));
      return true;
    },
    memorize(ref, entry) {
      commit(setMemorizedEntry(cache, ref, entry));
    },
    addBadge(id) {
      commit(addBadges(cache, [id]));
    },
    replace(next) {
      commit(sanitizeProgress(next));
    },
    clear() {
      try {
        storage?.removeItem?.(KIDS_WORLDS_PROGRESS_KEY);
      } catch {
        memoryOnly = true;
      }
      cache = emptyProgress();
      emit();
    },
    exportJson() {
      return JSON.stringify(cache, null, 2);
    },
    reload() {
      cache = load();
      emit();
    },
  };
}

export const progressStore: ProgressStore = createProgressStore();

if (typeof window !== "undefined") {
  try {
    window.addEventListener("storage", (event) => {
      if (event.key === KIDS_WORLDS_PROGRESS_KEY) progressStore.reload();
    });
  } catch {
    // Storage events are optional.
  }
}

export function isMemoryOnly(): boolean {
  return progressStore.isMemoryOnly();
}

export function record(world: WorldId, kind: string, ref: string, dates = 0): ProgressEvent {
  return progressStore.record(world, kind, ref, dates);
}

export function saveGalleryItem(
  id: string,
  kind: GalleryItem["kind"],
  data: string,
): boolean {
  return progressStore.saveGallery({ id, kind, data, t: Date.now() });
}

export function markMemorized(ref: string, entry: MemorizedEntry): void {
  progressStore.memorize(ref, entry);
}

export function addEarnedBadges(ids: readonly string[]): void {
  progressStore.replace(addBadges(progressStore.get(), ids));
}

export function clearKidsProgress(): void {
  progressStore.clear();
}

export function useKidsProgress(): KidsProgress {
  return useSyncExternalStore(progressStore.subscribe, progressStore.get, progressStore.get);
}

export function sessionEvents(since: number): ProgressEvent[] {
  return eventsSince(progressStore.get().events, since);
}
