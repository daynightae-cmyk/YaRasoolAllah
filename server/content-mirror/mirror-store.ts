/**
 * Read access to the content mirror (migration 0009).
 *
 * The mirror is additive: the static corpus JSON and the bundled development
 * samples keep serving the existing reader, and these queries add a
 * server-side, searchable copy of the same governed corpora.
 *
 * Persistence is reported, never assumed. In memory mode (no database
 * configured) the mirror does not exist, and every method says so instead of
 * falling back to a different corpus.
 */

import { normalizeArabicSearchText } from "../../shared/content-search-normalization.js";

import { getDbPool } from "../db.js";
import { resolvePersistenceMode } from "../env.js";

export interface MirrorState {
  persistence: "postgres" | "memory";
  mirrored: boolean;
  /** Present only when mirrored. */
  counts?: {
    corpusEditions: number;
    corpusBooks: number;
    corpusRecords: number;
    libraryWorks: number;
    libraryEditions: number;
    /** Ayahs carrying a folded search copy (migration 0015). */
    quranAyahsSearchable?: number;
    gradedRecords: number;
  };
  editionId?: string;
  edition?: {
    dataset: string;
    license: string;
    licenseUrl: string;
    sourceCommit: string;
    servedRecordCount: number;
    sourceRecordCount: number;
    blankRecordCount: number;
  };
  /** Why the mirror is not answering. Stated in plain terms. */
  reason?: string;
}

let stateCache: MirrorState | undefined;

export function resetMirrorStateCache(): void {
  stateCache = undefined;
}

/**
 * Reports whether the mirror tables exist and are loaded. A failed probe is
 * reported as not mirrored with the database's own message, never as empty.
 */
export async function readMirrorState(): Promise<MirrorState> {
  if (stateCache) return stateCache;

  if (resolvePersistenceMode() !== "postgres") {
    stateCache = {
      persistence: "memory",
      mirrored: false,
      reason:
        "No database is configured, so the server-side mirror is not available. The bundled governed content and the static corpus files still serve the reader.",
    };
    return stateCache;
  }

  const pool = getDbPool();
  try {
    const tables = await pool.query<{ exists: boolean }>(
      `SELECT to_regclass('public.hadith_corpus_records') IS NOT NULL
          AND to_regclass('public.library_works') IS NOT NULL AS exists`,
    );
    if (!tables.rows[0]?.exists) {
      stateCache = {
        persistence: "postgres",
        mirrored: false,
        reason: "The mirror tables have not been created or loaded yet (migration 0009, npm run db:mirror).",
      };
      return stateCache;
    }

    const counts = await pool.query<Record<string, number>>(`
      SELECT
        (SELECT count(*)::int FROM hadith_corpus_editions) AS "corpusEditions",
        (SELECT count(*)::int FROM hadith_corpus_books) AS "corpusBooks",
        (SELECT count(*)::int FROM hadith_corpus_records) AS "corpusRecords",
        (SELECT count(*)::int FROM hadith_corpus_records WHERE grades <> '[]'::jsonb) AS "gradedRecords",
        (SELECT count(*)::int FROM library_works) AS "libraryWorks",
        (SELECT count(*)::int FROM library_editions) AS "libraryEditions",
        CASE
          WHEN to_regclass('public.quran_ayahs') IS NULL THEN 0
          ELSE (SELECT count(*)::int FROM quran_ayahs WHERE text_plain <> '')
        END AS "quranAyahsSearchable"
    `);
    const row = counts.rows[0] as Record<string, number>;

    if (row.corpusRecords === 0 && row.libraryWorks === 0) {
      stateCache = {
        persistence: "postgres",
        mirrored: false,
        counts: {
          corpusEditions: row.corpusEditions,
          corpusBooks: row.corpusBooks,
          corpusRecords: row.corpusRecords,
          libraryWorks: row.libraryWorks,
          libraryEditions: row.libraryEditions,
          quranAyahsSearchable: row.quranAyahsSearchable,
          gradedRecords: row.gradedRecords,
        },
        reason: "The mirror tables exist but hold no rows yet. Run npm run db:mirror.",
      };
      return stateCache;
    }

    const edition = await pool.query<Record<string, unknown>>(`
      SELECT id, dataset, license, license_url, source_commit,
             served_record_count, source_record_count, blank_record_count
        FROM hadith_corpus_editions
       ORDER BY built_at DESC
       LIMIT 1
    `);
    const editionRow = edition.rows[0];

    stateCache = {
      persistence: "postgres",
      mirrored: true,
      counts: {
        corpusEditions: row.corpusEditions,
        corpusBooks: row.corpusBooks,
        corpusRecords: row.corpusRecords,
        libraryWorks: row.libraryWorks,
        libraryEditions: row.libraryEditions,
        quranAyahsSearchable: row.quranAyahsSearchable,
        gradedRecords: row.gradedRecords,
      },
      ...(editionRow
        ? {
            editionId: String(editionRow.id),
            edition: {
              dataset: String(editionRow.dataset),
              license: String(editionRow.license),
              licenseUrl: String(editionRow.license_url),
              sourceCommit: String(editionRow.source_commit),
              servedRecordCount: Number(editionRow.served_record_count),
              sourceRecordCount: Number(editionRow.source_record_count),
              blankRecordCount: Number(editionRow.blank_record_count),
            },
          }
        : {}),
    };
    return stateCache;
  } catch (error: unknown) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      persistence: "postgres",
      mirrored: false,
      reason: `The mirror could not be read: ${detail}`,
    };
  }
}

