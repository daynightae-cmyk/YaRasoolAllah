import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildMushafReadingPages, spreadForAyah } from "../client/src/visual-golden/components/quran/mushaf-pagination";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const bookSource = readFileSync(
  join(repoRoot, "client/src/visual-golden/components/quran/QuranMushafBook.tsx"),
  "utf8",
);
const bookCss = readFileSync(
  join(repoRoot, "client/src/visual-golden/components/quran/QuranMushafBook.module.css"),
  "utf8",
);

const verses = Array.from({ length: 12 }, (_, index) => ({ ayah: index + 1, arabic: `pagination fixture ${index + 1}` }));

test("page limits preserve every input record in order without rewriting text", () => {
  const pages = buildMushafReadingPages(verses, 10000, 4);
  assert.deepEqual(pages.map((page) => page.verses.length), [4, 4, 4]);
  assert.deepEqual(pages.flatMap((page) => page.verses), verses);
  pages.flatMap((page) => page.verses).forEach((verse, index) => assert.equal(verse, verses[index]));
});

test("seven short records occupy one spread when the opening-page limit is four", () => {
  const pages = buildMushafReadingPages(verses.slice(0, 7), 360, 4);
  assert.deepEqual(pages.map((page) => [page.firstAyah, page.lastAyah]), [[1, 4], [5, 7]]);
  assert.equal(spreadForAyah(pages, 7), 0);
});

test("a long record is retained whole on an independent page", () => {
  const long = { ayah: 2, arabic: "fixture ".repeat(500) };
  const input = [verses[0], long, verses[2]];
  const pages = buildMushafReadingPages(input);
  assert.equal(pages.length, 3);
  assert.equal(pages[1].verses[0], long);
  assert.deepEqual(pages.flatMap((page) => page.verses), input);
});

test("spread selection tracks records on later pages and empty input safely", () => {
  const pages = buildMushafReadingPages(verses, 10000, 2);
  assert.equal(spreadForAyah(pages, 1), 0);
  assert.equal(spreadForAyah(pages, 5), 1);
  assert.equal(spreadForAyah(pages, 12), 2);
  assert.deepEqual(buildMushafReadingPages([]), []);
  assert.equal(spreadForAyah([], 1), 0);
});

test("the page-turn corner never swallows the click of a verse", () => {
  // The corner affordance floats above the paper. While it was a large
  // transparent square it covered the last verses of every page: a click on
  // the word turned the page instead of selecting the ayah.
  const corner = bookCss.match(/\.corner\s*\{([\s\S]*?)\}/);
  assert.ok(corner, "the corner affordance must be styled");
  const width = corner[1].match(/width:\s*([^;]+);/)?.[1] ?? "";
  const height = corner[1].match(/height:\s*([^;]+);/)?.[1] ?? "";
  // A page corner must stay a corner: it never scales with the page itself
  // (no percentage) and never grows past a small, capped hit area.
  assert.doesNotMatch(width, /%/);
  assert.doesNotMatch(height, /%/);
  const maxWidth = Number(width.match(/(\d+)px\)\s*$/)?.[1] ?? 0);
  const maxHeight = Number(height.match(/(\d+)px\)\s*$/)?.[1] ?? 0);
  assert.ok(maxWidth > 0 && maxWidth <= 160, `the corner width stays capped: ${width}`);
  assert.ok(maxHeight > 0 && maxHeight <= 160, `the corner height stays capped: ${height}`);
  // And when the reader does aim at a verse under the corner, the verse wins.
  assert.match(bookSource, /const verseAt = \(x: number, y: number\)/);
  assert.match(bookSource, /if \(verse\) \{\s*verse\.click\(\);/);
});
