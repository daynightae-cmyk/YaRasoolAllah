/**
 * Governed hadith corpus integrity.
 *
 * The shipped edition (fawazahmed0/hadith-api, The Unlicense, pinned commit)
 * is static JSON under client/public/data/hadith. This test proves the shelf
 * cannot serve a different corpus than the one the index documents:
 *  - per collection, the book files add up to the served count;
 *  - served + blank edition cards = the source record count;
 *  - every served record carries a number and non-empty Arabic text;
 *  - every grade is a recorded label (an empty grades array is a real value:
 *    "not stated in this edition", never upgraded to "sahih").
 * Blank edition cards are excluded at build time and disclosed in the index;
 * nothing is generated to fill them.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { CorpusBookFile, CorpusIndex } from "../client/src/visual-golden/services/hadith-corpus";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const corpusRoot = join(repoRoot, "client", "public", "data", "hadith");

const index = JSON.parse(readFileSync(join(corpusRoot, "index.json"), "utf8")) as CorpusIndex;

test("the shipped index documents its source, licence and pinned commit", () => {
  assert.equal(index.version, 1);
  assert.equal(index.source.dataset, "fawazahmed0/hadith-api");
  assert.match(index.source.license, /Unlicense/);
  assert.match(index.source.repository, /^https:\/\/github\.com\//);
  assert.equal(index.source.language, "ar");
  assert.equal(index.collections.length, 7);
  assert.equal(index.totals.collections, 7);
  assert.ok(index.totals.hadiths >= 1000, "the corpus gate requires a real edition, not a preview");
  // The corpus is pinned to a commit, so a rebuild can be compared, not drifted.
  assert.match(index.source.commit ?? "", /^[0-9a-f]{40}$/);
  assert.match(index.source.licenseUrl, new RegExp(index.source.commit ?? "never"));
});

test("every collection's books add up to its served count", () => {
  let grandTotal = 0;
  let sourceTotal = 0;
  let blankTotal = 0;

  for (const collection of index.collections) {
    assert.ok(collection.books.length > 0, `${collection.id} must have books`);
    assert.equal(collection.books.length, collection.bookCount);
    assert.equal(
      collection.books.length,
      readdirSync(join(corpusRoot, collection.id)).filter((file) => file.endsWith(".json")).length,
      `${collection.id} directory must hold exactly the indexed books`,
    );

    let total = 0;
    for (const book of collection.books) {
      const path = join(repoRoot, "client", "public", book.file.replace(/^\//, ""));
      const file = JSON.parse(readFileSync(path, "utf8")) as CorpusBookFile;
      assert.equal(file.c, collection.id);
      assert.equal(file.b, book.number);
      assert.equal(file.hadiths.length, book.count);
      assert.equal(file.hadiths[0]?.n, book.first);
      assert.equal(file.hadiths.at(-1)?.n, book.last);

      for (const record of file.hadiths) {
        assert.ok(Number.isFinite(record.n) && record.n > 0, `${collection.id}/${book.number}: hadith number`);
        assert.ok(record.t.trim().length > 0, `${collection.id}/${book.number}/${record.n}: text must not be blank`);
        assert.ok(Array.isArray(record.g), `${collection.id}/${book.number}/${record.n}: grades array`);
        for (const grade of record.g) {
          assert.ok(grade.grade.trim().length > 0, `${collection.id}/${record.n}: empty grade label`);
        }
      }
      total += file.hadiths.length;
    }

    assert.equal(total, collection.hadithCount, `${collection.id} served total`);
    assert.equal(
      collection.sourceRecordCount,
      collection.hadithCount + (collection.blankRecordCount ?? 0),
      `${collection.id} must account for every edition card (served + blank)`,
    );
    grandTotal += total;
    sourceTotal += collection.sourceRecordCount ?? 0;
    blankTotal += collection.blankRecordCount ?? 0;
  }

  assert.equal(grandTotal, index.totals.hadiths);
  assert.equal(sourceTotal, index.totals.sourceHadiths);
  assert.equal(blankTotal, index.totals.blankHadiths);
  assert.equal(index.totals.sourceHadiths, index.totals.hadiths! + index.totals.blankHadiths!);
});

test("the landing copy quotes the served count, not the raw edition card count", () => {
  // The hall advertises "seven collections and N hadiths". N must be what the
  // shelf can actually open; the 408 blank edition cards are excluded from the
  // served corpus and must not be sold as readable content.
  const page = readFileSync(join(repoRoot, "client", "src", "visual-golden", "pages", "HadithPage.tsx"), "utf8");
  const served = index.totals.hadiths.toLocaleString("ar-EG");
  assert.ok(
    page.includes(`سبع مجموعات و${served} حديثًا`),
    `HadithPage must quote the served total ${served}`,
  );
  assert.ok(
    !page.includes(`سبع مجموعات و${index.totals.sourceHadiths.toLocaleString("ar-EG")} حديثًا`),
    "HadithPage must not quote sourceHadiths as if every card were served",
  );
});

test("the corpus build is pinned to the recorded commit and cannot drift to a newer one", () => {
  // The build used to ask GitHub for the default branch's current commit on
  // every run, so the same command silently produced a different corpus later.
  // The commit is now a constant; this test fails if it moves without the
  // shipped index moving with it.
  const pinned = "df57907be35291c91ad6a6691180e22ca9920784";
  const script = readFileSync(join(repoRoot, "scripts", "build-hadith-corpus.mjs"), "utf8");
  assert.equal(index.source.commit, pinned);
  assert.ok(
    script.includes(`const PINNED_COMMIT = "${pinned}"`),
    "the builder must pin the commit by constant",
  );
  assert.ok(
    !script.includes("api.github.com"),
    "the builder must not resolve a moving default branch at build time",
  );
  for (const [id, entry] of Object.entries(index.source.editions)) {
    assert.ok(entry.url.includes(pinned), `${id} edition URL is not pinned to the commit`);
  }
});
