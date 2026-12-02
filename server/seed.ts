/**
 * Seed script — placeholder for Islamic content seeding.
 *
 * In production with DATABASE_URL, this is where content would be inserted
 * into Postgres. In development (MemStorage), content is served from local
 * source files (hadithData.ts, islamicContent.ts, quranCorpus.ts) directly
 * by the client, so no server-side seed is required for the client to work.
 *
 * This file exists so that `server/index.ts` can call a single seed hook at
 * startup without failing when DATABASE_URL is absent.
 */
export async function seedDatabase(): Promise<void> {
  console.log("[seed] Islamic content served from local source files (no DB seed required in dev)");
}
