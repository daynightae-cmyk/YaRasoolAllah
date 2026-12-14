/**
 * Content mirror status runner.
 *
 * Read-only: reports what the mirror actually holds (counts, licence, pinned
 * commit) or why it cannot answer. Requires SUPABASE_DATABASE_URL and
 * SUPABASE_CA_CERT; it never prints either.
 *
 *   npm run db:mirror:status
 */

import { readMirrorState } from "../server/content-mirror/mirror-store.js";

async function main(): Promise<void> {
  if (!process.env.SUPABASE_DATABASE_URL?.trim() || !process.env.SUPABASE_CA_CERT?.trim()) {
    console.error("[mirror] SUPABASE_DATABASE_URL and SUPABASE_CA_CERT are required.");
    process.exitCode = 2;
    return;
  }

  const state = await readMirrorState();
  console.log(JSON.stringify(state, null, 2));
  if (!state.mirrored) {
    console.error("[mirror] not available: " + (state.reason ?? "unknown"));
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error("[mirror] status failed:", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
