/**
 * Quran mutashabihāt (similar-verse) engine — B04 أطلس المتشابهات.
 *
 * Honesty contract (mission Ch. 1 + B04 spec):
 *  - Similarity is COMPUTED from the verbatim Tanzil Uthmani corpus; nothing
 *    is generated, nothing is guessed, no religious ruling is attached to a
 *    pair.
 *  - A pair is "similar" only when it shares enough word n-grams to clear the
 *    declared threshold. The threshold and the n-gram size are part of the
 *    response so the UI can disclose them honestly.
 *  - The displayed text is the corpus text verbatim — no diacritic stripping,
 *    no reordering, no substitution. Difference highlighting is visual only.
 */

import { QURAN_CHAPTERS } from "./quranChapters.js";

export type QuranCorpus = Record<string, string>;

/* ------------------------------------------------------------------ */
/* Word normalisation for n-gram comparison (display text untouched)  */
/* ------------------------------------------------------------------ */

/**
 * Strips Quranic diacritics and tatweel for COMPARISON ONLY. The original
 * string is never returned from this function; it only produces a hash key.
 */
export function normalizeForComparison(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "") // diacritics + tatweel
    .trim();
}

export function tokenize(text: string): string[] {
  return normalizeForComparison(text)
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

/** Build the set of n-gram keys (n = N) for one verse. */
export function ngrams(text: string, n: number): Set<string> {
  const words = tokenize(text);
  const grams = new Set<string>();
  for (let i = 0; i + n <= words.length; i += 1) {
    grams.add(words.slice(i, i + n).join(" "));
  }
  return grams;
}

/** Jaccard similarity between two sets, 0..1. */
export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export interface SimilarVerseHit {
  surah: number;
  ayah: number;
  surahName: string;
  arabicName: string;
  text: string;
  /** Jaccard similarity of shared trigram sets, rounded to 4 decimals. */
  score: number;
  /** Shared trigrams (comparison keys), capped for payload size. */
  shared: string[];
}

export interface SimilarResponse {
  query: { surah: number; ayah: number };
  /** Trigram size and threshold used — disclosed so the UI is honest. */
  method: { ngram: number; threshold: number };
  hits: SimilarVerseHit[];
  /** True when the corpus has no comparable verse for this query. */
  empty: boolean;
}

export const MUTASHABIHAT_NGRAM = 3;
export const MUTASHABIHAT_THRESHOLD = 0.18;
export const MUTASHABIHAT_MAX_HITS = 12;

/**
 * Compute the most similar verses to `surah:ayah` using trigram Jaccard
 * overlap over a supplied verbatim corpus. The verse itself is excluded; every
 * other verse (inside the same surah or across the corpus) competes on its
 * measured similarity, so a repeated passage is found wherever it lives.
 */
export function findSimilarVerses(
  surah: number,
  ayah: number,
  corpus: QuranCorpus,
  options?: { ngram?: number; threshold?: number; maxHits?: number },
): SimilarResponse {
  const ngram = options?.ngram ?? MUTASHABIHAT_NGRAM;
  const threshold = options?.threshold ?? MUTASHABIHAT_THRESHOLD;
  const maxHits = options?.maxHits ?? MUTASHABIHAT_MAX_HITS;
  const method = { ngram, threshold };

  const chapter = QURAN_CHAPTERS.find((c) => c.number === surah);
  if (!chapter || ayah < 1 || ayah > chapter.ayahCount) {
    return { query: { surah, ayah }, method, hits: [], empty: true };
  }

  const source = corpus[`${surah}:${ayah}`];
  if (!source) {
    return { query: { surah, ayah }, method, hits: [], empty: true };
  }

  const sourceGrams = ngrams(source, ngram);
  if (sourceGrams.size === 0) {
    return { query: { surah, ayah }, method, hits: [], empty: true };
  }

  const hits: SimilarVerseHit[] = [];

  for (const other of QURAN_CHAPTERS) {
    for (let a = 1; a <= other.ayahCount; a += 1) {
      if (other.number === surah && a === ayah) continue; // never match the query with itself
      const text = corpus[`${other.number}:${a}`];
      if (!text) continue;
      const grams = ngrams(text, ngram);
      const score = jaccard(sourceGrams, grams);
      if (score >= threshold) {
        // Reconstruct shared grams for disclosure.
        const shared: string[] = [];
        for (const g of sourceGrams) {
          if (grams.has(g)) shared.push(g);
          if (shared.length >= 8) break;
        }
        hits.push({
          surah: other.number,
          ayah: a,
          surahName: other.name,
          arabicName: other.arabicName,
          text,
          score: Math.round(score * 10000) / 10000,
          shared,
        });
      }
    }
  }

  hits.sort((x, y) => y.score - x.score);
  const top = hits.slice(0, maxHits);

  return {
    query: { surah, ayah },
    method,
    hits: top,
    empty: top.length === 0,
  };
}

/* ------------------------------------------------------------------ */
/* Difference analysis for the side-by-side view                       */
/* ------------------------------------------------------------------ */

export interface VerseDiff {
  /** Words present in BOTH verses (comparison-normalised). */
  shared: string[];
  /** Words only in the left verse. */
  leftOnly: string[];
  /** Words only in the right verse. */
  rightOnly: string[];
}

/**
 * Word-level diff between two verse strings. Normalisation is comparison-only;
 * the caller renders the ORIGINAL corpus text and uses this only to decide
 * which words get a highlight class.
 */
/** Original (verbatim, with diacritics) words of a verse, split on whitespace. */
function originalWords(text: string): string[] {
  return text.trim().split(/\s+/).filter((w) => w.length > 0);
}

/** Comparison keys for one word: the normalised word and a conjunction-free form. */
function comparisonKeys(word: string): string[] {
  const key = normalizeForComparison(word);
  const keys = [key];
  const bare = key.replace(/^[وف]/, "");
  if (bare && bare !== key) keys.push(bare);
  return keys;
}

function sameWord(word: string, otherKeys: Set<string>): boolean {
  return comparisonKeys(word).some((key) => otherKeys.has(key));
}

function keySet(words: string[]): Set<string> {
  const set = new Set<string>();
  for (const word of words) for (const key of comparisonKeys(word)) set.add(key);
  return set;
}

/**
 * Word-level diff between two verse strings. Normalisation (diacritics and the
 * attached conjunction و/ف) is comparison-only; the returned words are the
 * ORIGINAL corpus words so the caller highlights the exact text it renders.
 */
export function diffVerses(left: string, right: string): VerseDiff {
  const leftWords = originalWords(left);
  const rightWords = originalWords(right);
  const rightKeys = keySet(rightWords);
  const leftKeys = keySet(leftWords);

  const shared: string[] = [];
  const leftOnly: string[] = [];
  const rightOnly: string[] = [];

  const seenLeft = new Set<string>();
  for (const w of leftWords) {
    const key = normalizeForComparison(w);
    if (seenLeft.has(key)) continue;
    seenLeft.add(key);
    if (sameWord(w, rightKeys)) shared.push(w);
    else leftOnly.push(w);
  }
  const seenRight = new Set<string>();
  for (const w of rightWords) {
    const key = normalizeForComparison(w);
    if (seenRight.has(key)) continue;
    seenRight.add(key);
    if (!sameWord(w, leftKeys)) rightOnly.push(w);
  }

  return { shared, leftOnly, rightOnly };
}
