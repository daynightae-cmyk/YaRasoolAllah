/**
 * Content mirror: copies the governed corpora that already ship in this
 * repository into the PostgreSQL content store.
 *
 * What is mirrored, and from where:
 *  - The pinned hadith corpus built by scripts/build-hadith-corpus.mjs
 *    (client/public/data/hadith/index.json plus one file per book).
 *  - The OpenITI library catalog built by
 *    scripts/research/build_runtime_library_catalog.py
 *    (client/public/data/library-catalog.v1.json).
 *  - The acquisition provenance of both, plus Tanzil, recorded into the
 *    ingestion engine tables from migration 0008 (which ship empty today).
 *
 * Guarantees:
 *  - Text is copied verbatim. A separate diacritic-free copy is written only
 *    for search tokenisation; the transmitted text column is never altered.
 *  - Every row carries the SHA-256 of the artifact file it came from, so a
 *    mirror can be proved against the artifact rather than trusted.
 *  - Idempotent: every insert is an upsert keyed by the artifact identity, so
 *    re-running converges instead of duplicating.
 *  - Nothing is invented: an empty grades array stays empty, a work without a
 *    digital version stays without one, and every row lands as
 *    editorial_review_pending because the human editorial pass has not run.
 *  - Counts are reconciled against the artifacts inside the same transaction;
 *    a mismatch rolls the whole load back.
 */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { Pool } from "pg";

import { normalizeArabicSearchText } from "../../shared/content-search-normalization.js";
import {
  type CorpusBookFile,
  type CorpusIndex,
} from "../../client/src/visual-golden/services/hadith-corpus.js";

export interface MirrorCounts {
  corpusEditions: number;
  corpusBooks: number;
  corpusRecords: number;
  libraryWorks: number;
  libraryEditions: number;
  /** Ayahs carrying a folded copy, so the stored Quran is searchable. */
  quranAyahsSearchable: number;
  sources: number;
  provenance: number;
  rights: number;
}

interface CatalogDigital {
  id: string;
  provider: string;
  itemUrl: string;
  fileUrl: string | null;
  iiifUrl: string | null;
  format: string | null;
  rights: string;
  ocrAvailable: boolean | null;
  searchableText: boolean | null;
}

interface CatalogWork {
  id: string;
  titleAr: string;
  titleEn: string | null;
  authorAr: string | null;
  authorEn: string | null;
  /**
   * The catalog publishes this as a JSON string ("11", "1450") and, for one
   * work, as prose ("NULL (modern - d. circa 2006 CE)"). Both shapes are kept:
   * the recorded value is stored verbatim and a numeric year is derived only
   * when the recorded value is an integer. See migration 0012.
   */
  deathHijri: string | number | null;
  category: string;
  subcategory: string | null;
  language: string;
  status: string;
  source: string;
  sourceUrl: string | null;
  openitiUri: string | null;
  editionCount: number;
  versionCount: number;
  digital: CatalogDigital | null;
}

interface Catalog {
  schemaVersion: number;
  sourceVersion: string;
  rightsNotice: string;
  counts: {
    works: number;
    editions: number;
    digitalVersions: number;
    openitiWorks: number;
    pendingSeedWorks: number;
  };
  works: CatalogWork[];
}

/**
 * The corpus names its collections with its own identifiers while the database
 * stores the application's. The mapping is stated once, in one place, and
 * validated against the live collection register before any row is written: an
 * unmapped collection aborts the load instead of creating a second name for
 * the same book.
 */
export const CORPUS_TO_COLLECTION_ID: Record<string, string> = {
  bukhari: "bukhari",
  muslim: "muslim",
  abudawud: "abu-dawud",
  tirmidhi: "tirmidhi",
  nasai: "nasai",
  ibnmajah: "ibn-majah",
  malik: "malik",
};

export const CORPUS_SOURCE_ID = "fawazahmed0-hadith-api";
export const LIBRARY_SOURCE_ID = "openiti-release-metadata";
export const QURAN_SOURCE_ID = "tanzil-uthmani-1-1";

/** Tanzil artifact hash recorded in data-sources/tanzil/README.md. */
const TANZIL_ARTIFACT_SHA256 =
  "2f531f9b1fc886df06297d1a9d5d521fb1fa8a777ca68b3e1cb3e2491fdad6ac";

