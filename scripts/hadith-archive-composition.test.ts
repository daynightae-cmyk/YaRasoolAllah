/**
 * Hadith Wisdom Hall + governed corpus composition — approved 04_hadith_hall.
 *
 * The reference is the hall (top bar, sidebar, arched hero, six gates, eight
 * actions). Under it, the real edition shelf is mounted as live DOM:
 * collection → book → hadith, with the edition's own isnad and recorded grade.
 * Every number comes from the shipped edition index or the governed registry;
 * the page may not invent corpus size, grade or narration.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { COLLECTIONS, LOCAL_SAMPLES } from "../client/src/visual-golden/services/hadith";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const page = read("client/src/visual-golden/pages/HadithPage.tsx");
const css = read("client/src/visual-golden/pages/HadithPage.module.css");
const hall = read("client/src/visual-golden/components/reference/hadith/HadithWisdomHall.tsx");
const hallCss = read("client/src/visual-golden/components/reference/hadith/HadithWisdomHall.module.css");
const shelf = read("client/src/visual-golden/components/hadith/HadithCorpusShelf.tsx");
const shelfCss = read("client/src/visual-golden/components/hadith/HadithCorpusShelf.module.css");
const shelfService = read("client/src/visual-golden/services/hadith-corpus.ts");
const shell = read("client/src/visual-golden/components/shell/InstitutionShell.tsx");
const circularShelf = read("client/src/visual-golden/components/hadith/CircularShelf.tsx");

test("the approved hall is the page composition and the shelf sits under it", () => {
  assert.match(page, /<HadithWisdomHall/);
  assert.match(page, /<HadithCorpusShelf/);
  assert.match(page, /styles\.referenceStage/);
  assert.match(page, /onArchive=\{openArchiveSurface\}/);
  assert.match(page, /onStudyTools=\{openStudyTools\}/);
  assert.match(page, /onNotes=\{openNotesSurface\}/);
  // One shell owns navigation on every route: the hall no longer mounts its own
  // top bar or sidebar, and the shell never hides its chrome per pathname.
  assert.doesNotMatch(
    shell,
    /\^\\\/\(kids\|hadith\)\\\/\?\$/,
    "the shell must not hide its chrome per route",
  );
  assert.doesNotMatch(hall, /styles\.topbar/);
  assert.doesNotMatch(hall, /<aside/);
  assert.match(hall, /data-hadith-reference="04-HADITH-HALL"/);
  assert.match(hall, /data-hadith-gate=\{gate\.id\}/);
  assert.match(hall, /data-hadith-action=\{action\.id\}/);
  assert.match(hallCss, /\.arch/);
  assert.match(hallCss, /\.gateRow[\s\S]*?grid-template-columns: repeat\(6/);
  assert.match(hallCss, /\.actionBar[\s\S]*?grid-template-columns: repeat\(8/);
});

test("the hero ledger is computed, never typed", () => {
  assert.match(page, /COLLECTIONS\.reduce\(\(sum, collection\) => sum \+ collection\.totalHadithCount, 0\)/);
  assert.match(page, /new Set\(LOCAL_SAMPLES\.map\(\(sample\) => sample\.narratorAr\)\)\.size/);
  assert.match(page, /المجموع الببليوغرافي/);
  assert.match(page, /العدد الكلي للمصنف ليس حجم المتن المحلي/);
  assert.match(page, /data-visual="hadith-corpus-scope"/);
  assert.match(css, /\.referenceStage/);
});

test("the shelf reads collection → book → hadith from the shipped edition", () => {
  assert.match(shelf, /loadCorpusIndex/);
  assert.match(shelf, /loadCorpusBook/);
  assert.match(shelf, /role="tablist" aria-label="مجموعات الحديث"/);
  assert.match(shelf, /styles\.booksRail/);
  assert.match(shelf, /styles\.recordList/);
  assert.match(shelf, /styles\.matn/);
  assert.match(shelf, /الطبعة/);
  assert.match(shelf, /الدرجة غير مذكورة في هذه الطبعة؛ لا تُستنتج هنا/);
  // One index plus one JSON file per book; the reader never fetches the world.
  assert.match(shelfService, /\/data\/hadith\/index\.json/);
  assert.match(shelfService, /loadCorpusBook/);
  assert.match(shelfService, /hadithKey/);
  assert.match(shelfCss, /\.body[\s\S]*?grid-template-columns:/);
});

test("the seven governed collections are clickable cards with real counts", () => {
  assert.match(page, /data-visual="hadith-collection-gallery"/);
  assert.match(page, /مصنفات الحديث/);
  assert.match(page, /<CircularShelf/);
  assert.match(page, /collections=\{COLLECTIONS\}/);
  assert.match(page, /onOpen=\{openCollection\}/);
  assert.match(page, /corpusCountFor=/);
  assert.match(page, /corpusCollectionId/);
  assert.match(shelfService, /"abu-dawud": "abudawud"/);
  assert.match(shelfService, /"ibn-majah": "ibnmajah"/);
  assert.match(page, /LOCAL_SAMPLES\.filter/);
  assert.match(circularShelf, /collection\.totalHadithCount\.toLocaleString\("ar-EG"\)/);
  assert.match(circularShelf, /onOpen\(collection\.id\)/);
});

test("search and saved filters read real Arabic text and real local state", () => {
  assert.match(shelf, /normalizeArabic/);
  assert.match(shelf, /savedOnly/);
  assert.match(shelf, /readHadithProgress/);
  assert.match(shelf, /toggleHadithBookmark/);
  assert.match(shelf, /hadithExcerpt/);
  assert.match(shelf, /ابحث في نص هذا الكتاب أو رقم الحديث/);
  assert.match(shelf, /لا سجل مطابق في هذا الكتاب/);
});

test("the composition stays responsive and motion-safe", () => {
  assert.match(shelfCss, /@media \(max-width: 1180px\)/);
  assert.match(shelfCss, /@media \(max-width: 760px\)/);
  assert.match(shelfCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(hallCss, /@media \(max-width: 1080px\)/);
  assert.match(hallCss, /@media \(max-width: 720px\)/);
  assert.match(hallCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(hallCss, /:focus-visible/);
});

test("bibliographic totals match the governed registry exactly", () => {
  const total = COLLECTIONS.reduce((sum, c) => sum + c.totalHadithCount, 0);
  // Six canonical registries (29,925) plus the Muwatta registry entry (1,829).
  assert.equal(total, 31754);
  assert.equal(COLLECTIONS.length, 7);
  assert.equal(LOCAL_SAMPLES.length, 4);
});
