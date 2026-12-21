/**
 * Kids Worlds K4 — Quran («واحة الحروف») contracts.
 *
 * - R2: every gate name/count comes from `QURAN_CHAPTERS`, and every verse
 *   shown in a card and every word in the ordering challenge comes verbatim
 *   from the bundled `UTHMANI_VERSES` corpus; the attribution is the governed
 *   source record. Nothing is authored or invented.
 * - Calm: the ordering challenge carries no timers or pressure (7.5);
 *   mistakes only invite another look.
 * - Exit Promise: learn lines resolve from real ledger events, never invented.
 * - Palette: every color in the world files is one of the quran theme colors
 *   or the shared kids token palette (7.2).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { QURAN_CHAPTERS } from "../shared/quranChapters.ts";
import { QURAN_SOURCE, UTHMANI_VERSES } from "../client/src/data/quranCorpus.ts";
import {
  QURAN_GATES,
  getGatePhrase,
  getGateSurah,
  wordChallenge,
} from "../client/src/visual-golden/kids-worlds/quran/quran-kids.data.ts";
import { learnLinesFor } from "../client/src/visual-golden/kids-worlds/core/learn-lines.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

/** Quran theme colors (worlds.config) + the shared kids token palette. */
const ALLOWED_HEX = new Set([
  "#EAF6E4",
  "#CFE9C6",
  "#1D3A22",
  "#2F7D3A",
  "#F6EEDC",
  "#1B2430",
  "#C9A24B",
  "#E8D3A0",
  "#0F5B4A",
  "#0E1A33",
  "#E9D8B4",
  "#8EC5E8",
  "#5FA85A",
  "#E58A7B",
]);

describe("K4 quran gates bind to governed records (R2)", () => {
  it("has at least six gates in increasing mushaf order", () => {
    assert.ok(QURAN_GATES.length >= 6, `gates=${QURAN_GATES.length}`);
    for (let i = 1; i < QURAN_GATES.length; i += 1) {
      assert.ok(
        QURAN_GATES[i].surah > QURAN_GATES[i - 1].surah,
        `surah order not increasing at ${QURAN_GATES[i].id}`,
      );
      assert.equal(QURAN_GATES[i].order, QURAN_GATES[i - 1].order + 1);
    }
  });

  it("reads every name, ayah count and verse verbatim from the governed sources", () => {
    for (const gate of QURAN_GATES) {
      const chapter = QURAN_CHAPTERS.find((item) => item.number === gate.surah);
      assert.ok(chapter, `missing governed chapter ${gate.surah}`);
      assert.equal(gate.nameAr, chapter.arabicName);
      assert.equal(gate.ayahCount, chapter.ayahCount);
      const view = getGateSurah(gate.surah);
      assert.ok(view, `no reading view for ${gate.surah}`);
      assert.equal(view.nameAr, chapter.arabicName);
      assert.equal(view.ayahCount, chapter.ayahCount);
      assert.equal(view.revelationType, chapter.revelationType);
      assert.equal(view.attributionAr, QURAN_SOURCE.attributionAr);
      assert.equal(view.verses.length, chapter.ayahCount);
      for (const verse of view.verses) {
        assert.equal(
          verse.text,
          UTHMANI_VERSES[`${gate.surah}:${verse.ayah}`],
          `verse drift at ${gate.surah}:${verse.ayah}`,
        );
      }
    }
  });

  it("shows the gate phrase verbatim from UTHMANI_VERSES['1:1']", () => {
    const phrase = getGatePhrase();
    assert.ok(phrase);
    assert.equal(phrase, UTHMANI_VERSES["1:1"]);
  });

  it("returns null for a surah that is not an oasis gate", () => {
    assert.equal(getGateSurah(2), null);
    assert.equal(getGateSurah(999), null);
    assert.equal(getGateSurah(Number.NaN), null);
  });
});

