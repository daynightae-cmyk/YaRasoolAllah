/**
 * Worship tools - pure contracts for the daily wing surfaces.
 *
 * The prayer guide, the qibla observatory and the tasbih chamber share this
 * module so their progress, geometry and counters are testable without a
 * browser. Nothing here invents a ruling, a reward or a sacred text:
 *
 *  - the prayer path reads the governed legacy step dataset as-is;
 *  - the qibla helpers are great-circle geometry only;
 *  - the tasbih presets are common Arabic remembrances with a short
 *    platform-authored English rendering, never a reward claim.
 */

import {
  PRAYER_GUIDE_STEPS,
  type PrayerStep,
  type PrayerStepCategory,
} from "../../data/prayerGuideData";

/* -------------------------------------------------------------------------
   Prayer learning path
   ------------------------------------------------------------------------- */

export const PRAYER_CATEGORY_ORDER: readonly PrayerStepCategory[] = [
  "preparation",
  "positions",
  "recitations",
  "completion",
] as const;

export interface PrayerCategoryMeta {
  titleAr: string;
  hintAr: string;
}

export const PRAYER_CATEGORY_META: Record<PrayerStepCategory, PrayerCategoryMeta> = {
  preparation: {
    titleAr: "التحضير والطهارة",
    hintAr: "ما يسبق الدخول في الصلاة",
  },
  positions: {
    titleAr: "المواضع والحركات",
    hintAr: "هيئة الوقوف والركوع والسجود",
  },
  recitations: {
    titleAr: "القراءات والأذكار",
    hintAr: "ما يُقال داخل الصلاة",
  },
  completion: {
    titleAr: "إتمام الصلاة",
    hintAr: "الخروج من الصلاة والتسليم",
  },
};

export interface PrayerStepGroup {
  category: PrayerStepCategory;
  meta: PrayerCategoryMeta;
  steps: PrayerStep[];
}

/**
 * Groups the governed steps by theme in their declared category order,
 * keeping each theme's numeric order. Themes are a taxonomy, not a claim
 * that every category is contiguous in the prayer sequence.
 */
export function groupPrayerSteps(
  steps: readonly PrayerStep[] = PRAYER_GUIDE_STEPS,
): PrayerStepGroup[] {
  return PRAYER_CATEGORY_ORDER.map((category) => ({
    category,
    meta: PRAYER_CATEGORY_META[category],
    steps: steps
      .filter((step) => step.category === category)
      .sort((a, b) => a.order - b.order),
  })).filter((group) => group.steps.length > 0);
}

export const PRAYER_PROGRESS_KEY = "yra-prayer-guide-progress-v1";

/**
 * Accepts only ids that exist in the governed dataset, in dataset order.
 * A forged or stale local ledger therefore cannot inflate the progress ring.
 */
export function sanitizePrayerProgress(
  raw: unknown,
  steps: readonly PrayerStep[] = PRAYER_GUIDE_STEPS,
): string[] {
  if (!Array.isArray(raw)) return [];
  const known = new Set(steps.map((step) => step.id));
  const seen = new Set<string>();
  const result: string[] = [];
  for (const step of steps) {
    if (seen.has(step.id)) continue;
    if (raw.some((value) => value === step.id) && known.has(step.id)) {
      result.push(step.id);
      seen.add(step.id);
    }
  }
  return result;
}

export function prayerProgressPercent(
  completed: readonly string[],
  steps: readonly PrayerStep[] = PRAYER_GUIDE_STEPS,
): number {
  if (steps.length === 0) return 0;
  const done = new Set(completed);
  const count = steps.filter((step) => done.has(step.id)).length;
  return Math.round((count / steps.length) * 100);
}

export function neighbourPrayerStepId(
  currentId: string,
  direction: 1 | -1,
  steps: readonly PrayerStep[] = PRAYER_GUIDE_STEPS,
): string {
  if (steps.length === 0) return currentId;
  const index = steps.findIndex((step) => step.id === currentId);
  if (index < 0) return steps[0].id;
  const next = (index + direction + steps.length) % steps.length;
  return steps[next].id;
}

/* -------------------------------------------------------------------------
   Qibla geometry
   ------------------------------------------------------------------------- */

export function normalizeDegrees(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return ((value % 360) + 360) % 360;
}

/**
 * Signed difference from the device heading to the qibla bearing, in
 * (-180, 180]. A positive value means the qibla is clockwise (to the right)
 * of where the top of the device currently points.
 */
export function signedHeadingDelta(target: number, heading: number): number {
  const delta = normalizeDegrees(target) - normalizeDegrees(heading);
  if (delta > 180) return delta - 360;
  if (delta <= -180) return delta + 360;
  return delta;
}

