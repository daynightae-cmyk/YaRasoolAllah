/**
 * Children's Story Garden - the 3D library at /kids/library.
 *
 * The garden is a spatial view of the governed children adaptation registry,
 * so every claim it makes must be measured against that registry. The test
 * guards four things the visuals alone cannot prove:
 *
 *  - every registered adaptation is shelved exactly once, and no kiosk
 *    invents a title, a count or a topic;
 *  - the ring, shelves and cameras are real geometry, not a flat collage;
 *  - the depiction and review policy travels with every book;
 *  - the route is served by the real shell and keeps an accessible fallback.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { KIDS_STORIES, KIDS_TOPICS } from "../client/src/visual-golden/services/kids";
import {
  KIDS_STORY_GARDEN,
  buildKidsStoryGarden,
  gardenBookForStory,
  gardenFocusCamera,
  gardenKioskAngle,
  gardenKioskPosition,
  gardenOverviewCamera,
  gardenPalette,
  gardenStoryDayKey,
  gardenStoryOfTheDay,
  gardenTopicIndex,
  paletteHex,
  type KidsStoryGardenLayout,
} from "../client/src/visual-golden/services/kids-story-garden";
import { CANONICAL_VISUAL_PATHS } from "../client/src/visual-golden/lib/public-shell";
import {
  isArabicOnly,
  routeContentDeclaration,
} from "../client/src/visual-golden/services/content-language";
import { workspaceContext } from "../client/src/visual-golden/lib/institution/workspace";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const layout = buildKidsStoryGarden();
const gardenPagePath = "client/src/visual-golden/pages/KidsStoryGardenPage.tsx";
const gardenScenePath =
  "client/src/visual-golden/components/kids-library/KidsStoryGarden3D.tsx";
const gardenCssPath =
  "client/src/visual-golden/components/kids-library/KidsStoryGarden3D.module.css";

function approx(actual: number, expected: number, message: string, epsilon = 1e-9) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `${message}: expected ${expected}, received ${actual}`,
  );
}

function registeredStoryIds(layoutValue: KidsStoryGardenLayout): string[] {
  return layoutValue.kiosks.flatMap((kiosk) =>
    kiosk.books.map((book) => book.story.adaptationId),
  );
}

describe("the garden shelves the real children registry", () => {
  it("shelves every registered adaptation exactly once", () => {
    const shelved = registeredStoryIds(layout);
    assert.equal(layout.bookCount, KIDS_STORIES.length);
    assert.equal(shelved.length, KIDS_STORIES.length);
    assert.equal(new Set(shelved).size, shelved.length);
    assert.deepEqual(layout.unassignedStoryIds, []);
    for (const story of KIDS_STORIES) {
      assert.ok(
        shelved.includes(story.adaptationId),
        `${story.adaptationId} is missing from the garden shelves`,
      );
    }
  });

  it("keeps the twelve real topics in registry order", () => {
    assert.equal(KIDS_TOPICS.length, 12);
    assert.equal(layout.kioskCount, KIDS_TOPICS.length);
    layout.kiosks.forEach((kiosk, index) => {
      assert.equal(kiosk.topic.id, KIDS_TOPICS[index].id);
      assert.equal(kiosk.index, index);
    });
  });

  it("resolves every adaptation id declared by a topic", () => {
    for (const topic of KIDS_TOPICS) {
      for (const adaptationId of topic.adaptationIds) {
        assert.ok(
          KIDS_STORIES.some((story) => story.adaptationId === adaptationId),
          `${topic.id} declares ${adaptationId}, but the registry has no such adaptation`,
        );
      }
    }
  });

  it("shows only counts the registry can prove", () => {
    let total = 0;
    for (const kiosk of layout.kiosks) {
      assert.equal(kiosk.bookCount, kiosk.books.length);
      total += kiosk.bookCount;
      if (kiosk.bookCount > 0) {
        assert.ok(
          kiosk.plaqueCountAr.startsWith(kiosk.bookCount.toLocaleString("ar-EG")),
          `${kiosk.topic.id} plaque does not show its measured count`,
        );
      } else {
        assert.ok(
          kiosk.topic.activity,
          `${kiosk.topic.id} has no books and no declared activity, so its empty plaque is unexplained`,
        );
      }
    }
    assert.equal(total, layout.bookCount);
    assert.equal(total, KIDS_STORIES.length);

    const seerah = layout.kiosks.find((kiosk) => kiosk.topic.id === "seerah-kids");
    assert.ok(seerah);
    assert.equal(
      seerah.bookCount,
      KIDS_TOPICS.find((topic) => topic.id === "seerah-kids")?.adaptationIds.length,
    );

    const quizzes = layout.kiosks.find((kiosk) => kiosk.topic.id === "quizzes");
    assert.ok(quizzes);
    assert.equal(quizzes.bookCount, 0);
    assert.match(quizzes.plaqueCountAr, /ألغاز/);
  });

  it("never resolves a book that is not in the registry", () => {
    const first = KIDS_STORIES[0];
    assert.ok(first);
    const slot = gardenBookForStory(layout, first.adaptationId);
    assert.ok(slot);
    assert.equal(slot.story.adaptationId, first.adaptationId);
    assert.equal(gardenBookForStory(layout, "adaptation-does-not-exist"), null);
    for (const book of layout.kiosks.flatMap((kiosk) => kiosk.books)) {
      assert.ok(
        KIDS_STORIES.some((story) => story.adaptationId === book.story.adaptationId),
        `${book.story.adaptationId} was invented by the layout`,
      );
    }
  });
});

describe("the garden is a real ring, not a flat collage", () => {
  it("spaces the twelve kiosks evenly on one ring", () => {
    const step = (Math.PI * 2) / KIDS_TOPICS.length;
    layout.kiosks.forEach((kiosk, index) => {
      approx(gardenKioskAngle(index), index * step, `kiosk ${index} angle`);
      approx(kiosk.angle, gardenKioskAngle(index), `kiosk ${index} stored angle`);
      approx(kiosk.rotationY, kiosk.angle, `kiosk ${index} outward yaw`);
      const position = gardenKioskPosition(index);
      approx(kiosk.position.x, position.x, `kiosk ${index} x`);
      approx(kiosk.position.z, position.z, `kiosk ${index} z`);
      approx(
        Math.hypot(kiosk.position.x, kiosk.position.z),
        KIDS_STORY_GARDEN.ringRadius,
        `kiosk ${index} ring radius`,
      );
    });
  });

  it("places every book on its kiosk shelf with the same transform the scene uses", () => {
    for (const kiosk of layout.kiosks) {
      const cos = Math.cos(kiosk.angle);
      const sin = Math.sin(kiosk.angle);
      for (const book of kiosk.books) {
        assert.equal(book.topicId, kiosk.topic.id);
        assert.ok(book.shelf >= 0 && book.shelf < KIDS_STORY_GARDEN.shelfCount);
        approx(
          book.local.y,
          KIDS_STORY_GARDEN.shelfYs[book.shelf] + 0.035 + book.height / 2,
          `${book.story.adaptationId} shelf height`,
        );
        approx(
          book.world.x,
          kiosk.position.x + book.local.x * cos + book.local.z * sin,
          `${book.story.adaptationId} world x`,
        );
        approx(
          book.world.z,
          kiosk.position.z - book.local.x * sin + book.local.z * cos,
          `${book.story.adaptationId} world z`,
        );
        approx(book.world.y, book.local.y, `${book.story.adaptationId} world y`);
        approx(book.rotationY, kiosk.angle, `${book.story.adaptationId} cover yaw`);
        assert.ok(book.width > 0 && book.height > 0 && book.depth > 0);
      }
    }
  });

  it("puts the overview camera outside the ring and the focus camera outside one kiosk", () => {
    const overview = gardenOverviewCamera(layout);
    approx(
      Math.hypot(overview.position.x, overview.position.z),
      KIDS_STORY_GARDEN.overviewDistance,
      "overview camera radius",
    );
    approx(overview.position.y, KIDS_STORY_GARDEN.overviewHeight, "overview camera height");
    approx(overview.target.x, 0, "overview target x");
    approx(overview.target.z, 0, "overview target z");
    approx(
      overview.target.y,
      KIDS_STORY_GARDEN.overviewTargetHeight,
      "overview target height",
    );
    assert.ok(
      Math.hypot(overview.position.x, overview.position.z) >
        KIDS_STORY_GARDEN.ringRadius,
      "the overview camera sits inside the ring",
    );

    const kiosk = layout.kiosks[2];
    assert.ok(kiosk);
    const focus = gardenFocusCamera(kiosk);
    approx(
      Math.hypot(focus.position.x, focus.position.z),
      KIDS_STORY_GARDEN.ringRadius + KIDS_STORY_GARDEN.focusDistance,
      "focus camera radius",
    );
    approx(focus.target.x, kiosk.position.x, "focus target x");
    approx(focus.target.z, kiosk.position.z, "focus target z");
    approx(focus.target.y, KIDS_STORY_GARDEN.focusTargetHeight, "focus target height");
    assert.ok(
      Math.hypot(focus.position.x, focus.position.z) >
        Math.hypot(kiosk.position.x, kiosk.position.z),
      "the focus camera does not stand outside its kiosk",
    );
  });

  it("keeps one distinct palette per real topic", () => {
    const accents = new Set<string>();
    for (const kiosk of layout.kiosks) {
      assert.equal(kiosk.palette.accentCss, gardenPalette(kiosk.topic.id).accentCss);
      assert.match(kiosk.palette.accentCss, /^#[0-9a-f]{6}$/);
      assert.equal(paletteHex(kiosk.palette.cover), paletteHex(gardenPalette(kiosk.topic.id).cover));
      accents.add(kiosk.palette.accentCss);
    }
    assert.equal(accents.size, KIDS_TOPICS.length);
    assert.equal(gardenTopicIndex("seerah-kids"), 2);
  });
});

describe("the garden carries the children content policy", () => {
  it("marks every shelved story as a platform adaptation under review", () => {
    for (const story of KIDS_STORIES) {
      assert.equal(story.depictionPolicy, "no_prophetic_depiction");
      assert.equal(story.reviewStatus, "scholarly_review_pending");
      assert.equal(story.adaptationLabel, "platform_original_not_a_direct_quote");
      assert.ok(
        story.sourceIds.length > 0,
        `${story.adaptationId} carries no source reference`,
      );
    }
  });

  it("refuses duplicate adaptations instead of hiding one", () => {
    const duplicate = KIDS_STORIES[0];
    assert.ok(duplicate);
    assert.throws(
      () => buildKidsStoryGarden([...KIDS_STORIES, duplicate]),
      /duplicate children adaptation id/,
    );
  });

  it("refuses to shelf one adaptation in two kiosks", () => {
    const first = KIDS_TOPICS[0];
    const second = KIDS_TOPICS[1];
    const firstStory = first.adaptationIds[0];
    assert.ok(firstStory);
    assert.throws(
      () =>
        buildKidsStoryGarden(KIDS_STORIES, [
          { ...first, adaptationIds: [firstStory] },
          { ...second, adaptationIds: [firstStory] },
        ]),
      /assigned to more than one garden kiosk/,
    );
  });
});

describe("the story of the day rotates the real registry", () => {
  it("returns the same story for the same local day", () => {
    const morning = new Date(2026, 11, 3, 8, 0, 0);
    const evening = new Date(2026, 11, 3, 22, 30, 0);
    assert.equal(gardenStoryDayKey(morning), gardenStoryDayKey(evening));
    const first = gardenStoryOfTheDay(KIDS_STORIES, morning);
    const second = gardenStoryOfTheDay(KIDS_STORIES, evening);
    assert.ok(first);
    assert.equal(first.adaptationId, second?.adaptationId);
    assert.ok(
      KIDS_STORIES.some((story) => story.adaptationId === first.adaptationId),
    );
  });

  it("changes its day key and still returns a registry story on another day", () => {
    const today = new Date(2026, 11, 3);
    const tomorrow = new Date(2026, 11, 4);
    assert.notEqual(gardenStoryDayKey(today), gardenStoryDayKey(tomorrow));
    const story = gardenStoryOfTheDay(KIDS_STORIES, tomorrow);
    assert.ok(story);
    assert.ok(KIDS_STORIES.some((candidate) => candidate.adaptationId === story.adaptationId));
  });

  it("returns null for an empty registry instead of inventing a story", () => {
    assert.equal(gardenStoryOfTheDay([], new Date(2026, 11, 3)), null);
  });
});

describe("the route is wired through the real shell", () => {
  it("registers /kids/library as a canonical visual path", () => {
    assert.ok(CANONICAL_VISUAL_PATHS.includes("/kids/library"));
  });

  it("is routed by App.tsx to the garden page", () => {
    const app = read("client/src/App.tsx");
    assert.ok(app.includes('path="/kids/library"'));
    assert.ok(app.includes("KidsStoryGardenPage"));
    assert.ok(app.includes('import("@/visual-golden/pages/KidsStoryGardenPage")'));
  });

  it("declares Arabic-only content with the page as its evidence", () => {
    const declaration = routeContentDeclaration("/kids/library");
    assert.ok(declaration);
    assert.ok(isArabicOnly(declaration));
    assert.ok(declaration.verifiedIn.includes(gardenPagePath));
  });

  it("belongs to the kids wing with a real title", () => {
    const context = workspaceContext("/kids/library");
    assert.equal(context.wing.id, "kids");
    assert.equal(context.titleAr, "حديقة الحكايات");
    assert.equal(context.roomAr, "جناح الحكايات");
  });

  it("is reachable from the existing children page without replacing it", () => {
    const kidsPage = read("client/src/visual-golden/pages/KidsPage.tsx");
    assert.ok(kidsPage.includes('href="/kids/library"'));
  });
});

describe("the 3D stage is real and has an honest fallback", () => {
  it("builds a Three scene rather than a CSS rotation", () => {
    const scene = read(gardenScenePath);
    assert.ok(scene.includes('from "three"'));
    assert.ok(scene.includes("OrbitControls"));
    assert.ok(scene.includes("new ThreeRuntime"));
    assert.ok(scene.includes("InstancedMesh"));
    assert.ok(scene.includes("Raycaster"));
    assert.ok(scene.includes("canvas"));
  });

  it("supports pointer, touch and keyboard interaction", () => {
    const scene = read(gardenScenePath);
    assert.ok(scene.includes('"pointerdown"'));
    assert.ok(scene.includes('"pointermove"'));
    assert.ok(scene.includes('"pointerup"'));
    assert.ok(scene.includes('event.pointerType === "touch"'));
    assert.ok(scene.includes('event.key === "Escape"'));
    assert.ok(scene.includes('aria-pressed={!focusedId}'));
    assert.ok(scene.includes('aria-live="polite"'));
  });

  it("falls back honestly when WebGL is unavailable", () => {
    const scene = read(gardenScenePath);
    const css = read(gardenCssPath);
    assert.ok(scene.includes('role="status"'));
    assert.ok(scene.includes('data-garden-state={!ready ? "loading" : failed ? "fallback" : "ready"}'));
    assert.ok(scene.includes("onFallback"));
    assert.ok(css.includes("@media (prefers-reduced-motion: reduce)"));
    assert.ok(css.includes("min-height"));
  });

  it("keeps the complete DOM index and the governed reading overlay", () => {
    const page = read(gardenPagePath);
    assert.ok(page.includes("Suspense"));
    assert.ok(page.includes("StoryTheatre"));
    assert.ok(page.includes("KidsQuizGarden"));
    assert.ok(page.includes("ColoringStudio"));
    assert.ok(page.includes('const SEEN_KEY = "kids-seen-adaptations-v1"'));
    assert.ok(page.includes("kids-garden-index"));
    assert.ok(page.includes("no_prophetic_depiction"));
    assert.ok(page.includes("محلي على هذا الجهاز"));
  });
});
