import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type { Express } from "express";

process.env.JWT_SECRET = "ci-test-jwt-secret-key-value-32chars";
process.env.NODE_ENV = "test";
delete process.env.SUPABASE_DATABASE_URL;

const { createApiApp } = await import("./create-app.js");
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

/**
 * Every probe is validation-first or storage-local, so the contract test never
 * depends on an upstream provider being reachable.
 */
const PUBLIC_ROUTE_PROBES = [
  { method: "GET", path: "/api/content/status" },
  { method: "GET", path: "/api/content/surahs" },
  { method: "GET", path: "/api/content/quran/surahs" },
  { method: "GET", path: "/api/content/hadith/collections" },
  { method: "GET", path: "/api/content/knowledge" },
  { method: "GET", path: "/api/content/hadith/status" },
  { method: "GET", path: "/api/content/mirror/status" },
  { method: "GET", path: "/api/content/mirror/quran/search?q=%D8%A8%D8%B3%D9%85%20%D8%A7%D9%84%D9%84%D9%87" },
  { method: "GET", path: "/api/content/mirror/hadith/search?q=%D8%A7%D9%84%D8%B9%D9%84%D9%85" },
  { method: "GET", path: "/api/content/mirror/hadith/bukhari/books/1" },
  { method: "GET", path: "/api/content/mirror/library/search?q=%D8%A7%D9%84%D9%83%D8%AA%D8%A7%D8%A8" },
  { method: "GET", path: "/api/content/mirror/library/work/openiti_work_0011CamirIbnTufayl.Diwan" },
  { method: "GET", path: "/api/content/quran/tafsir" },
  { method: "GET", path: "/api/content/quran/translation" },
  { method: "GET", path: "/api/content/library/search" },
  { method: "GET", path: "/api/content/audio/library" },
  { method: "POST", path: "/api/content/assistant", body: {} },
] as const;

async function probe(base: string, entry: (typeof PUBLIC_ROUTE_PROBES)[number]) {
  const response = await fetch(`${base}${entry.path}`, {
    method: entry.method,
    headers: "body" in entry ? { "content-type": "application/json" } : undefined,
    body: "body" in entry ? JSON.stringify(entry.body) : undefined,
  });
  const text = await response.text();
  let code: unknown = null;
  try {
    code = (JSON.parse(text) as { code?: unknown }).code ?? null;
  } catch {
    // Non-JSON answers are fine; only the missing-route marker matters.
  }
  return { status: response.status, code };
}

async function assertContract(base: string, label: string): Promise<void> {
  for (const entry of PUBLIC_ROUTE_PROBES) {
    const result = await probe(base, entry);
    assert.notEqual(
      result.code,
      "API_ROUTE_NOT_FOUND",
      `${label}: ${entry.method} ${entry.path} must be mounted by the public route contract`,
    );
  }

  const translation = await fetch(`${base}/api/content/quran/translation`);
  assert.equal(translation.status, 400, `${label}: QuranEnc translation validates its query`);
  assert.match(translation.headers.get("content-type") ?? "", /application\/json/);
  const body = (await translation.json()) as { message: string };
  assert.equal(body.message, "حدد سورة من 1 إلى 114 وترجمة معتمدة داخل المنصة.");

  const status = await fetch(`${base}/api/content/status`);
  assert.equal(status.status, 200, `${label}: content status answers 200`);
  const statusBody = (await status.json()) as {
    scope?: string;
    quran?: { source?: string; complete?: boolean; ayahCount?: number };
    hadith?: { fullCorpusAvailable?: boolean };
    audio?: { provider?: string };
  };
  assert.equal(statusBody.scope, "governed_public_content");
  assert.equal(statusBody.quran?.source, "tanzil");
  assert.equal(typeof statusBody.quran?.complete, "boolean");
  assert.equal(typeof statusBody.quran?.ayahCount, "number");
  assert.equal(statusBody.hadith?.fullCorpusAvailable, false);
  assert.equal(statusBody.audio?.provider, "MP3Quran.net");

  const flat = await fetch(`${base}/api/content/surahs`);
  const namespaced = await fetch(`${base}/api/content/quran/surahs`);
  assert.equal(namespaced.status, 200, `${label}: namespaced Quran surahs answer 200`);
  assert.deepEqual(await namespaced.json(), await flat.json());
}

test("the public route contract is mounted on the application server", async () => {
  await withServer(createApiApp(), (base) => assertContract(base, "api"));
});

test("the public route contract is mounted on the public content server", async () => {
  await withServer(createPublicContentApp(), (base) => assertContract(base, "public-content"));
});

test("both factories answer the same public contract", async () => {
  const rows: Array<Record<string, { status: number; code: unknown }>> = [];
  for (const app of [createApiApp(), createPublicContentApp()]) {
    const row: Record<string, { status: number; code: unknown }> = {};
    await withServer(app, async (base) => {
      for (const entry of PUBLIC_ROUTE_PROBES) {
        row[`${entry.method} ${entry.path}`] = await probe(base, entry);
      }
    });
    rows.push(row);
  }
  assert.deepEqual(rows[0], rows[1]);
});
