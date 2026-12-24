/**
 * B08 «حلقة العائلة والمعلّم» — server authorization contract tests.
 *
 * The server must never trust the client for roles: the teacher sees nothing
 * before the parent consents; the child can only submit after consent; the
 * report is for the parent or the approved teacher only; every endpoint
 * rejects an anonymous caller with 401.
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test, beforeEach } from "node:test";
import express, { type Express } from "express";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

process.env.JWT_SECRET = "ci-test-jwt-secret-key-value-32chars";
process.env.NODE_ENV = "test";

import { authenticateToken, signAccessToken } from "../server/auth.js";
import { registerFamilyCircleRoutes, resetStoreForTests } from "../server/family-circle.js";

const tempFile = path.join(os.tmpdir(), `yra-family-circle-${process.pid}.json`);

function makeApp(): Express {
  const app = express();
  app.use(express.json());
  registerFamilyCircleRoutes(app, authenticateToken);
  return app;
}

async function withServer(run: (base: string) => Promise<void>): Promise<void> {
  const server = createServer(makeApp());
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
}

const token = (userId: number, username: string) => signAccessToken({ userId, username });

async function api(base: string, method: string, route: string, userId: number | null, body?: unknown) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (userId !== null) headers.authorization = `Bearer ${token(userId, `user${userId}`)}`;
  const response = await fetch(`${base}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: response.status, json };
}

beforeEach(() => {
  process.env.FAMILY_CIRCLE_FILE = path.join(os.tmpdir(), `yra-family-circle-${Date.now()}-${Math.random()}.json`);
  resetStoreForTests();
  void tempFile;
});

test("every circle endpoint rejects an anonymous caller with 401", async () => {
  await withServer(async (base) => {
    for (const route of ["/api/mihrab/circle"]) {
      const res = await api(base, "GET", route, null);
      assert.equal(res.status, 401);
    }
    for (const route of ["/api/mihrab/circle", "/api/mihrab/circle/join", "/api/mihrab/circle/consent", "/api/mihrab/circle/submissions", "/api/mihrab/circle/review"]) {
      const res = await api(base, "POST", route, null, {});
      assert.equal(res.status, 401, `${route} must require auth`);
    }
  });
});

test("parent creates a circle and the teacher is pending until consent", async () => {
  await withServer(async (base) => {
    const parent = await api(base, "POST", "/api/mihrab/circle", 1, { childName: "سارة", focus: ["البقرة"] });
    assert.equal(parent.status, 201);
    const view = (parent.json as { view: { role: string; circle: { inviteCode: string } } }).view;
    assert.equal(view.role, "parent");
    const code = view.circle.inviteCode;
    assert.match(code, /^KNX-[A-Z0-9]{4}$/);

    const join = await api(base, "POST", "/api/mihrab/circle/join", 2, { code, role: "teacher", displayName: "الأستاذ أحمد" });
    assert.equal(join.status, 200);
    assert.equal((join.json as { pending: { status: string } }).pending.status, "pending");

    // Before consent: the teacher gets NO circle view at all.
    const before = await api(base, "GET", "/api/mihrab/circle", 2);
    assert.equal(before.status, 200);
    assert.equal((before.json as { view: unknown }).view, null);
    // The teacher cannot submit, review or read the report.
    const reviewBefore = await api(base, "POST", "/api/mihrab/circle/review", 2, { submissionId: "x" });
    assert.equal(reviewBefore.status, 403);
    const reportBefore = await api(base, "GET", "/api/mihrab/circle/report", 2);
    assert.equal(reportBefore.status, 403);

    // A non-parent cannot consent.
    const forgedConsent = await api(base, "POST", "/api/mihrab/circle/consent", 2, { target: "teacher", approve: true });
    assert.equal(forgedConsent.status, 403);

    // Parent consents → teacher now sees the circle.
    const consent = await api(base, "POST", "/api/mihrab/circle/consent", 1, { target: "teacher", approve: true });
    assert.equal(consent.status, 200);
    const teacherView = await api(base, "GET", "/api/mihrab/circle", 2);
    assert.equal((teacherView.json as { view: { role: string } }).view.role, "teacher");
  });
});

test("the child submits, the approved teacher reviews, the report exports", async () => {
  await withServer(async (base) => {
    const parent = await api(base, "POST", "/api/mihrab/circle", 1, { childName: "سارة" });
    const code = (parent.json as { view: { circle: { inviteCode: string } } }).view.circle.inviteCode;
    await api(base, "POST", "/api/mihrab/circle/join", 3, { code, role: "child", displayName: "سارة" });
    await api(base, "POST", "/api/mihrab/circle/join", 2, { code, role: "teacher", displayName: "الأستاذ" });

    // Child before consent: cannot submit.
    const early = await api(base, "POST", "/api/mihrab/circle/submissions", 3, { surah: 2, ayahFrom: 1, ayahTo: 5 });
    assert.equal(early.status, 403);

    await api(base, "POST", "/api/mihrab/circle/consent", 1, { target: "child", approve: true });
    await api(base, "POST", "/api/mihrab/circle/consent", 1, { target: "teacher", approve: true });

    const sub = await api(base, "POST", "/api/mihrab/circle/submissions", 3, { surah: 2, ayahFrom: 1, ayahTo: 5, note: "تسميع أول البقرة" });
    assert.equal(sub.status, 201);
    const submissionId = (sub.json as { submission: { id: string } }).submission.id;

    // Invalid range is rejected.
    const bad = await api(base, "POST", "/api/mihrab/circle/submissions", 3, { surah: 2, ayahFrom: 10, ayahTo: 5 });
    assert.equal(bad.status, 400);

    const review = await api(base, "POST", "/api/mihrab/circle/review", 2, { submissionId, teacherNote: "أحسنت — راعِ المد" });
    assert.equal(review.status, 200);
    assert.equal((review.json as { submission: { status: string } }).submission.status, "reviewed");

    const report = await api(base, "GET", "/api/mihrab/circle/report", 1);
    assert.equal(report.status, 200);
    const summary = (report.json as { summary: { total: number; reviewed: number } }).summary;
    assert.equal(summary.total, 1);
    assert.equal(summary.reviewed, 1);

    const csv = await api(base, "GET", "/api/mihrab/circle/report?format=csv", 2);
    assert.equal(csv.status, 200);
    assert.match(String(csv.json), /id,surah,ayahFrom,ayahTo,status/);

    // A stranger cannot read the report or consent.
    const stranger = await api(base, "GET", "/api/mihrab/circle/report", 99);
    assert.equal(stranger.status, 403);
  });
});