import { useSyncExternalStore } from "react";
import type { PrayerLocation, PrayerCalculationSettings } from "@/visual-golden/services/prayer/types";
import { findLocation } from "@/visual-golden/services/prayer/locations";
import {
  mergeReadingProgress,
  sanitizeReadingProgress,
  type ReadingProgressEntry,
  type ReadingProgressInput,
} from "./reading-progress";
import { sanitizeHifzLedger, type HifzLedger } from "./hifz-ledger";

export type ThemeMode = "dark" | "light" | "contrast";
export type UiLang = "ar" | "en" | "fr" | "ur";
export type MotionPreference = "system" | "reduced" | "full";
export type ShellPanel = null | "favorites" | "notes" | "journey" | "notifications" | "status";

export interface FavoriteItem {
  id: string;
  title: string;
  path: string;
  at: number;
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  at: number;
}

export interface JourneyEvent {
  id: string;
  kind: "visit" | "bookmark" | "note";
  label: string;
  path?: string;
  at: number;
}

interface InstitutionState {
  theme: ThemeMode;
  lang: UiLang;
  motion: MotionPreference;
  panel: ShellPanel;
  hydrated: boolean;
  storageScope: "local";
  favorites: FavoriteItem[];
  notes: NoteItem[];
  journey: JourneyEvent[];
  visits: Record<string, number>;
  lastVisitedPath: string | null;
  recentPaths: string[];
  readingProgress: ReadingProgressEntry[];
  notifyLeadMin: 5 | 10 | 15 | 30;
  notifyPrayers: string[];
  notifySound: boolean;
  ambientEnabled: boolean;
  /** Persisted tasbih session — private tracking, never a piety score. */
  tasbih: { count: number; dhikr: string };
  locationId: string;
  customLocation: PrayerLocation | null;
  calc: PrayerCalculationSettings;
  recentLocationIds: string[];
  /**
   * Wall-clock of the last meaningful local write (a persisted patch).
   * Part of the synced blob: the account mirror and the device compare these
   * timestamps to decide which personal state is newer (last write wins).
   * Transient-only updates (panel switches) never advance it.
   */
  lastLocalWriteAt: number | null;
  /**
   * Mihrab hifz ledger (sessions + mastery marks). Owned by the store so the
   * account mirror carries it — formerly a side-field the hifz/river pages
   * grafted onto this store's localStorage blob, which any store save used
   * to silently erase.
   */
  hifzLedger: HifzLedger;
  hydrate: () => void;
  setTheme: (theme: ThemeMode) => void;
  setLang: (lang: UiLang) => void;
  setMotion: (motion: MotionPreference) => void;
  setPanel: (panel: ShellPanel) => void;
  toggleFavorite: (item: Omit<FavoriteItem, "at">) => void;
  addNote: (title: string, body: string) => void;
  removeNote: (id: string) => void;
  recordVisit: (path: string, label: string) => void;
  recordReadingProgress: (entry: ReadingProgressInput) => void;
  setNotify: (patch: Partial<Pick<InstitutionState, "notifyLeadMin" | "notifyPrayers" | "notifySound">>) => void;
  setAmbientEnabled: (enabled: boolean) => void;
  setTasbih: (patch: Partial<{ count: number; dhikr: string }> | ((current: { count: number; dhikr: string }) => Partial<{ count: number; dhikr: string }>)) => void;
  setLocation: (loc: PrayerLocation) => void;
  setCalc: (patch: Partial<PrayerCalculationSettings>) => void;
  setHifzLedger: (ledger: HifzLedger) => void;
}

/** The single localStorage key for the institution store (shell + mihrab). */
export const INSTITUTION_STORE_KEY = "yra-visual-golden-v1";
const KEY = INSTITUTION_STORE_KEY;
let state: InstitutionState;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

function save() {
  if (typeof window === "undefined") return;
  const {
    panel: _panel,
    hydrated: _hydrated,
    hydrate: _hydrate,
    setTheme: _setTheme,
    setLang: _setLang,
    setMotion: _setMotion,
    setPanel: _setPanel,
    toggleFavorite: _toggleFavorite,
    addNote: _addNote,
    removeNote: _removeNote,
    recordVisit: _recordVisit,
    recordReadingProgress: _recordReadingProgress,
    setNotify: _setNotify,
    setAmbientEnabled: _setAmbientEnabled,
    setTasbih: _setTasbih,
    setLocation: _setLocation,
    setCalc: _setCalc,
    setHifzLedger: _setHifzLedger,
    ...persisted
  } = state;
  try {
    localStorage.setItem(KEY, JSON.stringify(persisted));
  } catch {
    // The product remains usable when storage is unavailable or full.
  }
}

