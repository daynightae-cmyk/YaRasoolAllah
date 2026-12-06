/**
 * Animated Story Engine — behavioural contracts.
 *
 * These tests protect the parts a screenshot cannot prove:
 *  - page order is cover -> authored scenes -> finale, with nothing invented;
 *  - progress is derived from the page, never hardcoded;
 *  - the stage is deterministic and contains scenery only (no figures);
 *  - resume/bookmark storage fails closed;
 *  - the reader no longer scales content with scroll, and the stage honours
 *    reduced-motion.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { KIDS_STORY_CONTENT_LIST } from "../shared/kids-stories/index";
import {
  STORY_BOOKMARK_KEY,
  STORY_COVER,
  STORY_ENGINE_VERSION,
  STORY_PAGE_KEY,
  clampStoryPage,
  parseStoryBookmark,
  parseStoryPages,
  scenePageIndex,
  storyNextPage,
  storyPageAt,
  storyPageCount,
  storyPreviousPage,
  storyProgressPercent,
  storyStageFor,
  storyStageLabel,
} from "../client/src/visual-golden/services/story-engine";

const reader = readFileSync("client/src/visual-golden/components/present/StoryTheatre.tsx", "utf8");const stageCss = readFileSync("client/src/visual-golden/components/present/StoryStage.module.css", "utf8");
const stageTsx = readFileSync("client/src/visual-golden/components/present/StoryStage.tsx", "utf8");

const SCENERY = new Set([
  "dune",
  "palm",
  "sun",
  "moon",
  "star",
  "cloud",
  "bird",
  "tent",
  "campfire",
  "mountain",
  "hill",
  "tree",
  "house",
  "path",
  "bush",
  "lantern",
]);

describe("story engine — page order and measured progress", () => {
  it("places the cover first, every authored scene in order, and the finale last", () => {
    for (const story of KIDS_STORY_CONTENT_LIST) {
      const count = story.scenes.length;
      assert.ok(count >= 2, `${story.adaptationId} needs real scenes`);
      const total = storyPageCount(count);
      assert.equal(total, count + 2);

      assert.deepEqual(storyPageAt(STORY_COVER, count), { page: 0, kind: "cover", sceneIndex: -1 });
      for (let index = 0; index < count; index += 1) {
        const page = storyPageAt(scenePageIndex(index, count), count);
        assert.equal(page.kind, "scene");
        assert.equal(page.sceneIndex, index, `${story.adaptationId} scene ${index} must keep its authored order`);
      }
      assert.deepEqual(storyPageAt(total - 1, count), { page: total - 1, kind: "finale", sceneIndex: -1 });
    }
  });

  it("derives progress from the page: 0 at the cover, 100 at the finale, never decreasing", () => {
    for (const story of KIDS_STORY_CONTENT_LIST) {
      const count = story.scenes.length;
      let previous = -1;
      for (let page = 0; page < storyPageCount(count); page += 1) {
        const percent = storyProgressPercent(page, count);
        assert.ok(percent >= 0 && percent <= 100);
        assert.ok(percent >= previous, "progress must never move backwards");
        previous = percent;
      }
      assert.equal(storyProgressPercent(0, count), 0);
      assert.equal(storyProgressPercent(storyPageCount(count) - 1, count), 100);
    }
  });

  it("clamps out-of-range navigation instead of jumping to an invented page", () => {
    const count = 4;
    assert.equal(storyNextPage(storyPageCount(count) - 1, count), storyPageCount(count) - 1);
    assert.equal(storyPreviousPage(0, count), 0);
    assert.equal(clampStoryPage(-9, count), 0);
    assert.equal(clampStoryPage(999, count), storyPageCount(count) - 1);
    assert.equal(storyPageAt(-1, count).kind, "cover", "a corrupt negative page resolves to the cover");
  });

  it("shows the scene text unchanged — the engine never rewrites authored content", () => {
    for (const story of KIDS_STORY_CONTENT_LIST) {
      const before = JSON.stringify(story.scenes);
      const count = story.scenes.length;
      for (let index = 0; index < count; index += 1) {
        const page = storyPageAt(scenePageIndex(index, count), count);
        assert.equal(story.scenes[page.sceneIndex].bodyAr, story.scenes[index].bodyAr);
        assert.equal(story.scenes[page.sceneIndex].headingAr, story.scenes[index].headingAr);
      }
      assert.equal(JSON.stringify(story.scenes), before);
    }
  });
});

describe("story engine — deterministic scenery-only stage", () => {
  it("returns the same stage for the same scene and a different one for the next scene", () => {
    for (const direction of ["paper-diorama", "night-gouache", "story-clay"] as const) {
      const a = storyStageFor(direction, 0, 4);
      const b = storyStageFor(direction, 0, 4);
      assert.deepEqual(a, b, `${direction} must be stable across renders`);
      assert.equal(a.id, `${direction}-0`);
      assert.ok(a.layers.length >= 6, `${direction} needs a composed, layered scene`);
      assert.equal(new Set(a.layers.map((layer) => layer.id)).size, a.layers.length, "layer ids stay unique");

      const next = storyStageFor(direction, 1, 4);
      assert.notEqual(
        JSON.stringify(a.layers),
        JSON.stringify(next.layers),
        `${direction} must visibly change between scenes`,
      );
    }
  });

  it("refuses to place a person or a prophetic depiction in a stage", () => {
    for (const direction of ["paper-diorama", "night-gouache", "story-clay"] as const) {
      for (let index = 0; index < 5; index += 1) {
        const stage = storyStageFor(direction, index, 5);
        for (const layer of stage.layers) {
          assert.ok(SCENERY.has(layer.kind), `${layer.kind} is not registered scenery`);
          assert.doesNotMatch(layer.kind, /person|prophet|figure|face|human/i);
        }
        assert.ok(stage.layers.every((layer) => layer.depth >= 1 && layer.depth <= 3));
        assert.match(storyStageLabel(stage), /بلا أشخاص/);
      }
    }
  });

  it("keeps every direction within its declared palette identity", () => {
    assert.equal(storyStageFor("night-gouache", 2, 5).sky[1], "#14505a");
    assert.equal(storyStageFor("paper-diorama", 2, 5).sky[1], "#cfae74");
    assert.equal(storyStageFor("story-clay", 2, 5).sky[1], "#d8c9a8");
  });
});

describe("story engine — fail-closed local state", () => {
  it("parses only non-negative integer page maps", () => {
    assert.deepEqual(parseStoryPages('{"a":3,"b":-1,"c":1.5,"d":"2"}'), { a: 3 });
    assert.deepEqual(parseStoryPages("not json"), {});
    assert.deepEqual(parseStoryPages("[1,2,3]"), {});
    assert.deepEqual(parseStoryPages(null), {});
  });

  it("accepts a bookmark only when page and timestamp are real numbers", () => {
    assert.deepEqual(parseStoryBookmark('{"page":4,"at":1700000000000}'), { page: 4, at: 1700000000000 });
    assert.equal(parseStoryBookmark('{"page":-2,"at":1}'), null);
    assert.equal(parseStoryBookmark('{"page":2}'), null);
    assert.equal(parseStoryBookmark("nope"), null);
    assert.equal(parseStoryBookmark(null), null);
  });

  it("publishes stable storage keys so old and new readers never collide", () => {
    assert.equal(STORY_ENGINE_VERSION, "yra-story-engine-v1");
    assert.equal(STORY_PAGE_KEY, "yra-kids-reader-page-v1");
    assert.equal(STORY_BOOKMARK_KEY, "yra-kids-bookmark-v1");
  });
});

describe("story reader — implementation contract", () => {
  it("renders the stage and the scene text as separate, real elements", () => {
    assert.match(reader, /data-visual="kids-story-stage"/);
    assert.match(reader, /<StoryStage/);
    assert.match(reader, /storyProgressPercent\(page, sceneCount\)/);
    assert.match(reader, /aria-valuenow=\{progress\}/);
    assert.match(reader, /role="group" aria-label="فصول الحكاية"/);
    assert.match(reader, /aria-current=\{page === chapter\.page \? "page" : undefined\}/);
    assert.match(reader, /data-visual="kids-story-pager"/);
  });

  it("no longer scales its content from scroll position", () => {
    assert.doesNotMatch(reader, /shell\.scrollTop = saved \* /);
    assert.doesNotMatch(reader, /scrollHeight - shell\.clientHeight/);
    assert.match(reader, /clampStoryPage/);
  });

  it("keeps narration opt-in and scoped to the visible page", () => {
    assert.match(reader, /utterance\.text = speechText/);
    assert.match(reader, /const speechText = scene \?/);
    assert.doesNotMatch(reader, /speechSynthesis\.speak\([^)]*\)[\s\S]{0,40}useEffect/);
  });

  it("freezes every stage animation under reduced motion", () => {
    assert.match(stageCss, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(stageCss, /\.drift,[\s\S]{0,120}animation: none/);
    assert.match(stageTsx, /aria-hidden=\{ariaHidden \? true : undefined\}/);
    assert.match(stageTsx, /role=\{ariaHidden \? "presentation" : "img"\}/);
  });
});
