import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { KIDS_VIDEO_CATALOG } from "../client/src/visual-golden/services/kids-media/catalog";
import { KIDS_ARABIC_CURATED_VIDEOS } from "../client/src/visual-golden/services/kids-media/curated-arabic";
import {
  KIDS_RELIGIOUS_SAFETY_BLOCKED,
  KIDS_RELIGIOUS_SAFETY_BLOCKED_IDS,
  KIDS_RELIGIOUS_SAFETY_BLOCKED_PUBLISHERS,
  KIDS_RELIGIOUS_SAFETY_BLOCKED_TOPICS,
  isKidsReligiouslyBlocked,
  isKidsVideoReligiouslyBlocked,
} from "../client/src/visual-golden/services/kids-media/religious-safety";
import { DISCOVERED_KIDS_VIDEOS } from "../client/src/visual-golden/data/kids-youtube-discovered.generated";
import { DISCOVERED_MEDIA_CATALOG } from "../client/src/visual-golden/data/media-discovery.generated";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const arabicShelf = KIDS_VIDEO_CATALOG.filter((video) =>
  (video.language ?? "").toLowerCase().startsWith("ar"),
);

describe("the children's theatre never depicts a prophet", () => {
  it("removes every animated prophet story from the runtime catalogue", () => {
    for (const blockedId of KIDS_RELIGIOUS_SAFETY_BLOCKED_IDS) {
      assert.equal(
        KIDS_VIDEO_CATALOG.some((video) => video.providerVideoId === blockedId),
        false,
        `${blockedId} must not reach any surface of the theatre`,
      );
      assert.equal(isKidsReligiouslyBlocked(blockedId), true);
    }
  });

  it("ships no prophet-story cartoon on the Arabic shelf at all", () => {
    const prophetStories = arabicShelf.filter((video) => video.topic === "prophets");
    assert.deepEqual(
      prophetStories.map((video) => `${video.id} ${video.titleAr}`),
      [],
      "the Arabic shelf must not carry a depiction-bearing prophet story",
    );
  });

  it("blocks the whole prophet topic and every IQRA video", () => {
    for (const video of KIDS_VIDEO_CATALOG) {
      assert.notEqual(video.topic, "prophets", `${video.id} exposes the prophets topic`);
      assert.equal(
        KIDS_RELIGIOUS_SAFETY_BLOCKED_PUBLISHERS.some((publisher) =>
          video.publisherName.trim().toUpperCase().startsWith(publisher.toUpperCase()),
        ),
        false,
        `${video.id} comes from a blocked publisher`,
      );
      assert.equal(
        isKidsVideoReligiouslyBlocked(video),
        false,
        `${video.id} must pass the shared safety gate`,
      );
    }
    assert.ok(KIDS_RELIGIOUS_SAFETY_BLOCKED_TOPICS.has("prophets"));
  });

  it("keeps the curated Arabic shelf free of prophet topics", () => {
    for (const video of KIDS_ARABIC_CURATED_VIDEOS) {
      assert.notEqual(video.topic, "prophets", `${video.id} must not be curated as a prophet story`);
    }
  });

  it("blocks every animated dramatization of the Prophet's birth and life", () => {
    for (const providerVideoId of ["g0MbAeDpbIY", "nkDXOiMvOlE"]) {
      assert.equal(
        isKidsReligiouslyBlocked(providerVideoId),
        true,
        `${providerVideoId} dramatizes the Prophet's life and must stay off the theatre`,
      );
      assert.equal(
        KIDS_VIDEO_CATALOG.some((video) => video.providerVideoId === providerVideoId),
        false,
      );
    }
    const arabicSeerah = KIDS_VIDEO_CATALOG.filter(
      (video) => video.topic === "seerah" && (video.language ?? "").startsWith("ar"),
    );
    assert.deepEqual(
      arabicSeerah.map((video) => video.providerVideoId),
      ["uJZfzr5pBig"],
      "only the pre-birth Year of the Elephant episode may represent the seerah row",
    );
  });

  it("documents every exclusion with a publisher and a reason", () => {
    assert.ok(KIDS_RELIGIOUS_SAFETY_BLOCKED.length >= 30);
    for (const entry of KIDS_RELIGIOUS_SAFETY_BLOCKED) {
      assert.ok(entry.publisherName.trim(), `${entry.providerVideoId} needs a publisher`);
      assert.ok(entry.reason.trim().length > 10, `${entry.providerVideoId} needs a real reason`);
    }
  });

  it("preserves the source records instead of deleting them", () => {
    // The gate only filters the runtime derivation. The discovery ledgers keep
    // every blocked video, so the decision is auditable and reversible.
    const channelIds = new Set(DISCOVERED_KIDS_VIDEOS.map((video) => video.providerVideoId));
    const discoveryIds = new Set(
      DISCOVERED_MEDIA_CATALOG.map((record) => record.video_id).filter(Boolean),
    );
    for (const entry of KIDS_RELIGIOUS_SAFETY_BLOCKED) {
      assert.ok(
        channelIds.has(entry.providerVideoId) || discoveryIds.has(entry.providerVideoId),
        `${entry.providerVideoId} vanished from the source ledgers`,
      );
    }
  });

  it("keeps the safety gate wired into the single catalogue derivation", () => {
    const derive = read("client/src/visual-golden/services/kids-media/catalog-derive.ts");
    assert.match(derive, /isKidsVideoReligiouslyBlocked\(video\)/);
    // The gate must run before dedup, so a blocked id cannot sneak in through
    // another source that happens to share the same provider id.
    const gateIndex = derive.indexOf("isKidsVideoReligiouslyBlocked");
    const dedupIndex = derive.indexOf("seenProvider.has");
    assert.ok(gateIndex > 0 && gateIndex < dedupIndex, "safety gate must precede dedup");
  });
});