export interface CorpusSearchResult {
  id: string;
  collectionId: string;
  bookNumber: number;
  bookNameEn: string | null;
  hadithNumber: number;
  arabicNumber: number | null;
  textAr: string;
  grades: Array<{ grade: string; scholar: string }>;
  editorialReviewStatus: string;
  contentAvailability: string;
  rank: number;
}

export interface CorpusSearchPage {
  query: string;
  method: "full_text_simple" | "substring";
  limit: number;
  results: CorpusSearchResult[];
}

const SEARCH_LIMIT_MAX = 25;

function mapLibraryRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    titleAr: row.title_ar === null ? null : String(row.title_ar),
    titleEn: row.title_en === null ? null : String(row.title_en),
    authorAr: row.author_ar === null ? null : String(row.author_ar),
    category: String(row.category),
    subcategory: row.subcategory === null ? null : String(row.subcategory),
    status: String(row.status),
    hasDigitalVersion: Boolean(row.has_digital_version),
    rights: String(row.rights),
    openitiUri: row.openiti_uri === null ? null : String(row.openiti_uri),
    sourceUrl: row.source_url === null ? null : String(row.source_url),
  };
}

/**
 * Search over the mirrored corpus.
 *
 * Two paths, chosen by how the query behaves:
 *  - tsvector tokens against the diacritic-free copy (the normal case, so a
 *    search for "بسم الله" matches vocalised text);
 *  - an ILIKE fallback when the token search finds nothing, which is what
 *    covers a partial word the tokeniser treats as one token.
 *
 * Only mirrored rows are returned. Nothing here reaches a provider.
 */
