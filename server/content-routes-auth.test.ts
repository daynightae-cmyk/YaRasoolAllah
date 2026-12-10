import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type { Express } from "express";

process.env.JWT_SECRET = "ci-test-jwt-secret-key-value-32chars";
process.env.NODE_ENV = "test";
delete process.env.DATABASE_URL;

import { createPublicContentApp } from "./create-public-content-app.js";
import { createStorage } from "./storage.js";
import { signAccessToken } from "./auth.js";
import { issueSessionCookie } from "./auth-session.js";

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

function makeToken(userId: number, username: string): string {
  return signAccessToken({ userId, username });
}

/**
 * Integration tests for SEC-1:
 * - POST /api/content/reviews requires authentication (fail-closed).
 * - reviewerId is taken from the authenticated session only; client-supplied reviewerId is ignored.
 * - GET /api/content/* stays public.
 */
test("POST /api/content/reviews without authentication is rejected with 401", async () => {
  const app = createPublicContentApp();
  await withServer(app, async (base) => {
    const res = await fetch(`${base}/api/content/reviews`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ contentType: "knowledge", contentId: "1", decision: "pending", reviewerId: 999 }),
    });
    assert.equal(res.status, 401, "unauthenticated review write must be rejected");
  });
});

test("POST /api/content/reviews with a valid authenticated session succeeds", async () => {
  const app = createPublicContentApp();
  await withServer(app, async (base) => {
    const token = makeToken(42, "reviewer-one");
    const res = await fetch(`${base}/api/content/reviews`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ contentType: "knowledge", contentId: "1", decision: "pending" }),
    });
    // Storage upsert may return 201 on success; accept 2xx as write accepted under auth.
    assert.ok(res.status === 200 || res.status === 201, `authenticated review write should be accepted, got ${res.status}`);
  });
});

test("client-supplied reviewerId is ignored; identity comes from the session only", async () => {
  const app = createPublicContentApp();
  await withServer(app, async (base) => {
    const token = makeToken(42, "reviewer-one");
    const res = await fetch(`${base}/api/content/reviews`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ contentType: "knowledge", contentId: "1", decision: "pending", reviewerId: 999 }),
    });
    assert.ok(res.status === 200 || res.status === 201, `write should still be accepted with forged reviewerId in body`);
    const body = await res.json() as { reviewerId?: number | null };
    // The persisted reviewerId must be the session user (42), not the forged 999.
    assert.equal(body.reviewerId, 42, "reviewerId must come from the authenticated session, not the request body");
  });
});

test("GET /api/content/surahs stays public and works without authentication", async () => {
  const app = createPublicContentApp();
  await withServer(app, async (base) => {
    const res = await fetch(`${base}/api/content/surahs`);
    assert.equal(res.status, 200, "public GET must remain accessible without authentication");
    const body = await res.json();
    assert.ok(Array.isArray(body), "surahs should return an array");
    // MemStorage starts empty in an isolated app; the important contract is 200 + array shape.
  });
});

test("expired or invalid JWT on POST /api/content/reviews is rejected", async () => {
  const app = createPublicContentApp();
  await withServer(app, async (base) => {
    const res = await fetch(`${base}/api/content/reviews`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer demo-token",
      },
      body: JSON.stringify({ contentType: "knowledge", contentId: "1", decision: "pending" }),
    });
    assert.equal(res.status, 403, "demo-token must be rejected");
  });
});
