/**
 * Shared core — public API for the eight learning worlds.
 *
 * All worlds record progress through `recordProgress`, read badges through
 * `evaluateAllBadges`, and read the child's local profile through
 * `readChildProfile` / `writeChildProfile`.
 *
 * Visitor (not logged in): backed by localStorage via `local-store.ts`.
 * Logged in: the same functions can be re-backed by Supabase/RPC without
 * changing world call sites.
 */

export type {
  World,
  ProgressKind,
  ProgressEvent,
  ChildProfile,
  PointsLedgerEntry,
  Badge,
  ChildBadge,
  Favorite,
  RecentlyPlayed,
  DailyMission,
  RecordProgressResult,
} from "./types";
export { ALL_WORLDS, AGE_BANDS, LOCAL_PROGRESS_STORAGE_KEY } from "./types";

export {
  readChildProfile,
  writeChildProfile,
  ensureLocalChildId,
  VISITOR_CHILD_ID,
  readProgressEvents,
  readPointsLedger,
  readEarnedBadges,
  recordProgress,
} from "./local-store";

export {
  matchesRule,
  evaluateBadge,
  evaluateAllBadges,
  newlyEarned,
} from "./badges-engine";
