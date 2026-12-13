/**
 * Regression lock for the production outage of 2026-12-14: every
 * `/api/content/*` route answered `FUNCTION_INVOCATION_FAILED` (HTTP 500)
 * on Vercel because `api/public.ts` built the app at module load and
 * `server/storage.ts` threw in production when no database URL was set.
 *
 * This test simulates that exact cold start — NODE_ENV=production, no
 * SUPABASE_DATABASE_URL/DATABASE_URL — and asserts the function module
 * loads and answers real 200 JSON for the governed content reads.
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

// Empty strings count as "defined", so loadLocalEnv() will not refill them.
process.env.NODE_ENV = "production";
process.env.JWT_SECRET = "";
process.env.SUPABASE_DATABASE_URL = "";
process.env.DATABASE_URL = "";
process.env.SUPABASE_CA_CERT = "";

const { default: handler, reconstructContentApiUrl } = await import("../api/public.ts");

test("reconstructContentApiUrl maps __content_path back to /api/content/*", () => {
  assert.equal(
    reconstructContentApiUrl("/api/public?__content_path=status"),
    "/api/content/status",
  );
  assert.equal(
    reconstructContentApiUrl("/api/public?__content_path=quran/surahs&sura=1"),
    "/api/content/quran/surahs?sura=1",
  );
  assert.equal(reconstructContentApiUrl("/api/public?__content_path=../etc"), null);
  assert.equal(reconstructContentApiUrl("/api/public"), null);
});

test("api/public.ts cold-starts under production without database env and serves governed content", async () => {
  const server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;
  try {
    const status = await fetch(`${base}/api/public?__content_path=status`);
    assert.equal(status.status, 200, "content status must answer 200, not 500");
    assert.match(status.headers.get("content-type") ?? "", /application\/json/);
    const statusBody = (await status.json()) as {
      scope: string;
      persistence: string;
      quran: { surahCount: number; ayahCount: number; complete: boolean };
    };
    assert.equal(statusBody.scope, "governed_public_content");
    assert.equal(statusBody.persistence, "memory");
    assert.equal(statusBody.quran.surahCount, 114);
    assert.equal(statusBody.quran.ayahCount, 6236);
    assert.equal(statusBody.quran.complete, true);

    const surahs = await fetch(`${base}/api/public?__content_path=quran/surahs`);
    assert.equal(surahs.status, 200);
    const surahRows = (await surahs.json()) as unknown[];
    assert.equal(surahRows.length, 114);

    const hadithStatus = await fetch(`${base}/api/public?__content_path=hadith/status`);
    assert.equal(hadithStatus.status, 200);

    const badPath = await fetch(`${base}/api/public?__content_path=..%2Fsecret`);
    assert.equal(badPath.status, 404);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
