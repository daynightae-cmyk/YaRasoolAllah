import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  KIDS_VIDEO_CATALOG,
  KIDS_YOUTUBE_CHANNEL_VIDEOS,
} from "../client/src/visual-golden/services/kids-media/catalog";
import { DISCOVERED_KIDS_VIDEOS } from "../client/src/visual-golden/data/kids-youtube-discovered.generated";
import { childrenAdaptationRegistry, mediaAssetRegistry } from "../shared/knowledge-registry";
import { mayPublishKidsMedia } from "../shared/kids-media-governance";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const room = read("client/src/visual-golden/components/kids-tv/KidsTVRoom.tsx");
const row = read("client/src/visual-golden/components/kids-tv/KidsVideoRow.tsx");
const remote = read("client/src/visual-golden/components/kids-tv/KidsRemote.tsx");
const kidsPage = read("client/src/visual-golden/pages/KidsPage.tsx");

const playableCatalog = KIDS_VIDEO_CATALOG.filter((video) => video.embeddable);

describe("what the Kids theatre can actually play, measured", () => {
  it("offers the five verified channel videos as external embeds", () => {
    assert.equal(playableCatalog.length, 5, "the catalogue must expose the five verified videos");
    for (const video of KIDS_YOUTUBE_CHANNEL_VIDEOS) {
      assert.equal(video.sourceKind, "youtube", `${video.id} must be an external embed`);
      assert.equal(video.embeddable, true, `${video.id} must be playable`);
      assert.ok(video.publisherName.trim(), `${video.id} needs a real channel name`);
      assert.match(
        video.publisherUrl ?? "",
        /^https:\/\/www\.youtube\.com\/@[A-Za-z0-9_-]+$/,
        `${video.id} needs a verified channel URL`,
      );
      assert.match(video.sourceUrl, /^https:\/\/www\.youtube\.com\/watch\?v=/);
    }
  });

  it("keeps the governance ledger separate from external embed playback", () => {
    for (const video of DISCOVERED_KIDS_VIDEOS) {
      assert.equal(
        video.reviewStatus,
        "pending",
        `${video.id} stays pending in the internal ledger; playback is an external embed`,
      );
      assert.equal(video.publicationStatus, "not_published");
      assert.equal(video.playbackPolicy, "source_attributed_external_embed");
    }
  });

  it("does not promote an external embed into the platform media registry", () => {
    assert.equal(mediaAssetRegistry.length, 0);
  });

  it("does not let a pending platform asset publish itself", () => {
    assert.equal(
      mayPublishKidsMedia({
        sourceId: "test",
        providerVideoId: "test",
        review: "pending",
        depictionReviewed: false,
        ageVerified: false,
        rightsCleared: false,
      }),
      false,
      "a pending platform asset with no depiction, age or rights clearance must not publish",
    );
  });

  it("counts adaptations separately from cleared media", () => {
    assert.ok(
      childrenAdaptationRegistry.length > 0,
      "the platform-authored adaptations are real content, separate from video",
    );
    assert.equal(mediaAssetRegistry.length, 0, "an adaptation is not a cleared video");
  });
});

describe("the theatre transport matches the catalogue", () => {
  it("derives the transport state instead of assuming a video exists", () => {
    assert.match(room, /const nothingPlayable = playable\.length === 0/);
    assert.match(room, /nothingPlayable=\{nothingPlayable\}/);
    assert.match(room, /unavailableReason=\{transportReason\}/);
  });

  it("states the reason in the reader's own language", () => {
    assert.match(room, /const transportReason = "/);
    assert.ok(
      room.includes("لا توجد حلقات متاحة الآن"),
      "the reason must be readable, not only attached to an aria-label",
    );
  });

  it("disables every video-bound control when nothing is playable", () => {
    assert.match(remote, /const locked = nothingPlayable/);
    assert.match(remote, /const lock = \{ disabled: locked, disabledReason: unavailableReason \}/);
    const lockedCount = (remote.match(/\{\.\.\.lock\}/g) ?? []).length;
    assert.ok(
      lockedCount >= 9,
      `expected the transport controls to be locked, found ${lockedCount}`,
    );
    for (const command of [
      "power",
      "previous",
      "play-pause",
      "next",
      "fullscreen",
      "volume-up",
      "volume-down",
      "channel-up",
      "channel-down",
      "mute",
      "captions",
    ]) {
      const line = remote
        .split(/\r?\n/)
        .find((candidate) => candidate.includes(`command="${command}"`));
      assert.ok(line, `${command} must exist on the remote`);
      assert.match(
        line,
        /\.\.\.lock/,
        `${command} can only act on a video, so it must be locked when none is playable`,
      );
    }
  });

  it("keeps leaving possible, because a locked theatre must not trap the reader", () => {
    for (const command of ["back", "home"]) {
      const line = remote
        .split(/\r?\n/)
        .find((candidate) => candidate.includes(`command="${command}"`));
      assert.ok(line, `${command} must exist`);
      assert.doesNotMatch(
        line,
        /\.\.\.lock/,
        `${command} is navigation and must stay enabled even when nothing plays`,
      );
    }
  });

  it("marks the disabled control's accessible name with the reason", () => {
    assert.match(
      remote,
      /aria-label=\{disabled && disabledReason \? `\$\{label\} — \$\{disabledReason\}` : label\}/,
    );
    assert.match(remote, /disabled=\{disabled\}/);
  });
});

describe("the reader is told the truth about what exists", () => {
  it("does not use a review gate as a playback gate", () => {
    assert.doesNotMatch(room, /قيد المراجعة/);
    assert.doesNotMatch(room, /لا توجد حلقة معتمدة/);
    assert.doesNotMatch(kidsPage, /مراجعة تحريرية وعلمية معلّقة/);
    assert.doesNotMatch(kidsPage, /KidsReviewQueue/);
  });

  it("shows the publisher on every card and in the now-playing bar", () => {
    assert.match(row, /من قناة \{video\.publisherName\}/);
    assert.match(row, /aria-label=\{`تشغيل \$\{video\.titleAr\} من قناة \$\{video\.publisherName\}`\}/);
    assert.match(room, /من قناة/);
    assert.match(room, /current\.publisherUrl/);
    assert.match(room, /صفحة القناة/);
  });

  it("shows the available count from the catalogue, not a hardcoded number", () => {
    assert.match(kidsPage, /KIDS_VIDEO_CATALOG\.length/);
    const interfaceOnly = kidsPage
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^[ \t]*\/\/.*$/gm, "");
    assert.doesNotMatch(
      interfaceOnly,
      /حلقات فيديو متاحة[\s\S]{0,80}>\s*\d+\s*</,
      "the available count must be derived, not typed in",
    );
  });
});
