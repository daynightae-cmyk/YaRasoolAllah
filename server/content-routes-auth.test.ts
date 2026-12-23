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

test("GET /api/content/audio/library is public and answers an array", async () => {
  const app = createPublicContentApp();
  await withServer(app, async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/content/audio/library");
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.ok(Array.isArray(body));
    // Memory mode carries no rights evidence, so the approved library is
    // honestly empty — never padded with unverified or "coming soon" rows.
    assert.equal(body.length, 0);
  });
});

test("GET /api/content/audio/library never surfaces unapproved sources", async () => {
  const app = createPublicContentApp();
  await withServer(app, async (baseUrl) => {
    const response = await fetch(baseUrl + "/api/content/audio/library");
    assert.equal(response.status, 200);
    const body = await response.json();
    const serialized = JSON.stringify(body);
    // No placeholder states: unapproved sources are absent, not labeled.
    assert.doesNotMatch(serialized, /تحت المراجعة|قريبًا|unverified|refused/);
    for (const source of body as Array<{
      permission?: string;
      attribution?: string;
      streamAllowed?: boolean;
    }>) {
      assert.ok(
        ["terms_allow", "written_permission"].includes(source.permission ?? ""),
        "every surfaced source must be explicitly approved",
      );
      assert.ok(
        typeof source.attribution === "string" && source.attribution.length > 0,
        "every surfaced source must carry its attribution",
      );
      assert.equal(source.streamAllowed, true);
    }
  });
});
