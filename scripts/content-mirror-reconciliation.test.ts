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
import { createHash } from "node:crypto";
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
    corpusBooks: 397,
    corpusRecords: 35982,
    libraryWorks: 9129,
    libraryEditions: 9106,
    quranAyahsSearchable: 6236,
    sources: 3,
    provenance: 8,
    rights: 8,
  });
  // Muwatta Malik publishes 62 sections in the edition, but section 0 is 18
  // blank cards with no Arabic body. The builder skips empty books, so the
  // served corpus gains 61 books while the 18 cards stay disclosed as blank.
});

test("every corpus collection maps to one database collection id", () => {
  const mapped = corpus.collections.map((collection) => CORPUS_TO_COLLECTION_ID[collection.id]);
  assert.equal(mapped.length, 7);
  assert.equal(new Set(mapped).size, 7, "two corpus names must not land on the same database collection");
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

test("the Tanzil artifact the mirror indexes is the Quran the app serves", () => {
  // readMirrorArtifacts must account for the Quran too, not just the corpus and
  // the catalog: quranAyahsSearchable is the count the load has to reconcile.
  assert.equal(expected.quranAyahsSearchable, 6236);

  const artifact = readFileSync(join(repoRoot, "data-sources", "tanzil", "quran-uthmani-min-1.1.txt"), "utf8");
  const artifactSha = createHash("sha256").update(artifact, "utf8").digest("hex");
  assert.equal(artifactSha, "2f531f9b1fc886df06297d1a9d5d521fb1fa8a777ca68b3e1cb3e2491fdad6ac");

  const verses = new Map<string, string>();
  const surahs = new Set<number>();
  for (const line of artifact.split("\n")) {
    const trimmed = line.replace(/\r$/, "");
    if (!trimmed || trimmed.startsWith("#")) continue;
    const sep1 = trimmed.indexOf("|");
    const sep2 = trimmed.indexOf("|", sep1 + 1);
    if (sep1 < 0 || sep2 < 0) throw new Error(`malformed Tanzil row: ${trimmed.slice(0, 60)}`);
    const key = `${trimmed.slice(0, sep1)}:${trimmed.slice(sep1 + 1, sep2)}`;
    assert.ok(!verses.has(key), `duplicate Tanzil verse ${key}`);
    const text = trimmed.slice(sep2 + 1);
    assert.ok(text.trim().length > 0, `Tanzil row ${key} has no text`);
    assert.ok(normalizeArabicSearchText(text).length > 0, `Tanzil row ${key} folds to nothing`);
    verses.set(key, text);
    surahs.add(Number(trimmed.slice(0, sep1)));
  }
  assert.equal(verses.size, 6236);
  assert.equal(surahs.size, 114);

  // The generated client corpus is the same text, so the server-side index and
  // the served Quran cannot silently diverge.
  const corpusModule = readFileSync(join(repoRoot, "client/src/data/quranCorpus.ts"), "utf8");
  assert.match(corpusModule, /verseCount: 6236/);
  for (const key of ["1:1", "2:255", "18:110", "112:1"]) {
    assert.ok(verses.has(key), `the artifact is missing ${key}`);
    const escaped = JSON.stringify(verses.get(key));
    assert.ok(
      corpusModule.includes(`${JSON.stringify(key)}: ${escaped},`),
      `the served client corpus does not hold the artifact's exact text for ${key}`,
    );
  }
});

test("the corpus is pinned to a full commit and records an edition checksum per collection", () => {
  assert.match(corpus.source.commit, /^[0-9a-f]{40}$/);
  assert.equal(Object.keys(corpus.source.editions).length, 7);
  for (const [id, entry] of Object.entries(corpus.source.editions)) {
    assert.match(entry.sha256, /^[0-9a-f]{16,64}$/, `edition ${id} has no usable checksum`);
  }
  // The licence the artifacts publish, recorded as published.
  assert.match(corpus.source.license, /Unlicense/i);
});
