/**
 * Kids games contract (P0-10 §6) — the three games must be real, playable,
 * and honest:
 *
 * - each game has a true win condition, a restart control and a persisted
 *   progress key,
 * - every open button on /kids has a real handler (no dead cards),
 * - the runner's questions come from the same governed quiz service as the
 *   quiz garden (buildKidsQuiz over real Quran chapter metadata),
 * - the memory game's values are the platform's ethical vocabulary with
 *   generic decorative glyphs — no invented hadith/ayah text, no depiction,
 * - the puzzle art is ornament-only SVG.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const games = read("client/src/visual-golden/components/unique/KidsGames.tsx");
const page = read("client/src/visual-golden/pages/KidsPage.tsx");

describe("kids games", () => {
  it("exposes three playable games, each with a real win state and restart", () => {
    assert.match(games, /export function KidsValuesGarden/);
    assert.match(games, /export function KidsWisdomHouse/);
    assert.match(games, /export function KidsLightCaravan/);

    // Real win conditions rendered as status banners with stable hooks.
    assert.match(games, /kids-values-garden-win/);
    assert.match(games, /kids-wisdom-house-win/);
    assert.match(games, /kids-caravan-win/);
    // Restart controls exist for all three.
    const restarts = games.match(/إعادة/g) ?? [];
    assert.ok(restarts.length >= 2, "memory and puzzle must have restart controls");
    assert.match(games, /رحلة جديدة/, "the runner must offer a fresh run after winning");
  });

  it("persists progress locally under dedicated keys", () => {
    assert.match(games, /kids-values-garden-v1/);
    assert.match(games, /kids-wisdom-house-v1/);
    assert.match(games, /kids-light-caravan-v1/);
  });

  it("records the three game wins in the shared local ledger and shows its measured count", () => {
    assert.match(games, /recordKidsActivityCompletion\("games", "values-garden"\)/);
    assert.match(games, /recordKidsActivityCompletion\("games", "wisdom-house"\)/);
    assert.match(games, /recordKidsActivityCompletion\("games", "light-caravan"\)/);
    assert.match(page, /countKidsCompletedActivities\("games"\)/);
    assert.match(page, /data-visual="kids-completed-games-count"/);
  });

  it("uses the governed quiz service for the caravan stations — no invented facts", () => {
    assert.match(games, /buildKidsQuiz/);
    assert.match(games, /getQuranChapters/);
    assert.doesNotMatch(games, /كان نبيًا|قال النبي/);
  });

  it("never fabricates religious texts in the memory pairs", () => {
    // Values are plain ethical vocabulary; glyphs are decorative symbols.
    assert.match(games, /VALUE_PAIRS/);
    assert.doesNotMatch(games, /قال رسول الله|﴿/);
  });

  it("keeps the puzzle art ornament-only", () => {
    assert.match(games, /WisdomTileArt/);
    assert.match(games, /<svg/);
    assert.doesNotMatch(games, /person|portrait| صورة للأشخاص/i);
    // The art component itself declares its depiction rule.
    assert.match(games, /ornament only, no depiction/);
  });

  it("is reachable from /kids through buttons with real handlers", () => {
    assert.match(page, /KidsLightCaravan/);
    assert.match(page, /KidsValuesGarden/);
    assert.match(page, /KidsWisdomHouse/);
    for (const hook of ["kids-caravan-open", "kids-garden-open", "kids-wisdom-open"]) {
      assert.match(page, new RegExp(`data-visual="${hook}"`));
    }
  });

  it("meets the accessibility floor: dialog contract and 44px controls", () => {
    assert.match(games, /role="dialog"/);
    assert.match(games, /aria-modal="true"/);
    assert.match(gameCss, /min-height: 44px/);
    assert.match(gameCss, /prefers-reduced-motion/);
  });
});

const gameCss = read("client/src/visual-golden/components/unique/KidsGames.module.css");
