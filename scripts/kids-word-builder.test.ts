/**
 * «أكمل الكلمة» (Complete the Word) — kids game contract, World 04 حروف النور.
 *
 * The third game must be real and honest, exactly like the other two:
 * - a memorize-then-build loop with a true win state, stars, restart controls,
 *   and a persisted progress key through the shared core ledger;
 * - vocabulary only from the governed example-word set (no invented text,
 *   no religious quotation, no fabricated ayah/hadith);
 * - abstract decorative icons only — no depiction of any human figure;
 * - the accessibility floor: touch targets, keyboard play, aria-live status,
 *   and reduced-motion support.
 *
 * The page wiring is now the K6 market composition (D-AUTO-13): the old tab
 * UI is no longer mounted, and the game files stay on disk untouched.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  ARABIC_LETTERS,
  GAME_WORDS,
  WORD_LEVELS,
} from "../client/src/visual-golden/components/games-kids/letters-data";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const game = read("client/src/visual-golden/components/games-kids/WordBuilderGame.tsx");
const data = read("client/src/visual-golden/components/games-kids/letters-data.ts");
const page = read("client/src/visual-golden/pages/GamesKidsPage.tsx");

describe("أكمل الكلمة — the third letters-of-light game", () => {
  it("uses only the governed example-word vocabulary", () => {
    const governed = new Set(ARABIC_LETTERS.map((letter) => letter.exampleWordAr));
    assert.ok(GAME_WORDS.length >= 15, "the word pool must be substantial");
    for (const entry of GAME_WORDS) {
      assert.ok(
        governed.has(entry.word),
        `"${entry.word}" must come from the governed example-word set`,
      );
      assert.ok([1, 2, 3].includes(entry.level), `${entry.word} needs a valid level`);
    }
    for (const level of WORD_LEVELS) {
      const words = GAME_WORDS.filter((entry) => entry.level === level.id);
      assert.ok(words.length >= 4, `level ${level.id} must author at least 4 words`);
    }
    // The data file itself declares the governance rule.
    assert.match(data, /exampleWordAr/);
    assert.doesNotMatch(data, /﴿|قال رسول الله|قال النبي/);
  });

  it("has a real memorize-then-build loop with a true win state", () => {
    // Phases: idle → showing (memorize) → building → wordDone → won.
    for (const phase of ["idle", "showing", "building", "wordDone", "won"]) {
      assert.match(game, new RegExp(`"${phase}"`), `phase ${phase} must exist`);
    }
    assert.match(game, /recordProgress\(ensureChildId\(\), \{/);
    assert.match(game, /letters\.words\.level/);
    assert.match(game, /kind: earnedStars === 3 \? "perfect" : "completed"/);
    // Stars are earned from mistakes/hints, never painted.
    assert.match(game, /mistakes === 0 && hintsUsed === 0/);
    // A gentle game: wrong picks never produce a loss screen.
    assert.doesNotMatch(game, /خسرت|انتهت اللعبة|game over/i);
  });

  it("keeps restart, undo, hint and level controls real", () => {
    assert.match(game, /إعادة المستوى/);
    assert.match(game, /المستوى التالي/);
    assert.match(game, /تراجع/);
    assert.match(game, /مصباح النور/);
    assert.match(game, /startLevel\(levelIndex\)/);
    assert.match(game, /startLevel\(\(levelIndex \+ 1\) % WORD_LEVELS\.length\)/);
  });

  it("declares the no-depiction rule and uses abstract icons only", () => {
    assert.match(game, /No human figure/);
    assert.doesNotMatch(game, /person|portrait|صور أشخاص|وجوه/i);
    // Every icon key rendered comes from the governed abstract union.
    assert.match(game, /Record<ArabicLetter\["iconKey"\], LucideIcon>/);
    for (const entry of GAME_WORDS) {
      const allowed: string[] = [
        "Star", "Sun", "Moon", "Leaf", "Tree", "Ship", "BookOpen", "Heart",
        "Mountain", "Cloud", "Compass", "Shield", "Flower", "Wind", "Puzzle", "Lightbulb",
      ];
      assert.ok(allowed.includes(entry.iconKey), `${entry.word} icon ${entry.iconKey} must be abstract`);
    }
  });

  it("meets the accessibility floor: keyboard, aria-live and touch targets", () => {
    assert.match(game, /role="status" aria-live="polite"/);
    assert.match(game, /aria-label="لعبة أكمل الكلمة"/);
    assert.match(game, /addEventListener\("keydown"/);
    assert.match(game, /Backspace/);
    assert.match(game, /min-h-\[84px\]/);
    assert.match(game, /useReducedMotion\(\)/);
    assert.match(game, /aria-label=\{`البطاقة \$\{tileIndex \+ 1\}: حرف/);
  });

  it("leaves the old tab composition for the K6 market page (D-AUTO-13)", () => {
    // The market page is the V2 composition; the old tab UI is no longer wired.
    assert.doesNotMatch(page, /<WordBuilderGame/);
    assert.match(page, /<WorldShell id="games"/);
    // The old game components stay on disk untouched (preserve-first).
    for (const file of ["WordBuilderGame.tsx", "LettersBridgeGame.tsx", "LetterMarketGame.tsx"]) {
      assert.ok(
        read(`client/src/visual-golden/components/games-kids/${file}`).length > 0,
        `${file} must stay on disk`,
      );
    }
  });
});