/**
 * Pure schema + reducers for the Kids Worlds local progress ledger (V2).
 *
 * No DOM, no React, no storage access here so every rule is testable in Node.
 * Long-term badges read permanent `counts` and `uniq` (never affected when
 * `events` is trimmed to MAX_EVENTS). Weekly challenges read `events`.
 *
 * Storage key note:
 *   The canonical legacy kids-hub ledger (`client/src/core/kids-progress.ts`)
 *   already owns `yra-kids-progress-v1` with a different record shape.
 *   Kids Worlds keeps its own versioned key and never touches the legacy ledger.
 */
import { isWorldId, type WorldId } from "./worlds.config";

export const KIDS_WORLDS_PROGRESS_KEY = "yra-kids-worlds-progress-v1";
export const KIDS_WORLDS_STORAGE_EVENT = "yra:kids-worlds-progress";

export const MAX_EVENTS = 2000;
export const MAX_UNIQ_PER_KIND = 300;
export const MAX_GALLERY_ITEMS = 30;
/** Hard ceiling for one stored artwork (20KB target for Workshop saves). */
export const MAX_GALLERY_DATA_CHARS = 240_000;

export type ReviewBox = 0 | 1 | 2 | 3 | 4;

export interface ProgressEvent {
  /** Epoch milliseconds. */
  t: number;
  world: WorldId;
  kind: string;
  ref: string;
}

export interface MemorizedEntry {
  box: ReviewBox;
  /** Epoch milliseconds when the ayah is next due. */
  next: number;
}

export interface GalleryItem {
  id: string;
  kind: "pattern" | "tracing";
  data: string;
  t: number;
}

export interface KidsProgress {
  v: 1;
  /** Date seeds earned from real events only. */
  dates: number;
  /** Append-only event log, capped at MAX_EVENTS. */
  events: ProgressEvent[];
  /** Permanent counter per event kind (never clipped by MAX_EVENTS). */
  counts: Record<string, number>;
  /** Permanent unique refs per event kind (capped at MAX_UNIQ_PER_KIND). */
  uniq: Record<string, string[]>;
  /** "surah:ayah" -> spaced-repetition box. */
  memorized: Record<string, MemorizedEntry>;
  /** Earned badge ids. */
  badges: string[];
  /** Saved creations from the creative world. */
  gallery: GalleryItem[];
}

export const emptyProgress = (): KidsProgress => ({
  v: 1,
  dates: 0,
  events: [],
  counts: {},
  uniq: {},
  memorized: {},
  badges: [],
  gallery: [],
});

const KIND_RE = /^[a-z0-9][a-z0-9._-]{0,47}$/;
const REF_MAX = 300;
const ID_RE = /^[A-Za-z0-9._:-]{1,120}$/;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function sanitizeEvent(raw: unknown): ProgressEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const e = raw as Record<string, unknown>;
  if (!isFiniteNumber(e.t) || e.t <= 0) return null;
  if (!isWorldId(e.world)) return null;
  if (typeof e.kind !== "string" || !KIND_RE.test(e.kind)) return null;
  if (typeof e.ref !== "string" || e.ref.length === 0 || e.ref.length > REF_MAX) return null;
  return { t: Math.floor(e.t), world: e.world, kind: e.kind, ref: e.ref };
}

function sanitizeCounts(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!KIND_RE.test(key)) continue;
    if (isFiniteNumber(value) && value >= 0) out[key] = Math.floor(value);
  }
  return out;
}

function sanitizeUniq(raw: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!KIND_RE.test(key) || !Array.isArray(value)) continue;
    const seen = new Set<string>();
    for (const item of value) {
      if (typeof item === "string" && item.length > 0 && item.length <= REF_MAX) {
        seen.add(item);
      }
    }
    if (seen.size > 0) out[key] = [...seen].slice(-MAX_UNIQ_PER_KIND);
  }
  return out;
}

function sanitizeMemorized(raw: unknown): Record<string, MemorizedEntry> {
  const out: Record<string, MemorizedEntry> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{1,3}:\d{1,3}$/.test(key)) continue;
    if (!value || typeof value !== "object") continue;
    const v = value as Record<string, unknown>;
    const box = v.box;
    if (box !== 0 && box !== 1 && box !== 2 && box !== 3 && box !== 4) continue;
    if (!isFiniteNumber(v.next) || v.next < 0) continue;
    out[key] = { box, next: Math.floor(v.next) };
  }
  return out;
}

function sanitizeBadges(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item === "string" && KIND_RE.test(item)) seen.add(item);
  }
  return [...seen];
}

function sanitizeGallery(raw: unknown): GalleryItem[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, GalleryItem>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const g = item as Record<string, unknown>;
    if (typeof g.id !== "string" || !ID_RE.test(g.id)) continue;
    if (g.kind !== "pattern" && g.kind !== "tracing") continue;
    if (typeof g.data !== "string" || g.data.length === 0 || g.data.length > MAX_GALLERY_DATA_CHARS) continue;
    if (!isFiniteNumber(g.t) || g.t <= 0) continue;
    byId.delete(g.id);
    byId.set(g.id, { id: g.id, kind: g.kind, data: g.data, t: Math.floor(g.t) });
  }
  return [...byId.values()].slice(-MAX_GALLERY_ITEMS);
}

