import { ensureDatabaseSchema } from "../server/schema-bootstrap.js";
import { getDbPool } from "../server/db.js";
import { storage } from "../server/storage.js";
import { seedDatabase } from "../server/seed.js";

function count(row: Record<string, unknown>, key: string): number {
  const value = Number(row[key]);
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error("Invalid database count returned for " + key);
  }
  return value;
}

async function main(): Promise<void> {
  if (!process.env.SUPABASE_DATABASE_URL?.trim() || !process.env.SUPABASE_CA_CERT?.trim()) {
    throw new Error("SUPABASE_DATABASE_URL and SUPABASE_CA_CERT are required.");
  }

  await ensureDatabaseSchema();
  await seedDatabase(storage);

  const pool = getDbPool();
  try {
    const result = await pool.query<Record<string, unknown>>(
      "SELECT " +
      "(SELECT count(*) FROM public.users)::int AS users, " +
      "(SELECT count(*) FROM public.progress)::int AS progress, " +
      "(SELECT count(*) FROM public.bookmarks)::int AS bookmarks, " +
      "(SELECT count(*) FROM public.prayer_times)::int AS prayer_times, " +
      "(SELECT count(*) FROM public.quran_surahs)::int AS quran_surahs, " +
      "(SELECT count(*) FROM public.quran_ayahs)::int AS quran_ayahs, " +
      "(SELECT count(*) FROM public.hadith_collections)::int AS hadith_collections, " +
      "(SELECT count(*) FROM public.hadith_records)::int AS hadith_records, " +
      "(SELECT count(*) FROM public.knowledge_entries)::int AS knowledge_entries, " +
      "(SELECT count(*) FROM public.content_reviews)::int AS content_reviews, " +
      "(SELECT count(*) FROM public.hadith_records WHERE content_availability <> 'development_sample')::int AS non_sample_hadith_records, " +
      "(SELECT count(*) FROM public.hadith_collections WHERE is_available)::int AS available_hadith_collections",
    );
    const row = result.rows[0];
    if (!row) throw new Error("Database count query returned no row.");

    const counts = {
      users: count(row, "users"),
      progress: count(row, "progress"),
      bookmarks: count(row, "bookmarks"),
      prayer_times: count(row, "prayer_times"),
      quran_surahs: count(row, "quran_surahs"),
      quran_ayahs: count(row, "quran_ayahs"),
      hadith_collections: count(row, "hadith_collections"),
      hadith_records: count(row, "hadith_records"),
      knowledge_entries: count(row, "knowledge_entries"),
      content_reviews: count(row, "content_reviews"),
      non_sample_hadith_records: count(row, "non_sample_hadith_records"),
      available_hadith_collections: count(row, "available_hadith_collections"),
    };

    if (counts.quran_surahs !== 114 || counts.quran_ayahs !== 6236) {
      throw new Error("Quran seed verification failed: expected 114 surahs and 6236 ayahs.");
    }
    if (counts.hadith_collections !== 7 || counts.hadith_records < 1) {
      throw new Error("Hadith seed verification failed: expected seven collections and labelled development samples.");
    }
    if (counts.knowledge_entries < 1) {
      throw new Error("Knowledge registry seed verification failed.");
    }
    if (counts.non_sample_hadith_records !== 0 || counts.available_hadith_collections !== 0) {
      throw new Error("Hadith availability guard failed: unlicensed or incomplete corpus was marked available.");
    }

    console.log("[seed] VERIFIED_COUNTS " + JSON.stringify(counts));
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error("[seed] failed:", message);
  process.exitCode = 1;
});
