/**
 * Production mirror probe.
 *
 * Exercises the same read paths the API routes use (state, hadith search,
 * book read, catalog search, work read) against the configured database and
 * prints what the database actually answers. Requires SUPABASE_DATABASE_URL and
 * SUPABASE_CA_CERT; it never prints either, and never prints full text - only
 * short excerpts, so a log of a run cannot leak corpus length into CI output.
 *
 *   npm run db:mirror:verify
 */

import { getDbPool } from "../server/db.js";
import {
  readMirrorBook,
  readMirrorState,
  readMirrorWork,
  searchMirroredHadith,
  searchMirroredLibrary,
  searchMirroredQuran,
} from "../server/content-mirror/mirror-store.js";

const COLLECTIONS = ["bukhari", "muslim", "abu-dawud", "tirmidhi", "nasai", "ibn-majah"];

function excerpt(value: string, length = 70): string {
  return value.length <= length ? value : `${value.slice(0, length)}…`;
}

async function main(): Promise<void> {
  if (!process.env.SUPABASE_DATABASE_URL?.trim() || !process.env.SUPABASE_CA_CERT?.trim()) {
    console.error("[mirror-verify] SUPABASE_DATABASE_URL and SUPABASE_CA_CERT are required.");
    process.exitCode = 2;
    return;
  }

  const state = await readMirrorState();
  if (!state.mirrored) {
    console.error("[mirror-verify] not mirrored:", state.reason);
    process.exitCode = 1;
    return;
  }
  console.log("[state]", JSON.stringify({ persistence: state.persistence, counts: state.counts, sourceCommit: state.edition?.sourceCommit, license: state.edition?.license }));

  // A vocalised query and its diacritic-free spelling must find the same records.
  const queries = ["\u0627\u0644\u0639\u0644\u0645", "\u0627\u0644\u0639\u0650\u0644\u0652\u0645", "\u0635\u0644\u0627\u0629", "\u0625\u0650\u0646\u0651\u064E\u0645\u064E\u0627"];
  for (const query of queries) {
    const result = await searchMirroredHadith(query, { limit: 3 });
    if ("unavailable" in result) {
      console.error("[search] unavailable:", result.unavailable);
      process.exitCode = 1;
      continue;
    }
    console.log(
      `[search "${query}"] method=${result.method} hits=${result.results.length}`,
      result.results.map((r) => `${r.collectionId}#${r.hadithNumber}`).join(", "),
    );
    for (const r of result.results) {
      console.log("   ", `${r.collectionId} book ${r.bookNumber} #${r.hadithNumber}`, excerpt(r.textAr));
    }
  }

  // A scoped search must stay inside the requested collection.
  const scoped = await searchMirroredHadith("\u0627\u0644\u0639\u0644\u0645", { collectionId: "bukhari", limit: 5 });
  if ("unavailable" in scoped) {
    console.error("[scoped] unavailable:", scoped.unavailable);
    process.exitCode = 1;
  } else {
    const outside = scoped.results.filter((r) => r.collectionId !== "bukhari");
    console.log(`[scoped bukhari] hits=${scoped.results.length} outsideScope=${outside.length}`);
    if (outside.length > 0) process.exitCode = 1;
  }

  // Per-collection book reads: the mirror must answer every governed collection.
  for (const collectionId of COLLECTIONS) {
    const book = await readMirrorBook(collectionId, 1, { limit: 3 });
    if ("unavailable" in book || "notFound" in book) {
      console.error(`[book ${collectionId}:1]`, "unavailable" in book ? book.unavailable : book.notFound);
      process.exitCode = 1;
      continue;
    }
    console.log(
      `[book ${collectionId}:1] records=${book.total} artifact=${book.artifactPath} sha=${book.artifactSha256.slice(0, 12)}…`,
      book.records.map((r) => `#${r.hadithNumber}`).join(", "),
    );
  }

  // Fractional numbering must come back exactly as the edition printed it.
  const fractional = await readMirrorBook("bukhari", 23, { limit: 100 });
  if ("unavailable" in fractional || "notFound" in fractional) {
    console.error("[fractional] book bukhari:23 unreadable");
    process.exitCode = 1;
  } else {
    const sub = fractional.records.filter((r) => !Number.isInteger(r.hadithNumber));
    console.log(`[fractional bukhari:23] total=${fractional.total} subNumberedInPage=${sub.length}`, sub.map((r) => r.hadithNumber).join(", "));
  }

  // Server-side Quran search over the stored Tanzil text (migration 0015).
  const quranQueries = ["\u0628\u0633\u0645 \u0627\u0644\u0644\u0647", "\u0627\u0644\u062D\u0645\u062F", "\u0631\u062D\u0645", "\u0627\u0644\u0645\u0635\u0631\u0627\u0628"];
  for (const query of quranQueries) {
    const result = await searchMirroredQuran(query, { limit: 3 });
    if ("unavailable" in result) {
      console.error(`[quran "${query}"] unavailable:`, result.unavailable);
      process.exitCode = 1;
      continue;
    }
    console.log(
      `[quran "${query}"] method=${result.method} total=${result.totalMatches} page=${result.results.length}`,
      result.results.map((v) => `${v.surahNumber}:${v.ayahNumber}`).join(", "),
    );
    for (const verse of result.results) {
      // The served text must be the vocalised stored text, never the folded copy.
      if (!/[\u064B-\u0652]/u.test(verse.textAr) && verse.surahNumber !== 112) {
        console.error(`[quran "${query}"] ${verse.surahNumber}:${verse.ayahNumber} came back without harakat`);
        process.exitCode = 1;
      }
      console.log("   ", `${verse.surahNumber}:${verse.ayahNumber}`, excerpt(verse.textAr));
    }
  }

  const catalogSearches = ["\u0627\u0644\u0643\u062A\u0627\u0628", "\u0627\u0644\u0634\u0627\u0641\u0639\u064A", "\u0627\u0644\u0637\u0628\u0631\u064A", "Tabari", "\u062D\u0646\u0628\u0644", "\u0627\u0644\u0632\u0647\u0631\u064A"];
  for (const query of catalogSearches) {
    const result = await searchMirroredLibrary(query, { limit: 3 });
    if ("unavailable" in result) {
      console.error("[library] unavailable:", result.unavailable);
      process.exitCode = 1;
      continue;
    }
    console.log(
      `[library "${query}"] method=${result.method} hits=${result.results.length}`,
      result.results
        .map((w) => `${w.id} [${w.titleAr === null ? "no arabic title" : "arabic title"}]${w.authorAr ? " by author" : ""}`)
        .join(", "),
    );
  }

  const work = await readMirrorWork("openiti_work_0204Shafici.Risala");
  if ("unavailable" in work || "notFound" in work) {
    console.error("[work] unreadable");
    process.exitCode = 1;
  } else {
    console.log(
      "[work]",
      JSON.stringify({
        id: work.work.id,
        titleAr: work.work.titleAr,
        titleEn: work.work.titleEn,
        deathHijriRecorded: work.work.deathHijriRecorded,
        deathHijriAh: work.work.deathHijriAh,
        editionRows: work.editions.length,
        rights: work.work.rights,
      }),
    );
  }

  const proseWork = await readMirrorWork("seed_W029");
  if (!("unavailable" in proseWork) && !("notFound" in proseWork)) {
    console.log(
      "[work seed_W029]",
      JSON.stringify({
        deathHijriRecorded: proseWork.work.deathHijriRecorded,
        deathHijriAh: proseWork.work.deathHijriAh,
        hasDigitalVersion: proseWork.work.hasDigitalVersion,
        rights: proseWork.work.rights,
      }),
    );
  }

  // The substring layer must not fall back to reading every row. Migration 0016
  // adds gin trigram indexes; this reports the plan the database actually picks
  // and how long it took, so a regression to a sequential scan fails here.
  const TRGM_INDEXES = [
    "hadith_corpus_records_text_plain_trgm_idx",
    "library_works_search_plain_trgm_idx",
    "quran_ayahs_text_plain_trgm_idx",
  ];
  const pool = getDbPool();
  const present = await pool.query<{ indexname: string }>(
    `SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname = ANY($1)`,
    [TRGM_INDEXES],
  );
  console.log("[trigram indexes]", JSON.stringify({ found: present.rows.map((r) => r.indexname), expected: TRGM_INDEXES }));
  if (present.rows.length !== TRGM_INDEXES.length) {
    console.error("[trigram] missing indexes - run npm run db:migrate");
    process.exitCode = 1;
  }

  // A query that matches nothing: this is what a mistyped search produces, and
  // it is the worst case for an unindexed ILIKE.
  const FALLBACK_PROBES: Array<{ label: string; sql: string; index: string }> = [
    {
      label: "hadith no-match fallback",
      index: TRGM_INDEXES[0],
      sql: `EXPLAIN (ANALYZE, TIMING on, FORMAT JSON)
        SELECT r.id FROM hadith_corpus_records r
          JOIN hadith_corpus_books b ON b.collection_id = r.collection_id AND b.book_number = r.book_number
         WHERE r.text_plain ILIKE '%' || $1 || '%'
         ORDER BY r.collection_id, r.hadith_number LIMIT 10`,
    },
    {
      label: "quran substring count",
      index: TRGM_INDEXES[2],
      sql: `EXPLAIN (ANALYZE, TIMING on, FORMAT JSON)
        SELECT count(*)::int FROM quran_ayahs WHERE text_plain ILIKE '%' || $1 || '%'`,
    },
    {
      label: "library substring count",
      index: TRGM_INDEXES[1],
      sql: `EXPLAIN (ANALYZE, TIMING on, FORMAT JSON)
        SELECT count(*)::int FROM library_works WHERE search_plain ILIKE '%' || $1 || '%'`,
    },
  ];
  for (const probe of FALLBACK_PROBES) {
    // EXPLAIN (FORMAT JSON) returns one row whose column is literally "QUERY PLAN".
    const result = await pool.query<Record<string, unknown>>(probe.sql, ["لم يوجد قط مثل هذا"]);
    const rawPlan = result.rows[0]?.["QUERY PLAN"];
    const plan = Array.isArray(rawPlan) ? (rawPlan[0] as Record<string, unknown>) : undefined;
    const flat = JSON.stringify(plan ?? {});
    const executionMs = Number((plan as { "Execution Time"?: number })?.["Execution Time"] ?? -1);
    const usedTrigram = flat.includes(probe.index);
    const sequential = flat.includes("Seq Scan");
    console.log(
      `[plan ${probe.label}] trigram=${usedTrigram} seqScan=${sequential} execMs=${executionMs.toFixed(1)}`,
    );
    if (!usedTrigram || sequential) {
      console.error(`[plan ${probe.label}] the substring layer is not using ${probe.index}`);
      process.exitCode = 1;
    }
  }

  console.log(process.exitCode ? "[mirror-verify] FAIL" : "[mirror-verify] OK");
}

main().catch((error: unknown) => {
  console.error("[mirror-verify] failed:", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