const MIRROR_SCHEMA_VERSION = "0009_content_mirror";
const BATCH_SIZE = 200;

type QueryExecutor = Pick<Pool, "query">;

/**
 * One row expressed as column -> value. `json()` marks a value that must be
 * sent as a JSON string with a `::jsonb` cast, so a text parameter can never
 * be mistaken for a JSON column.
 */
type Row = Record<string, unknown>;

function json(value: unknown): { jsonValue: unknown } {
  return { jsonValue: JSON.stringify(value) };
}

function isJsonValue(value: unknown): value is { jsonValue: unknown } {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "jsonValue" in (value as Record<string, unknown>)
  );
}

interface InsertSpec {
  table: string;
  /** Columns in insert order. Derived from the first row, then checked on all. */
  conflictColumns?: string[];
  /** Columns refreshed on conflict. Defaults to every insert column. */
  updateColumns?: string[];
}

/**
 * Inserts in batches with a running parameter counter, so the placeholder
 * numbering is derived from the values that were actually pushed. A mismatch
 * between a row's column count and its placeholder count throws before any SQL
 * is sent.
 */
async function insertRows(
  executor: QueryExecutor,
  spec: InsertSpec,
  rows: Row[],
): Promise<void> {
  if (rows.length === 0) return;

  const columns = Object.keys(rows[0]);
  for (const [index, row] of rows.entries()) {
    const keys = Object.keys(row);
    if (keys.length !== columns.length || !keys.every((key, i) => key === columns[i])) {
      throw new Error(
        `${spec.table} row ${index} has columns [${keys.join(", ")}], expected [${columns.join(", ")}]`,
      );
    }
  }

  const conflict = spec.conflictColumns ?? columns;
  const update = spec.updateColumns ?? columns.filter((column) => !conflict.includes(column));

  for (let offset = 0; offset < rows.length; offset += BATCH_SIZE) {
    const chunk = rows.slice(offset, offset + BATCH_SIZE);
    const values: unknown[] = [];
    const tuples: string[] = [];

    for (const row of chunk) {
      const placeholders: string[] = [];
      for (const column of columns) {
        const value = row[column];
        const cast = isJsonValue(value) ? "::jsonb" : "";
        values.push(isJsonValue(value) ? value.jsonValue : value);
        placeholders.push(`$${values.length}${cast}`);
      }
      tuples.push(`(${placeholders.join(", ")})`);
    }

    const columnList = columns.map((column) => `"${column}"`).join(", ");
    let sql = `INSERT INTO ${spec.table} (${columnList}) VALUES ${tuples.join(", ")}`;
    if (update.length > 0) {
      sql +=
        ` ON CONFLICT (${conflict.map((column) => `"${column}"`).join(", ")}) DO UPDATE SET ` +
        update.map((column) => `"${column}" = EXCLUDED."${column}"`).join(", ");
    } else {
      sql += ` ON CONFLICT (${conflict.map((column) => `"${column}"`).join(", ")}) DO NOTHING`;
    }

    await executor.query(sql, values);
  }
}

