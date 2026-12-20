/**
 * Motion and performance budget for the kids worlds.
 *
 * - `isCalmNight()`: the parent-controlled "calm night" mode disables motion
 *   and sound for every world.
 * - `lowEnd()` / `layerBudget()`: weak devices cap parallax/diorama layers.
 */
export const CALM_NIGHT_KEY = "yra-kw-calm-night";
export const CALM_NIGHT_EVENT = "yra:kw-calm";

function readFlag(key: string): boolean {
  try {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function isCalmNight(): boolean {
  return readFlag(CALM_NIGHT_KEY);
}

export function setCalmNight(enabled: boolean): void {
  try {
    if (typeof window === "undefined") return;
    if (enabled) window.localStorage.setItem(CALM_NIGHT_KEY, "1");
    else window.localStorage.removeItem(CALM_NIGHT_KEY);
    window.dispatchEvent(new Event(CALM_NIGHT_EVENT));
  } catch {
    // Storage unavailable: the caller can still use local state.
  }
}

export function lowEnd(): boolean {
  try {
    if (typeof navigator === "undefined") return false;
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    if (typeof memory === "number") return memory <= 2;
    const cores = navigator.hardwareConcurrency;
    return typeof cores === "number" && cores > 0 ? cores <= 2 : false;
  } catch {
    return false;
  }
}

export function layerBudgetFor(weakDevice: boolean): number {
  return weakDevice ? 3 : 7;
}

export function layerBudget(): number {
  return layerBudgetFor(lowEnd());
}

/** Maximum parallax travel in px for a layer depth in [0, 1]. */
export function parallaxTravel(depth: number, reduced: boolean): { x: number; y: number } {
  if (reduced) return { x: 0, y: 0 };
  const d = Math.max(0, Math.min(1, depth));
  return { x: d * 26, y: d * 14 };
}
