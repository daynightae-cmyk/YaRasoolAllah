/**
 * Content seeding — puts the verified, already-sourced content into the
 * store the API reads from.
 *
 * Sources (all bundled in the repository, all with documented provenance):
 * - Quran: the Tanzil Uthmani-min v1.1 corpus (114 surahs / 6236 verses)
 *   plus the shared chapter metadata. The text is verbatim and carries its
 *   licence terms; the ingestion script verifies the checksum.
 * - Hadith: the collection register and the explicitly-labelled development
 *   samples. Nothing here claims a full corpus: collections stay
 *   `is_available = false` and samples keep their honest review labels.
 * - Knowledge: the verified content registry, each entry carrying its own
 *   source and review status.
 *
 * Seeding is idempotent: running it twice updates the same rows.
 */

import { QURAN_CHAPTERS } from "../shared/quranChapters.js";
import { QURAN_SOURCE, UTHMANI_VERSES } from "../client/src/data/quranCorpus.js";
import { ALL_ISLAMIC_CONTENT } from "../client/src/data/islamicContent.js";
import {
  HADITH_COLLECTIONS,
  HADITH_DEVELOPMENT_SAMPLES,
} from "../client/src/data/hadithData.js";
import type {
  InsertHadithCollection,
  InsertHadithRecord,
  InsertKnowledgeEntry,
  InsertQuranAyah,
  InsertQuranSurah,
} from "../shared/schema.js";
import type { IStorage } from "./storage.js";
import { resolvePersistenceMode } from "./env.js";

/** Build the 114 surah rows from the shared chapter metadata. */
function buildSurahs(): InsertQuranSurah[] {
  return QURAN_CHAPTERS.map((chapter) => ({
    number: chapter.number,
    nameAr: chapter.arabicName,
    nameEn: chapter.englishName,
    revelationType: chapter.revelationType,
    ayahCount: chapter.ayahCount,
    source: QURAN_SOURCE.provider.toLowerCase(),
    sourceUrl: QURAN_SOURCE.termsUrl,
  }));
}

/** Build the 6236 verse rows from the verified Tanzil corpus. */
function buildAyahs(): InsertQuranAyah[] {
  const rows: InsertQuranAyah[] = [];
  for (const chapter of QURAN_CHAPTERS) {
    for (let ayah = 1; ayah <= chapter.ayahCount; ayah += 1) {
      const text = UTHMANI_VERSES[`${chapter.number}:${ayah}`];
      if (!text) continue;
      rows.push({
        surahNumber: chapter.number,
        ayahNumber: ayah,
        textAr: text,
        translationEn: null,
        transliteration: null,
        source: QURAN_SOURCE.provider.toLowerCase(),
      });
    }
  }
  return rows;
}

/** The six canonical collections, marked unavailable until licensed text lands. */
function buildHadithCollections(): InsertHadithCollection[] {
  return HADITH_COLLECTIONS.map((collection) => ({
    id: collection.id,
    nameAr: collection.nameAr,
    nameEn: collection.nameEn,
    compiler: collection.compiler,
    totalHadithCount: collection.totalHadithCount,
    descriptionAr: collection.descriptionAr,
    descriptionEn: collection.descriptionEn,
    isAvailable: collection.isAvailable,
    source: "client/src/data/hadithData.ts",
  }));
}

/** Development samples only — every row keeps its honest review labels. */
function buildHadithRecords(): InsertHadithRecord[] {
  return HADITH_DEVELOPMENT_SAMPLES.map((record) => ({
    collectionId: record.collectionId,
    bookNumber: record.bookNumber,
    bookNameAr: record.bookNameAr,
    chapterNameAr: record.chapterNameAr,
    hadithNumber: record.hadithNumber,
    narratorAr: record.narratorAr,
    textAr: record.textAr,
    textEn: record.textEn,
    gradeAr: record.gradeAr,
    gradeEn: record.gradeEn,
    gradeSource: record.gradeSource,
    gradeAssessor: record.gradeAssessor,
    editorialReviewStatus: record.editorialReviewStatus,
    contentAvailability: record.contentAvailability,
    provenance: record.provenance,
  }));
}

/** The verified content registry, entry by entry. */
function buildKnowledgeEntries(): InsertKnowledgeEntry[] {
  return ALL_ISLAMIC_CONTENT.map((item) => ({
    contentKey: item.id,
    category: item.category,
    titleAr: item.titleAr,
    titleEn: item.titleEn,
    contentAr: item.contentAr,
    contentEn: item.contentEn ?? null,
    summaryAr: item.summaryAr,
    summaryEn: item.summaryEn ?? null,
    source: item.source,
    sourceUrl: item.sourceUrl ?? null,
    reviewStatus: item.reviewStatus,
    reviewNote: item.reviewNote ?? null,
    tags: item.tags,
    difficulty: item.difficulty,
    readTimeMinutes: item.readTimeMinutes,
    relatedIds: item.relatedIds,
  }));
}

/**
 * Seed the store. Safe to call on every boot: the writes are upserts.
 */
export async function seedDatabase(store: IStorage): Promise<void> {
  const mode = resolvePersistenceMode();

  const surahs = buildSurahs();
  const ayahs = buildAyahs();
  const collections = buildHadithCollections();
  const records = buildHadithRecords();
  const knowledge = buildKnowledgeEntries();

  const writtenSurahs = await store.seedQuranSurahs(surahs);
  const existingAyahs = await store.countQuranAyahs();
  const writtenAyahs =
    existingAyahs >= ayahs.length ? 0 : await store.seedQuranAyahs(ayahs);
  await store.seedHadithCollections(collections);
  await store.seedHadithRecords(records);
  const writtenKnowledge = await store.seedKnowledgeEntries(knowledge);

  console.log(
    `[seed] ${mode}: ${surahs.length} surahs (${writtenSurahs} new), ` +
      `${ayahs.length} verses (${writtenAyahs} new, ${existingAyahs} already present), ` +
      `${collections.length} hadith collections, ${records.length} development samples, ` +
      `${knowledge.length} knowledge entries (${writtenKnowledge} new)`,
  );

  // Honest self-check: the Quran corpus must be whole.
  if (surahs.length !== 114 || ayahs.length !== 6236) {
    throw new Error(
      `[seed] Quran corpus incomplete: ${surahs.length} surahs / ${ayahs.length} verses ` +
        `(expected 114 / 6236). Refusing to serve a partial mushaf.`,
    );
  }
}
