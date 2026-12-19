import { useSyncExternalStore } from "react";

/**
 * Real navigation-loading state (owner mandate §14.3): the thread shows an
 * in-flight route load and completes only when the destination actually
 * rendered. No invented percentages are displayed.
 */
export interface RouteProgressSnapshot {
  active: boolean;
  /** Monotonic id so repeated navigations retrigger the indicator. */
  sequence: number;
}

let snapshot: RouteProgressSnapshot = { active: false, sequence: 0 };
const listeners = new Set<() => void>();

function emit(next: RouteProgressSnapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

export function routeLoadStarted() {
  emit({ active: true, sequence: snapshot.sequence + 1 });
}

export function routeLoadFinished() {
  if (!snapshot.active) return;
  emit({ ...snapshot, active: false });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRouteProgress(): RouteProgressSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
}