/** Backfill counts/uniq from events if upgrading a V1 record that lacked them. */
function deriveCountsFromEvents(events: readonly ProgressEvent[]): {
  counts: Record<string, number>;
  uniq: Record<string, string[]>;
} {
  const counts: Record<string, number> = {};
  const uniqSets = new Map<string, Set<string>>();
  for (const event of events) {
    counts[event.kind] = (counts[event.kind] ?? 0) + 1;
    let set = uniqSets.get(event.kind);
    if (!set) {
      set = new Set();
      uniqSets.set(event.kind, set);
    }
    set.add(event.ref);
  }
  const uniq: Record<string, string[]> = {};
  uniqSets.forEach((set, kind) => {
    uniq[kind] = [...set].slice(-MAX_UNIQ_PER_KIND);
  });
  return { counts, uniq };
}

/** Fail-closed parser: malformed input can never throw or poison the UI. */
export function sanitizeProgress(raw: unknown): KidsProgress {
  if (!raw || typeof raw !== "object") return emptyProgress();
  const p = raw as Record<string, unknown>;
  if (p.v !== 1) return emptyProgress();
  const events: ProgressEvent[] = [];
  if (Array.isArray(p.events)) {
    for (const item of p.events) {
      const event = sanitizeEvent(item);
      if (event) events.push(event);
    }
  }
  const clippedEvents = events.slice(-MAX_EVENTS);
  const hasCounts = p.counts && typeof p.counts === "object" && !Array.isArray(p.counts);
  const hasUniq = p.uniq && typeof p.uniq === "object" && !Array.isArray(p.uniq);
  const derived = hasCounts && hasUniq ? null : deriveCountsFromEvents(clippedEvents);

  return {
    v: 1,
    dates: isFiniteNumber(p.dates) && p.dates > 0 ? Math.floor(p.dates) : 0,
    events: clippedEvents,
    counts: hasCounts ? sanitizeCounts(p.counts) : derived!.counts,
    uniq: hasUniq ? sanitizeUniq(p.uniq) : derived!.uniq,
    memorized: sanitizeMemorized(p.memorized),
    badges: sanitizeBadges(p.badges),
    gallery: sanitizeGallery(p.gallery),
  };
}

/** Local calendar day key (YYYY-MM-DD) using device local timezone (D22). */
export function localDayKey(t: number = Date.now()): string {
  return new Date(t).toLocaleDateString("sv");
}

export function alreadyAwardedToday(
  events: readonly ProgressEvent[],
  kind: string,
  ref: string,
  now: number = Date.now(),
): boolean {
  const today = localDayKey(now);
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const e = events[i];
    if (localDayKey(e.t) !== today) continue;
    if (e.kind === kind && e.ref === ref) return true;
  }
  return false;
}

export function appendEvent(
  progress: KidsProgress,
  event: ProgressEvent,
  dates = 0,
): KidsProgress {
  const safeDates = isFiniteNumber(dates) && dates > 0 ? Math.floor(dates) : 0;
  const counts = {
    ...progress.counts,
    [event.kind]: (progress.counts[event.kind] ?? 0) + 1,
  };
  const prevList = progress.uniq[event.kind] ?? [];
  const nextUniq = prevList.includes(event.ref)
    ? prevList
    : [...prevList, event.ref].slice(-MAX_UNIQ_PER_KIND);
  return {
    ...progress,
    dates: progress.dates + safeDates,
    events: [...progress.events, event].slice(-MAX_EVENTS),
    counts,
    uniq: { ...progress.uniq, [event.kind]: nextUniq },
  };
}

export function appendGalleryItem(progress: KidsProgress, item: GalleryItem): KidsProgress {
  const next = progress.gallery.filter((g) => g.id !== item.id);
  next.push(item);
  return { ...progress, gallery: next.slice(-MAX_GALLERY_ITEMS) };
}

export function setMemorizedEntry(
  progress: KidsProgress,
  ref: string,
  entry: MemorizedEntry,
): KidsProgress {
  return { ...progress, memorized: { ...progress.memorized, [ref]: entry } };
}

export function addBadges(progress: KidsProgress, ids: readonly string[]): KidsProgress {
  const merged = new Set(progress.badges);
  for (const id of ids) if (KIND_RE.test(id)) merged.add(id);
  if (merged.size === progress.badges.length) return progress;
  return { ...progress, badges: [...merged] };
}

export function eventsSince(events: readonly ProgressEvent[], since: number): ProgressEvent[] {
  return events.filter((e) => e.t >= since);
}

export function memorizedCount(progress: KidsProgress): number {
  return Object.keys(progress.memorized).length;
}
