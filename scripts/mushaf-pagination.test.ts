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

test("a mushaf page is fitted to the leaf, never hidden behind a scrollbar", () => {
  // The reader once measured 220px tall with 198px of text inside a 76px
  // window: verses were cut off and the page became an inner scroll area.
  // A printed page does not scroll - the text shrinks to fit the leaf.
  const versesRule = bookCss.match(/\.verses\s*\{([\s\S]*?)\}/);
  assert.ok(versesRule, "the verse block must be styled");
  assert.match(versesRule[1], /overflow:\s*hidden/);
  assert.doesNotMatch(versesRule[1], /overflow:\s*auto/);
  assert.match(bookSource, /function useLeafFit/);
  assert.match(bookSource, /box\.clientHeight/);
  assert.match(bookSource, /data-mushaf-fit/);
  // The height is summed from the rows, not read from `scrollHeight`: that box
  // is the padded scroll area, so an overfull page and an exact fit look alike.
  assert.doesNotMatch(bookSource, /box\.scrollHeight/);
  // The fit is searched, not derived from a single ratio: the curve has wrap
  // cliffs, so only a page that was *measured* as fitting may be accepted.
  assert.match(bookSource, /const inBand = /);
  assert.match(bookSource, /data-mushaf-probe/);
  // And it never bisects the fallback face: the web font must be in first.
  assert.match(bookSource, /document\.fonts\.status !== "loaded"/);
  // The fit variables have exactly one writer; rendering them from the style
  // prop as well is what made every probe measure the previous scale.
  assert.doesNotMatch(bookSource, /"--mushaf-density-fit":/);
});

test("a phone shows one whole leaf instead of two clipped halves", () => {
  assert.match(bookSource, /const SINGLE_LEAF_QUERY = "\(max-width: 640px\)"/);
  assert.match(bookSource, /const perSpread = singleLeaf \? 1 : 2/);
  assert.match(bookCss, /\.baseSpread\.singleLeaf\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  // The spread pages and the position index both follow perSpread.
  assert.match(bookSource, /const currentRight = pageAt\(spreadIndex, 0\)/);
  assert.doesNotMatch(bookSource, /pages\[spreadIndex \* 2\]/);
});

test("the phone font rule keeps the fitted scale instead of overriding it", () => {
  // The mobile rule once set font-size from the reader's scale alone, which
  // silently discarded the measured fit and clipped every zoomed page.
  const mobile = bookCss.match(/@media \(max-width: 600px\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(mobile, "the phone typography block must exist");
  assert.match(mobile[1], /--mushaf-density-fit/);
});

test("bigger print means fewer verses per page, not smaller text", () => {
  assert.match(bookSource, /const density = Math\.max\(/);
  assert.match(bookSource, /\(fontScale \/ 1\) \* \(lineHeight \/ 2\.35\)/);
  assert.match(bookSource, /budget: Math\.round\(base\.budget \/ density\)/);
});

test("the sheet unfolds once per surah and the active ayah breathes, motion-safe", () => {
  // key={chapterNumber} on the root section remounts the sheet on a surah
  // change so the unfold replays; the ayah mark is a single 900ms breath.
  assert.match(bookSource, /key=\{chapterNumber\}/);
  assert.match(bookSource, /data-surah=\{chapterNumber\}/);
  assert.match(bookCss, /@keyframes mushafUnfold/);
  assert.match(bookCss, /\.mushaf\[data-surah\]\s*\{[^}]*animation:\s*mushafUnfold 520ms/s);
  assert.match(bookCss, /@keyframes ayahMark/);
  assert.match(bookCss, /\.ayah\.ayahOn\s*\{[^}]*animation:\s*ayahMark 900ms/s);
  // Reduced motion: both are switched off explicitly.
  assert.match(bookCss, /\.mushaf\[data-reduced-motion="true"\]\s*\{\s*animation:\s*none;\s*\}/);
  assert.match(bookCss, /\.mushaf\[data-reduced-motion="true"\] \.ayah\.ayahOn\s*\{\s*animation:\s*none;\s*\}/);
});