function patch(next: Partial<InstitutionState>, options?: { preserveWriteClock?: boolean }) {
  state = {
    ...state,
    ...next,
    // Every persisted write advances the local-write clock — except when the
    // write itself is the account's own state being recovered, or while the
    // account-sync gate is active (a fresh device's one-time legacy seeds
    // must not look like user writes newer than the account).
    lastLocalWriteAt:
      options?.preserveWriteClock || syncGateActive
        ? state.lastLocalWriteAt
        : Date.now(),
  };
  save();
  emit();
}

/**
 * Account-sync write-clock gate.
 *
 * A fresh, signed-in device runs one-time legacy seeds (the theme provider's
 * default) before the account has been reconciled. Those seeds must be
 * allowed to render but must NOT advance the local write clock, or the
 * device would look newer than the account and push its defaults over the
 * user's real state. The sync hook opens the gate when it starts pulling
 * and closes it as soon as reconciliation resolves.
 */
let syncGateActive = false;
let syncGateFallback: number | undefined;
const SYNC_GATE_FALLBACK_MS = 6000;

export function openSyncGate(): void {
  syncGateActive = true;
  window.clearTimeout(syncGateFallback);
  syncGateFallback = window.setTimeout(closeSyncGate, SYNC_GATE_FALLBACK_MS);
}

export function closeSyncGate(): void {
  window.clearTimeout(syncGateFallback);
  syncGateActive = false;
}

export function isSyncGateActive(): boolean {
  return syncGateActive;
}

function isThemeMode(value: unknown): value is ThemeMode {
  return value === "dark" || value === "light" || value === "contrast";
}

function isUiLang(value: unknown): value is UiLang {
  return value === "ar" || value === "en" || value === "fr" || value === "ur";
}

function isMotionPreference(value: unknown): value is MotionPreference {
  return value === "system" || value === "reduced" || value === "full";
}

function isFiniteTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function sanitizeFavorites(value: unknown): FavoriteItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is FavoriteItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.path === "string" &&
        isFiniteTimestamp(item.at),
    )
    .slice(0, 40);
}

function sanitizeNotes(value: unknown): NoteItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is NoteItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.body === "string" &&
        isFiniteTimestamp(item.at),
    )
    .slice(0, 50);
}

function sanitizeJourney(value: unknown): JourneyEvent[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is JourneyEvent =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        (item.kind === "visit" || item.kind === "bookmark" || item.kind === "note") &&
        typeof item.label === "string" &&
        (item.path === undefined || typeof item.path === "string") &&
        isFiniteTimestamp(item.at),
    )
    .slice(0, 40);
}

function sanitizeVisits(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      ([path, count]) => path.startsWith("/") && typeof count === "number" && Number.isFinite(count) && count >= 0,
    ),
  );
}

function sanitizeRecentPaths(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((path): path is string => typeof path === "string" && path.startsWith("/")))].slice(0, 8);
}

function sanitizeNotifyLead(value: unknown): 5 | 10 | 15 | 30 {
  return value === 5 || value === 10 || value === 15 || value === 30 ? value : 10;
}

function sanitizeTasbih(value: unknown): { count: number; dhikr: string } {
  const fallback = { count: 0, dhikr: "سبحان الله" };
  if (!value || typeof value !== "object" || Array.isArray(value)) return fallback;
  const raw = value as { count?: unknown; dhikr?: unknown };
  const count =
    typeof raw.count === "number" && Number.isFinite(raw.count) && raw.count >= 0
      ? Math.min(Math.floor(raw.count), 999999)
      : fallback.count;
  const dhikr = typeof raw.dhikr === "string" && raw.dhikr.trim().length > 0 ? raw.dhikr.slice(0, 80) : fallback.dhikr;
  return { count, dhikr };
}