describe("K4 word-ordering challenge (signature tap-to-order)", () => {
  it("scrambles the real opening-ayah words deterministically and never edits them", () => {
    for (const gate of QURAN_GATES) {
      const challenge = wordChallenge(gate.surah);
      assert.ok(challenge, `no challenge for ${gate.surah}`);
      const source = UTHMANI_VERSES[`${gate.surah}:${challenge.ayah}`];
      assert.ok(source);
      assert.equal(challenge.verse, source);
      assert.equal(challenge.solution.map((tile) => tile.text).join(" "), source);
      assert.ok(challenge.solution.length >= 2);
      assert.equal(challenge.bank.length, challenge.solution.length);
      assert.deepEqual(
        challenge.bank.map((tile) => tile.id).sort(),
        challenge.solution.map((tile) => tile.id).sort(),
        "bank must be a permutation of the real words",
      );
      assert.notDeepEqual(
        challenge.bank.map((tile) => tile.id),
        challenge.solution.map((tile) => tile.id),
        "bank must not start in the correct order",
      );
      // Deterministic: the same surah always yields the same challenge.
      assert.deepEqual(wordChallenge(gate.surah), challenge);
    }
  });

  it("returns null for a surah that is not a gate", () => {
    assert.equal(wordChallenge(2), null);
    assert.equal(wordChallenge(999), null);
  });

  it("the card carries no timers or pressure", () => {
    const card = read("client/src/visual-golden/kids-worlds/quran/AyahCard.tsx");
    assert.doesNotMatch(card, /setInterval/);
    assert.doesNotMatch(card, /countdown|timeLeft|deadline/i);
  });

  it("awards completion through the published ayah.memorized reward", () => {
    const card = read("client/src/visual-golden/kids-worlds/quran/AyahCard.tsx");
    assert.match(card, /award\("quran",\s*"ayah\.memorized",\s*`surah:\$\{surah\}`\)/);
  });
});

describe("K4 Exit Promise learn lines are content-derived", () => {
  it("resolves an opened gate into the governed surah name", () => {
    const chapter = QURAN_CHAPTERS.find((item) => item.number === 112);
    assert.ok(chapter);
    const lines = learnLinesFor(
      "quran",
      [{ t: Date.now(), world: "quran", kind: "surah.opened", ref: "112" }],
      2,
    );
    assert.equal(lines.length, 1);
    assert.ok(lines[0].includes(chapter.arabicName));
  });

  it("resolves a read ayah and a memorized surah from real refs", () => {
    const chapter = QURAN_CHAPTERS.find((item) => item.number === 1);
    assert.ok(chapter);
    const lines = learnLinesFor(
      "quran",
      [
        { t: Date.now(), world: "quran", kind: "ayah.read", ref: "1:1" },
        { t: Date.now(), world: "quran", kind: "ayah.memorized", ref: "surah:1" },
      ],
      4,
    );
    assert.equal(lines.length, 2);
    assert.ok(lines.some((line) => line.includes(chapter.arabicName) && line.includes("1")));
  });

  it("resolves the garden bloom and invents nothing for unknown refs", () => {
    const bloom = learnLinesFor(
      "quran",
      [{ t: Date.now(), world: "quran", kind: "map.completed", ref: "garden-bloom" }],
      2,
    );
    assert.equal(bloom.length, 1);
    const unknown = learnLinesFor(
      "quran",
      [{ t: Date.now(), world: "quran", kind: "surah.opened", ref: "2" }],
      2,
    );
    assert.equal(unknown.length, 0);
  });
});

describe("K4 palette and counter discipline", () => {
  it("uses only the oasis palette and shared tokens via variables", () => {
    const files = [
      "client/src/visual-golden/kids-worlds/quran/quran-kids.data.ts",
      "client/src/visual-golden/kids-worlds/quran/GardenGate.tsx",
      "client/src/visual-golden/kids-worlds/quran/GardenMap.tsx",
      "client/src/visual-golden/kids-worlds/quran/RareFlower.tsx",
      "client/src/visual-golden/kids-worlds/quran/AyahCard.tsx",
      "client/src/visual-golden/kids-worlds/quran/quran.module.css",
      "client/src/visual-golden/pages/QuranKidsPage.tsx",
    ];
    for (const file of files) {
      const source = read(file);
      for (const match of source.matchAll(/#[0-9a-fA-F]{3,8}/g)) {
        assert.ok(
          ALLOWED_HEX.has(match[0].toUpperCase()),
          `${file}: off-palette color ${match[0]}`,
        );
      }
    }
  });

  it("composes inside the shared WorldShell and derives progress from the ledger", () => {
    const page = read("client/src/visual-golden/pages/QuranKidsPage.tsx");
    assert.match(page, /<WorldShell id="quran"/);
    assert.match(page, /progress\.uniq\["ayah\.memorized"\]/);
    assert.match(page, /data-kids-quran-progress="true"/);
    assert.doesNotMatch(page, /components\/quran-kids\/QuranBridgeGame/);
  });

  it("keeps the page honest about numbers (no literal counters)", () => {
    const page = read("client/src/visual-golden/pages/QuranKidsPage.tsx");
    assert.doesNotMatch(page, />\s*\d{2,}\s*</, "literal counter in page JSX");
  });

  it("keeps the old bridge component files on disk untouched (D-AUTO-11)", () => {
    assert.match(
      read("client/src/visual-golden/components/quran-kids/QuranBridgeGame.tsx"),
      /QuranBridgeGame/,
    );
  });
});