export type HeadingAlignment = "aligned" | "turn-right" | "turn-left";

export function headingAlignment(
  target: number,
  heading: number,
  tolerance = 5,
): HeadingAlignment {
  const delta = signedHeadingDelta(target, heading);
  if (Math.abs(delta) <= Math.max(0, tolerance)) return "aligned";
  return delta > 0 ? "turn-right" : "turn-left";
}

/* -------------------------------------------------------------------------
   Tasbih chamber
   ------------------------------------------------------------------------- */

export interface TasbihPreset {
  id: string;
  textAr: string;
  /** Short platform-authored rendering, not a published translation. */
  translation: string;
  target: number;
}

export const TASBIH_PRESETS: readonly TasbihPreset[] = [
  {
    id: "subhan",
    textAr: "سُبْحَانَ اللَّهِ",
    translation: "Glory be to Allah",
    target: 33,
  },
  {
    id: "subhan-bihamdih",
    textAr: "سُبْحَانَ اللهِ وَبِحَمْدِهِ",
    translation: "Glory be to Allah and praise be to Him",
    target: 100,
  },
  {
    id: "tahlil",
    textAr: "لَا إِلَٰهَ إِلَّا اللَّهُ",
    translation: "There is no god but Allah",
    target: 100,
  },
  {
    id: "salah-on-prophet",
    textAr: "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ",
    translation: "O Allah, send blessings upon Muhammad",
    target: 100,
  },
  {
    id: "istighfar",
    textAr: "أَسْتَغْفِرُ اللَّهَ",
    translation: "I seek forgiveness from Allah",
    target: 100,
  },
  {
    id: "hamd",
    textAr: "الْحَمْدُ لِلَّهِ",
    translation: "Praise be to Allah",
    target: 100,
  },
] as const;

export const TASBIH_TARGETS = [33, 99, 100] as const;

/**
 * Strips Arabic diacritics, tatweel and repeated spaces so a saved dhikr
 * written without tashkeel still resolves to the preset it belongs to.
 */
export function normalizeTasbihText(value: string): string {
  return value
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Resolves a saved dhikr to its preset, ignoring tashkeel differences. */
export function tasbihPresetFor(dhikr: string): TasbihPreset | null {
  const needle = normalizeTasbihText(dhikr);
  if (!needle) return null;
  return (
    TASBIH_PRESETS.find(
      (preset) => normalizeTasbihText(preset.textAr) === needle,
    ) ?? null
  );
}

export interface TasbihProgress {
  progress: number;
  rounds: number;
  remaining: number;
}

export function tasbihProgress(count: number, target: number): TasbihProgress {
  const safeTarget = Math.max(1, Math.floor(target));
  const safeCount = Math.max(0, Math.floor(count));
  const progress = safeCount % safeTarget;
  return {
    progress,
    rounds: Math.floor(safeCount / safeTarget),
    remaining: progress === 0 && safeCount > 0 ? 0 : safeTarget - progress,
  };
}

/** Maps the current round onto a 33-bead ring without claiming a fixed reward. */
export function tasbihBeadLit(count: number, target: number, beads = 33): number {
  const safeBeads = Math.max(1, Math.floor(beads));
  const { progress, rounds } = tasbihProgress(count, target);
  if (rounds > 0 && progress === 0) return safeBeads;
  return Math.min(safeBeads, Math.round((progress / Math.max(1, target)) * safeBeads));
}

export interface TasbihDayStats {
  date: string;
  totals: Record<string, number>;
  rounds: Record<string, number>;
}

export function tasbihDayKey(date = new Date()): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function emptyTasbihDay(date = new Date()): TasbihDayStats {
  return { date: tasbihDayKey(date), totals: {}, rounds: {} };
}

function sanitizeCounterMap(raw: unknown, validIds: ReadonlySet<string>, max: number): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: Record<string, number> = {};
  for (const id of validIds) {
    const value = (raw as Record<string, unknown>)[id];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      result[id] = Math.min(max, Math.floor(value));
    }
  }
  return result;
}

/** A day ledger survives a reload only for today and only for known presets. */
export function sanitizeTasbihDay(
  raw: unknown,
  presets: readonly TasbihPreset[] = TASBIH_PRESETS,
  date = new Date(),
): TasbihDayStats {
  const empty = emptyTasbihDay(date);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return empty;
  const bag = raw as { date?: unknown; totals?: unknown; rounds?: unknown };
  if (bag.date !== empty.date) return empty;
  const ids = new Set(presets.map((preset) => preset.id));
  return {
    date: empty.date,
    totals: sanitizeCounterMap(bag.totals, ids, 100000),
    rounds: sanitizeCounterMap(bag.rounds, ids, 10000),
  };
}
