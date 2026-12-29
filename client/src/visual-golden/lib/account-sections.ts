/**
 * Account-sync sections: the personal stores that live OUTSIDE the
 * institution store but belong to the same signed-in user. The account
 * mirror (`/api/user/state`) carries them as two extra sections of the same
 * opaque blob, reconciled by the same last-meaningful-write clock:
 *
 *   - `mihrabKhatma` — the فلك الختمة plan/progress (`yra-mihrab-khatma-v1`).
 *     Sanitised with exactly the rules the khatma page applies on load.
 *   - `kidsProgress` — BOTH children ledgers, because both are live:
 *       `worlds`  Kids Worlds V2 (`yra-kids-worlds-progress-v1`), sanitised
 *                 by its own `sanitizeProgress`. Gallery artwork `data` is
 *                 deliberately NOT synced: one item may carry 240KB of base64
 *                 and thirty of them can never fit the account document.
 *                 Artwork is a device-local creation; the earns/badges/
 *                 memorised/journey ledger is the account data. On recovery
 *                 the device's own artwork is reattached by id, and local
 *                 items the account does not know yet are kept.
 *       `legacy`  core completion markers (`yra-kids-progress-v1`), still
 *                 consumed by the legacy kids pages/games; sanitised by the
 *                 canonical `readKidsProgress` guard.
 *
 * A section is only written to the account when this device actually holds
 * that store (raw khatma record present / a meaningful or touched kids
 * ledger), so a fresh device that never opened these surfaces can never
 * overwrite the account's sections with empty defaults.
 */
import { JUZ_COUNT } from "@shared/quran-juz";
import {
  KIDS_PROGRESS_STORAGE_KEY,
  KIDS_PROGRESS_UPDATED_EVENT,
  readKidsProgress,
  type KidsProgressEvent,
} from "@/core/kids-progress";
import { progressStore } from "@/visual-golden/kids-worlds/core/useKidsProgress";
import {
  sanitizeProgress,
  type KidsProgress,
} from "@/visual-golden/kids-worlds/core/progress-core";

export { KIDS_PROGRESS_UPDATED_EVENT };

/* ------------------------------------------------------------------ */
/* Mihrab khatma (فلك الختمة)                                          */
/* ------------------------------------------------------------------ */

/**
 * The khatma page keeps its own `KEY` constant of the same value (its
 * contract test pins it there); keep the two in step.
 */
export const KHATMA_KEY = "yra-mihrab-khatma-v1";
export const KHATMA_UPDATED_EVENT = "yra:mihrab-khatma-updated";

export interface KhatmaStore {
  templateId: string;
  mode: "hifz" | "qiraah" | "istima";
  completed: number[];
  paused: boolean;
  reminderEnabled: boolean;
  reminderTime: string;
  startedAt: number | null;
}

function defaultKhatma(): KhatmaStore {
  return {
    templateId: "qisar",
    mode: "hifz",
    completed: [],
    paused: false,
    reminderEnabled: false,
    reminderTime: "20:00",
    startedAt: null,
  };
}

/** Same rules the khatma page's `loadStore` applies to localStorage. */
export function sanitizeKhatmaStore(raw: unknown): KhatmaStore {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaultKhatma();
  const parsed = raw as Partial<KhatmaStore>;
  const completed = Array.isArray(parsed.completed)
    ? parsed.completed.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= JUZ_COUNT)
    : [];
  return {
    templateId: typeof parsed.templateId === "string" ? parsed.templateId : "qisar",
    mode: parsed.mode === "qiraah" || parsed.mode === "istima" ? parsed.mode : "hifz",
    completed: [...new Set(completed)],
    paused: Boolean(parsed.paused),
    reminderEnabled: Boolean(parsed.reminderEnabled),
    reminderTime: typeof parsed.reminderTime === "string" ? parsed.reminderTime : "20:00",
    startedAt: typeof parsed.startedAt === "number" ? parsed.startedAt : null,
  };
}

