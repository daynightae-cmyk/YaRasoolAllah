/**
 * Shared core types for the eight learning worlds.
 * Mirrors the reference schema from the execution prompt, mapped onto the
 * existing tables where an equivalent already exists (users, progress,
 * userProgress, bookmarks) and defining the remaining child-facing entities.
 *
 * Worlds: quran | prophets | seerah | games | creative | values | sounds | rewards
 */

export type World =
  | "quran"
  | "prophets"
  | "seerah"
  | "games"
  | "creative"
  | "values"
  | "sounds"
  | "rewards";

export type ProgressKind = "completed" | "reviewed" | "perfect";

export interface ChildProfile {
  id: string;
  parentUserId: string;
  nickname: string;           // لا اسم حقيقي ولا صورة
  ageBand: "4-6" | "7-9" | "10-12";
  avatarKey: string | null;
  createdAt: string;
}

export interface ProgressEvent {
  id: string;
  childId: string;
  world: World;
  activityKey: string;        // snake_case, e.g. 'bridge.surah1.ayah1'
  kind: ProgressKind;
  score: number;
  meta: Record<string, unknown>;
  createdAt: string;
}

export interface PointsLedgerEntry {
  id: string;
  childId: string;
  delta: number;              // appended only; never edited
  reason: string;
  sourceEventId: string | null;
  createdAt: string;
}

export interface Badge {
  key: string;
  world: World | "any";
  titleAr: string;
  criteria: Record<string, unknown>;
  icon: string;
}

export interface ChildBadge {
  childId: string;
  badgeKey: string;
  earnedAt: string;
}

export interface Favorite {
  childId: string;
  contentType: string;
  contentId: string;
}

export interface RecentlyPlayed {
  childId: string;
  world: World;
  activityKey: string;
  lastPlayed: string;
}

export interface DailyMission {
  id: string;
  day: string;                // ISO date
  world: World;
  activityKey: string;
  titleAr: string;
  rewardPoints: number;
}

export interface RecordProgressResult {
  points: number;
  newBadges: string[];
  stored: boolean;
}

/** Stable storage key used by the local (visitor) progress store. */
/**
 * Core progress ledger key. Deliberately distinct from the legacy
 * `yra-kids-progress-v1` key used by `client/src/core/kids-progress.ts`:
 * the two ledgers store different shapes and must not overwrite each other.
 * Existing core-shaped records found under the legacy key are migrated once
 * by `readProgressEvents` in `local-store.ts`.
 */
export const LOCAL_PROGRESS_STORAGE_KEY = "yra-kids-core-progress-v1";
export const LOCAL_POINTS_STORAGE_KEY = "yra-kids-points-v1";
export const LOCAL_BADGES_STORAGE_KEY = "yra-kids-badges-v1";

export const ALL_WORLDS: World[] = [
  "quran",
  "prophets",
  "seerah",
  "games",
  "creative",
  "values",
  "sounds",
  "rewards",
];

export const AGE_BANDS: ChildProfile["ageBand"][] = ["4-6", "7-9", "10-12"];
