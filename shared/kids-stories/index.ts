import type { KidsStoryContent } from "./types.js";
import { QURAN_AND_LETTERS_STORIES } from "./quran-and-letters.js";
import { SEERAH_MAKKAH_STORIES } from "./seerah-makkah.js";
import { SEERAH_REVELATION_STORIES } from "./seerah-revelation.js";
import { SEERAH_MADINAH_STORIES } from "./seerah-madinah.js";
import { LIFE_AND_WORSHIP_STORIES } from "./life-and-worship.js";

/**
 * The complete children's story library.
 *
 * Coverage is enforced at module load: a duplicate id is a build-time bug,
 * and the test suite asserts that every registered adaptation has content.
 * There is deliberately no "summary fallback" — a registered story without a
 * real narrative must fail loudly rather than silently render a stub.
 */
export const KIDS_STORY_CONTENT_LIST: KidsStoryContent[] = [
  ...QURAN_AND_LETTERS_STORIES,
  ...SEERAH_MAKKAH_STORIES,
  ...SEERAH_REVELATION_STORIES,
  ...SEERAH_MADINAH_STORIES,
  ...LIFE_AND_WORSHIP_STORIES,
];

const contentById = new Map<string, KidsStoryContent>();
for (const story of KIDS_STORY_CONTENT_LIST) {
  if (contentById.has(story.adaptationId)) {
    throw new Error(`duplicate kids story content for ${story.adaptationId}`);
  }
  contentById.set(story.adaptationId, story);
}

export const KIDS_STORY_CONTENT: ReadonlyMap<string, KidsStoryContent> = contentById;

export function getKidsStoryContent(adaptationId: string): KidsStoryContent | null {
  return contentById.get(adaptationId) ?? null;
}

/** All illustration ids, in story order, for the provenance-manifest audit. */
export function kidsStoryIllustrationIds(): string[] {
  return KIDS_STORY_CONTENT_LIST.map((story) => story.illustration.artId);
}

export type {
  KidsArtDirection,
  KidsNarrativeKind,
  KidsReadingLevel,
  KidsStoryActivity,
  KidsStoryActivityKind,
  KidsStoryContent,
  KidsStoryIllustration,
  KidsStoryScene,
} from "./types.js";
export {
  KIDS_ART_DIRECTIONS,
  KIDS_NARRATIVE_KIND_LABELS,
  KIDS_READING_LEVELS,
  countStorySentences,
  countStoryWords,
  storyMinutesLabel,
  storyReadingStats,
  type KidsStoryReadingStats,
} from "./types.js";