export async function searchMirroredHadith(
  query: string,
  options: { collectionId?: string; limit?: number } = {},
): Promise<CorpusSearchPage | { unavailable: string }> {
  const limit = Math.max(1, Math.min(SEARCH_LIMIT_MAX, options.limit ?? 10));
  const trimmed = query.trim();
  // The index tokens are diacritic-free, so the query is folded the same way.
  // The user's own text is what gets reported back.
  const folded = normalizeArabicSearchText(trimmed);

  const state = await readMirrorState();
  if (!state.mirrored) return { unavailable: state.reason ?? "The content mirror is not available." };
  if (folded.length === 0) {
    return { query: trimmed, method: "full_text_simple", limit, results: [] };
  }

  const pool = getDbPool();
  const scope = options.collectionId ? "AND r.collection_id = $3" : "";
  const params: unknown[] = [folded, limit];
  if (options.collectionId) params.push(options.collectionId);

  const tokenResult = await pool.query<Record<string, unknown>>(
    `
      SELECT r.id, r.collection_id, r.book_number, b.chapter_name_en, r.hadith_number,
             r.arabic_number, r.text_ar, r.grades, r.editorial_review_status,
             r.content_availability,
             ts_rank(r.text_tokens, plainto_tsquery('simple', $1)) AS rank
        FROM hadith_corpus_records r
        JOIN hadith_corpus_books b ON b.collection_id = r.collection_id AND b.book_number = r.book_number
       WHERE r.text_tokens @@ plainto_tsquery('simple', $1) ${scope}
       ORDER BY rank DESC, r.collection_id, r.hadith_number
       LIMIT $2
    `,
    params,
  );

  const mapRow = (row: Record<string, unknown>): CorpusSearchResult => ({
    id: String(row.id),
    collectionId: String(row.collection_id),
    bookNumber: Number(row.book_number),
    bookNameEn: row.chapter_name_en === null ? null : String(row.chapter_name_en),
    hadithNumber: Number(row.hadith_number),
    arabicNumber: row.arabic_number === null ? null : Number(row.arabic_number),
    textAr: String(row.text_ar),
    grades: Array.isArray(row.grades) ? (row.grades as CorpusSearchResult["grades"]) : [],
    editorialReviewStatus: String(row.editorial_review_status),
    contentAvailability: String(row.content_availability),
    rank: Number(row.rank ?? 0),
  });

  if (tokenResult.rows.length > 0) {
    return { query: trimmed, method: "full_text_simple", limit, results: tokenResult.rows.map(mapRow) };
  }

  const fallback = await pool.query<Record<string, unknown>>(
    `
      SELECT r.id, r.collection_id, r.book_number, b.chapter_name_en, r.hadith_number,
             r.arabic_number, r.text_ar, r.grades, r.editorial_review_status,
             r.content_availability, 0::float8 AS rank
        FROM hadith_corpus_records r
        JOIN hadith_corpus_books b ON b.collection_id = r.collection_id AND b.book_number = r.book_number
       WHERE r.text_plain ILIKE '%' || $1 || '%' ${scope}
       ORDER BY r.collection_id, r.hadith_number
       LIMIT $2
    `,
    params,
  );

  return { query: trimmed, method: "substring", limit, results: fallback.rows.map(mapRow) };
}

export interface MirroredLibraryPage {
  query: string;
  /**
   * Which surface answered: `full_text_title` (title tokens),
   * `full_text_author_title` (the folded title+author document), or
   * `substring` (the ILIKE fallback). A substring answer is never labelled a
   * phrase match.
   */
  method: "full_text_title" | "full_text_author_title" | "substring";
  limit: number;
  results: Array<{
    id: string;
    titleAr: string | null;
    titleEn: string | null;
    authorAr: string | null;
    category: string;
    subcategory: string | null;
    status: string;
    hasDigitalVersion: boolean;
    rights: string;
    openitiUri: string | null;
    sourceUrl: string | null;
  }>;
}

/**
 * Search the mirrored OpenITI catalog. Mirrored rows only.
 *
 * The document searched is the folded copy of title + author (migration 0014),
 * because a title-only index made this catalog unfindable by author: the mirror
 * returned 0 results for "الشفعي" while holding the works of al-Shafii.
 *
 * Paths, in order:
 *  1. title-token match, so an exact title still ranks first;
 *  2. title+author token match;
 *  3. substring fallback over the folded copy, which covers a partial word the
 *     tokeniser treats as one token.
 *
 * The path that produced the answer is reported, never hidden: a substring
 * answer is labelled `substring`, and no path is presented as a phrase match.
 */
