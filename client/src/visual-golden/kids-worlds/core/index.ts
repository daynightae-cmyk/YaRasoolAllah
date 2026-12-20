/**
 * Kids Worlds — shared core exports.
 *
 * K0 foundation: tokens, eight-world registry, real local progress ledger,
 * date-seed economy, sound policy, motion/reduced-motion rules, the camel
 * mascot, the world shell and the Exit Promise farewell ritual.
 */
export { WORLDS, WORLD_IDS, WORLD_LIST, SKILL_LABELS, isWorldId } from "./worlds.config";
export type { WorldId, WorldDef, WorldSkill, WorldSkin } from "./worlds.config";
export {
  KIDS_WORLDS_PROGRESS_KEY,
  KIDS_WORLDS_STORAGE_EVENT,
  MAX_EVENTS,
  MAX_GALLERY_ITEMS,
  MAX_GALLERY_DATA_CHARS,
  emptyProgress,
  sanitizeProgress,
  localDayKey,
  alreadyAwardedToday,
  appendEvent,
  appendGalleryItem,
  setMemorizedEntry,
  addBadges,
  eventsSince,
  memorizedCount,
} from "./progress-core";
export type { KidsProgress, ProgressEvent, MemorizedEntry, GalleryItem, ReviewBox } from "./progress-core";
export {
  progressStore,
  createProgressStore,
  record,
  saveGalleryItem,
  markMemorized,
  addEarnedBadges,
  clearKidsProgress,
  useKidsProgress,
  sessionEvents,
} from "./useKidsProgress";
export type { ProgressStore, StoragePort } from "./useKidsProgress";
export { REWARD_TABLE, rewardFor, award, awardInStore, logEvent } from "./rewards";
export type { RewardKind } from "./rewards";
export {
  CALM_NIGHT_KEY,
  CALM_NIGHT_EVENT,
  isCalmNight,
  setCalmNight,
  lowEnd,
  layerBudget,
  layerBudgetFor,
  parallaxTravel,
} from "./motion";
export { useReducedMotion } from "./useReducedMotion";
export {
  DEFAULT_SOUND_MODE,
  SOUND_KEY,
  SOUND_EVENT,
  isSoundMode,
  effectiveMode,
  getMode,
  getStoredMode,
  setMode,
  nextSoundMode,
  subscribeSoundMode,
  musicForbidden,
  chimeTones,
  chime,
  unlock,
} from "./audio";
export type { SoundMode, ChimeTone } from "./audio";
export { translateKids, useKidsText } from "./i18n";
export { registerLearnLine, lookupLearnLine, learnLinesFor, hasLearnLine } from "./learn-lines";
export type { LearnLineResolver } from "./learn-lines";
export { FAREWELL_DUA_REF, getFarewellDua } from "./farewell-dua";
export type { FarewellDua } from "./farewell-dua";
export { Mascot } from "./Mascot";
export type { MascotMood } from "./Mascot";
export { SoundToggle } from "./SoundToggle";
export { ExitRitual } from "./ExitRitual";
export { ParentGate, isParentAnswer } from "./ParentGate";
export { WorldShell } from "./WorldShell";
