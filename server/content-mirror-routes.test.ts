/**
 * Content mirror routes in memory mode.
 *
 * With no database configured the mirror does not exist. These tests pin the
 * posture that makes that honest: the routes are mounted, validation runs, and
 * an unanswered search is a 503 with a stated reason - never a 200 with an
 * empty list, and never a fallback to a different corpus.
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type { Express } from "express";

process.env.JWT_SECRET = "ci-test-jwt-secret-key-value-32chars";
process.env.NODE_ENV = "test";
delete process.env.SUPABASE_DATABASE_URL;

const { createPublicContentApp } = await import("./create-public-content-app.js");

async function withServer(app: Express, run: (base: string) => Promise<void>): Promise<void> {
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test("the mirror routes are mounted and report memory mode honestly", async () => {
  await withServer(createPublicContentApp(), async (base) => {
    const status = await fetch(`${base}/api/content/mirror/status`);
    assert.equal(status.status, 200);
    const body = (await status.json()) as {
      persistence: string;
      mirrored: boolean;
      counts?: unknown;
      reason: string;
    };
    assert.equal(body.persistence, "memory");
    assert.equal(body.mirrored, false);
    assert.equal(body.counts, undefined, "memory mode must not report counts it does not have");
    assert.ok(body.reason.length > 30, "the reason must be stated in plain terms");

    // A search the mirror cannot answer is a 503 with the reason, not an empty 200.
    const search = await fetch(`${base}/api/content/mirror/hadith/search?q=${encodeURIComponent("\u0627\u0644\u0639\u0644\u0645")}`);
    assert.equal(search.status, 503);
    const searchBody = (await search.json()) as { status: string; message: string };
    assert.equal(searchBody.status, "mirror_unavailable");
    assert.equal(searchBody.message, body.reason);

    const library = await fetch(`${base}/api/content/mirror/library/search?q=${encodeURIComponent("\u0627\u0644\u0643\u062A\u0627\u0628")}`);
    assert.equal(library.status, 503);
    assert.equal(((await library.json()) as { status: string }).status, "mirror_unavailable");

    const book = await fetch(`${base}/api/content/mirror/hadith/bukhari/books/1`);
    assert.equal(book.status, 503);

    const quran = await fetch(`${base}/api/content/mirror/quran/search?q=${encodeURIComponent("\u0628\u0633\u0645 \u0627\u0644\u0644\u0647")}`);
    assert.equal(quran.status, 503, "memory mode must not pretend a Quran search surface exists");
    assert.equal(((await quran.json()) as { status: string }).status, "mirror_unavailable");

    const work = await fetch(`${base}/api/content/mirror/library/work/openiti_work_0011CamirIbnTufayl.Diwan`);
    assert.equal(work.status, 503);
  });
});

test("the mirror routes validate their input before touching storage", async () => {
  await withServer(createPublicContentApp(), async (base) => {
    const tooShort = await fetch(`${base}/api/content/mirror/hadith/search?q=a`);
    assert.equal(tooShort.status, 400);
    assert.match(((await tooShort.json()) as { message: string }).message, /\u062D\u0631\u0641\u064A\u0646/);

    const missingQuery = await fetch(`${base}/api/content/mirror/hadith/search`);
    assert.equal(missingQuery.status, 400);

    const badCollection = await fetch(`${base}/api/content/mirror/hadith/search?q=${encodeURIComponent("\u0627\u0644\u0639\u0644\u0645")}&collection=not-a-book`);
    assert.equal(badCollection.status, 400);

    const badLimit = await fetch(`${base}/api/content/mirror/hadith/search?q=${encodeURIComponent("\u0627\u0644\u0639\u0644\u0645")}&limit=999`);
    assert.equal(badLimit.status, 400);

    const badBook = await fetch(`${base}/api/content/mirror/hadith/bukhari/books/abc`);
    assert.equal(badBook.status, 400);

    const unknownCollection = await fetch(`${base}/api/content/mirror/hadith/muatta/books/1`);
    assert.equal(unknownCollection.status, 400, "only the six registered collections are addressable");
  });
});

test("the hadith status route reports the mirror state alongside its blocker", async () => {
  await withServer(createPublicContentApp(), async (base) => {
    const response = await fetch(`${base}/api/content/hadith/status`);
    assert.equal(response.status, 200);
    const body = (await response.json()) as {
      fullCorpusAvailable: boolean;
      fullCorpusBlocker: string;
      mirror: { mirrored: boolean; persistence?: string; reason?: string };
    };
    assert.equal(body.fullCorpusAvailable, false);
    assert.equal(body.fullCorpusBlocker, "editorial_review");
    assert.equal(body.mirror.mirrored, false);
    assert.equal(body.mirror.persistence, "memory");
  });
});