export async function searchMirroredLibrary(
  query: string,
  options: { limit?: number } = {},
): Promise<MirroredLibraryPage | { unavailable: string }> {
  const limit = Math.max(1, Math.min(SEARCH_LIMIT_MAX, options.limit ?? 10));
  const trimmed = query.trim();
  const folded = normalizeArabicSearchText(trimmed);

  const state = await readMirrorState();
  if (!state.mirrored) return { unavailable: state.reason ?? "The content mirror is not available." };
  if (folded.length === 0) {
    return { query: trimmed, method: "full_text_title", limit, results: [] };
  }

  const pool = getDbPool();
  const COLUMNS = `id, title_ar, title_en, author_ar, category, subcategory, status,
                   has_digital_version, rights, openiti_uri, source_url`;

  const titleResult = await pool.query<Record<string, unknown>>(
    `
      SELECT ${COLUMNS}, ts_rank(title_tokens, plainto_tsquery('simple', $1)) AS rank
        FROM library_works
       WHERE title_tokens @@ plainto_tsquery('simple', $1)
       ORDER BY rank DESC, id
       LIMIT $2
    `,
    [folded, limit],
  );

  if (titleResult.rows.length > 0) {
    return { query: trimmed, method: "full_text_title", limit, results: titleResult.rows.map(mapLibraryRow) };
  }

  const broadResult = await pool.query<Record<string, unknown>>(
    `
      SELECT ${COLUMNS}, ts_rank(search_tokens, plainto_tsquery('simple', $1)) AS rank
        FROM library_works
       WHERE search_tokens @@ plainto_tsquery('simple', $1)
       ORDER BY rank DESC, id
       LIMIT $2
    `,
    [folded, limit],
  );

  if (broadResult.rows.length > 0) {
    return {
      query: trimmed,
      method: "full_text_author_title",
      limit,
      results: broadResult.rows.map(mapLibraryRow),
    };
  }

  const fallback = await pool.query<Record<string, unknown>>(
    `
      SELECT ${COLUMNS}, 0::float8 AS rank
        FROM library_works
       WHERE search_plain ILIKE '%' || $1 || '%'
       ORDER BY id
       LIMIT $2
    `,
    [folded, limit],
  );

  return { query: trimmed, method: "substring", limit, results: fallback.rows.map(mapLibraryRow) };
}

/** One mirrored work plus its recorded editions. */
export async function readMirrorWork(
  workId: string,
): Promise<
  | {
      work: {
        id: string;
        /** Null when the catalog publishes only a transliterated title. */
        titleAr: string | null;
        titleEn: string | null;
        authorAr: string | null;
        authorEn: string | null;
        /** Exactly as the catalog publishes it: "11", "1450", or prose. */
        deathHijriRecorded: string | null;
        /** The Hijri year, set only when the recorded value is an integer. */
        deathHijriAh: number | null;
        category: string;
        subcategory: string | null;
        language: string;
        status: string;
        source: string;
        sourceUrl: string | null;
        openitiUri: string | null;
        editionCount: number;
        versionCount: number;
        hasDigitalVersion: boolean;
        rights: string;
      };
      editions: Array<{
        id: string;
        provider: string;
        itemUrl: string;
        fileUrl: string | null;
        iiifUrl: string | null;
        format: string | null;
        rights: string;
        ocrAvailable: boolean | null;
        searchableText: boolean | null;
      }>;
    }
  | { unavailable: string }
  | { notFound: string }
