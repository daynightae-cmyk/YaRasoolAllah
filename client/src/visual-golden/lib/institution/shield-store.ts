/**
 * «درع النور» shield store (B09) — shared so the /mihrab facade can show the
 * visitor's REAL daily-ward state without duplicating the storage contract.
 *
 * The store is the single source of truth for the shield's checkmarks and
 * reminder; the page and the facade both read through these helpers.
 */

export type ShieldCategoryId = "morning" | "evening" | "sleep" | "entering-leaving";

export interface ShieldStore {
  /** dayKey -> category ids checked that day */
  days: Record<string, ShieldCategoryId[]>;
  reminderEnabled: boolean;
  reminderTime: string;
  sound: boolean;
}

export const SHIELD_PROGRESS_KEY = "yra-mihrab-shield-v1";

export function shieldTodayKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function loadShieldStore(): ShieldStore {
  try {
    const raw = localStorage.getItem(SHIELD_PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ShieldStore>;
      return {
        days: parsed.days && typeof parsed.days === "object" ? parsed.days : {},
        reminderEnabled: Boolean(parsed.reminderEnabled),
        reminderTime: typeof parsed.reminderTime === "string" ? parsed.reminderTime : "06:30",
        sound: parsed.sound !== false,
      };
    }
  } catch {
    // storage unavailable: the page still works in memory
  }
  return { days: {}, reminderEnabled: false, reminderTime: "06:30", sound: true };
}

export function saveShieldStore(store: ShieldStore): void {
  try {
    localStorage.setItem(SHIELD_PROGRESS_KEY, JSON.stringify(store));
  } catch {
    // storage unavailable: state remains in memory
  }
}

/** Categories checked today (0–4) — the facade's honest ward counter. */
export function shieldCheckedToday(store: ShieldStore, today: string = shieldTodayKey()): ShieldCategoryId[] {
  return store.days[today] ?? [];
}