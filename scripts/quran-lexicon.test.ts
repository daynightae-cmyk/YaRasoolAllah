/**
 * B06 Quranic lexicon — contract tests.
 *
 * The lexicon is generated from the pinned OpenITI edition of «المفردات في
 * غريب القرآن» (الراغب الأصفهاني). Tests pin: the payload provenance, the
 * normalisation, the lookup of common surface forms (with affixes) and the
 * honest miss behaviour.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  lexiconCandidates,
  lookupLexicon,
  normalizeArabicWord,
  type LexiconPayload,
} from "../client/src/visual-golden/services/quran-lexicon.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const payload = JSON.parse(
  readFileSync(join(repoRoot, "client/public/data/quran-lexicon.v1.json"), "utf8"),
) as LexiconPayload;

test("the lexicon carries its full provenance and a substantial entry count", () => {
  assert.equal(payload.schemaVersion, 1);
  assert.equal(payload.source.titleAr, "المفردات في غريب القرآن");
  assert.ok(payload.source.authorAr.includes("الراغب"));
  assert.match(payload.source.editionUri, /0502RaghibIsbahani\.Mufradat/);
  assert.match(payload.source.release, /OpenITI RELEASE v2025/);
  assert.match(payload.source.fileUrl, /^https:\/\/raw\.githubusercontent\.com\/OpenITI\/RELEASE\//);
  assert.equal(payload.source.rights, "CLEARED_WITH_ATTRIBUTION");
  assert.match(payload.source.inputSha256, /^[0-9a-f]{64}$/);
  assert.ok(payload.entries.length >= 1500, `expected ≥1500 entries, got ${payload.entries.length}`);
  assert.equal(payload.entries.length, payload.source.entries);
  for (const entry of payload.entries.slice(0, 50)) {
    assert.ok(entry.headword.length >= 2);
    assert.ok(entry.normalized.length >= 2);
    assert.ok(entry.text.length > 10);
    assert.ok(entry.line > 0);
  }
});

test("normalisation strips diacritics and unifies letter forms", () => {
  assert.equal(normalizeArabicWord("الْحَمْدُ"), "الحمد");
  assert.equal(normalizeArabicWord("أَحَدٌ"), "احد");
  assert.equal(normalizeArabicWord("إِلَٰهَ"), "اله");
  assert.equal(normalizeArabicWord("الرَّحْمَةِ"), "الرحمه");
});

test("candidates strip prefixes/suffixes and handle الله → إله", () => {
  const candidates = lexiconCandidates("وَالْكِتَابِ");
  assert.ok(candidates.includes("كتاب"));
  assert.ok(candidates.includes("كتب"));
  assert.ok(lexiconCandidates("الْكِتَابِ").includes("الكتاب"));
  assert.ok(lexiconCandidates("اللَّهُ").includes("اله"));
});

test("common Quranic surface forms resolve to a real lexicon entry", () => {
  const samples: Array<[string, string]> = [
    ["الْحَمْدُ", "حمد"],
    ["رَبِّ", "رب"],
    ["الْعَالَمِينَ", "علم"],
    ["الْعَصْرِ", "عصر"],
    ["الصَّلَاةِ", "صلا"],
    ["الرَّحْمَةِ", "رحم"],
    ["الصَّابِرِينَ", "صبر"],
    ["الْكِتَابِ", "كتب"],
    ["اللَّهُ", "اله"],
  ];
  for (const [word, headword] of samples) {
    const hit = lookupLexicon(payload, word);
    assert.ok(hit.entry, `expected a hit for ${word}`);
    assert.equal(hit.entry?.headword, headword, `${word} should resolve to ${headword}`);
  }
});

test("unknown words miss honestly (no invented gloss)", () => {
  const miss = lookupLexicon(payload, "زقزقزق");
  assert.equal(miss.entry, null);
  assert.equal(miss.matchedKey, null);
});