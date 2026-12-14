/**
 * Content mirror reconciliation, offline.
 *
 * The load reconciles the database against the artifacts it was built from and
 * rolls back on any mismatch. Those expected counts come from the shipped
 * artifacts, so this test reads the same files the loader reads - with no
 * database - and pins the numbers the mirror must produce.
 *
 * It also pins the properties the load depends on: corpus ids mapped exactly
 * once, the artifacts self-consistent, and every recorded value kept rather
 * than coerced.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

import {
  CORPUS_TO_COLLECTION_ID,
  readMirrorArtifacts,
} from "../server/content-mirror/mirror-load";
import { normalizeArabicSearchText } from "../shared/content-search-normalization";
import { HADITH_COLLECTIONS } from "../client/src/data/hadithData";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

const { corpus, catalog, expected } = readMirrorArtifacts(repoRoot);

test("the shipped artifacts reconcile with the counts the mirror must write", () => {
  assert.deepEqual(expected, {
    corpusEditions: 1,
    corpusBooks: 336,
    corpusRecords: 34153,
    libraryWorks: 9129,
    libraryEditions: 9106,
    sources: 3,
    provenance: 7,
    rights: 7,
  });
});

test("every corpus collection maps to one database collection id", () => {
  const mapped = corpus.collections.map((collection) => CORPUS_TO_COLLECTION_ID[collection.id]);
  assert.equal(mapped.length, 6);
  assert.equal(new Set(mapped).size, 6, "two corpus names must not land on the same database collection");
  for (const [corpusId, databaseId] of Object.entries(CORPUS_TO_COLLECTION_ID)) {
    assert.ok(
      corpus.collections.some((collection) => collection.id === corpusId),
      `the mapping names ${corpusId}, which the corpus does not publish`,
    );
    assert.ok(databaseId, `corpus collection ${corpusId} maps to nothing`);
  }
  // The application's own register must use the database spelling.
  const applicationIds = new Set(HADITH_COLLECTIONS.map((collection) => collection.id));
  for (const databaseId of Object.values(CORPUS_TO_COLLECTION_ID)) {
    assert.ok(applicationIds.has(databaseId), `${databaseId} is not in the application's collection register`);
  }
});

test("the corpus index is internally consistent with its per-book artifacts", () => {
  let recordsSeen = 0;
  let booksSeen = 0;

  for (const collection of corpus.collections) {
    let collectionRecords = 0;
    for (const book of collection.books) {
      const absolute = join(repoRoot, "client/public", book.file.replace(/^\//, ""));
      const file = JSON.parse(readFileSync(absolute, "utf8")) as {
        c: string;
        b: number;
        hadiths: Array<{ n: number | string; t: string; a?: number | string; g?: unknown[] }>;
      };
      booksSeen++;
      collectionRecords += file.hadiths.length;
      recordsSeen += file.hadiths.length;

      assert.equal(file.c, collection.id, `${book.file} disagrees with the index collection`);
      assert.equal(file.b, book.number, `${book.file} disagrees with the index book number`);
      assert.equal(file.hadiths.length, book.count, `${book.file} disagrees with the index count`);

      for (const hadith of file.hadiths) {
        // The editions print sub-numbered cards (690.2). A number that is not a
        // plain integer is real data, and the columns must hold it as written.
        assert.match(String(hadith.n), /^\d+(\.\d+)?$/, `${book.file} has an unusable hadith number`);
        assert.ok(typeof hadith.t === "string" && hadith.t.trim().length > 0, `${book.file} has an empty record`);
      }
    }
    assert.equal(collectionRecords, collection.hadithCount, `${collection.id} book counts disagree with the collection total`);
  }

  assert.equal(booksSeen, expected.corpusBooks);
  assert.equal(recordsSeen, expected.corpusRecords);
});

test("the catalog keeps its published shapes instead of forcing them", () => {
  assert.equal(catalog.works.length, catalog.counts.works);
  assert.equal(catalog.works.filter((work) => work.digital !== null).length, expected.libraryEditions);

  // 531 works publish only a transliterated title. The mirror stores that title
  // and leaves title_ar null rather than inventing an Arabic one.
  const noArabicTitle = catalog.works.filter((work) => !work.titleAr);
  assert.equal(noArabicTitle.length, 531);
  for (const work of noArabicTitle) {
    assert.ok(work.titleEn && work.titleEn.length > 0, `${work.id} has no recorded title at all`);
  }

  // Death years are published as text, including one value that is prose.
  const asText = catalog.works.filter(
    (work) => typeof work.deathHijri === "string",
  );
  assert.equal(asText.length, 9096);
  assert.ok(
    asText.some((work) => !/^-?\d+$/.test(String(work.deathHijri))),
    "the catalog's prose death year is part of the data the mirror must preserve",
  );
  assert.equal(catalog.works.filter((work) => work.deathHijri === null).length, 33);
});

test("the catalog records author names, so an author query must be answerable", () => {
  // The reason migration 0014 exists: with a title-only index the mirror
  // returned 0 results for "الشفعي" while holding 139 works whose recorded
  // author contains it. Author text is searchable now; nothing was invented to
  // make it so.
  const withAuthor = catalog.works.filter((work) => typeof work.authorAr === "string" && work.authorAr.length > 0);
  assert.ok(withAuthor.length >= 8000, `only ${withAuthor.length} works record an Arabic author`);

  const shafici = catalog.works.filter((work) => (work.authorAr ?? "").includes("\u0627\u0644\u0634\u0627\u0641\u0639\u064A"));
  assert.ok(shafici.length >= 100, `expected a large al-Shafici author set, found ${shafici.length}`);

  // Author strings reach the search columns through normalization unchanged in
  // length terms: folding only removes marks and folds variants.
  for (const work of shafici.slice(0, 40)) {
    const folded = normalizeArabicSearchText(work.authorAr ?? "");
    assert.ok(folded.length > 0, `${work.id} has an author that normalises to nothing`);
    assert.ok(folded.length <= (work.authorAr ?? "").length);
  }
});

test("the corpus is pinned to a full commit and records an edition checksum per collection", () => {
  assert.match(corpus.source.commit, /^[0-9a-f]{40}$/);
  assert.equal(Object.keys(corpus.source.editions).length, 6);
  for (const [id, entry] of Object.entries(corpus.source.editions)) {
    assert.match(entry.sha256, /^[0-9a-f]{16,64}$/, `edition ${id} has no usable checksum`);
  }
  // The licence the artifacts publish, recorded as published.
  assert.match(corpus.source.license, /Unlicense/i);
});
