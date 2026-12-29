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
import { evaluateBadgeCriteria, matchesBadgeRule } from "@shared/kids-badges";

interface BadgeRuleCriteria {
  kind?: "completed" | "reviewed" | "perfect";
  count: number;
  world?: World | "any";
  activityPrefix?: string;
}

/**
 * Evaluation delegates to the shared core (`shared/kids-badges.ts`) — the
 * exact code the server kids-core routes run, so the client's display
 * evaluation and the server's authoritative grant can never drift apart.
 */
export function matchesRule(
  event: ProgressEvent,
  criteria: BadgeRuleCriteria,
): boolean {
  return matchesBadgeRule(event, criteria);
}

export function evaluateBadge(
  badge: Badge,
  events: ProgressEvent[],
): { earned: boolean; count: number } {
  const criteria = badge.criteria as unknown as BadgeRuleCriteria;
  return evaluateBadgeCriteria(criteria, events);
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