> {
  const state = await readMirrorState();
  if (!state.mirrored) return { unavailable: state.reason ?? "The content mirror is not available." };

  const pool = getDbPool();
  const work = await pool.query<Record<string, unknown>>(
    `SELECT id, title_ar, title_en, author_ar, author_en, death_hijri_recorded, death_hijri_ah,
            category, subcategory, language, status, source, source_url, openiti_uri,
            edition_count, version_count, has_digital_version, rights
       FROM library_works WHERE id = $1`,
    [workId],
  );
  const row = work.rows[0];
  if (!row) return { notFound: workId };

  const editions = await pool.query<Record<string, unknown>>(
    `SELECT id, provider, item_url, file_url, iiif_url, format, rights, ocr_available, searchable_text
       FROM library_editions WHERE work_id = $1 ORDER BY id`,
    [workId],
  );

  return {
    work: {
      id: String(row.id),
      titleAr: row.title_ar === null ? null : String(row.title_ar),
      titleEn: row.title_en === null ? null : String(row.title_en),
      authorAr: row.author_ar === null ? null : String(row.author_ar),
      authorEn: row.author_en === null ? null : String(row.author_en),
      deathHijriRecorded: row.death_hijri_recorded === null ? null : String(row.death_hijri_recorded),
      deathHijriAh: row.death_hijri_ah === null ? null : Number(row.death_hijri_ah),
      category: String(row.category),
      subcategory: row.subcategory === null ? null : String(row.subcategory),
      language: String(row.language),
      status: String(row.status),
      source: String(row.source),
      sourceUrl: row.source_url === null ? null : String(row.source_url),
      openitiUri: row.openiti_uri === null ? null : String(row.openiti_uri),
      editionCount: Number(row.edition_count),
      versionCount: Number(row.version_count),
      hasDigitalVersion: Boolean(row.has_digital_version),
      rights: String(row.rights),
    },
    editions: editions.rows.map((edition) => ({
      id: String(edition.id),
      provider: String(edition.provider),
      itemUrl: String(edition.item_url),
      fileUrl: edition.file_url === null ? null : String(edition.file_url),
      iiifUrl: edition.iiif_url === null ? null : String(edition.iiif_url),
      format: edition.format === null ? null : String(edition.format),
      rights: String(edition.rights),
      ocrAvailable: edition.ocr_available === null ? null : Boolean(edition.ocr_available),
      searchableText: edition.searchable_text === null ? null : Boolean(edition.searchable_text),
    })),
  };
}
/**
 * Search the stored Quran over the folded copy written by migration 0015.
 *
 * The verses served by this platform are the verbatim Tanzil Uthmani text; the
 * folded copy exists only so a query for "بسم الله" matches them. Results carry
 * text_ar, never text_plain.
 *
 * This is a search over the store, not a provider call, and it does not replace
 * the client-side Quran search that operates on already-loaded text.
 */
export interface MirroredQuranSearchPage {
  query: string;
  method: "full_text_simple" | "substring";
  limit: number;
  totalMatches: number;
  results: Array<{
    surahNumber: number;
    surahNameAr: string;
    surahNameEn: string;
    ayahNumber: number;
    textAr: string;
    source: string;
    rank: number;
  }>;
}

export async function searchMirroredQuran(
  query: string,
  options: { limit?: number } = {},
): Promise<MirroredQuranSearchPage | { unavailable: string }> {
  const limit = Math.max(1, Math.min(SEARCH_LIMIT_MAX, options.limit ?? 10));
  const trimmed = query.trim();
  const folded = normalizeArabicSearchText(trimmed);

  const state = await readMirrorState();
  if (!state.mirrored) return { unavailable: state.reason ?? "The content mirror is not available." };
  if ((state.counts?.quranAyahsSearchable ?? 0) === 0) {
    return {
      unavailable:
        "The stored Quran has no search surface yet (migration 0015 plus npm run db:mirror).",
    };
  }
  if (folded.length === 0) {
    return { query: trimmed, method: "full_text_simple", limit, totalMatches: 0, results: [] };
  }

  const pool = getDbPool();
  const SELECT = `
    SELECT a.surah_number, a.ayah_number, a.text_ar, a.source,
           s.name_ar, s.name_en
  `;
  const params: unknown[] = [folded, limit];

  const tokenResult = await pool.query<Record<string, unknown>>(
    `
      ${SELECT}, ts_rank(a.search_tokens, plainto_tsquery('simple', $1)) AS rank
        FROM quran_ayahs a
        JOIN quran_surahs s ON s.number = a.surah_number
       WHERE a.search_tokens @@ plainto_tsquery('simple', $1)
       ORDER BY rank DESC, a.surah_number, a.ayah_number
       LIMIT $2
    `,
    params,
  );

  const totalResult = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM quran_ayahs WHERE search_tokens @@ plainto_tsquery('simple', $1)`,
    [folded],
  );
  const totalMatches = Number(totalResult.rows[0]?.n ?? 0);

  const mapRow = (row: Record<string, unknown>) => ({
    surahNumber: Number(row.surah_number),
    surahNameAr: String(row.name_ar),
    surahNameEn: String(row.name_en),
    ayahNumber: Number(row.ayah_number),
    textAr: String(row.text_ar),
    source: String(row.source),
    rank: Number(row.rank ?? 0),
  });

  if (tokenResult.rows.length > 0) {
    return {
      query: trimmed,
      method: "full_text_simple",
      limit,
      totalMatches,
      results: tokenResult.rows.map(mapRow),
    };
  }

  const fallback = await pool.query<Record<string, unknown>>(
    `
      ${SELECT}, 0::float8 AS rank
        FROM quran_ayahs a
        JOIN quran_surahs s ON s.number = a.surah_number
       WHERE a.text_plain ILIKE '%' || $1 || '%'
       ORDER BY a.surah_number, a.ayah_number
       LIMIT $2
    `,
    params,
  );

  const fallbackTotal = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM quran_ayahs WHERE text_plain ILIKE '%' || $1 || '%'`,
    [folded],
  );

  return {
    query: trimmed,
    method: "substring",
    limit,
    totalMatches: Number(fallbackTotal.rows[0]?.n ?? 0),
    results: fallback.rows.map(mapRow),
  };
}

