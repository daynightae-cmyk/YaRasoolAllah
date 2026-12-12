import assert from "node:assert/strict";
import test from "node:test";
import { DISCOVERED_KIDS_VIDEOS } from "../client/src/visual-golden/data/kids-youtube-discovered.generated";
import { APPROVED_YOUTUBE_KIDS_VIDEOS } from "../client/src/visual-golden/data/kids-youtube-approved.generated";
import { KIDS_VIDEO_CATALOG } from "../client/src/visual-golden/services/kids-media/catalog";
import { isKidsVideoReligiouslyBlocked } from "../client/src/visual-golden/services/kids-media/religious-safety";

test("recovered video links remain source-attributed and verifiable", () => {
  assert.ok(DISCOVERED_KIDS_VIDEOS.length >= 5);
  const ids = new Set(DISCOVERED_KIDS_VIDEOS.map((item) => item.id));
  assert.equal(ids.size, DISCOVERED_KIDS_VIDEOS.length);
  for (const item of DISCOVERED_KIDS_VIDEOS) {
    assert.equal(item.reviewStatus, "pending");
    assert.equal(item.publicationStatus, "not_published");
    assert.equal(item.playbackPolicy, "source_attributed_external_embed");
    assert.equal(item.verifiedVia, "youtube_oembed");
    assert.match(item.sourceUrl, /^https:\/\/www\.youtube\.com\/watch\?v=/);
    assert.match(item.publisherUrl, /^https:\/\/www\.youtube\.com\/@/);
    assert.ok(item.providerVideoId.length >= 6);
  }
});

test("external playback does not silently promote a platform media asset", () => {
  const approvedIds = new Set(APPROVED_YOUTUBE_KIDS_VIDEOS.map((item) => item.id));
  const catalogIds = new Set(KIDS_VIDEO_CATALOG.map((item) => item.id));
  for (const item of DISCOVERED_KIDS_VIDEOS) {
    assert.equal(approvedIds.has(item.id), false, `${item.id} is not an approved platform asset`);
    if (isKidsVideoReligiouslyBlocked(item)) {
      assert.equal(
        catalogIds.has(item.id),
        false,
        `${item.id} is religiously excluded and must not be visible`,
      );
      continue;
    }
    assert.equal(catalogIds.has(item.id), true, `${item.id} must be visible as an external embed`);
  }
});
