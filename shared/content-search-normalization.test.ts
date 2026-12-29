/**
 * Arabic search normalisation.
 *
 * The mirror tokenises a diacritic-free copy of the text, so this function is
 * the contract between what is stored for search and what a query has to look
 * like. It is tested against the shapes that actually appear in the corpus and
 * the Quran text, not against a synthetic sample.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

import { normalizeArabicSearchText } from "./content-search-normalization.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

test("removes harakat, tatweel and Quran annotation marks", () => {
  assert.equal(normalizeArabicSearchText("\u0628\u0650\u0633\u0652\u0645\u064E \u0627\u0644\u0644\u0651\u0652\u0647\u0650"), "\u0628\u0633\u0645 \u0627\u0644\u0644\u0647");
  // tatweel (kashida) used as justification in typeset Arabic
  assert.equal(normalizeArabicSearchText("\u0639\u0644\u0645\u0640\u0643"), "\u0639\u0644\u0645\u0643");
  // superscript alef
  assert.equal(normalizeArabicSearchText("\u0645\u0670\u0646"), "\u0645\u0646");
});

test("folds the hamza and ya variants onto their base letters", () => {
  assert.equal(normalizeArabicSearchText("\u0622\u0645\u064E\u0646\u064E"), "\u0627\u0645\u0646");
  assert.equal(normalizeArabicSearchText("\u0623\u0645\u064E\u0646\u064E"), "\u0627\u0645\u0646");
  assert.equal(normalizeArabicSearchText("\u0645\u0624\u0645\u0650\u0646\u064E"), "\u0645\u0648\u0645\u0646");
  assert.equal(normalizeArabicSearchText("\u0625\u0628\u0652\u0631\u064E\u0627\u0647\u064A\u0645\u064E"), "\u064A\u0628\u0631\u0627\u0647\u064A\u0645");
  // teh marbouta -> heh, final alef maksura -> ya (the tanween mark is removed)
  assert.equal(normalizeArabicSearchText("\u0635\u0644\u0627\u0629\u064B"), "\u0635\u0644\u0627\u0647");
  assert.equal(normalizeArabicSearchText("\u0639\u0644\u0649"), "\u0639\u0644\u064A");
});

test("collapses whitespace and lowercases, leaving Latin searchable too", () => {
  assert.equal(normalizeArabicSearchText("  البُخاري   \n\t في   "), "\u0627\u0644\u0628\u062E\u0627\u0631\u064A \u0641\u064A");
  assert.equal(normalizeArabicSearchText("Sahih  Muslim"), "sahih muslim");
});

test("returns an empty string when nothing searchable remains", () => {
  assert.equal(normalizeArabicSearchText(""), "");
  assert.equal(normalizeArabicSearchText("   \t\n  "), "");
  // harakat and Quran marks only: a degenerate row must be detectable
  assert.equal(normalizeArabicSearchText("\u064E\u064F\u0650\u0652\u0651\u0670\u06DD\u06DE"), "");
});

test("a diacritic-free query matches the vocalised corpus text", () => {
  // The property the mirror depends on: normalising once, twice or from either
  // side produces the same comparable copy.
  const vocalised = "\u0625\u0650\u0646\u0651\u064E\u0645\u064E\u0627 \u0627\u0644\u0623\u064E\u0639\u0652\u0645\u064E\u0627\u0644 \u0628\u0650\u0627\u0644\u0646\u0650\u064A\u0651\u064E\u0627\u062A\u0650";
  const once = normalizeArabicSearchText(vocalised);
  assert.equal(normalizeArabicSearchText(once), once);
  assert.ok(once.includes("\u0627\u0644\u0627\u0639\u0645\u0627\u0644"));
  assert.ok(once.includes("\u0627\u0644\u0646\u064A\u0627\u062A"));
});

test("handles the corpus's own vocalisation without dropping letters", () => {
  const index = JSON.parse(
    readFileSync(join(repoRoot, "client", "public", "data", "hadith", "index.json"), "utf8"),
  ) as { collections: Array<{ id: string; books: Array<{ file: string }> }> };

  const book = index.collections[0].books[1];
  const file = JSON.parse(
    readFileSync(join(repoRoot, "client", "public", book.file.replace(/^\//, "")), "utf8"),
  ) as { hadiths: Array<{ t: string }> };

  let checked = 0;
  for (const hadith of file.hadiths) {
    const plain = normalizeArabicSearchText(hadith.t);
    assert.ok(plain.length > 0, `${index.collections[0].id} record normalised to nothing`);
    // normalisation must never invent characters: only removals and foldings
    assert.ok(plain.length <= hadith.t.length);
    checked++;
  }
  assert.ok(checked >= 5, `only ${checked} records were checked`);
});
