/**
 * Children's story artwork coverage.
 *
 * Every registered story now ships a full multi-scene narrative (see
 * `shared/kids-stories/types.ts`), but exactly one plate per story (its
 * single `illustration`). This module reports that gap precisely — scenes that
 * exist versus scenes that have a dedicated plate of their own — so the
 * missing artwork is an explicit, falsifiable number rather than a claim.
 *
 * It introduces no data: the counts are read from the story library.
 */
import { KIDS_STORY_CONTENT_LIST } from "@shared/kids-stories";
import { storyScenePlateCount } from "@/visual-golden/services/story-scene-plates";

export interface KidsArtworkCoverage {
  stories: number;
  scenes: number;
  /** One illustration per story today (the cover / hook plate). */
  coverPlates: number;
  /** Dedicated per-scene plates. None exist yet — this is the gap. */
  scenePlates: number;
  /** Scenes that have no dedicated plate of their own. */
  scenesMissingOwnPlate: number;
}

export function kidsArtworkCoverage(): KidsArtworkCoverage {
  const stories = KIDS_STORY_CONTENT_LIST.length;
  const scenes = KIDS_STORY_CONTENT_LIST.reduce(
    (total, story) => total + story.scenes.length,
    0,
  );
  const coverPlates = KIDS_STORY_CONTENT_LIST.filter((story) =>
    Boolean(story.illustration?.artId),
  ).length;
  // Derived from the governed manifest: the count of valid shipped scene plates
  // (empty until the commissioning batch lands — never a hard-coded zero).
  const scenePlates = storyScenePlateCount();
  return {
    stories,
    scenes,
    coverPlates,
    scenePlates,
    scenesMissingOwnPlate: scenes - scenePlates,
  };
}