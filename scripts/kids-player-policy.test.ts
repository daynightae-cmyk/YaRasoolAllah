import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { KIDS_VIDEO_CATALOG } from "../client/src/visual-golden/services/kids-media/catalog";

const room = readFileSync("client/src/visual-golden/components/kids-tv/KidsTVRoom.tsx", "utf8");
const player = readFileSync("client/src/visual-golden/components/kids-tv/providers/YouTubePlayer.tsx", "utf8");
const css = readFileSync("client/src/visual-golden/components/kids-tv/KidsTVRoom.module.css", "utf8");
const catalog = readFileSync("client/src/visual-golden/services/kids-media/catalog.ts", "utf8");

test("kids tv does not auto-advance after a video ends", () => {
  assert.doesNotMatch(room, /if \(next === "ended"\)[\s\S]{0,180}changeBy\(1/);
  assert.match(room, /لن ننتقل تلقائيًا/);
  assert.match(room, /لا يوجد تشغيل تلقائي/);
});

test("active YouTube viewport is not covered by theatre chrome", () => {
  assert.match(room, /playerViewportActive/);
  assert.match(room, /showCurtains = !playerViewportActive/);
  assert.match(room, /showPoster = !playerViewportActive/);
  assert.match(css, /data-player-active="true"\]::after/);
  assert.match(player, /controls:\s*1/);
  assert.doesNotMatch(player, /controls:\s*0/);
});

test("public kids catalog combines approved assets with verified source-attributed embeds", () => {
  assert.match(catalog, /KIDS_YOUTUBE_CHANNEL_VIDEOS/);
  assert.match(catalog, /KIDS_VIDEO_CATALOG/);
  assert.doesNotMatch(catalog, /CURATED_SEED_VIDEOS|providerVideoId:\s*["']/);
  for (const video of KIDS_VIDEO_CATALOG) {
    assert.ok(video.publisherName.trim(), `${video.id} needs a channel name`);
    assert.match(video.sourceUrl, /^https:\/\/www\.youtube\.com\/watch\?v=/);
    assert.equal(video.embeddable, true);
  }
});
