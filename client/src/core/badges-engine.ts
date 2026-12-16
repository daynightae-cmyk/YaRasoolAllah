/**
 * Badge evaluation engine.
 *
 * Evaluates badge rules against the child's stored progress events. Runs on
 * the client for display, but the authoritative grant decision for logged-in
 * children is made server-side (RPC) so a client can never award itself a
 * badge or points it did not earn.
 *
 * Rules are declarative JSON stored per badge (see `Badge.criteria`).
 * Supported shapes:
 *   { kind: "completed", count: 3, activityPrefix: "bridge." }
 *   { kind: "completed", count: 1, world: "quran" }
 *   { kind: "reviewed", count: 5, world: "values" }
 */

import type { Badge, ProgressEvent, World } from "./types";

interface BadgeRuleCriteria {
  kind?: "completed" | "reviewed" | "perfect";
  count: number;
  world?: World | "any";
  activityPrefix?: string;
}

export function matchesRule(
  event: ProgressEvent,
  criteria: BadgeRuleCriteria,
): boolean {
  if (criteria.kind === "completed") {
    // A perfect run is a strictly stronger completion: it must satisfy a
    // completion criterion too, otherwise a flawless child would be denied
    // the completion badge (e.g. World 04 letters bridge).
    if (event.kind !== "completed" && event.kind !== "perfect") return false;
  } else if (criteria.kind && event.kind !== criteria.kind) {
    return false;
  }
  if (
    criteria.world &&
    criteria.world !== "any" &&
    event.world !== criteria.world
  )
    return false;
  if (
    criteria.activityPrefix &&
    !event.activityKey.startsWith(criteria.activityPrefix)
  )
    return false;
  return true;
}

export function evaluateBadge(
  badge: Badge,
  events: ProgressEvent[],
): { earned: boolean; count: number } {
  const criteria = badge.criteria as unknown as BadgeRuleCriteria;
  const count = events.filter((e) => matchesRule(e, criteria)).length;
  return { earned: count >= criteria.count, count };
}

export function evaluateAllBadges(
  badges: Badge[],
  events: ProgressEvent[],
): { key: string; earned: boolean; count: number }[] {
  return badges.map((badge) => {
    const { earned, count } = evaluateBadge(badge, events);
    return { key: badge.key, earned, count };
  });
}

export function newlyEarned(
  evaluated: { key: string; earned: boolean; count: number }[],
  alreadyEarned: string[],
): string[] {
  const already = new Set(alreadyEarned);
  return evaluated
    .filter((e) => e.earned && !already.has(e.key))
    .map((e) => e.key);
}
