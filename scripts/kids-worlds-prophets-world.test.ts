/**
 * Kids Worlds K5 — Prophets («خزانة الحكايات») contracts.
 *
 * - R2: every drawer verse is verbatim from `UTHMANI_VERSES`, every surah
 *   name is from `QURAN_CHAPTERS`, the attribution is the governed source
 *   record, and a drawer's prophet name must occur in its own verbatim verses.
 * - R1: motifs and code are places, tools, animals and geometry only.
 * - Calm: the drawer carries no timers or pressure (7.5); mistakes gently
 *   reveal the right answer.
 * - Surprise: the hidden drawer unlocks only from the real ledger.
 * - Palette: every color is one of the prophets theme colors or the shared
 *   kids token palette (7.2).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { QURAN_CHAPTERS } from "../shared/quranChapters.ts";
import { QURAN_SOURCE, UTHMANI_VERSES } from "../client/src/data/quranCorpus.ts";
import {
  PROPHETS_DRAWERS,
  PROPHETS_HIDDEN_DRAWER,
  drawerQuiz,
  getDrawer,
  getGatePhrase,
  normalizeArabic,
} from "../client/src/visual-golden/kids-worlds/prophets/prophets-kids.data.ts";
import { learnLinesFor } from "../client/src/visual-golden/kids-worlds/core/learn-lines.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

/** Prophets theme colors (worlds.config) + the shared kids token palette. */
const ALLOWED_HEX = new Set([
  "#F3E4C6",
  "#E3C99A",
  "#3B2410",
  "#9A5B1F",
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

describe("K5 prophets drawers bind to the governed corpus (R2)", () => {
  it("has a week of seven drawers and one hidden drawer", () => {
    assert.equal(PROPHETS_DRAWERS.length, 7);
    assert.equal(PROPHETS_HIDDEN_DRAWER.hidden, true);
    assert.equal(PROPHETS_HIDDEN_DRAWER.id, "hidden");
    for (let i = 0; i < PROPHETS_DRAWERS.length; i += 1) {
      assert.equal(PROPHETS_DRAWERS[i].order, i + 1);
      assert.equal(PROPHETS_DRAWERS[i].hidden, false);
      assert.equal(new Set(PROPHETS_DRAWERS.map((d) => d.id)).size, 7, "duplicate drawer id");
      assert.equal(new Set(PROPHETS_DRAWERS.map((d) => d.nameAr)).size, 7, "duplicate name");
    }
  });

  it("reads every verse and surah name verbatim from the governed sources", () => {
    for (const drawer of [...PROPHETS_DRAWERS, PROPHETS_HIDDEN_DRAWER]) {
      assert.ok(drawer.verses.length >= 1);
      assert.equal(drawer.attributionAr, QURAN_SOURCE.attributionAr);
      for (const verse of drawer.verses) {
        const chapter = QURAN_CHAPTERS.find((item) => item.number === verse.surah);
        assert.ok(chapter, `missing governed chapter ${verse.surah}`);
        assert.equal(verse.surahNameAr, chapter.arabicName);
        assert.equal(
          verse.text,
          UTHMANI_VERSES[`${verse.surah}:${verse.ayah}`],
          `verse drift at ${verse.surah}:${verse.ayah}`,
        );
      }
      const expectedSurahs = [...new Set(drawer.verses.map((verse) => verse.surahNameAr))];
      assert.deepEqual(drawer.surahNamesAr, expectedSurahs);
    }
  });

  it("proves each drawer's prophet name occurs in its own verbatim verses", () => {
    for (const drawer of PROPHETS_DRAWERS) {
      const key = normalizeArabic(drawer.nameAr);
      assert.ok(key.length >= 2, `empty key for ${drawer.id}`);
      assert.ok(
        drawer.verses.some((verse) => normalizeArabic(verse.text).includes(key)),
        `name ${drawer.nameAr} not found in its verses`,
      );
    }
    assert.equal(normalizeArabic("إِبرٰهيمَ"), normalizeArabic("إبراهيم"));
    assert.equal(normalizeArabic("مُوسَىٰ"), normalizeArabic("موسى"));
  });

  it("shows the gate phrase verbatim from UTHMANI_VERSES['12:111']", () => {
    assert.equal(getGatePhrase(), UTHMANI_VERSES["12:111"]);
  });

  it("returns null for unknown drawers and the hidden drawer has no quiz", () => {
    assert.equal(getDrawer("not-a-drawer"), null);
    assert.equal(drawerQuiz("not-a-drawer"), null);
    assert.equal(drawerQuiz("hidden"), null);
    assert.equal(getDrawer("hidden")?.hidden, true);
  });
});

describe("K5 quiet comprehension check (7.5)", () => {
  it("offers three real drawer names including the correct one, deterministically", () => {
    for (const drawer of PROPHETS_DRAWERS) {
      const quiz = drawerQuiz(drawer.id);
      assert.ok(quiz, `no quiz for ${drawer.id}`);
      assert.equal(quiz.options.length, 3);
      assert.equal(new Set(quiz.options.map((option) => option.drawerId)).size, 3);
      assert.equal(quiz.correctId, drawer.id);
      assert.ok(quiz.options.some((option) => option.drawerId === quiz.correctId));
      for (const option of quiz.options) {
        const real = PROPHETS_DRAWERS.find((item) => item.id === option.drawerId);
        assert.ok(real, `option is not a real drawer: ${option.drawerId}`);
        assert.equal(option.nameAr, real.nameAr);
      }
      assert.deepEqual(drawerQuiz(drawer.id), quiz, "quiz must be deterministic");
    }
  });

  it("the card carries no timers or pressure", () => {
    const card = read("client/src/visual-golden/kids-worlds/prophets/DrawerCard.tsx");
    assert.doesNotMatch(card, /setInterval/);
    assert.doesNotMatch(card, /countdown|timeLeft|deadline/i);
  });

  it("awards completion through the published story.finished reward", () => {
    const card = read("client/src/visual-golden/kids-worlds/prophets/DrawerCard.tsx");
    assert.match(card, /award\("prophets",\s*"story\.finished",\s*`drawer:\$\{drawerId\}`\)/);
  });
});

describe("K5 hidden drawer is a real ledger fact", () => {
  it("unlocks only when every week drawer is complete in the ledger", () => {
    const page = read("client/src/visual-golden/pages/ProphetsKidsPage.tsx");
    assert.match(
      page,
      /const hiddenUnlocked = completedIds\.length === PROPHETS_DRAWERS\.length/,
    );
    assert.match(page, /progress\.uniq\["story\.finished"\]/);
    assert.match(page, /logEvent\(progressStore, "prophets", "map\.completed", "hidden-drawer"\)/);
  });

  it("locks the hidden drawer button until unlocked", () => {
    const cabinet = read("client/src/visual-golden/kids-worlds/prophets/DrawerCabinet.tsx");
    assert.match(cabinet, /disabled=\{!hiddenUnlocked\}/);
    assert.match(cabinet, /data-kids-prophets-drawer="hidden"/);
  });
});

describe("K5 Exit Promise learn lines are content-derived", () => {
  it("resolves an opened drawer and a finished story from real refs", () => {
    const nuh = getDrawer("nuh");
    assert.ok(nuh);
    const lines = learnLinesFor(
      "prophets",
      [
        { t: Date.now(), world: "prophets", kind: "drawer.opened", ref: "nuh" },
        { t: Date.now(), world: "prophets", kind: "story.finished", ref: "drawer:nuh" },
      ],
      4,
    );
    assert.equal(lines.length, 2);
    assert.ok(lines.some((line) => line.includes(nuh.nameAr)));
    assert.ok(lines.some((line) => nuh.surahNamesAr.every((name) => line.includes(name))));
  });

  it("resolves the hidden drawer events and invents nothing for unknown refs", () => {
    const hidden = learnLinesFor(
      "prophets",
      [
        { t: Date.now(), world: "prophets", kind: "map.completed", ref: "hidden-drawer" },
        { t: Date.now(), world: "prophets", kind: "hidden.opened", ref: "hidden" },
      ],
      2,
    );
    assert.equal(hidden.length, 2);
    const unknown = learnLinesFor(
      "prophets",
      [{ t: Date.now(), world: "prophets", kind: "story.finished", ref: "drawer:nobody" }],
      2,
    );
    assert.equal(unknown.length, 0);
  });
});

describe("K5 palette, reverence and composition discipline", () => {
  it("uses only the cabinet palette and shared tokens via variables", () => {
    const files = [
      "client/src/visual-golden/kids-worlds/prophets/CabinetGate.tsx",
      "client/src/visual-golden/kids-worlds/prophets/DrawerCabinet.tsx",
      "client/src/visual-golden/kids-worlds/prophets/DrawerCard.tsx",
      "client/src/visual-golden/kids-worlds/prophets/Motifs.tsx",
      "client/src/visual-golden/kids-worlds/prophets/prophets.module.css",
      "client/src/visual-golden/pages/ProphetsKidsPage.tsx",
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

  it("draws no human figure, face or avatar (R1)", () => {
    for (const file of ["Motifs.tsx", "CabinetGate.tsx", "DrawerCabinet.tsx", "DrawerCard.tsx"]) {
      const source = read(`client/src/visual-golden/kids-worlds/prophets/${file}`);
      assert.doesNotMatch(source, /<circle[^>]*\b(cx="[^"]*" cy="[^"]*")[^>]*>\s*<\/circle>\s*<path[^>]*d="M[^"]*(figure|body)/i);
      assert.doesNotMatch(source, /prophet[-_]?(figure|silhouette|avatar|face|body)/i);
    }
  });

  it("composes inside the shared WorldShell and derives progress from the ledger", () => {
    const page = read("client/src/visual-golden/pages/ProphetsKidsPage.tsx");
    assert.match(page, /<WorldShell id="prophets"/);
    assert.match(page, /data-kids-prophets-progress="true"/);
    assert.doesNotMatch(page, /components\/prophets-kids\/ProphetsPathGame/);
  });

  it("keeps the page honest about numbers (no literal counters)", () => {
    const page = read("client/src/visual-golden/pages/ProphetsKidsPage.tsx");
    assert.doesNotMatch(page, />\s*\d{2,}\s*</, "literal counter in page JSX");
  });

  it("keeps the old path game files on disk untouched (D-AUTO-12)", () => {
    assert.match(
      read("client/src/visual-golden/components/prophets-kids/ProphetsPathGame.tsx"),
      /ProphetsPathGame/,
    );
  });
});
