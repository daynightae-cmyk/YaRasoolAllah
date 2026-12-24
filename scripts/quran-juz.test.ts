/**
 * B07 «فلك الختمة» — Juz boundary + planning helpers contract tests.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { QURAN_JUZ, JUZ_COUNT, juzOfVerse, remainingJuz, dailyPagesFor } from "../shared/quran-juz.js";
import { QURAN_CHAPTERS } from "../shared/quranChapters.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const corpusText = readFileSync(join(repoRoot, "data-sources/tanzil/quran-uthmani-min-1.1.txt"), "utf8");
const verseKeys = new Set(corpusText.split(/\r?\n/).filter(Boolean).map((line) => {
  const [surah, ayah] = line.split("|");
  return `${surah}:${ayah}`;
}));

test("there are exactly 30 juz with strictly increasing boundaries", () => {
  assert.equal(JUZ_COUNT, 30);
  let previous = { surah: 0, ayah: 0 };
  for (let i = 0; i < QURAN_JUZ.length; i += 1) {
    const juz = QURAN_JUZ[i];
    assert.equal(juz.number, i + 1, "juz numbers are 1..30 in order");
    const after = juz.surah > previous.surah || (juz.surah === previous.surah && juz.ayah > previous.ayah);
    assert.ok(after, `juz ${juz.number} boundary must come after the previous one`);
    previous = { surah: juz.surah, ayah: juz.ayah };
  }
});

test("every juz boundary is a real verse in the governed corpus", () => {
  for (const juz of QURAN_JUZ) {
    assert.ok(verseKeys.has(`${juz.surah}:${juz.ayah}`), `juz ${juz.number} starts at a missing verse ${juz.surah}:${juz.ayah}`);
    const chapter = QURAN_CHAPTERS.find((item) => item.number === juz.surah);
    assert.ok(chapter, `juz ${juz.number} surah must exist`);
    assert.ok(juz.ayah <= chapter.ayahCount, `juz ${juz.number} ayah within surah`);
  }
});

test("juzOfVerse maps verses to the right part", () => {
  assert.equal(juzOfVerse(1, 1), 1);
  assert.equal(juzOfVerse(2, 141), 1);
  assert.equal(juzOfVerse(2, 142), 2);
  assert.equal(juzOfVerse(2, 252), 2);
  assert.equal(juzOfVerse(2, 253), 3);
  assert.equal(juzOfVerse(114, 1), 30);
});

test("remainingJuz returns the complement in order", () => {
  assert.deepEqual(remainingJuz([]).length, 30);
  assert.deepEqual(remainingJuz([1, 2, 3]).slice(0, 1), [4]);
  assert.deepEqual(remainingJuz(QURAN_JUZ.map((juz) => juz.number)), []);
});

test("dailyPagesFor spreads the 604 Madani pages across the plan days", () => {
  assert.equal(dailyPagesFor(30), Math.ceil(604 / 30));
  assert.equal(dailyPagesFor(1), 604);
  assert.equal(dailyPagesFor(0), 604);
  assert.equal(dailyPagesFor(Number.NaN), 604);
});