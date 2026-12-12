import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { KIDS_VIDEO_CATALOG, KIDS_YOUTUBE_CHANNEL_VIDEOS } from "../client/src/visual-golden/services/kids-media/catalog";
import { kidsVideoLanguage } from "../client/src/visual-golden/services/kids-media/attribution";
import { INSTITUTION_WINGS } from "../client/src/visual-golden/lib/institution/workspace";
import {
  childrenAdaptationRegistry,
  childrenAttributionRejections,
  mediaAssetRegistry,
} from "../shared/knowledge-registry";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const CLAIMED_CHANNELS = [
  "قناة نور الأطفال",
  "قناة بسمة للأطفال",
  "قناة سيرة الأطفال",
];

const rejectedIds = childrenAttributionRejections.flatMap(
  (rejection) => rejection.affectedAdaptationIds,
);
const rejectedIdSet = new Set(rejectedIds);

function sourceFiles(root: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(root)) {
    const absolute = join(root, entry);
    if (statSync(absolute).isDirectory()) {
      files.push(...sourceFiles(absolute));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      files.push(absolute);
    }
  }
  return files;
}

describe("Kids channel attribution is verifiable or absent", () => {
  it("does not keep the fabricated channel fields on any record", () => {
    for (const record of childrenAdaptationRegistry) {
      assert.equal(
        Object.hasOwn(record, "channelCare"),
        false,
        `${record.adaptationId} still carries channelCare`,
      );
      assert.equal(
        Object.hasOwn(record, "channelNote"),
        false,
        `${record.adaptationId} still carries channelNote`,
      );
    }
  });

  it("labels every formerly attributed film as platform-original", () => {
    assert.equal(rejectedIds.length, 29);
    assert.equal(rejectedIdSet.size, 29, "a rejected id appears twice");

    for (const id of rejectedIdSet) {
      const record = childrenAdaptationRegistry.find(
        (adaptation) => adaptation.adaptationId === id,
      );
      assert.ok(record, `${id} is in the rejection ledger but not in the catalogue`);
      assert.equal(
        record?.productionLabel,
        "platform_original",
        `${id} must not claim an external producer`,
      );
      assert.ok(
        record?.productionNote?.trim(),
        `${id} needs a visible provenance note`,
      );
      assert.match(
        record?.productionNote ?? "",
        /لا رعاية ولا نسبة لقناة خارجية/,
        `${id} must state that no external channel is credited`,
      );
    }
  });

  it("gives every Seerah film card the same platform provenance", () => {
    const seerahFilms = childrenAdaptationRegistry.filter((record) =>
      record.adaptationId.startsWith("adaptation-seerah-"),
    );
    assert.equal(seerahFilms.length, 30);
    for (const record of seerahFilms) {
      assert.equal(
        record.productionLabel,
        "platform_original",
        `${record.adaptationId} would render no provenance badge`,
      );
      assert.match(
        record.productionNote ?? "",
        /لا رعاية ولا نسبة لقناة خارجية/,
        `${record.adaptationId} needs the shared provenance note`,
      );
    }
  });

  it("keeps all three rejected claims in the audit ledger", () => {
    assert.equal(childrenAttributionRejections.length, 3);
    assert.deepEqual(
      childrenAttributionRejections.map((rejection) => rejection.claimedChannel),
      CLAIMED_CHANNELS,
    );
    assert.deepEqual(
      childrenAttributionRejections.map(
        (rejection) => rejection.affectedAdaptationIds.length,
      ),
      [11, 7, 11],
    );

    for (const rejection of childrenAttributionRejections) {
      assert.equal(rejection.rejectedAt, "2026-12-01");
      assert.ok(rejection.reason.trim(), "a rejected claim needs a written reason");
      assert.doesNotMatch(
        rejection.reason,
        /https?:\/\//,
        "a rejection must not smuggle in an unverified channel URL",
      );
      assert.equal(
        new Set(rejection.affectedAdaptationIds).size,
        rejection.affectedAdaptationIds.length,
        `${rejection.claimedChannel} repeats an affected id`,
      );
    }
  });

  it("keeps the rejected channel names out of the live interface", () => {
    const files = sourceFiles(join(repoRoot, "client", "src"));
    const offenders: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const channel of CLAIMED_CHANNELS) {
        if (text.includes(channel)) offenders.push(`${file}: ${channel}`);
      }
      if (text.includes("channelCare") || text.includes("channelNote")) {
        offenders.push(`${file}: channel field`);
      }
    }
    assert.deepEqual(offenders, [], "fabricated channel attribution leaked into client code");
  });

  it("renders the badge only from the verified production label", () => {
    const kidsPage = read("client/src/visual-golden/pages/KidsPage.tsx");
    assert.match(kidsPage, /story\.productionLabel === "platform_original"/);
    assert.match(kidsPage, /story\.productionNote/);
    assert.doesNotMatch(kidsPage, /channelCare|channelNote/);
    assert.doesNotMatch(kidsPage, /مراجعة تحريرية وعلمية معلّقة/);
    assert.doesNotMatch(kidsPage, /KidsReviewQueue/);
    assert.match(kidsPage, /showReviewGates=\{false\}/);
  });

  it("gives every catalogue video a real, visible channel name", () => {
    // The public TV exposes the full provider-verified kids catalogue; every
    // single card and the now-playing bar must carry the real channel name.
    for (const video of KIDS_VIDEO_CATALOG) {
      assert.ok(video.publisherName.trim(), `${video.id} needs a visible channel name`);
      assert.equal(video.embeddable, true, `${video.id} must be playable`);
      assert.match(video.sourceUrl, /^https:\/\/www\.youtube\.com\/watch\?v=/);
    }
  });

  it("keeps a mislabelled English nasheed out of the Arabic-first pool", () => {
    // The discovery ledger tagged this One4kids nasheed as Arabic; its public
    // title and channel are English, so the catalogue must place it on the
    // optional English shelf. The generated data must carry the correction.
    const song = KIDS_VIDEO_CATALOG.find(
      (video) => video.providerVideoId === "Jv6tcUDR2oU",
    );
    assert.ok(song, "the English nasheed should still be available");
    assert.equal(kidsVideoLanguage(song), "en");
    assert.equal(
      KIDS_VIDEO_CATALOG.some(
        (video) =>
          video.providerVideoId === "Jv6tcUDR2oU" && kidsVideoLanguage(video) === "ar",
      ),
      false,
      "an English nasheed must not appear in the Arabic pool",
    );
  });

  it("keeps the hand-recovered channel videos on their exact source pages", () => {
    assert.equal(KIDS_YOUTUBE_CHANNEL_VIDEOS.length, 5);
    for (const video of KIDS_YOUTUBE_CHANNEL_VIDEOS) {
      assert.equal(video.embeddable, true, `${video.id} must be playable`);
      assert.equal(video.sourceKind, "youtube", `${video.id} must be marked as an external embed`);
      assert.ok(video.publisherName.trim(), `${video.id} needs a visible channel name`);
      assert.match(
        video.publisherUrl ?? "",
        /^https:\/\/www\.youtube\.com\/@[A-Za-z0-9_-]+$/,
        `${video.id} needs the verified channel page`,
      );
      assert.equal(
        video.sourceUrl,
        `https://www.youtube.com/watch?v=${video.providerVideoId}`,
        `${video.id} must link the exact source video`,
      );
    }
    assert.equal(mediaAssetRegistry.length, 0, "an external embed is not a platform media asset");
  });

  it("keeps the affected wings in review, not operational", () => {
    for (const wing of ["seerah", "hadith", "kids", "audio", "media"] as const) {
      assert.equal(
        INSTITUTION_WINGS[wing].state,
        "review",
        `${wing} still claims operational status`,
      );
    }
  });
});