function hydrateState(raw: string | null): void {
  if (!raw) {
    state = { ...state, hydrated: true };
    emit();
    return;
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const theme = isThemeMode(parsed.theme) ? parsed.theme : state.theme;
    const lang = isUiLang(parsed.lang) ? parsed.lang : state.lang;
    const motion = isMotionPreference(parsed.motion) ? parsed.motion : state.motion;
    const notifyPrayers = Array.isArray(parsed.notifyPrayers)
      ? parsed.notifyPrayers.filter((name): name is string => typeof name === "string").slice(0, 8)
      : state.notifyPrayers;
    const locationId = typeof parsed.locationId === "string" ? parsed.locationId : state.locationId;
    const recentLocationIds = Array.isArray(parsed.recentLocationIds)
      ? parsed.recentLocationIds.filter((id): id is string => typeof id === "string").slice(0, 6)
      : state.recentLocationIds;
    const calc =
      parsed.calc && typeof parsed.calc === "object" && !Array.isArray(parsed.calc)
        ? ({ ...state.calc, ...(parsed.calc as Partial<PrayerCalculationSettings>) })
        : state.calc;
    const customLocation =
      parsed.customLocation && typeof parsed.customLocation === "object" && !Array.isArray(parsed.customLocation)
        ? (parsed.customLocation as PrayerLocation)
        : null;

    state = {
      ...state,
      theme,
      lang,
      motion,
      favorites: sanitizeFavorites(parsed.favorites),
      notes: sanitizeNotes(parsed.notes),
      journey: sanitizeJourney(parsed.journey),
      visits: sanitizeVisits(parsed.visits),
      lastVisitedPath: typeof parsed.lastVisitedPath === "string" ? parsed.lastVisitedPath : null,
      recentPaths: sanitizeRecentPaths(parsed.recentPaths),
      readingProgress: sanitizeReadingProgress(parsed.readingProgress),
      hifzLedger: sanitizeHifzLedger(parsed.hifzLedger),
      notifyLeadMin: sanitizeNotifyLead(parsed.notifyLeadMin),
      notifyPrayers,
      notifySound: typeof parsed.notifySound === "boolean" ? parsed.notifySound : state.notifySound,
      ambientEnabled: typeof parsed.ambientEnabled === "boolean" ? parsed.ambientEnabled : state.ambientEnabled,
      tasbih: sanitizeTasbih(parsed.tasbih),
      locationId,
      customLocation,
      calc,
      recentLocationIds,
      lastLocalWriteAt: isFiniteTimestamp(parsed.lastLocalWriteAt) ? parsed.lastLocalWriteAt : null,
      hydrated: true,
    };
  } catch {
    state = { ...state, hydrated: true };
  }
  emit();
}

const actions = {
  hydrate() {
    if (typeof window === "undefined" || state.hydrated) return;
    try {
      hydrateState(localStorage.getItem(KEY));
    } catch {
      state = { ...state, hydrated: true };
      emit();
    }
  },
  setTheme(theme: ThemeMode) {
    patch({ theme });
  },
  setLang(lang: UiLang) {
    patch({ lang });
  },
  setMotion(motion: MotionPreference) {
    patch({ motion });
  },
  setPanel(panel: ShellPanel) {
    state = { ...state, panel };
    emit();
  },
  toggleFavorite(item: Omit<FavoriteItem, "at">) {
    const exists = state.favorites.some((favorite) => favorite.id === item.id);
    const favorites = exists
      ? state.favorites.filter((favorite) => favorite.id !== item.id)
      : [{ ...item, at: Date.now() }, ...state.favorites].slice(0, 40);
    const journey = exists
      ? state.journey
      : [{ id: `j-${Date.now()}`, kind: "bookmark" as const, label: item.title, path: item.path, at: Date.now() }, ...state.journey].slice(0, 40);
    patch({ favorites, journey });
  },
  addNote(title: string, body: string) {
    const note = { id: `n-${Date.now()}`, title, body, at: Date.now() };
    patch({
      notes: [note, ...state.notes].slice(0, 50),
      journey: [{ id: `j-${Date.now()}`, kind: "note" as const, label: title, at: Date.now() }, ...state.journey].slice(0, 40),
    });
  },
  removeNote(id: string) {
    patch({ notes: state.notes.filter((note) => note.id !== id) });
  },
  recordVisit(path: string, label: string) {
    const visits = { ...state.visits, [path]: (state.visits[path] ?? 0) + 1 };
    const recentPaths = [path, ...state.recentPaths.filter((recentPath) => recentPath !== path)].slice(0, 8);
    const last = state.journey[0];
    if (last?.kind === "visit" && last.path === path) {
      // Visit telemetry is device noise, not a meaningful personal-state
      // write: it must not advance the reconciliation clock, or a fresh
      // device that merely opened the app would look "newer" than the
      // account and push its defaults over the recovered state.
      patch({ visits, lastVisitedPath: path, recentPaths }, { preserveWriteClock: true });
      return;
    }
    patch(
      {
        visits,
        lastVisitedPath: path,
        recentPaths,
        journey: [{ id: `v-${Date.now()}`, kind: "visit" as const, label, path, at: Date.now() }, ...state.journey].slice(0, 40),
      },
      { preserveWriteClock: true },
    );
  },
  recordReadingProgress(entry: ReadingProgressInput) {
    patch({ readingProgress: mergeReadingProgress(state.readingProgress, entry) });
  },
  setNotify(notifyPatch: Partial<Pick<InstitutionState, "notifyLeadMin" | "notifyPrayers" | "notifySound">>) {
    patch(notifyPatch);
  },
  setAmbientEnabled(enabled: boolean) {
    patch({ ambientEnabled: enabled });
  },
  setTasbih(
    tasbihPatch:
      | Partial<{ count: number; dhikr: string }>
      | ((current: { count: number; dhikr: string }) => Partial<{ count: number; dhikr: string }>),
  ) {
    // Resolve against live state, not the render closure: rapid taps must
    // accumulate instead of overwriting each other with stale counts.
    const resolved = typeof tasbihPatch === "function" ? tasbihPatch(state.tasbih) : tasbihPatch;
    patch({ tasbih: sanitizeTasbih({ ...state.tasbih, ...resolved }) });
  },
  setLocation(loc: PrayerLocation) {
    const known = findLocation(loc.id);
    const recents = [loc.id, ...state.recentLocationIds.filter((id) => id !== loc.id)].slice(0, 6);
    patch({ locationId: loc.id, customLocation: known ? null : loc, recentLocationIds: recents });
  },
  setCalc(calcPatch: Partial<PrayerCalculationSettings>) {
    patch({ calc: { ...state.calc, ...calcPatch } });
  },
  setHifzLedger(ledger: HifzLedger) {
    patch({ hifzLedger: sanitizeHifzLedger(ledger) });
  },
};

