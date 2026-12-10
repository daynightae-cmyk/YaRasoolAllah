import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type { Express } from "express";

process.env.JWT_SECRET = "ci-test-jwt-secret-key-value-32chars";
process.env.NODE_ENV = "test";
delete process.env.DATABASE_URL;
delete process.env.SUPABASE_DATABASE_URL;
delete process.env.SUPABASE_CA_CERT;

import { createPublicContentApp } from "./create-public-content-app.js";
import { signAccessToken } from "./auth.js";

async function withServer(app: Express, run: (base: string) => Promise<void>): Promise<void> {
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run("http://127.0.0.1:" + port);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()),
    );
  }
}

function makeToken(userId: number, username: string): string {
  return signAccessToken({ userId, username });
}

test("POST /api/content/reviews without authentication is rejected with 401", async () => {
  const app = createPublicContentApp();
  await withServer(app, async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/content/reviews", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contentType: "knowledge",
        contentId: "1",
        decision: "pending",
        reviewerId: 999,
      }),
    });
    assert.equal(response.status, 401);
  });
});

test("POST /api/content/reviews with a valid authenticated session succeeds", async () => {
  const app = createPublicContentApp();
  await withServer(app, async (baseUrl) => {
    const token = makeToken(42, "reviewer-one");
    const response = await fetch(baseUrl + "/api/content/reviews", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + token,
      },
      body: JSON.stringify({
        contentType: "knowledge",
        contentId: "1",
        decision: "pending",
      }),
    });
    assert.equal(response.status, 201);
  });
});

test("client-supplied reviewerId is ignored; identity comes from the authenticated session", async () => {
  const app = createPublicContentApp();
  await withServer(app, async (baseUrl) => {
    const token = makeToken(42, "reviewer-one");
    const response = await fetch(baseUrl + "/api/content/reviews", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + token,
      },
      body: JSON.stringify({
        contentType: "knowledge",
        contentId: "1",
        decision: "pending",
        reviewerId: 999,
      }),
    });
    assert.equal(response.status, 201);
    const body = await response.json() as { reviewerId?: number | null };
    assert.equal(body.reviewerId, 42);
  });
});

test("GET /api/content/surahs remains public", async () => {
  const app = createPublicContentApp();
  await withServer(app, async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/content/surahs");
    assert.equal(response.status, 200);
    assert.ok(Array.isArray(await response.json()));
  });
});

test("invalid bearer tokens cannot write content reviews", async () => {
  const app = createPublicContentApp();
  await withServer(app, async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/content/reviews", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer demo-token",
      },
      body: JSON.stringify({
        contentType: "knowledge",
        contentId: "1",
        decision: "pending",
      }),
    });
    assert.equal(response.status, 403);
  });
});
