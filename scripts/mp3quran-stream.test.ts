import assert from "node:assert/strict";
import test from "node:test";
import { buildMp3QuranStreamUrl } from "../server/mp3quran-catalog";
import {
  DEFAULT_RECITER_ID,
  DEFAULT_RECITER_KEY,
  DEFAULT_RECITER_MOSHAF_ID,
  findFaresAbbadReciter,
  isAllowedProviderStream,
  pickReciter,
} from "../client/src/visual-golden/services/quran-recitation";
import { isPlaybackAbortError } from "../client/src/visual-golden/services/audio";

type Reciter = { id: number; moshafId: number; name: string };

function makeReciter(id = 1, moshafId = 1, name = "Reader"): Reciter {
  return { id, moshafId, name };
}

test("MP3Quran stream builder pins audio to provider HTTPS hosts", () => {
  assert.equal(
    buildMp3QuranStreamUrl("https://server6.mp3quran.net/akdr/", 1),
    "https://server6.mp3quran.net/akdr/001.mp3",
  );
  assert.equal(
    buildMp3QuranStreamUrl("https://server16.mp3quran.net/nufais/Rewayat-Hafs-A-n-Assem/", 114),
    "https://server16.mp3quran.net/nufais/Rewayat-Hafs-A-n-Assem/114.mp3",
  );
});

test("MP3Quran stream builder rejects non-provider and non-HTTPS origins", () => {
  assert.equal(buildMp3QuranStreamUrl("http://server6.mp3quran.net/akdr/", 1), null);
  assert.equal(buildMp3QuranStreamUrl("https://example.com/audio/", 1), null);
  assert.equal(buildMp3QuranStreamUrl("not-a-url", 1), null);
});


test("Quran reader accepts only HTTPS MP3Quran provider streams", () => {
  assert.equal(isAllowedProviderStream("https://server6.mp3quran.net/akdr/001.mp3"), true);
  assert.equal(isAllowedProviderStream("https://mp3quran.net/audio/001.mp3"), true);
  assert.equal(isAllowedProviderStream("http://server6.mp3quran.net/akdr/001.mp3"), false);
  assert.equal(isAllowedProviderStream("https://example.com/001.mp3"), false);
  assert.equal(isAllowedProviderStream("not-a-url"), false);
});

test("Playback aborts are distinguished from provider failures", () => {
  assert.equal(isPlaybackAbortError({ name: "AbortError" }), true);
  assert.equal(isPlaybackAbortError({ name: "NotAllowedError" }), false);
  assert.equal(isPlaybackAbortError(new Error("network")), false);
  assert.equal(isPlaybackAbortError(null), false);
});

test("DEFAULT_RECITER_KEY pins Sheikh Fares Abbad to MP3Quran reciter 81 / moshaf 81", () => {
  assert.equal(DEFAULT_RECITER_ID, 81);
  assert.equal(DEFAULT_RECITER_MOSHAF_ID, 81);
  assert.equal(DEFAULT_RECITER_KEY, "81:81");
});

test("findFaresAbbadReciter matches id and moshafId 81 exactly, then falls back to id 81", () => {
  const items = [
    makeReciter(1, 1, "أحد"),
    makeReciter(81, 7, "فارس قراءة أخرى"),
    makeReciter(81, 81, "فارس عباد"),
  ];
  const found = findFaresAbbadReciter(items);
  assert.equal(found?.id, 81);
  assert.equal(found?.moshafId, 81);
});

test("findFaresAbbadReciter returns null for an empty list", () => {
  assert.equal(findFaresAbbadReciter([] as Reciter[]), null);
});

test("pickReciter honors the saved key only when that exact reciter is present", () => {
  const items = [makeReciter(1, 1, "أحد"), makeReciter(81, 81, "فارس عباد")];
  assert.equal(pickReciter(items, "1:1")?.id, 1);
  assert.equal(pickReciter(items, "81:81")?.id, 81);
});

test("pickReciter prefers Fares Abbad when the saved key is unavailable", () => {
  const items = [makeReciter(5, 5, "ب"), makeReciter(81, 81, "فارس عباد")];
  assert.equal(pickReciter(items, "9:9")?.id, 81);
  assert.equal(pickReciter(items, null)?.id, 81);
  assert.equal(pickReciter(items, undefined)?.id, 81);
});

test("pickReciter falls back to the first provider row when nothing matches", () => {
  const items = [makeReciter(5, 5, "ب"), makeReciter(6, 6, "ج")];
  assert.equal(pickReciter(items, "81:81")?.id, 5);
  assert.equal(pickReciter(items, undefined)?.id, 5);
  assert.equal(pickReciter([], "81:81"), null);
});