/** A mirrored book and its records, for a governed page-sized read. */
export async function readMirrorBook(
  collectionId: string,
  bookNumber: number,
  options: { limit?: number; offset?: number } = {},
): Promise<
  | {
      collectionId: string;
      bookNumber: number;
      bookNameEn: string | null;
      recordCount: number;
      artifactPath: string;
      artifactSha256: string;
      total: number;
      records: Array<{
        hadithNumber: number;
        arabicNumber: number | null;
        textAr: string;
        grades: Array<{ grade: string; scholar: string }>;
      }>;
    }
  | { unavailable: string }
  | { notFound: string }
> {
  const state = await readMirrorState();
  if (!state.mirrored) return { unavailable: state.reason ?? "The content mirror is not available." };

  const limit = Math.max(1, Math.min(100, options.limit ?? 25));
  const offset = Math.max(0, options.offset ?? 0);

  const pool = getDbPool();
  const book = await pool.query<Record<string, unknown>>(
    `SELECT chapter_name_en, record_count, artifact_path, artifact_sha256
       FROM hadith_corpus_books WHERE collection_id = $1 AND book_number = $2`,
    [collectionId, bookNumber],
  );
  const meta = book.rows[0];
  if (!meta) return { notFound: `${collectionId}:${bookNumber}` };

  const records = await pool.query<Record<string, unknown>>(
    `SELECT hadith_number, arabic_number, text_ar, grades
       FROM hadith_corpus_records
      WHERE collection_id = $1 AND book_number = $2
      ORDER BY hadith_number
      LIMIT $3 OFFSET $4`,
    [collectionId, bookNumber, limit, offset],
  );

  const total = await pool.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM hadith_corpus_records WHERE collection_id = $1 AND book_number = $2",
    [collectionId, bookNumber],
  );

  return {
    collectionId,
    bookNumber,
    bookNameEn: meta.chapter_name_en === null ? null : String(meta.chapter_name_en),
    recordCount: Number(meta.record_count),
    artifactPath: String(meta.artifact_path),
    artifactSha256: String(meta.artifact_sha256),
    total: Number(total.rows[0]?.n ?? 0),
    records: records.rows.map((record) => ({
      hadithNumber: Number(record.hadith_number),
      arabicNumber: record.arabic_number === null ? null : Number(record.arabic_number),
      textAr: String(record.text_ar),
      grades: Array.isArray(record.grades)
        ? (record.grades as Array<{ grade: string; scholar: string }>)
        : [],
    })),
  };
}
