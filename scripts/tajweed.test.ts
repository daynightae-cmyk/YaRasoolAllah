/**
 * B05 «معمل التجويد» — rule-layer contract tests.
 *
 * The tajweed engine is a deterministic reader of the verbatim Uthmani-min
 * corpus text. It must never rewrite the text (segments are indices over the
 * original string), and the marks must be provable from the orthography:
 * ghunnah on shadda, noon-sākinah / tanween before يرملون (idghām), the
 * fifteen ikhfāʾ letters, ب (iqlāb), qalqalah letters without a vowel, and
 * the Uthmani superscript alef (madd).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  analyzeTajweed,
  splitTajweedRuns,
  tajweedSummary,
  TAJWEED_RULES,
  TAJWEED_RULE_BY_ID,
} from "../shared/tajweed.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const corpusText = readFileSync(join(repoRoot, "data-sources/tanzil/quran-uthmani-min-1.1.txt"), "utf8");

function verse(surah: number, ayah: number): string {
  const line = corpusText.split(/\r?\n/).find((row) => row.startsWith(`${surah}|${ayah}|`));
  assert.ok(line, `missing corpus verse ${surah}:${ayah}`);
  return line.split("|").slice(2).join("|");
}

test("segments are indices over the untouched original text", () => {
  const text = verse(108, 1);
  const segments = analyzeTajweed(text);
  for (const segment of segments) {
    assert.ok(segment.start >= 0 && segment.end <= text.length);
    assert.ok(segment.end > segment.start);
    // Slicing the ORIGINAL string yields the marked piece — text never changes.
    assert.ok(text.slice(segment.start, segment.end).length > 0);
  }
  const runs = splitTajweedRuns(text, segments);
  assert.equal(runs.map((run) => run.text).join(""), text, "runs must reassemble the exact verse");
});

test("ghunnah is marked on shadda noon/meem (إِنّا)", () => {
  const text = verse(108, 1);
  const segments = analyzeTajweed(text);
  const ghunnah = segments.filter((segment) => segment.rule === "ghunnah");
  assert.ok(ghunnah.length >= 1, "expected a ghunnah in إِنّا");
  assert.ok(ghunnah.some((segment) => text.slice(segment.start, segment.end).includes("ن")));
});

test("ikhfa is marked for noon sākinah before ذ (مَن ذَا)", () => {
  const text = verse(2, 255);
  const segments = analyzeTajweed(text);
  const ikhfa = segments.filter((segment) => segment.rule === "ikhfa");
  assert.ok(ikhfa.length >= 1, "expected ikhfāʾ before ذ in 2:255");
  // The segment starts at the sākinah noon itself (the noon of «مَن ذَا»).
  assert.ok(ikhfa.some((segment) => text.slice(segment.start, segment.end).includes("ن")));
});

test("iqlab is marked for noon sākinah before ب (مِن بَعدِ)", () => {
  const text = verse(2, 27);
  const segments = analyzeTajweed(text);
  const iqlab = segments.filter((segment) => segment.rule === "iqlab");
  assert.ok(iqlab.length >= 1, "expected iqlāb before ب in 2:27");
  assert.ok(iqlab.some((segment) => text.slice(segment.start, segment.end).includes("ن")));
});

test("idgham is marked for noon sākinah before يرملون", () => {
  // 112:4 — «وَلَم يَكُن لَهُ» : noon sākinah before ل → idghām.
  const text = verse(112, 4);
  const segments = analyzeTajweed(text);
  const idgham = segments.filter((segment) => segment.rule === "idgham");
  assert.ok(idgham.length >= 1, "expected idghām in 112:4 (يَكُن لَهُ)");
});

test("qalqalah is marked on a sākin قطب جد letter (يولَد)", () => {
  const text = verse(112, 3);
  const segments = analyzeTajweed(text);
  const qalqalah = segments.filter((segment) => segment.rule === "qalqalah");
  assert.ok(qalqalah.length >= 1, "expected qalqalah on the final د of 112:3");
  assert.ok(qalqalah.some((segment) => text.slice(segment.start, segment.end).includes("د")));
});

test("madd is marked on the Uthmani superscript alef (الرَّحمٰنِ)", () => {
  const text = verse(1, 1);
  const segments = analyzeTajweed(text);
  const madd = segments.filter((segment) => segment.rule === "madd");
  assert.ok(madd.length >= 1, "expected madd on the superscript alef");
  assert.ok(madd.some((segment) => text.slice(segment.start, segment.end).includes("\u0670")));
});

test("segments never overlap and stay sorted", () => {
  for (const [surah, ayah] of [[2, 255], [3, 173], [112, 1], [108, 1], [2, 27]] as const) {
    const text = verse(surah, ayah);
    const segments = analyzeTajweed(text);
    let cursor = 0;
    for (const segment of segments) {
      assert.ok(segment.start >= cursor, `overlap at ${surah}:${ayah}`);
      cursor = segment.end;
    }
  }
});

test("the summary counts every rule id and the registry is complete", () => {
  const text = verse(2, 255);
  const summary = tajweedSummary(analyzeTajweed(text));
  for (const rule of TAJWEED_RULES) {
    assert.equal(typeof summary[rule.id], "number");
    assert.equal(TAJWEED_RULE_BY_ID[rule.id].nameAr, rule.nameAr);
    assert.ok(rule.shortAr.length > 10, "each rule carries its short definition");
  }
  assert.ok(summary.ikhfa + summary.ghunnah + summary.qalqalah + summary.madd + summary.idgham + summary.iqlab > 0);
});

test("the analysis is deterministic and empty-safe", () => {
  assert.deepEqual(analyzeTajweed(""), []);
  assert.deepEqual(analyzeTajweed("   "), []);
  const text = verse(2, 255);
  assert.deepEqual(analyzeTajweed(text), analyzeTajweed(text));
});