/** The device's khatma section, or null when this device never recorded one. */
export function readKhatmaSection(): KhatmaStore | null {
  try {
    const raw = localStorage.getItem(KHATMA_KEY);
    if (!raw) return null;
    return sanitizeKhatmaStore(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

/** Persist an account khatma section locally and notify the khatma page. */
export function writeKhatmaSection(store: KhatmaStore): void {
  try {
    localStorage.setItem(KHATMA_KEY, JSON.stringify(store));
  } catch {
    // Storage unavailable/full: the page still shows its in-memory default.
  }
  try {
    window.dispatchEvent(new Event(KHATMA_UPDATED_EVENT));
  } catch {
    // Notification is best-effort.
  }
}

/* ------------------------------------------------------------------ */
/* Kids progress (both ledgers)                                        */
/* ------------------------------------------------------------------ */

export interface KidsProgressSections {
  worlds?: KidsProgress;
  legacy?: KidsProgressEvent[];
}

/** Subscribe to Kids Worlds V2 ledger commits (records, badges, gallery…). */
export function subscribeKidsWorlds(listener: () => void): () => void {
  return progressStore.subscribe(listener);
}

function kidsWorldsMeaningful(progress: KidsProgress): boolean {
  return (
    progress.dates > 0 ||
    progress.events.length > 0 ||
    progress.badges.length > 0 ||
    Object.keys(progress.memorized).length > 0 ||
    Object.keys(progress.counts).length > 0
  );
}

/**
 * The synced form of the Kids Worlds ledger: fully sanitised, with gallery
 * artwork data stripped (see the module note — ids/kinds/timestamps travel,
 * the artwork bytes stay on the device that created them).
 */
export function kidsWorldsSyncSnapshot(): KidsProgress {
  const current = sanitizeProgress(progressStore.get());
  return {
    ...current,
    gallery: current.gallery.map((item) => ({ ...item, data: "" })),
  };
}

/**
 * Apply an account Kids Worlds section. Gallery artwork is reattached from
 * this device by id (the account only ever carries metadata), and artwork
 * created locally that the account does not know yet is preserved.
 */
export function applyKidsWorldsSection(raw: unknown): boolean {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const synced = sanitizeProgress(raw);
  const local = progressStore.get();
  const localDataById = new Map(local.gallery.map((item) => [item.id, item.data]));
  const syncedIds = new Set(synced.gallery.map((item) => item.id));
  const gallery = [
    ...synced.gallery
      .filter((item) => localDataById.has(item.id))
      .map((item) => ({ ...item, data: localDataById.get(item.id) as string })),
    ...local.gallery.filter((item) => !syncedIds.has(item.id)),
  ];
  progressStore.replace({ ...synced, gallery });
  return true;
}

function sanitizeLegacyKids(raw: unknown): KidsProgressEvent[] {
  if (!Array.isArray(raw)) return [];
  // Reuse the canonical guard through its StoragePort seam, so the synced
  // shape can never drift from what the legacy pages themselves accept.
  return readKidsProgress({
    getItem: () => JSON.stringify(raw),
    setItem: () => undefined,
  });
}

export function kidsLegacySyncSnapshot(): KidsProgressEvent[] {
  return readKidsProgress();
}

/** Persist an account legacy-kids section locally and notify its consumers. */
export function applyKidsLegacySection(raw: unknown): boolean {
  if (!Array.isArray(raw)) return false;
  const sanitized = sanitizeLegacyKids(raw);
  try {
    localStorage.setItem(KIDS_PROGRESS_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    return false;
  }
  try {
    window.dispatchEvent(new Event(KIDS_PROGRESS_UPDATED_EVENT));
  } catch {
    // Notification is best-effort.
  }
  return true;
}

/**
 * Build the `kidsProgress` section for a push. A ledger is included when this
 * device holds meaningful data in it, or when it was written during this
 * session (`touched` — including a deliberate clear, which must propagate
 * like any other write). Returns null when neither ledger belongs in the
 * push, so the account's existing sections are left untouched.
 */
export function buildKidsSections(
  worldsTouched: boolean,
  legacyTouched: boolean,
): KidsProgressSections | null {
  const out: KidsProgressSections = {};
  if (worldsTouched || kidsWorldsMeaningful(progressStore.get())) {
    out.worlds = kidsWorldsSyncSnapshot();
  }
  if (legacyTouched || readKidsProgress().length > 0) {
    out.legacy = kidsLegacySyncSnapshot();
  }
  return out.worlds !== undefined || out.legacy !== undefined ? out : null;
}

export function applyKidsSections(raw: unknown): void {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
  const section = raw as Record<string, unknown>;
  if ("worlds" in section && section.worlds !== undefined && section.worlds !== null) {
    applyKidsWorldsSection(section.worlds);
  }
  if ("legacy" in section && section.legacy !== undefined && section.legacy !== null) {
    applyKidsLegacySection(section.legacy);
  }
}

/* ------------------------------------------------------------------ */
/* Mihrab tool document stores                                         */
/* ------------------------------------------------------------------ */

/**
 * The small per-tool document stores (accessibility prefs, fasting plan,
 * saved cards, night settings, ruqyah history, tajweed practice counts,
 * zakat inputs, prayer-path progress). Each page owns its key and its
 * loader defaults; the mirror simply carries the parsed document across
 * devices and writes it back under the same key on recovery (pages read
 * fresh on mount). Tajweed PRACTICE counts sync; the practice RECORDINGS
 * themselves never leave the device (by the page's own honesty rule).
 */
export const MIHRAB_TOOL_DOC_KEYS = [
  "yra-mihrab-access-v1",
  "yra-mihrab-begin-v1",
  "yra-mihrab-fasting-v1",
  "yra-mihrab-cards-v1",
  "yra-mihrab-night-v1",
  "yra-mihrab-ruqyah-v1",
  "yra-mihrab-shield-v1",
  "yra-mihrab-tajweed-v1",
  "yra-mihrab-zakat-v1",
  "yra-prayer-guide-progress-v1",
] as const;

export const MIHRAB_TOOLS_SYNCED_EVENT = "yra:mihrab-tools-synced";

/** Every tool document this device holds, or null when it holds none. */
export function readMihrabToolDocs(): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  for (const key of MIHRAB_TOOL_DOC_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) out[key] = JSON.parse(raw) as unknown;
    } catch {
      // A corrupt document stays local-only; the page re-defaults it.
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** Write account tool documents back under their keys (known keys only). */
export function applyMihrabToolDocs(section: unknown): void {
  if (!section || typeof section !== "object" || Array.isArray(section)) return;
  const docs = section as Record<string, unknown>;
  let wrote = false;
  for (const key of MIHRAB_TOOL_DOC_KEYS) {
    if (!(key in docs) || docs[key] === undefined) continue;
    try {
      localStorage.setItem(key, JSON.stringify(docs[key]));
      wrote = true;
    } catch {
      // Storage unavailable/full: that tool simply keeps its local state.
    }
  }
  if (wrote) {
    try {
      window.dispatchEvent(new Event(MIHRAB_TOOLS_SYNCED_EVENT));
    } catch {
      // Notification is best-effort (pages also re-read on mount).
    }
  }
}

/* ------------------------------------------------------------------ */
/* Whole-blob application                                              */
/* ------------------------------------------------------------------ */

/**
 * Apply the external-store sections of an account snapshot to this device.
 * Each section is sanitised by its own store's rules before it lands, and a
 * section the account does not carry leaves the local store exactly as it
 * was — recovery never invents progress the user does not have.
 */
export function applyAccountSections(state: Record<string, unknown>): void {
  if (
    "mihrabKhatma" in state &&
    state.mihrabKhatma !== undefined &&
    state.mihrabKhatma !== null &&
    typeof state.mihrabKhatma === "object"
  ) {
    writeKhatmaSection(sanitizeKhatmaStore(state.mihrabKhatma));
  }
  if ("kidsProgress" in state && state.kidsProgress !== undefined && state.kidsProgress !== null) {
    applyKidsSections(state.kidsProgress);
  }
  if ("mihrabTools" in state && state.mihrabTools !== undefined && state.mihrabTools !== null) {
    applyMihrabToolDocs(state.mihrabTools);
  }
}
