import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import {
  KIDS_ART_DIRECTIONS,
  KIDS_READING_LEVELS,
  KIDS_STORY_CONTENT_LIST,
  countStoryWords,
  storyMinutesLabel,
  storyReadingStats,
} from "../shared/kids-stories/index";
import { childrenAdaptationRegistry } from "../shared/knowledge-registry";

const repo = process.cwd();
const manifestPath = path.join(repo, "client/public/visual-golden/art/stories/manifest.json");

describe("children's story content is complete, measured and honest", () => {
  test("every registered adaptation has exactly one authored story", () => {
    const registered = childrenAdaptationRegistry.map((item) => item.adaptationId).sort();
    const authored = KIDS_STORY_CONTENT_LIST.map((story) => story.adaptationId).sort();
    assert.deepEqual(authored, registered);
    assert.equal(new Set(authored).size, authored.length, "duplicate story content is a bug");
  });

  test("every story is a real narrative, not a summary with a moral paragraph", () => {
    for (const story of KIDS_STORY_CONTENT_LIST) {
      assert.ok(story.scenes.length >= 3, `${story.adaptationId} needs at least 3 scenes`);
      assert.ok(story.scenes.length <= 8, `${story.adaptationId} has too many scenes`);
      for (const [index, scene] of story.scenes.entries()) {
        assert.ok(scene.headingAr.trim().length >= 3, `${story.adaptationId} scene ${index} heading`);
        assert.ok(
          countStoryWords(scene.bodyAr) >= 15,
          `${story.adaptationId} scene ${index} is too thin`,
        );
      }
      assert.equal(story.activities.length, 3, `${story.adaptationId} must offer 3 activities`);
      assert.deepEqual(
        story.activities.map((activity) => activity.kind),
        ["notice", "think", "make"],
        `${story.adaptationId} activity kinds`,
      );
      assert.ok(story.hookAr.trim().length >= 15, `${story.adaptationId} hook`);
      assert.ok(story.provenanceNoteAr.trim().length >= 20, `${story.adaptationId} provenance`);
      assert.ok(story.readingLevelRationaleAr.trim().length >= 15, `${story.adaptationId} rationale`);
    }
  });

  test("every story has a unique title and a printable card copy", () => {
    const titles = new Set<string>();
    for (const adaptation of childrenAdaptationRegistry) {
      assert.ok(adaptation.titleAr.trim().length >= 4, `${adaptation.adaptationId} title`);
      assert.ok(!titles.has(adaptation.titleAr), `duplicate title ${adaptation.titleAr}`);
      titles.add(adaptation.titleAr);
    }
    assert.equal(titles.size, KIDS_STORY_CONTENT_LIST.length);
  });

  test("displayed reading level and minutes are derived from the real text", () => {
    for (const story of KIDS_STORY_CONTENT_LIST) {
      const stats = storyReadingStats(story);
      const spec = KIDS_READING_LEVELS[story.readingLevel];
      assert.ok(
        stats.words >= spec.minWords,
        `${story.adaptationId}: ${stats.words} words is below ${story.readingLevel} minimum ${spec.minWords}`,
      );
      assert.ok(
        stats.words <= spec.maxWords,
        `${story.adaptationId}: ${stats.words} words exceeds ${story.readingLevel} maximum ${spec.maxWords}`,
      );
      assert.ok(
        stats.averageSentenceWords <= spec.maxAverageSentenceWords,
        `${story.adaptationId}: average sentence ${stats.averageSentenceWords} is too long`,
      );
      assert.equal(stats.estimatedMinutes, Math.max(1, Math.ceil(stats.words / spec.wordsPerMinute)));
      assert.match(storyMinutesLabel(stats.estimatedMinutes), /تقريبًا/);
    }
  });

  test("each story owns a unique original plate and a controlled art direction", () => {
    const artIds = new Set<string>();
    const files = new Set<string>();
    const directions = new Set<string>();
    for (const story of KIDS_STORY_CONTENT_LIST) {
      const { artId, file, altAr, sceneAr, direction } = story.illustration;
      assert.ok(!artIds.has(artId), `duplicate artId ${artId}`);
      assert.ok(!files.has(file), `duplicate illustration file ${file}`);
      artIds.add(artId);
      files.add(file);
      directions.add(direction);
      assert.ok(file.startsWith("/visual-golden/art/stories/"), `${artId} must be a per-story plate`);
      assert.ok(file.endsWith(".jpg"), `${artId} must be a jpg plate`);
      assert.ok(altAr.trim().length >= 20, `${artId} alt is too thin`);
      assert.doesNotMatch(altAr, /(وجه|رجل|امرأة|طفل|نبي|صحابي|شخص)/, `${artId} alt names a person`);
      assert.ok(sceneAr.trim().length >= 10, `${artId} scene brief`);
      assert.ok(direction in KIDS_ART_DIRECTIONS, `${artId} direction`);
    }
    assert.deepEqual([...directions].sort(), ["night-gouache", "paper-diorama", "story-clay"]);
  });

  test("seerah retellings name a real source basis, and nothing claims verification", () => {
    for (const story of KIDS_STORY_CONTENT_LIST) {
      if (story.narrativeKind !== "seerah_retelling") continue;
      assert.match(
        story.provenanceNoteAr,
        /(ابن هشام|البخاري|مسلم|الطبقات|الواقدي)/,
        `${story.adaptationId} must name its source basis`,
      );
    }
    for (const story of KIDS_STORY_CONTENT_LIST) {
      const text = [story.hookAr, story.provenanceNoteAr, ...story.scenes.map((scene) => scene.bodyAr)].join(" ");
      assert.doesNotMatch(text, /(متحقق|معتمد علميًا|شهادة سلامة)/, `${story.adaptationId} claim`);
      assert.doesNotMatch(text, /(حدثنا|قال رسول الله|روى البخاري عن)/, `${story.adaptationId} chain`);
    }
  });

  test("the art manifest records a hash for every plate and no duplicate image", () => {
    assert.ok(fs.existsSync(manifestPath), "stories manifest is required");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      generatedWith?: string;
      generatedOn?: string;
      provenance?: {
        generator?: string;
        license?: string;
        depictionPolicy?: string;
        review?: string;
        statusMeaning?: string;
      };
      plates: Array<{
        artId: string;
        adaptationId: string;
        file: string;
        sha256: string;
        bytes: number;
        status: string;
        direction: string;
        depiction: string;
      }>;
    };
    assert.equal(manifest.plates.length, KIDS_STORY_CONTENT_LIST.length);
    assert.equal(manifest.generatedWith, "NVIDIA FLUX 3 (black-forest-labs/flux-3-image-klein) via ai.api.nvidia.com");
    assert.match(manifest.generatedOn ?? "", /^2026-\d{2}-\d{2}$/);
    assert.equal(manifest.provenance?.generator, "NVIDIA FLUX 3 (black-forest-labs/flux-3-image-klein)");
    assert.match(manifest.provenance?.license ?? "", /Original AI-generated artwork/);
    assert.match(manifest.provenance?.depictionPolicy ?? "", /No people, no prophets, no companions/);
    assert.match(manifest.provenance?.review ?? "", /regenerated/);
    assert.match(manifest.provenance?.statusMeaning ?? "", /not scholarly or religious certification/);
    const hashes = new Set<string>();
    const files = new Set<string>();
    for (const story of KIDS_STORY_CONTENT_LIST) {
      const plate = manifest.plates.find((item) => item.artId === story.illustration.artId);
      assert.ok(plate, `missing plate ${story.illustration.artId}`);
      assert.equal(plate.adaptationId, story.adaptationId);
      assert.equal(plate.file, story.illustration.file);
      assert.equal(plate.direction, story.illustration.direction);
      assert.equal(plate.status, "verified_visual");
      assert.equal(plate.depiction, "no_people");
      assert.match(plate.sha256, /^[a-f0-9]{64}$/);
      assert.ok(plate.bytes > 40000, `${plate.artId} looks truncated`);
      assert.ok(!hashes.has(plate.sha256), `duplicate image hash for ${plate.artId}`);
      assert.ok(!files.has(plate.file), `duplicate image file for ${plate.artId}`);
      hashes.add(plate.sha256);
      files.add(plate.file);
      const onDisk = path.join(repo, "client/public", story.illustration.file.replace(/^\//, ""));
      assert.ok(fs.existsSync(onDisk), `${plate.artId} file is missing`);
      assert.equal(fs.statSync(onDisk).size, plate.bytes);
    }
  });
});
