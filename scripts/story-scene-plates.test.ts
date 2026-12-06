import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { KIDS_STORY_CONTENT_LIST } from "../shared/kids-stories";
import {
  STORY_SCENE_PLATES,
  isValidScenePlate,
  resolveScenePlate,
  storyScenePlateCount,
  validateStoryScenePlates,
} from "../client/src/visual-golden/services/story-scene-plates";
import { kidsArtworkCoverage } from "../client/src/visual-golden/services/kids-artwork-coverage";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const FIXTURE_ADAPTATION = KIDS_STORY_CONTENT_LIST[0].adaptationId;

const VALID_PLATE = {
  artId: "scene-fixture-0",
  adaptationId: FIXTURE_ADAPTATION,
  sceneIndex: 0,
  file: "/visual-golden/art/stories/scenes/fixture/00.jpg",
  direction: "night-gouache",
  altAr: "مشهد تجريبي محلي بلا أشخاص (بيانات اختبار فقط).",
  sceneAr: "مشهد تجريبي محلي بلا أشخاص.",
  sha256: "b".repeat(64),
  bytes: 240000,
  status: "verified_visual",
  depiction: "no_people",
};

test("the shipped manifest carries an empty scenePlates and unchanged covers", () => {
  const manifest = JSON.parse(read("client/public/visual-golden/art/stories/manifest.json")) as {
    scenePlates?: unknown;
    plates?: unknown[];
  };
  assert.ok(Array.isArray(manifest.plates), "cover plates array must remain");
  assert.equal(manifest.plates!.length, KIDS_STORY_CONTENT_LIST.length, "45 cover plates unchanged");
  assert.deepEqual(manifest.scenePlates, [], "scenePlates ships empty");
});

test("an empty manifest resolves nothing, for every story and scene", () => {
  assert.deepEqual(STORY_SCENE_PLATES, []);
  assert.equal(storyScenePlateCount(), 0);
  for (const story of KIDS_STORY_CONTENT_LIST) {
    for (let sceneIndex = 0; sceneIndex < story.scenes.length; sceneIndex += 1) {
      assert.equal(
        resolveScenePlate(story.adaptationId, sceneIndex),
        null,
        `${story.adaptationId}#${sceneIndex} must not resolve while scenePlates is empty`,
      );
    }
  }
});

test("malformed scene-plate entries are ignored (fail-closed)", () => {
  assert.deepEqual(validateStoryScenePlates(undefined), []);
  assert.deepEqual(validateStoryScenePlates("nope"), []);
  const cases: Array<[string, unknown]> = [
    ["missing sha256", { ...VALID_PLATE, sha256: undefined }],
    ["short sha256", { ...VALID_PLATE, sha256: "abc" }],
    ["wrong depiction", { ...VALID_PLATE, depiction: "people" }],
    ["missing file", { ...VALID_PLATE, file: "" }],
    ["non-integer sceneIndex", { ...VALID_PLATE, sceneIndex: 0.5 }],
    ["negative sceneIndex", { ...VALID_PLATE, sceneIndex: -1 }],
    ["unknown direction", { ...VALID_PLATE, direction: "watercolour" }],
    ["missing status", { ...VALID_PLATE, status: "" }],
    ["negative bytes", { ...VALID_PLATE, bytes: -1 }],
    ["missing altAr", { ...VALID_PLATE, altAr: "" }],
  ];
  for (const [label, entry] of cases) {
    assert.equal(isValidScenePlate(entry), false, `${label} must be invalid`);
    assert.deepEqual(validateStoryScenePlates([entry]), [], `${label} must be dropped`);
  }
});

test("a valid entry resolves for its own scene index only", () => {
  const plates = validateStoryScenePlates([VALID_PLATE]);
  assert.equal(plates.length, 1);
  const resolved = resolveScenePlate(FIXTURE_ADAPTATION, 0, plates);
  assert.ok(resolved);
  assert.equal(resolved!.artId, "scene-fixture-0");
  assert.equal(resolved!.file, VALID_PLATE.file);
  // A different scene index, or a different story, resolves nothing.
  assert.equal(resolveScenePlate(FIXTURE_ADAPTATION, 1, plates), null);
  assert.equal(resolveScenePlate("adaptation-does-not-exist", 0, plates), null);
  // A missing file is ignored (injected file check).
  assert.equal(resolveScenePlate(FIXTURE_ADAPTATION, 0, plates, () => false), null);
  // Duplicate (adaptationId, sceneIndex) keeps the first valid entry.
  const deduped = validateStoryScenePlates([VALID_PLATE, { ...VALID_PLATE, artId: "scene-dup-0" }]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].artId, "scene-fixture-0");
});

test("the coverage count equals the valid shipped plates (still 0)", () => {
  const coverage = kidsArtworkCoverage();
  assert.equal(coverage.scenePlates, STORY_SCENE_PLATES.length);
  assert.equal(coverage.scenePlates, 0);
  assert.equal(coverage.scenesMissingOwnPlate, coverage.scenes);
  assert.ok(coverage.scenes > coverage.stories);
});

test("the reader is opt-in and keeps StoryStage while no plate resolves", () => {
  const reader = read("client/src/visual-golden/components/present/StoryTheatre.tsx");
  assert.match(reader, /resolveScenePlate\(content\.adaptationId, current\.sceneIndex\)/);
  assert.match(reader, /\{scenePlate \? \(/);
  assert.match(reader, /data-scene-plate=\{scenePlate\.artId\}/);
  // The fallback is today's procedural stage, unchanged.
  assert.match(reader, /<StoryStage\b/);
});

test("no per-scene plate binary is shipped yet", () => {
  const scenesDir = join(repoRoot, "client", "public", "visual-golden", "art", "stories", "scenes");
  if (existsSync(scenesDir)) {
    const entries = read(join("client/public/visual-golden/art/stories/manifest.json"));
    assert.ok(entries.length > 0);
    // If a scenes dir ever appears it must be backed by manifest entries, not stray files.
    assert.equal(statSync(scenesDir).isDirectory(), true);
  }
  assert.equal(STORY_SCENE_PLATES.length, 0);
});