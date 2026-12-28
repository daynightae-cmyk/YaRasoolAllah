/**
 * Responsive layout contracts from the 2026-12-26 phone/tablet sweep.
 *
 * The sweep (27 routes at 390×844, 1024×768 and 768×1024) found four real
 * overflow breaks and two cut texts. These assertions keep the fixes in place:
 * every grid track that carries long Arabic rows must be allowed to shrink
 * below its min-content, selects must be bounded by their panel, honesty
 * notes are never line-clamped, the whole Fatiha is shown, and the Seerah
 * explore rail only fetches art for cards inside the rail's visible window.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

test("prophetic-day lets its grid shrink on phones", () => {
  const css = read("client/src/visual-golden/pages/PropheticDayPage.module.css");
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\);\s*grid-template-rows: auto 1fr auto;/);
  assert.match(css, /\.main \{\s*width: 100%;\s*min-width: 0;\s*max-width: 1200px;\s*justify-self: center;/);
  assert.match(css, /@media \(max-width: 900px\) \{\s*\.hero \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.match(css, /\.alcoveNav \{[^}]*flex-wrap: wrap;/);
});

test("basirah's research desk cannot push past the viewport", () => {
  const css = read("client/src/visual-golden/components/basirah/basirah.module.css");
  assert.match(css, /\.surface,\s*\.rail \{\s*position: relative;\s*min-width: 0;/);
  assert.match(css, /\.lanes \{\s*display: grid;\s*grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(css, /\.resultList \{\s*display: grid;\s*grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(css, /\.desk \{\s*grid-template-columns: minmax\(0, 1fr\);/);
});

test("the audio reading filter select is bounded by its panel", () => {
  const css = read("client/src/visual-golden/pages/AudioPage.module.css");
  assert.match(css, /\.readingFilter select \{[^}]*width: 100%;\s*max-width: 100%;\s*min-width: 0;/);
});

test("honesty notes and the whole Fatiha are never cut mid-sentence", () => {
  const duas = read("client/src/visual-golden/components/prayer/QuranDuas.module.css");
  const scopeRule = duas.slice(duas.indexOf(".adhkarShell .scope"), duas.indexOf(".adhkarShell .scope") + 240);
  assert.doesNotMatch(scopeRule, /-webkit-line-clamp/);
  const prayer = read("client/src/visual-golden/pages/mihrab-prayer.module.css");
  const fatihaRule = prayer.slice(prayer.indexOf(".fatiha {"), prayer.indexOf(".fatiha {") + 200);
  assert.doesNotMatch(fatihaRule, /max-height/);
  assert.doesNotMatch(fatihaRule, /overflow:\s*hidden/);
});

test("seerah explore rail fetches art only for cards inside the visible window", () => {
  const page = read("client/src/visual-golden/pages/SeerahPage.tsx");
  assert.match(page, /function RailImage\(/);
  assert.match(page, /new IntersectionObserver\(/);
  assert.match(page, /src=\{wanted \? src : undefined\}/);
  const rail = page.slice(page.indexOf('data-visual="seerah-explore-rail"'), page.indexOf("DIALOGS"));
  assert.match(rail, /<RailImage src=\{card\.image\}/);
  assert.doesNotMatch(rail, /<img\s+src=\{card\.image\}/);
});

test("hifz stage reserves the session-card column so no lantern hides behind it", () => {
  const css = read("client/src/visual-golden/pages/mihrab-hifz.module.css");
  // The session card overlays the inline-start side of the stage from 1181 px up.
  assert.match(css, /@media \(min-width: 1181px\) \{\s*\.stage \{\s*padding-inline-start: calc\(min\(350px, 32%\)/);
  // On phones the card must follow the stage (it used to be pushed after the week strip).
  const tablet = css.slice(css.indexOf("@media (max-width: 1180px)"), css.indexOf("@media (max-width: 1180px)") + 420);
  assert.doesNotMatch(tablet, /order:\s*2/);
  assert.match(tablet, /\.sessionCard \{\s*position: static;\s*width: 100%;/);
});

test("the companion ignores hidden docks instead of parking on the header", () => {
  const companion = read("client/src/visual-golden/components/assistant/AneesCompanion.tsx");
  // A media-query-hidden dock reports a zero rect at the top of the page.
  assert.match(companion, /if \(rect\.width <= 0 \|\| rect\.height <= 0\) continue;/);
});

test("quran selects use the themed chrome instead of the white OS widget", () => {
  const css = read("client/src/visual-golden/pages/QuranPage.module.css");
  assert.match(css, /\.page select \{[^}]*appearance: none;/s);
  assert.match(css, /\.page select \{[^}]*color-scheme: dark;/s);
  assert.match(css, /\.page select option \{\s*background-color: #04120f;/);
});
