/**
 * Seerah world-coverage inventory.
 *
 * Derives, from the registries themselves, which Seerah chapters and which
 * documented Ghazawat have a 3D environment: a first-person walkable world
 * (`WorldSceneRegistry`), a terrain observer scene (`seerah-terrain`) or a
 * chapter cinematic scene. It introduces no data — every value is read from a
 * registry, and a contract test keeps the derivation honest. Anything not
 * covered is reported as a gap, never faked.
 */
import { seerahChapters } from "@/data/seerahData";
import { WORLD_SCENES } from "@/visual-golden/components/seerah/world/WorldSceneRegistry";
import { listTerrainScenes } from "@/visual-golden/services/seerah-terrain";
import { listGhazawatScenes } from "@/visual-golden/services/seerah-ghazawat";

const walkableWorldChapters = new Set(
  WORLD_SCENES.map((scene) => scene.canonicalRef?.chapterId).filter(
    (id): id is string => Boolean(id),
  ),
);
const walkableWorldEvents = new Set(
  WORLD_SCENES.map((scene) => scene.canonicalRef?.eventId).filter(
    (id): id is string => Boolean(id),
  ),
);
const terrainChapterIds = new Set(
  listTerrainScenes().map((scene) => scene.chapterId).filter(
    (id): id is string => Boolean(id),
  ),
);
const terrainEventIds = new Set(listTerrainScenes().map((scene) => scene.eventId));

export interface ChapterWorldCoverage {
  chapterId: string;
  titleAr: string;
  hasWalkableWorld: boolean;
  hasTerrainScene: boolean;
}

/** Per-chapter 3D coverage, derived from the registries. */
export function chapterWorldCoverage(): ChapterWorldCoverage[] {
  return seerahChapters.map((chapter) => ({
    chapterId: chapter.id,
    titleAr: chapter.title,
    hasWalkableWorld: walkableWorldChapters.has(chapter.id),
    hasTerrainScene: terrainChapterIds.has(chapter.id),
  }));
}

export interface BattleWorldCoverage {
  eventId: string;
  titleAr: string;
  hasGhazawatScene: boolean;
  hasTerrainScene: boolean;
  hasWalkableWorld: boolean;
}

/** Per-Ghazwah 3D coverage, derived from the three registries. */
export function battleWorldCoverage(): BattleWorldCoverage[] {
  return listGhazawatScenes().map((scene) => ({
    eventId: scene.eventId,
    titleAr: scene.titleAr,
    hasGhazawatScene: true,
    hasTerrainScene: terrainEventIds.has(scene.eventId),
    hasWalkableWorld: walkableWorldEvents.has(scene.eventId),
  }));
}

export interface WorldCoverageSummary {
  chapters: number;
  chaptersWithWalkableWorld: number;
  chaptersWithTerrainScene: number;
  battles: number;
  battlesWithWalkableWorld: number;
  battlesWithTerrainScene: number;
}

/** Counts for the readiness ledger / feasibility report. */
export function worldCoverageSummary(): WorldCoverageSummary {
  const chapters = chapterWorldCoverage();
  const battles = battleWorldCoverage();
  return {
    chapters: chapters.length,
    chaptersWithWalkableWorld: chapters.filter((chapter) => chapter.hasWalkableWorld).length,
    chaptersWithTerrainScene: chapters.filter((chapter) => chapter.hasTerrainScene).length,
    battles: battles.length,
    battlesWithWalkableWorld: battles.filter((battle) => battle.hasWalkableWorld).length,
    battlesWithTerrainScene: battles.filter((battle) => battle.hasTerrainScene).length,
  };
}