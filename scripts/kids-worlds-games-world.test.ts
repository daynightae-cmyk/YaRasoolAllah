/**
 * Kids Worlds K6 — Games («سوق القافلة») contracts.
 *
 * - R2: the letter words are verbatim from `UTHMANI_VERSES`, the riddle
 *   questions come from `buildKidsQuiz` over the governed chapter registry,
 *   and the date-count target is a chapter's real ayah count.
 * - R1: motifs and code are market objects/geometry only.
 * - Calm: no timers, wrong answers never punish (7.5).
 * - Surprise: the secret stall unlocks only from the real ledger.
 * - Palette: only the games theme colors or shared kids tokens (7.2).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { QURAN_CHAPTERS } from "../shared/quranChapters.ts";
import { UTHMANI_VERSES } from "../client/src/data/quranCorpus.ts";
import {
  COUNT_SURAHS,
  MEMORY_MOTIFS,
  SECRET_UNLOCK_COUNT,
  STALLS,
  arabicDigits,
  baseText,
  countTarget,
  getStall,
  letterRounds,
  memoryDeck,
  stallRef,
} from "../client/src/visual-golden/kids-worlds/games/games-kids.data.ts";
import { learnLinesFor } from "../client/src/visual-golden/kids-worlds/core/learn-lines.ts";
import { buildKidsQuiz } from "../client/src/visual-golden/services/kids-quiz.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

/** Games theme colors (worlds.config) + the shared kids token palette. */
const ALLOWED_HEX = new Set([
  "#FFE9C7",
  "#FFD08A",
  "#4A2B10",
  "#F08A3C",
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

describe("K6 market stalls are real little games (R2)", () => {
  it("has four named stalls with unique ids", () => {
    assert.equal(STALLS.length, 4);
    assert.equal(new Set(STALLS.map((stall) => stall.id)).size, 4);
    assert.equal(new Set(STALLS.map((stall) => stall.nameAr)).size, 4);
    assert.equal(SECRET_UNLOCK_COUNT, 4);
    assert.equal(stallRef("memory"), "stall:memory");
    assert.equal(getStall("nope"), null);
  });

  it("memory deck holds each motif exactly twice, deterministically", () => {
    const deck = memoryDeck();
    assert.equal(deck.length, MEMORY_MOTIFS.length * 2);
    for (const motif of MEMORY_MOTIFS) {
      assert.equal(deck.filter((id) => id === motif.id).length, 2);
    }
    assert.deepEqual(memoryDeck(), deck, "deck must be deterministic");
  });

  it("letter rounds are verbatim words of 112:1 with their real first letters", () => {
    const verse = UTHMANI_VERSES["112:1"];
    assert.ok(verse);
    const words = verse.split(/\s+/).filter(Boolean);
    const rounds = letterRounds();
    assert.equal(rounds.length, words.length);
    rounds.forEach((round, index) => {
      assert.equal(round.word, words[index], "word must be the verbatim corpus word");
      assert.equal(round.first, baseText(round.word)[0]);
      assert.ok(round.options.includes(round.first), "the correct letter must be in the bank");
      assert.ok(round.options.length >= 3);
    });
    assert.equal(baseText("اللَّهُ"), "الله");
  });

  it("date-count target is a real small chapter's ayah count", () => {
    for (let done = 0; done < COUNT_SURAHS.length; done += 1) {
      const target = countTarget(done);
      assert.equal(target.surah, COUNT_SURAHS[done]);
      const chapter = QURAN_CHAPTERS.find((item) => item.number === target.surah);
      assert.ok(chapter);
      assert.equal(target.ayahCount, chapter.ayahCount);
      assert.equal(target.surahNameAr, chapter.arabicName);
      assert.ok(target.ayahCount <= 7, "a child must be able to count the seeds");
    }
    assert.deepEqual(countTarget(COUNT_SURAHS.length), countTarget(0), "selection wraps by ledger count");
  });

  it("riddle questions come from the governed chapter metadata", () => {
    const quiz = buildKidsQuiz(QURAN_CHAPTERS, 6);
    assert.ok(quiz && quiz.questions.length > 0);
    for (const question of quiz.questions) {
      for (const option of question.options) {
        const value = option.replace(" آية", "").replace("سورة ", "");
        const known =
          QURAN_CHAPTERS.some((chapter) => chapter.arabicName === value) ||
          QURAN_CHAPTERS.some((chapter) => String(chapter.ayahCount) === value);
        assert.ok(known, `option is not governed data: ${option}`);
      }
      assert.match(question.referenceAr, /بيانات المصحف المعتمدة/);
    }
  });

  it("renders numbers in Arabic-Indic digits", () => {
    assert.equal(arabicDigits(0), "٠");
    assert.equal(arabicDigits(1234), "١٢٣٤");
  });
});

describe("K6 calm rules and honest rewards (7.5)", () => {
  it("carries no timers or pressure in the stall card", () => {
    const card = read("client/src/visual-golden/kids-worlds/games/StallCard.tsx");
    assert.doesNotMatch(card, /setInterval/);
    assert.doesNotMatch(card, /countdown|timeLeft|deadline/i);
  });

  it("awards every stall win through the published game.won reward", () => {
    const page = read("client/src/visual-golden/pages/GamesKidsPage.tsx");
    assert.match(page, /award\("games",\s*"game\.won",\s*stallRef\(stallId\)\)/);
    assert.match(page, /progress\.uniq\["game\.won"\]/);
  });

  it("logs the secret stall discovery once through map.completed", () => {
    const page = read("client/src/visual-golden/pages/GamesKidsPage.tsx");
    assert.match(page, /logEvent\(progressStore, "games", "map\.completed", SECRET_STALL_REF\)/);
    assert.match(page, /const secretUnlocked = completed\.length >= SECRET_UNLOCK_COUNT/);
  });
});

describe("K6 Exit Promise learn lines are content-derived", () => {
  it("resolves stall wins and the secret discovery from real refs", () => {
    const lines = learnLinesFor(
      "games",
      [
        { t: Date.now(), world: "games", kind: "game.won", ref: "stall:memory" },
        { t: Date.now(), world: "games", kind: "map.completed", ref: "secret-stall" },
      ],
      4,
    );
    assert.equal(lines.length, 2);
    assert.ok(lines.some((line) => line.includes("ذاكرة السوق")));
    assert.ok(lines.some((line) => line.includes("الكشك السري")));
  });

  it("invents nothing for unknown refs", () => {
    const lines = learnLinesFor(
      "games",
      [{ t: Date.now(), world: "games", kind: "game.won", ref: "stall:nobody" }],
      2,
    );
    assert.equal(lines.length, 0);
  });
});

describe("K6 palette, reverence and composition discipline", () => {
  it("uses only the market palette and shared tokens via variables", () => {
    const files = [
      "client/src/visual-golden/kids-worlds/games/CaravanGate.tsx",
      "client/src/visual-golden/kids-worlds/games/MarketStalls.tsx",
      "client/src/visual-golden/kids-worlds/games/StallCard.tsx",
      "client/src/visual-golden/kids-worlds/games/Motifs.tsx",
      "client/src/visual-golden/kids-worlds/games/games.module.css",
      "client/src/visual-golden/pages/GamesKidsPage.tsx",
    ];
    for (const file of files) {
      const source = read(file);
      for (const match of source.matchAll(/#[0-9a-fA-F]{3,8}/g)) {
        assert.ok(ALLOWED_HEX.has(match[0].toUpperCase()), `${file}: off-palette color ${match[0]}`);
      }
    }
  });

  it("draws no human figure (R1)", () => {
    for (const file of ["Motifs.tsx", "CaravanGate.tsx", "MarketStalls.tsx", "StallCard.tsx"]) {
      const source = read(`client/src/visual-golden/kids-worlds/games/${file}`);
      assert.doesNotMatch(source, /prophet[-_]?(figure|silhouette|avatar|face|body)/i);
      assert.doesNotMatch(source, /human-figure|drawPerson|renderHuman|person-silhouette/i);
    }
  });

  it("composes inside the shared WorldShell", () => {
    const page = read("client/src/visual-golden/pages/GamesKidsPage.tsx");
    assert.match(page, /<WorldShell id="games"/);
    assert.doesNotMatch(page, /components\/games-kids\/LettersBridgeGame/);
  });

  it("keeps the page honest about numbers (no literal counters)", () => {
    const page = read("client/src/visual-golden/pages/GamesKidsPage.tsx");
    assert.doesNotMatch(page, />\s*\d{2,}\s*</, "literal counter in page JSX");
  });

  it("keeps the old letter games on disk untouched (D-AUTO-13)", () => {
    for (const file of ["LettersBridgeGame.tsx", "LetterMarketGame.tsx", "WordBuilderGame.tsx"]) {
      assert.ok(read(`client/src/visual-golden/components/games-kids/${file}`).length > 0);
    }
  });
});