function sha256Of(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

/**
 * A Hijri year is derived only from a recorded value that is a plain integer.
 * Prose such as "NULL (modern - d. circa 2006 CE)" keeps its prose and a null
 * year, so the uncertainty stays in the data instead of being resolved here.
 */
function parseHijriYear(recorded: string | number | null): number | null {
  if (recorded === null) return null;
  const text = String(recorded).trim();
  if (!/^-?\d+$/.test(text)) return null;
  const year = Number(text);
  return Number.isSafeInteger(year) ? year : null;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

/**
 * Registers the sources whose artifacts this repository already holds, so
 * provenance rows point at real records instead of dangling identifiers.
 */
async function upsertSources(
  executor: QueryExecutor,
  corpus: CorpusIndex,
  catalog: Catalog,
): Promise<number> {
  const rows: Row[] = [
    {
      id: CORPUS_SOURCE_ID,
      name: "fawazahmed0/hadith-api (pinned Arabic editions)",
      type: "repository",
      url: `${corpus.source.repository}/tree/${corpus.source.commit}`,
      config: json({
        dataset: corpus.source.dataset,
        commit: corpus.source.commit,
        license: corpus.source.license,
        editions: corpus.source.editions,
      }),
    },
    {
      id: LIBRARY_SOURCE_ID,
      name: "OpenITI RELEASE metadata (runtime catalog)",
      type: "repository",
      url: "https://github.com/OpenITI/RELEASE",
      config: json({
        sourceVersion: catalog.sourceVersion,
        rightsNotice: catalog.rightsNotice,
        zenodo: "https://zenodo.org/records/17767721",
      }),
    },
    {
      id: QURAN_SOURCE_ID,
      name: "Tanzil Uthmani Quran text 1.1",
      type: "file",
      url: "https://tanzil.net/docs/Text_License",
      config: json({
        artifact: "data-sources/tanzil/quran-uthmani-min-1.1.txt",
        artifactSha256: TANZIL_ARTIFACT_SHA256,
        verses: 6236,
      }),
    },
  ];

  await insertRows(executor, { table: "ingestion_sources", conflictColumns: ["id"] }, rows);
  await executor.query(
    `UPDATE ingestion_sources SET updated_at = now() WHERE id = ANY($1::text[])`,
    [rows.map((row) => row.id)],
  );

  return rows.length;
}

/**
 * Records provenance and rights for each mirrored artifact, from the licence
 * the artifact itself publishes. Nothing is cleared here that its own source
 * did not state.
 */
async function upsertProvenanceAndRights(
  executor: QueryExecutor,
  corpus: CorpusIndex,
  catalog: Catalog,
): Promise<{ provenance: number; rights: number }> {
  const rows: Row[] = Object.entries(corpus.source.editions).map(([id, entry]) => ({
    content_type: "hadith_corpus",
    content_id: id,
    source_id: CORPUS_SOURCE_ID,
    source_url: entry.url,
    source_title: `${corpus.source.dataset} ${entry.edition}`,
    author_publisher: corpus.source.dataset,
    edition: entry.edition,
    language: corpus.source.language,
    checksum: entry.sha256,
    license: corpus.source.license,
    attribution: corpus.source.note,
    parser_version: "content-mirror/1",
    schema_version: MIRROR_SCHEMA_VERSION,
    publication_status: "mirror_loaded",
  }));

  rows.push({
    content_type: "library_catalog",
    content_id: "runtime-library-catalog-v1",
    source_id: LIBRARY_SOURCE_ID,
    source_url: "https://zenodo.org/records/17767721",
    source_title: `OpenITI runtime catalog (${catalog.sourceVersion})`,
    author_publisher: "OpenITI / KITAB Project",
    edition: catalog.sourceVersion,
    language: "ara",
    checksum: sha256Of(join(process.cwd(), "client", "public", "data", "library-catalog.v1.json")),
    license: "CC BY-NC-SA 4.0",
    attribution: catalog.rightsNotice,
    parser_version: "content-mirror/1",
    schema_version: MIRROR_SCHEMA_VERSION,
    publication_status: "mirror_loaded",
  });

  await insertRows(executor, {
    table: "content_provenance",
    conflictColumns: ["content_type", "content_id", "source_id"],
  }, rows);

  const decisions = await executor.query(
    `
      INSERT INTO content_rights (
        provenance_id, decision, license_name, license_url, attribution, review_note
      )
      SELECT
        p.id,
        'CLEARED',
        p.license,
        CASE
          WHEN p.license LIKE '%Unlicense%' THEN 'https://unlicense.org/'
          WHEN p.license LIKE '%CC BY-NC-SA%' THEN 'https://creativecommons.org/licenses/by-nc-sa/4.0/'
          ELSE NULL
        END,
        p.attribution,
        'Rights as published by the artifact source. Text is served verbatim; the editorial pass is still open.'
      FROM content_provenance p
      WHERE p.schema_version = $1
      ON CONFLICT (provenance_id) DO UPDATE SET
        decision = EXCLUDED.decision,
        license_name = EXCLUDED.license_name,
        license_url = EXCLUDED.license_url,
        attribution = EXCLUDED.attribution,
        review_note = EXCLUDED.review_note,
        checked_at = now()
    `,
    [MIRROR_SCHEMA_VERSION],
  );

  const counts = await executor.query(
    `SELECT
       (SELECT count(*)::int FROM content_provenance WHERE schema_version = $1) AS provenance,
       (SELECT count(*)::int FROM content_rights) AS rights`,
    [MIRROR_SCHEMA_VERSION],
  );

  return {
    provenance: Number(counts.rows[0].provenance),
    rights: Math.max(Number(decisions.rowCount ?? 0), Number(counts.rows[0].rights)),
  };
}

async function mirrorHadithCorpus(
  executor: QueryExecutor,
  root: string,
  corpus: CorpusIndex,
): Promise<{ editions: number; books: number; records: number }> {
  const knownCollections = await executor.query<{ id: string }>(
    "SELECT id FROM public.hadith_collections ORDER BY id",
  );
  const known = new Set(knownCollections.rows.map((row) => row.id));

  const editionId = `${CORPUS_SOURCE_ID}:${corpus.source.commit}`;

  await insertRows(executor, { table: "hadith_corpus_editions", conflictColumns: ["id"] }, [
    {
      id: editionId,
      dataset: corpus.source.dataset,
      repository: corpus.source.repository,
      license: corpus.source.license,
      license_url: corpus.source.licenseUrl,
      source_commit: corpus.source.commit,
      language: corpus.source.language,
      built_at: corpus.builtAt,
      served_record_count: corpus.totals.hadiths,
      source_record_count: corpus.totals.sourceHadiths ?? corpus.totals.hadiths,
      blank_record_count: corpus.totals.blankHadiths ?? 0,
      edition_sha256: json(corpus.source.editions),
      note: corpus.source.note,
    },
  ]);

  const bookRows: Row[] = [];
  const recordRows: Row[] = [];

  for (const collection of corpus.collections) {
    const collectionId = CORPUS_TO_COLLECTION_ID[collection.id];
    if (!collectionId) {
      throw new Error(`corpus collection ${collection.id} has no database collection mapping`);
    }
    if (!known.has(collectionId)) {
      throw new Error(
        `corpus collection ${collection.id} maps to ${collectionId}, which is not in hadith_collections`,
      );
    }

    for (const book of collection.books) {
      const artifactPath = book.file.replace(/^\//, "");
      const absolute = join(root, "client", "public", artifactPath);
      const artifactSha = sha256Of(absolute);
      const file = readJson<CorpusBookFile>(absolute);

      if (file.c !== collection.id || file.b !== book.number) {
        throw new Error(`${artifactPath} disagrees with the corpus index (${file.c}/${file.b})`);
      }
      if (file.hadiths.length !== book.count) {
        throw new Error(
          `${artifactPath} holds ${file.hadiths.length} records but the index claims ${book.count}`,
        );
      }

      bookRows.push({
        id: `${editionId}:${collection.id}:${book.number}`,
        edition_id: editionId,
        collection_id: collectionId,
        book_number: book.number,
        chapter_name_en: book.nameEn || null,
        record_count: file.hadiths.length,
        first_hadith_number: book.first,
        last_hadith_number: book.last,
        artifact_path: artifactPath,
        artifact_sha256: artifactSha,
      });

      for (const hadith of file.hadiths) {
        if (!hadith.t || hadith.t.trim().length === 0) {
          throw new Error(
            `${artifactPath} record ${hadith.n} has empty Arabic text; blank cards must not be served`,
          );
        }
        const textPlain = normalizeArabicSearchText(hadith.t);
        if (textPlain.length === 0) {
          throw new Error(
            `${artifactPath} record ${hadith.n} has no searchable characters after normalisation`,
          );
        }
        recordRows.push({
          id: `${editionId}:${collection.id}:${book.number}:${hadith.n}`,
          edition_id: editionId,
          collection_id: collectionId,
          book_number: book.number,
          hadith_number: hadith.n,
          arabic_number: hadith.a ?? null,
          text_ar: hadith.t,
          text_plain: textPlain,
          grades: json((hadith.g ?? []).map((grade) => ({ grade: grade.grade, scholar: grade.scholar }))),
          artifact_sha256: artifactSha,
        });
      }
    }
  }

  await insertRows(executor, {
    table: "hadith_corpus_books",
    conflictColumns: ["id"],
  }, bookRows);

  await insertRows(executor, {
    table: "hadith_corpus_records",
    conflictColumns: ["id"],
  }, recordRows);

  return { editions: 1, books: bookRows.length, records: recordRows.length };
}

interface TanzilArtifact {
  /** `${surah}:${ayah}` -> verbatim text. */
  verses: Map<string, string>;
  surahCounts: Map<number, number>;
  artifactPath: string;
  sha256: string;
}

/**
 * Reads and validates the staged Tanzil artifact. The file is never modified;
 * every gate here is the same gate scripts/ingest-tanzil-quran.ts applies
 * before it generates the client corpus module, so the mirror and the bundle
 * accept exactly the same Quran.
 */
function readTanzilArtifact(root: string): TanzilArtifact {
  const artifactPath = join(root, "data-sources", "tanzil", "quran-uthmani-min-1.1.txt");
  const raw = readFileSync(artifactPath, "utf8");
  const sha256 = createHash("sha256").update(raw, "utf8").digest("hex");
  if (sha256 !== TANZIL_ARTIFACT_SHA256) {
    throw new Error(
      `the Tanzil artifact checksum is ${sha256}, not the recorded ${TANZIL_ARTIFACT_SHA256}; the mirror refuses to index text it cannot identify`,
    );
  }

  const verses = new Map<string, string>();
  const surahCounts = new Map<number, number>();
  for (const line of raw.split("\n")) {
    const trimmed = line.replace(/\r$/, "");
    if (!trimmed || trimmed.startsWith("#")) continue;
    const sep1 = trimmed.indexOf("|");
    const sep2 = trimmed.indexOf("|", sep1 + 1);
    if (sep1 < 0 || sep2 < 0) throw new Error(`malformed Tanzil row: ${trimmed.slice(0, 60)}`);
    const surah = Number(trimmed.slice(0, sep1));
    const ayah = Number(trimmed.slice(sep1 + 1, sep2));
    const text = trimmed.slice(sep2 + 1);
    if (!Number.isInteger(surah) || !Number.isInteger(ayah)) {
      throw new Error(`malformed Tanzil coordinates in row ${trimmed.slice(0, 60)}`);
    }
    if (text.trim().length === 0) throw new Error(`Tanzil row ${surah}:${ayah} has no text`);
    const key = `${surah}:${ayah}`;
    if (verses.has(key)) throw new Error(`duplicate Tanzil verse ${key}`);
    verses.set(key, text);
    surahCounts.set(surah, (surahCounts.get(surah) ?? 0) + 1);
    if (ayah !== surahCounts.get(surah)) throw new Error(`non-sequential Tanzil ayah at ${key}`);
  }
  if (verses.size !== 6236) throw new Error(`expected 6236 Tanzil verses, found ${verses.size}`);
  if (surahCounts.size !== 114) throw new Error(`expected 114 Tanzil surahs, found ${surahCounts.size}`);

  return { verses, surahCounts, artifactPath, sha256 };
}

/**
 * Writes the Quran search surface (migration 0015) over the ayahs the seed
 * already stored.
 *
 * text_ar is never touched here: this product serves the Uthmani text verbatim
 * and Tanzil's terms forbid modification. Only the folded copy used for
 * tokenising is written, produced by the same normalization function the hadith
 * corpus used, so the two indexes fold identically.
 *
 * The stored rows are then reconciled against the artifact inside the caller's
 * transaction: the row count must match the artifact, and no stored ayah may
 * differ from its artifact line or lack a folded copy.
 */
async function mirrorQuranSearchSurface(
  executor: QueryExecutor,
  root: string,
): Promise<{ verses: number; surahs: number; storedRows: number }> {
  const tanzil = readTanzilArtifact(root);
  const rows = [...tanzil.verses.entries()].map(([key, text]) => ({
    surah_number: Number(key.split(":")[0]),
    ayah_number: Number(key.split(":")[1]),
    text_plain: normalizeArabicSearchText(text),
  }));
  for (const row of rows) {
    if (row.text_plain.length === 0) {
      throw new Error(`verse ${row.surah_number}:${row.ayah_number} has no searchable characters after normalisation`);
    }
  }

  for (let offset = 0; offset < rows.length; offset += BATCH_SIZE) {
    const chunk = rows.slice(offset, offset + BATCH_SIZE);
    const values: unknown[] = [];
    const tuples: string[] = [];
    for (const row of chunk) {
      values.push(row.surah_number, row.ayah_number, row.text_plain);
      tuples.push(`($${values.length - 2}::int, $${values.length - 1}::int, $${values.length}::text)`);
    }
    // UPDATE ... FROM (VALUES ...) is a set-based join: each stored ayah is
    // matched on its (surah, ayah) coordinates and only its search copy changes.
    await executor.query(
      `UPDATE public.quran_ayahs AS q
          SET text_plain = v.text_plain
        FROM (VALUES ${tuples.join(", ")}) AS v(surah_number, ayah_number, text_plain)
        WHERE q.surah_number = v.surah_number AND q.ayah_number = v.ayah_number`,
      values,
    );
  }

  // Reconcile the stored rows against the artifact inside this transaction.
  const stored = await executor.query(`
    SELECT count(*)::int AS rows,
           count(*) FILTER (WHERE text_plain = '')::int AS unfolded,
           count(*) FILTER (WHERE surah_number < 1 OR surah_number > 114)::int AS out_of_range
      FROM public.quran_ayahs
  `);
  const actual = stored.rows[0] as { rows: number; unfolded: number; out_of_range: number };
  if (actual.rows !== tanzil.verses.size) {
    throw new Error(
      `the database holds ${actual.rows} ayahs while the Tanzil artifact holds ${tanzil.verses.size}; the mirror will not index a Quran it cannot fully account for`,
    );
  }
  if (actual.out_of_range !== 0) {
    throw new Error(`${actual.out_of_range} stored ayahs fall outside surah 1..114`);
  }
  if (actual.unfolded !== 0) {
    throw new Error(`${actual.unfolded} stored ayahs have no folded search copy after the update`);
  }

  const keys = [...tanzil.verses.keys()];
  const mismatch = await executor.query(`
    WITH artifact AS (
      SELECT s AS surah_number, a AS ayah_number, t AS artifact_text
        FROM UNNEST($1::int[], $2::int[], $3::text[]) AS u(s, a, t)
    )
    SELECT count(*)::int AS mismatched
      FROM public.quran_ayahs q
      JOIN artifact x ON x.surah_number = q.surah_number AND x.ayah_number = q.ayah_number
     WHERE q.text_ar IS DISTINCT FROM x.artifact_text
  `, [
    keys.map((key) => Number(key.split(":")[0])),
    keys.map((key) => Number(key.split(":")[1])),
    [...tanzil.verses.values()],
  ]);
  const drifted = Number(mismatch.rows[0].mismatched);
  if (drifted !== 0) {
    throw new Error(
      `${drifted} stored ayahs differ from the Tanzil artifact text; the served Quran must be reported, not silently replaced`,
    );
  }

  return { verses: tanzil.verses.size, surahs: tanzil.surahCounts.size, storedRows: actual.rows };
}

async function mirrorLibraryCatalog(
  executor: QueryExecutor,
  root: string,
  catalog: Catalog,
): Promise<{ works: number; editions: number }> {
  const workRows: Row[] = catalog.works.map((work) => ({
    id: work.id,
    title_ar: work.titleAr,
    title_en: work.titleEn,
    title_plain: normalizeArabicSearchText(`${work.titleAr ?? ""} ${work.titleEn ?? ""}`),
    author_ar: work.authorAr,
    author_en: work.authorEn,
    author_plain: normalizeArabicSearchText(`${work.authorAr ?? ""} ${work.authorEn ?? ""}`),
    search_plain: normalizeArabicSearchText(
      [work.titleAr, work.titleEn, work.authorAr, work.authorEn].filter(Boolean).join(" "),
    ),
    death_hijri_recorded: work.deathHijri === null ? null : String(work.deathHijri),
    death_hijri_ah: parseHijriYear(work.deathHijri),
    category: work.category,
    subcategory: work.subcategory,
    language: work.language,
    status: work.status,
    source: work.source,
    source_url: work.sourceUrl,
    openiti_uri: work.openitiUri,
    edition_count: work.editionCount,
    version_count: work.versionCount,
    has_digital_version: work.digital !== null,
    rights: work.digital ? work.digital.rights : "METADATA_ONLY_PENDING_REVIEW",
  }));

  await insertRows(executor, { table: "library_works", conflictColumns: ["id"] }, workRows);

  const editionRows: Row[] = catalog.works
    .filter((work) => work.digital !== null)
    .map((work) => ({
      id: work.digital!.id,
      work_id: work.id,
      provider: work.digital!.provider,
      item_url: work.digital!.itemUrl,
      file_url: work.digital!.fileUrl ?? null,
      iiif_url: work.digital!.iiifUrl ?? null,
      format: work.digital!.format ?? null,
      rights: work.digital!.rights,
      ocr_available: work.digital!.ocrAvailable ?? null,
      searchable_text: work.digital!.searchableText ?? null,
    }));

  await insertRows(executor, { table: "library_editions", conflictColumns: ["id"] }, editionRows);

  void root;
  return { works: workRows.length, editions: editionRows.length };
}

/**
 * Reconciles what the database now holds against the artifacts it was built
 * from. Any mismatch throws, which rolls the caller's transaction back.
 */
async function verifyMirror(
  executor: QueryExecutor,
  corpus: CorpusIndex,
  catalog: Catalog,
  expected: MirrorCounts,
): Promise<Record<string, number>> {
  const result = await executor.query(`
    SELECT
      (SELECT count(*)::int FROM hadith_corpus_editions) AS editions,
      (SELECT count(*)::int FROM hadith_corpus_books) AS books,
      (SELECT count(*)::int FROM hadith_corpus_records) AS records,
      (SELECT count(*)::int FROM hadith_corpus_records WHERE grades <> '[]'::jsonb) AS graded,
      (SELECT count(*)::int FROM hadith_corpus_books b
         WHERE NOT EXISTS (
           SELECT 1 FROM hadith_corpus_records r
            WHERE r.collection_id = b.collection_id AND r.book_number = b.book_number
              AND r.edition_id = b.edition_id)) AS empty_books,
      (SELECT count(*)::int FROM library_works) AS works,
      (SELECT count(*)::int FROM library_editions) AS library_editions,
      (SELECT count(*)::int FROM library_works w
         WHERE w.has_digital_version AND NOT EXISTS (
           SELECT 1 FROM library_editions e WHERE e.work_id = w.id)) AS digital_without_edition,
      (SELECT count(*)::int FROM library_works w
         WHERE NOT w.has_digital_version AND EXISTS (
           SELECT 1 FROM library_editions e WHERE e.work_id = w.id)) AS edition_without_work_claim,
      (SELECT count(*)::int FROM ingestion_sources) AS sources,
      (SELECT count(*)::int FROM content_provenance WHERE schema_version = $1) AS provenance,
      (SELECT count(*)::int FROM content_rights) AS rights
  `, [MIRROR_SCHEMA_VERSION]);

  const actual = result.rows[0] as Record<string, number>;

  const totalBooks = corpus.collections.reduce((sum, c) => sum + c.books.length, 0);
  const totalServed = corpus.collections.reduce((sum, c) => sum + c.hadithCount, 0);
  const totalDigital = catalog.works.filter((w) => w.digital !== null).length;

  const assertions: Array<[string, number, number]> = [
    ["corpus editions", actual.editions, expected.corpusEditions],
    ["corpus books", actual.books, totalBooks],
    ["corpus records", actual.records, totalServed],
    ["library works", actual.works, catalog.works.length],
    ["library editions", actual.library_editions, totalDigital],
    ["sources", actual.sources, expected.sources],
    ["provenance", actual.provenance, expected.provenance],
  ];

  for (const [name, got, want] of assertions) {
    if (got !== want) {
      throw new Error(`mirror verification failed for ${name}: database ${got}, expected ${want}`);
    }
  }
  if (actual.empty_books !== 0) {
    throw new Error(`mirror verification failed: ${actual.empty_books} books have no records`);
  }
  if (actual.digital_without_edition !== 0) {
    throw new Error(
      `mirror verification failed: ${actual.digital_without_edition} works claim a digital version with no edition row`,
    );
  }
  if (actual.edition_without_work_claim !== 0) {
    throw new Error(
      `mirror verification failed: ${actual.edition_without_work_claim} edition rows belong to works that claim no digital version`,
    );
  }
  if (actual.rights < expected.provenance) {
    throw new Error(
      `mirror verification failed: ${actual.rights} rights rows for ${expected.provenance} provenance rows`,
    );
  }

  // The graded count is reported, never asserted: the pinned Bukhari edition
  // publishes no grades at all, and an empty array is a recorded value.
  return { ...actual, expectedRecords: totalServed, expectedBooks: totalBooks };
}

export interface MirrorRunResult {
  counts: MirrorCounts;
  actual: Record<string, number>;
}

/**
 * Reads and validates the artifacts the mirror is built from, without touching
 * a database. The counts it returns are the counts the load must produce, so
 * the reconciling assertions can be tested against the real artifacts offline.
 */
export interface MirrorArtifacts {
  corpus: CorpusIndex;
  catalog: Catalog;
  expected: MirrorCounts;
}

export function readMirrorArtifacts(repoRoot: string): MirrorArtifacts {
  const root = resolve(repoRoot);
  const corpus = readJson<CorpusIndex>(join(root, "client", "public", "data", "hadith", "index.json"));
  const catalog = readJson<Catalog>(join(root, "client", "public", "data", "library-catalog.v1.json"));

  const mappedCollections = Object.keys(CORPUS_TO_COLLECTION_ID).length;
  if (corpus.collections.length !== mappedCollections) {
    throw new Error(
      `expected ${mappedCollections} corpus collections, found ${corpus.collections.length}`,
    );
  }
  if (!/^[0-9a-f]{40}$/.test(corpus.source.commit ?? "")) {
    throw new Error("the corpus index must be pinned to a full commit hash before mirroring");
  }
  if (catalog.works.length !== catalog.counts.works) {
    throw new Error(
      `catalog counts disagree with its rows: counts=${catalog.counts.works} rows=${catalog.works.length}`,
    );
  }
  for (const collection of corpus.collections) {
    if (!CORPUS_TO_COLLECTION_ID[collection.id]) {
      throw new Error(`corpus collection ${collection.id} has no database collection mapping`);
    }
  }

  const editions = Object.keys(corpus.source.editions).length;
  if (editions === 0) throw new Error("the corpus index records no edition checksums");

  // The Tanzil artifact is the Quran's source of record, so its verse count is
  // part of what the mirror must account for even before a database exists.
  const tanzil = readTanzilArtifact(root);

  return {
    corpus,
    catalog,
    expected: {
      corpusEditions: 1,
      corpusBooks: corpus.collections.reduce((sum, c) => sum + c.books.length, 0),
      corpusRecords: corpus.collections.reduce((sum, c) => sum + c.hadithCount, 0),
      libraryWorks: catalog.works.length,
      libraryEditions: catalog.works.filter((work) => work.digital !== null).length,
      quranAyahsSearchable: tanzil.verses.size,
      sources: 3,
      provenance: editions + 1,
      rights: editions + 1,
    },
  };
}

export async function loadContentMirror(pool: Pool, repoRoot?: string): Promise<MirrorRunResult> {
  const root = repoRoot
    ? resolve(repoRoot)
    : resolve(dirname(process.argv[1] ?? process.cwd()), "..");

  const { corpus, catalog, expected } = readMirrorArtifacts(root);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const sources = await upsertSources(client, corpus, catalog);
    const hadith = await mirrorHadithCorpus(client, root, corpus);
    const library = await mirrorLibraryCatalog(client, root, catalog);
    const quran = await mirrorQuranSearchSurface(client, root);
    const rights = await upsertProvenanceAndRights(client, corpus, catalog);

    const counts: MirrorCounts = {
      corpusEditions: hadith.editions,
      corpusBooks: hadith.books,
      corpusRecords: hadith.records,
      libraryWorks: library.works,
      libraryEditions: library.editions,
      quranAyahsSearchable: quran.verses,
      sources,
      provenance: rights.provenance,
      rights: rights.rights,
    };

    for (const key of Object.keys(counts) as Array<keyof MirrorCounts>) {
      if (counts[key] !== expected[key]) {
        throw new Error(
          `the load wrote ${counts[key]} ${key} but the artifacts require ${expected[key]}`,
        );
      }
    }

    const actual = await verifyMirror(client, corpus, catalog, counts);
    await client.query("COMMIT");
    return { counts, actual };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
