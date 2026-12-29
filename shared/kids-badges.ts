/**
 * Kids badge catalog + criteria evaluation — the single source shared by
 * the client rewards board (`rewards-data.ts`, which re-exports it as
 * `REWARDS_BADGES`) and the server kids-core routes (which evaluate the
 * same rules server-side so a signed-in child can never be awarded a badge
 * or points the server did not verify — see badges-engine.ts).
 *
 * Every badge is granted only when its declarative criteria are met by
 * real recorded progress events: no claimed badges, no fabricated points.
 */

export type KidsWorld =
  | "quran"
  | "prophets"
  | "seerah"
  | "games"
  | "creative"
  | "values"
  | "sounds"
  | "rewards";

export type BadgeCriteria = {
  kind?: "completed" | "reviewed" | "perfect";
  count: number;
  world?: KidsWorld | "any";
  activityPrefix?: string;
};

export interface BadgeDefinition {
  key: string;
  world: KidsWorld | "any";
  titleAr: string;
  criteria: BadgeCriteria;
  icon: string;
}

export const KIDS_BADGE_CATALOG: BadgeDefinition[] = [
  {
    key: "first-step",
    world: "any",
    titleAr: "أول خطوة",
    criteria: { kind: "completed", count: 1, world: "any" },
    icon: "Star",
  },
  {
    key: "quran-bridge",
    world: "quran",
    titleAr: "جسر النور",
    criteria: { kind: "completed", count: 3, world: "quran" },
    icon: "BookOpen",
  },
  {
    key: "prophets-path",
    world: "prophets",
    titleAr: "مسار الأنبياء",
    criteria: { kind: "completed", count: 3, world: "prophets" },
    icon: "Star",
  },
  {
    key: "seerah-journey",
    world: "seerah",
    titleAr: "رحلة السيرة",
    criteria: { kind: "completed", count: 3, world: "seerah" },
    icon: "BookOpen",
  },
  {
    key: "letters-bridge",
    world: "games",
    titleAr: "حروف النور",
    criteria: { kind: "completed", count: 1, world: "games" },
    icon: "Puzzle",
  },
  {
    key: "values-garden",
    world: "values",
    titleAr: "بستان القيم",
    criteria: { kind: "completed", count: 1, world: "values" },
    icon: "Heart",
  },
  {
    key: "azkar-garden",
    world: "sounds",
    titleAr: "حديقة الأذكار",
    criteria: { kind: "completed", count: 3, world: "sounds" },
    icon: "Sparkles",
  },
  {
    key: "creative-star",
    world: "creative",
    titleAr: "نجم الإبداع",
    criteria: { kind: "completed", count: 1, world: "creative" },
    icon: "Palette",
  },
  {
    key: "perfect-ayah",
    world: "quran",
    titleAr: "آية بلا أخطاء",
    criteria: { kind: "perfect", count: 1, world: "quran" },
    icon: "Shield",
  },
  {
    key: "ten-activities",
    world: "any",
    titleAr: "عشرة أنشطة",
    criteria: { kind: "completed", count: 10, world: "any" },
    icon: "Trophy",
  },
];

export function findBadgeDefinition(key: string): BadgeDefinition | null {
  return KIDS_BADGE_CATALOG.find((badge) => badge.key === key) ?? null;
}

export interface BadgeEventLike {
  world: string;
  activityKey: string;
  kind: string;
}

/**
 * One event against one rule. A perfect run also satisfies a completion
 * criterion (a flawless run is a strictly stronger completion), otherwise
 * the child would be denied the completion badge. Mirrors the semantics
 * the client badges-engine has always shipped.
 */
export function matchesBadgeRule(event: BadgeEventLike, criteria: BadgeCriteria): boolean {
  if (criteria.kind === "completed") {
    if (event.kind !== "completed" && event.kind !== "perfect") return false;
  } else if (criteria.kind && event.kind !== criteria.kind) {
    return false;
  }
  if (criteria.world && criteria.world !== "any" && event.world !== criteria.world) {
    return false;
  }
  if (criteria.activityPrefix && !event.activityKey.startsWith(criteria.activityPrefix)) {
    return false;
  }
  return true;
}

export function evaluateBadgeCriteria(
  criteria: BadgeCriteria,
  events: readonly BadgeEventLike[],
): { earned: boolean; count: number } {
  const count = events.reduce((total, event) => total + (matchesBadgeRule(event, criteria) ? 1 : 0), 0);
  return { earned: count >= criteria.count, count };
}
