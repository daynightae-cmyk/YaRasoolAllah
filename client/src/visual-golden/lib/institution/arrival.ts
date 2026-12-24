import { useSyncExternalStore } from "react";

/**
 * Arrival ceremony store — the single authority for the once-per-session
 * entrance ceremony (adult «رحمة للعالمين» + kids «فجر النور»).
 *
 * Why a store: the shell used to keep two independent React states
 * (`splashSettled` / `kidsSplashSettled`) and only one of them wrote the
 * browser marker. The result was a second splash whenever the visitor crossed
 * between `/` and `/kids` inside the same SPA session (SPL-01, D-AUTO-4).
 *
 * Contract:
 *  - one decision per full page load, made from the initial URL and storage;
 *  - the decision never re-runs on SPA pathname changes;
 *  - closing either ceremony writes BOTH the session key (`yra-splash`) and the
 *    browser marker (`yra-portal-seen-v1`) and settles both ceremonies;
 *  - `?ceremony=0` disables, `?ceremony=1` replays explicitly on a full load;
 *  - replaying from the sidebar logo plays the ceremony for the current route.
 */
export const SPLASH_SESSION_KEY = "yra-splash";
export const PORTAL_SEEN_KEY = "yra-portal-seen-v1";

export type ArrivalCeremony = "adult" | "kids";

export interface ArrivalSnapshot {
  /** The ceremony that should be on screen right now, if any. */
  active: ArrivalCeremony | null;
  /** True once the arrival decision has been taken for this page load. */
  settled: boolean;
  /** False until the first call read the initial URL and storage. */
  initialized: boolean;
}

/**
 * The canonical kids routes that receive the Dawn Thread ceremony (D-AUTO-4).
 * Kept in sync with `DawnThreadSplash.isKidsCeremonyPath`.
 */
export function isKidsCeremonyPath(pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0];
  return (
    path === "/kids" ||
    path.startsWith("/kids/") ||
    path.endsWith("-kids") ||
    path === "/children-tv"
  );
}

function ceremonyFor(pathname: string): ArrivalCeremony {
  return isKidsCeremonyPath(pathname) ? "kids" : "adult";
}

function decideInitialCeremony(): ArrivalCeremony | null {
  if (typeof window === "undefined") return null;
  const query = new URLSearchParams(window.location.search);
  if (query.get("ceremony") === "0") return null;
  const kind = ceremonyFor(window.location.pathname);
  if (query.get("ceremony") === "1") return kind;
  try {
    if (sessionStorage.getItem(SPLASH_SESSION_KEY) === "1") return null;
    if (localStorage.getItem(PORTAL_SEEN_KEY) === "1") return null;
  } catch {
    // Storage can be unavailable; the ceremony may still play once.
    return kind;
  }
  return kind;
}

let snapshot: ArrivalSnapshot = {
  active: null,
  settled: false,
  initialized: false,
};

const listeners = new Set<() => void>();

function emit(next: ArrivalSnapshot): void {
  snapshot = next;
  for (const listener of listeners) listener();
}

/** Read the initial URL/storage exactly once per page load. */
export function ensureArrivalInitialized(): ArrivalSnapshot {
  if (!snapshot.initialized) {
    const active = decideInitialCeremony();
    // Assign directly: this runs during the first render/subscribe, so no
    // listener notification may happen here.
    snapshot = { active, settled: active === null, initialized: true };
  }
  return snapshot;
}

export function getArrivalSnapshot(): ArrivalSnapshot {
  return ensureArrivalInitialized();
}

export function subscribeArrival(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * End the active ceremony (finished or skipped) and remember it for both the
 * session and the browser, so neither ceremony can ever play a second time
 * inside this page load.
 */
export function settleArrival(): void {
  try {
    sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
  } catch {
    // Storage can be unavailable; the ceremony may still close.
  }
  try {
    localStorage.setItem(PORTAL_SEEN_KEY, "1");
  } catch {
    // Storage can be unavailable; the ceremony may still close.
  }
  emit({ active: null, settled: true, initialized: true });
}

/** Explicit replay for the current route (sidebar logo or a QA action). */
export function replayArrival(pathname: string): void {
  if (typeof window !== "undefined") {
    try {
      const query = new URLSearchParams(window.location.search);
      if (query.get("ceremony") === "0") return;
    } catch {
      // Ignore malformed query strings; replay still works.
    }
  }
  emit({ active: ceremonyFor(pathname), settled: false, initialized: true });
}

export function useArrival(): ArrivalSnapshot {
  return useSyncExternalStore(
    subscribeArrival,
    getArrivalSnapshot,
    getArrivalSnapshot,
  );
}