const initialTheme: ThemeMode =
  typeof document !== "undefined" && document.documentElement.dataset.initialTheme === "light" ? "light" : "dark";

state = {
  theme: initialTheme,
  lang: "ar",
  motion: "system",
  panel: null,
  hydrated: false,
  storageScope: "local",
  favorites: [],
  notes: [],
  journey: [],
  visits: {},
  lastVisitedPath: null,
  recentPaths: [],
  readingProgress: [],
  notifyLeadMin: 10,
  notifyPrayers: ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"],
  notifySound: false,
  ambientEnabled: false,
  tasbih: { count: 0, dhikr: "سبحان الله" },
  locationId: "ae-auh",
  customLocation: null,
  calc: { method: 8, school: 0, highLatitude: "auto" },
  recentLocationIds: ["ae-auh"],
  lastLocalWriteAt: null,
  hifzLedger: { sessions: [], marks: [] },
  ...actions,
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function useInstitution<T>(selector: (state: InstitutionState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
}

/**
 * Subscribe to institution-store changes outside of React (used by the account
 * sync so a change to favorites/notes/reading progress can be pushed to the
 * signed-in account without re-rendering the whole shell).
 */
export function subscribeInstitution(listener: () => void): () => void {
  return subscribe(listener);
}

/**
 * Advance the local-write clock without changing any field. This is the
 * entry point for the personal stores that live OUTSIDE the institution
 * store (the khatma plan, the kids ledgers): their writes must count as
 * personal-state writes for last-write-wins reconciliation and for pushing.
 * While the account-sync gate is active the clock does not move, exactly as
 * for any other patch during reconciliation.
 */
export function markPersonalStateWritten(): void {
  patch({});
}

/** The current hifz ledger (the hub facade and sync bridges read it here). */
export function readHifzLedger(): HifzLedger {
  return state.hifzLedger;
}

/**
 * The persistable slice of the institution store, as stored in localStorage.
 * Used both to hydrate the store and to mirror it to the signed-in account, so
 * the server always receives exactly what a fresh device would re-hydrate.
 */
export function storeSnapshot(): Record<string, unknown> {
  const {
    panel: _panel,
    hydrated: _hydrated,
    hydrate: _hydrate,
    setTheme: _setTheme,
    setLang: _setLang,
    setMotion: _setMotion,
    setPanel: _setPanel,
    toggleFavorite: _toggleFavorite,
    addNote: _addNote,
    removeNote: _removeNote,
    recordVisit: _recordVisit,
    recordReadingProgress: _recordReadingProgress,
    setNotify: _setNotify,
    setAmbientEnabled: _setAmbientEnabled,
    setTasbih: _setTasbih,
    setLocation: _setLocation,
    setCalc: _setCalc,
    setHifzLedger: _setHifzLedger,
    ...persisted
  } = state;
  return persisted;
}

/**
 * Replace the local personal state with an account snapshot (a newer device
 * recovering, or the first sign-in on a clean device). Every field passes the
 * same sanitizers the localStorage path uses, so a tampered or stale account
 * blob can never inject an unknown theme, a malformed favorite, or a broken
 * reading entry. Returns false when the account carried no personal state to
 * recover, in which case the local state is left exactly as it was.
 *
 * Device-local ephemera is preserved: `visits` is this device's own visit
 * history, never an account property, so a recovery must not erase it.
 * `lastLocalWriteAt` becomes the account's meaningful-write clock (the
 * synced blob's own clock, falling back to the row's updatedAt) — applying
 * the account must not make this device claim to be newer than the state it
 * just read, or the very next change would push it back over the account.
 */
export function applySyncedState(raw: unknown, remoteClock?: number | null): boolean {
  if (typeof window === "undefined" || typeof raw !== "object" || raw === null) return false;
  const parsed = raw as Record<string, unknown>;
  if (Object.keys(parsed).length === 0) return false;
  const { visits: _visits, lastLocalWriteAt: _clock, ...meaningful } = parsed;
  if (Object.keys(meaningful).length === 0) return false;
  // hifzLedger predates account blobs written before it became a store
  // field: only replace it when the snapshot actually carries one, so an
  // older blob can never wipe this device's hifz progress on recovery.
  const hifzLedger =
    parsed.hifzLedger !== undefined && parsed.hifzLedger !== null
      ? sanitizeHifzLedger(parsed.hifzLedger)
      : state.hifzLedger;
  const notifyPrayers = Array.isArray(parsed.notifyPrayers)
    ? parsed.notifyPrayers.filter((name): name is string => typeof name === "string").slice(0, 8)
    : state.notifyPrayers;
  const notifyLeadMin = parsed.notifyLeadMin === 5 || parsed.notifyLeadMin === 10 || parsed.notifyLeadMin === 15 || parsed.notifyLeadMin === 30
    ? parsed.notifyLeadMin
    : state.notifyLeadMin;
  const locationId = typeof parsed.locationId === "string" ? parsed.locationId : state.locationId;
  const recentLocationIds = Array.isArray(parsed.recentLocationIds)
    ? parsed.recentLocationIds.filter((id): id is string => typeof id === "string").slice(0, 6)
    : state.recentLocationIds;
  const calc = parsed.calc && typeof parsed.calc === "object" && !Array.isArray(parsed.calc)
    ? { ...state.calc, ...(parsed.calc as Partial<PrayerCalculationSettings>) }
    : state.calc;
  const customLocation = parsed.customLocation && typeof parsed.customLocation === "object" && !Array.isArray(parsed.customLocation)
    ? (parsed.customLocation as PrayerLocation)
    : null;
  const incomingClock = isFiniteTimestamp(parsed.lastLocalWriteAt)
    ? parsed.lastLocalWriteAt
    : (isFiniteTimestamp(remoteClock) ? remoteClock : null);
  patch(
    {
      theme: isThemeMode(parsed.theme) ? parsed.theme : state.theme,
      lang: isUiLang(parsed.lang) ? parsed.lang : state.lang,
      motion: isMotionPreference(parsed.motion) ? parsed.motion : state.motion,
      favorites: sanitizeFavorites(parsed.favorites),
      notes: sanitizeNotes(parsed.notes),
      journey: sanitizeJourney(parsed.journey),
      lastVisitedPath: typeof parsed.lastVisitedPath === "string" ? parsed.lastVisitedPath : state.lastVisitedPath,
      recentPaths: sanitizeRecentPaths(parsed.recentPaths),
      readingProgress: sanitizeReadingProgress(parsed.readingProgress),
      hifzLedger,
      notifyLeadMin,
      notifyPrayers,
      notifySound: typeof parsed.notifySound === "boolean" ? parsed.notifySound : state.notifySound,
      ambientEnabled: typeof parsed.ambientEnabled === "boolean" ? parsed.ambientEnabled : state.ambientEnabled,
      tasbih: sanitizeTasbih(parsed.tasbih),
      locationId,
      customLocation,
      calc,
      recentLocationIds,
      lastLocalWriteAt: incomingClock ?? state.lastLocalWriteAt,
    },
    { preserveWriteClock: true },
  );
  return true;
}

export function currentLocation(): PrayerLocation {
  return state.customLocation ?? findLocation(state.locationId) ?? findLocation("ae-auh")!;
}

/**
 * The institution's current calculation method (AlAdhan registry id), or
 * null when it cannot be proven a finite number. Lets legacy surfaces
 * (the prayer card's own `prayer-method-id` preference) inherit the same
 * convention the user picked in the mihrab instead of drifting from it.
 */
export function currentCalcMethod(): number | null {
  const method = state.calc?.method;
  return typeof method === "number" && Number.isFinite(method) ? method : null;
}
