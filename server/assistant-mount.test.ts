import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type { Express } from "express";

process.env.JWT_SECRET = "ci-test-jwt-secret-key-value-32chars";
process.env.NODE_ENV = "test";
delete process.env.SUPABASE_DATABASE_URL;
delete process.env.NVIDIA_API_KEY;
delete process.env.NVIDIA_BASE_URL;
delete process.env.NVIDIA_CHAT_MODEL;

const { createApiApp } = await import("./create-app.js");
const { createPublicContentApp } = await import("./create-public-content-app.js");

async function withServer(app: Express, run: (base: string) => Promise<void>): Promise<void> {
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

async function assertAssistantMounted(base: string): Promise<void> {
  const invalid = await fetch(`${base}/api/content/assistant`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.equal(invalid.status, 400);
  assert.match(invalid.headers.get("content-type") ?? "", /application\/json/);
  const invalidBody = (await invalid.json()) as { message: string };
  assert.equal(invalidBody.message, "الطلب غير صالح.");

  const unconfigured = await fetch(`${base}/api/content/assistant`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "مرحبًا" }], locale: "ar" }),
  });
  assert.equal(unconfigured.status, 503);
  assert.match(unconfigured.headers.get("content-type") ?? "", /application\/json/);
  const unconfiguredBody = (await unconfigured.json()) as { message: string };
  assert.equal(unconfiguredBody.message, "خدمة المساعد غير مهيأة على الخادم بعد.");
}

test("assistant route is mounted on the application server", async () => {
  await withServer(createApiApp(), assertAssistantMounted);
});

test("assistant route is mounted on the public content server", async () => {
  await withServer(createPublicContentApp(), assertAssistantMounted);
});