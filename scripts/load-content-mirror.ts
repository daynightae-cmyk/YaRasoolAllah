/**
 * Content mirror runner.
 *
 * Copies the governed corpora that ship in this repository into the
 * PostgreSQL content store (migration 0009) and prints the verified counts.
 * Requires SUPABASE_DATABASE_URL and SUPABASE_CA_CERT; it never prints either.
 *
 *   npm run db:mirror
 */

import { getDbPool } from "../server/db.js";
import { loadContentMirror } from "../server/content-mirror/mirror-load.js";

async function main(): Promise<void> {
  if (!process.env.SUPABASE_DATABASE_URL?.trim() || !process.env.SUPABASE_CA_CERT?.trim()) {
    console.error("[mirror] SUPABASE_DATABASE_URL and SUPABASE_CA_CERT are required.");
    process.exitCode = 2;
    return;
  }

  const pool = getDbPool();
  try {
    const result = await loadContentMirror(pool);
    console.log(
      "[mirror] WRITTEN " +
        JSON.stringify({
          corpusEditions: result.counts.corpusEditions,
          corpusBooks: result.counts.corpusBooks,
          corpusRecords: result.counts.corpusRecords,
          libraryWorks: result.counts.libraryWorks,
          libraryEditions: result.counts.libraryEditions,
          quranAyahsSearchable: result.counts.quranAyahsSearchable,
          sources: result.counts.sources,
          provenance: result.counts.provenance,
        }),
    );
    console.log("[mirror] VERIFIED_IN_DATABASE " + JSON.stringify(result.actual));
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("[mirror] failed:", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
