import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { seerahChapters } from "../client/src/data/seerahData";
import { listGhazawatScenes } from "../client/src/visual-golden/services/seerah-ghazawat";
import {
  battleWorldCoverage,
  chapterWorldCoverage,
  worldCoverageSummary,
} from "../client/src/visual-golden/services/seerah-world-coverage";
import { kidsArtworkCoverage } from "../client/src/visual-golden/services/kids-artwork-coverage";
import { KIDS_STORY_CONTENT_LIST } from "../shared/kids-stories";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

test("every documented Ghazwah has a terrain scene AND a walkable world", () => {
  const battles = battleWorldCoverage();
  assert.equal(battles.length, listGhazawatScenes().length);
  for (const battle of battles) {
    assert.ok(battle.hasGhazawatScene, `${battle.eventId} needs a ghazawat scene`);
    assert.ok(battle.hasTerrainScene, `${battle.eventId} needs a terrain scene`);
    assert.ok(battle.hasWalkableWorld, `${battle.eventId} needs a walkable world`);
  }
  // The four battles that previously had no walkable world are now covered.
  for (const id of ["khaybar", "hunayn", "tabuk", "mecca-conquest"]) {
    assert.ok(
      battles.find((battle) => battle.eventId === id)?.hasWalkableWorld,
      `${id} must have a walkable world`,
    );
  }
});

test("every Seerah chapter has a terrain scene; coverage is derived, not asserted", () => {
  const chapters = chapterWorldCoverage();
  assert.equal(chapters.length, seerahChapters.length);
  for (const chapter of chapters) {
    assert.ok(chapter.hasTerrainScene, `${chapter.chapterId} needs a terrain scene`);
  }
  // The summary numbers match the per-record derivations exactly.
  const summary = worldCoverageSummary();
  assert.equal(summary.chapters, chapters.length);
  assert.equal(summary.chaptersWithTerrainScene, chapters.length);
  assert.equal(
    summary.chaptersWithWalkableWorld,
    chapters.filter((chapter) => chapter.hasWalkableWorld).length,
  );
  assert.equal(summary.battles, listGhazawatScenes().length);
  assert.equal(summary.battlesWithWalkableWorld, summary.battles);
  // Every chapter — battle and non-battle alike — now has a walkable world.
  assert.equal(summary.chaptersWithWalkableWorld, summary.chapters);
});

test("the coverage modules read from the registries and hard-code no scene list", () => {
  const world = read("client/src/visual-golden/services/seerah-world-coverage.ts");
  assert.match(world, /WORLD_SCENES/);
  assert.match(world, /listTerrainScenes/);
  assert.match(world, /listGhazawatScenes/);
  // No literal scene-id arrays: coverage must be derived.
  assert.doesNotMatch(world, /\["[a-z-]+",\s*"[a-z-]+"/);
});

test("children's story artwork gap is recorded precisely, not hidden", () => {
  const coverage = kidsArtworkCoverage();
  assert.equal(coverage.stories, KIDS_STORY_CONTENT_LIST.length);
  // Multi-scene bodies exist…
  assert.ok(coverage.scenes > coverage.stories, "stories must have multiple scenes");
  // …but only one plate per story ships today.
  assert.equal(coverage.coverPlates, coverage.stories);
  assert.equal(coverage.scenePlates, 0);
  assert.equal(coverage.scenesMissingOwnPlate, coverage.scenes);
});