/**
 * Mutashabihāt engine — contract tests (B04).
 *
 * The engine is the honesty surface of أطلس المتشابهات: every similarity it
 * returns must be computed from the verbatim corpus, never invented, and the
 * method must always be disclosed.
 *
 * Note on fixtures: the pair fixtures below are synthetic corpus entries with
 * KNOWN overlap, used to pin the maths. Real-corpus expectations (e.g. 1:1
 * sharing the basmala opening with 2:1/3:1) live in the live-server probe
 * scripts/capture-mihrab-atlas.mjs, not here — the unit tests must not
 * silently depend on the 1.2MB generated corpus.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { QURAN_CHAPTERS } from "../shared/quranChapters.js";
import {
  diffVerses,
  findSimilarVerses,
  jaccard,
  ngrams,
  normalizeForComparison,
  tokenize,
} from "../shared/quran-mutashabihat.js";

// Synthetic corpus with known structure (not the real Tanzil text). The
// fixtures share EXACT word sequences so trigram overlap is real, not a
// prefix artefact: Arabic conjunctions (و/ف) attach to the word, so
// "وَالَّذِينَ" and "الَّذِينَ" are different tokens by design — the engine
// compares whole normalised words and discloses that.
const corpus: Record<string, string> = {
  "1:1": "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
  "2:1": "الٓمٓ",
  // Exact shared opening sequence with 2:4 → real trigram overlap.
  "2:3": "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
  "2:4": "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحِيمِ",
  "3:1": "الٓمٓ",
  "12:1": "الٓرٓ كِتَابٌ مُّبِينٌ",
  "20:1": "طه",
};

test("normalisation strips diacritics for comparison only", () => {
  const normalized = normalizeForComparison("بِسْمِ اللَّهِ");
  assert.equal(normalized.includes("\u0650"), false, "kasra removed");
  // The original string is untouched — comparison must not mutate display text.
  assert.equal("بِسْمِ اللَّهِ".includes("\u0650"), true);
});

test("ngrams builds trigram sets and jaccard measures overlap", () => {
  const a = ngrams("الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ", 3);
  const b = ngrams("الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ الرَّحِيمِ", 3);
  assert.ok(a.size > 0);
  assert.ok(b.size > a.size, "longer verse yields more trigrams");
  const score = jaccard(a, b);
  assert.ok(score > 0 && score < 1, "partial overlap is strictly between 0 and 1");
});

test("identical verses score 1.0; disjoint verses score 0", () => {
  const text = "الَّذِينَ يُؤْمِنُونَ بِالْغَيْبِ وَيُقِيمُونَ الصَّلَاةَ";
  const grams = ngrams(text, 3);
  assert.equal(jaccard(grams, grams), 1);
  const disjoint = ngrams("طه", 3);
  assert.equal(jaccard(grams, disjoint), 0);
});

test("findSimilarVerses reports the overlapping pair above threshold", () => {
  const result = findSimilarVerses(2, 3, corpus);
  assert.equal(result.query.surah, 2);
  assert.equal(result.query.ayah, 3);
  assert.equal(result.method.ngram, 3);
  assert.equal(result.method.threshold, 0.18);
  // 2:4 shares the opening phrase with 2:3.
  const overlap = result.hits.find((h) => h.surah === 2 && h.ayah === 4);
  assert.ok(overlap, "the overlapping verse must be reported");
  assert.ok(overlap.score > 0.3, "score reflects the shared phrase");
  assert.ok(
    overlap.text.includes("الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ"),
    "verbatim corpus text is returned",
  );
  assert.deepEqual(overlap.shared.length > 0, true, "shared n-grams are disclosed");
});

test("the query never matches itself, while a repeated passage is found wherever it lives", () => {
  const result = findSimilarVerses(2, 3, corpus);
  assert.equal(result.hits.some((h) => h.surah === 2 && h.ayah === 3), false, "self is excluded");
  // 1:1 and the corpus' basmala share the exact opening → similarity is allowed across surahs.
  const basmala = { ...corpus, "27:30": "إِنَّهُ مِن سُلَيْمَانَ وَإِنَّهُ بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" };
  const found = findSimilarVerses(1, 1, basmala);
  assert.ok(found.hits.some((h) => h.surah === 27 && h.ayah === 30), "cross-surah similarity is computed");
});

test("invalid queries return an honest empty response, never an error", () => {
  const bad = findSimilarVerses(999, 1, corpus);
  assert.equal(bad.empty, true);
  assert.deepEqual(bad.hits, []);
  const outOfRange = findSimilarVerses(1, 99, corpus);
  assert.equal(outOfRange.empty, true);
});

test("hits are sorted by score descending and capped", () => {
  const result = findSimilarVerses(2, 3, corpus, { maxHits: 2 });
  assert.ok(result.hits.length <= 2);
  for (let i = 1; i < result.hits.length; i += 1) {
    assert.ok(result.hits[i - 1].score >= result.hits[i].score, "sorted desc");
  }
});

test("diffVerses separates shared, left-only and right-only words", () => {
  const diff = diffVerses(
    "الَّذِينَ يُؤْمِنُونَ بِالْغَيْبِ",
    "وَالَّذِينَ يُؤْمِنُونَ بِالْغَيْبِ وَيُقِيمُونَ",
  );
  assert.ok(diff.shared.includes("يُؤْمِنُونَ"));
  assert.ok(diff.shared.includes("بِالْغَيْبِ"));
  assert.ok(diff.leftOnly.length === 0, "left has no unique words in this pair");
  assert.ok(diff.rightOnly.includes("وَيُقِيمُونَ"));
});

test("every chapter in the corpus metadata has a defined ayahCount", () => {
  assert.equal(QURAN_CHAPTERS.length, 114);
  for (const chapter of QURAN_CHAPTERS) {
    assert.ok(chapter.ayahCount >= 3, `surah ${chapter.number} has ayahCount`);
    assert.ok(chapter.arabicName.length > 0);
  }
});
