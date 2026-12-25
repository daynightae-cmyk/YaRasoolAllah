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
import {
  JsonFamilyCircleStore,
  registerFamilyCircleRoutes,
  resetStoreForTests,
  setFamilyCircleStore,
  type FamilyCircleStore,
} from "../server/family-circle.js";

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

test("two families are isolated: nobody reads or writes another family's records", async () => {
  await withServer(async (base) => {
    // Family A: parent 1, child 3, teacher 2.
    const famA = await api(base, "POST", "/api/mihrab/circle", 1, { childName: "سارة" });
    const codeA = (famA.json as { view: { circle: { inviteCode: string } } }).view.circle.inviteCode;
    await api(base, "POST", "/api/mihrab/circle/join", 3, { code: codeA, role: "child", displayName: "سارة" });
    await api(base, "POST", "/api/mihrab/circle/join", 2, { code: codeA, role: "teacher", displayName: "الأستاذ" });
    await api(base, "POST", "/api/mihrab/circle/consent", 1, { target: "child", approve: true });
    await api(base, "POST", "/api/mihrab/circle/consent", 1, { target: "teacher", approve: true });

    // Family B: parent 50, child 51, teacher 52.
    const famB = await api(base, "POST", "/api/mihrab/circle", 50, { childName: "عمر" });
    const codeB = (famB.json as { view: { circle: { inviteCode: string } } }).view.circle.inviteCode;
    await api(base, "POST", "/api/mihrab/circle/join", 51, { code: codeB, role: "child", displayName: "عمر" });
    await api(base, "POST", "/api/mihrab/circle/join", 52, { code: codeB, role: "teacher", displayName: "الأستاذ ب" });
    await api(base, "POST", "/api/mihrab/circle/consent", 50, { target: "child", approve: true });
    await api(base, "POST", "/api/mihrab/circle/consent", 50, { target: "teacher", approve: true });

    // Family A's child submits one recitation.
    const subA = await api(base, "POST", "/api/mihrab/circle/submissions", 3, { surah: 2, ayahFrom: 1, ayahTo: 3 });
    assert.equal(subA.status, 201);
    const subIdA = (subA.json as { submission: { id: string } }).submission.id;

    // Family B's teacher cannot review family A's submission.
    const crossReview = await api(base, "POST", "/api/mihrab/circle/review", 52, { submissionId: subIdA, teacherNote: "x" });
    assert.equal(crossReview.status, 404, "foreign submission is invisible to another family's teacher");

    // Family B's parent cannot read family A's report (their own circle has no submissions).
    const reportB = await api(base, "GET", "/api/mihrab/circle/report", 50);
    assert.equal(reportB.status, 200);
    assert.equal((reportB.json as { summary: { total: number } }).summary.total, 0);

    // Family B's teacher sees only family B's circle view; family A's name never appears.
    const viewB = await api(base, "GET", "/api/mihrab/circle", 52);
    assert.equal((viewB.json as { view: { circle: { childName: string } } }).view.circle.childName, "عمر");
    assert.ok(!JSON.stringify(viewB.json).includes("سارة"));

    // A family B member cannot consent on family A's circle (they only own their own).
    const consentB = await api(base, "POST", "/api/mihrab/circle/consent", 52, { target: "child", approve: false });
    assert.equal(consentB.status, 403);

    // Family A's report still shows exactly its own one submission.
    const reportA = await api(base, "GET", "/api/mihrab/circle/report", 1);
    assert.equal((reportA.json as { summary: { total: number } }).summary.total, 1);
    assert.equal((reportA.json as { submissions: Array<{ id: string }> }).submissions[0].id, subIdA);

    // A brand-new stranger sees no circle at all.
    const strangerView = await api(base, "GET", "/api/mihrab/circle", 777);
    assert.equal(strangerView.status, 200);
    assert.equal((strangerView.json as { view: unknown }).view, null);
  });
});

test("the store contract is backend-agnostic (JSON store in tests, PostgreSQL in production)", async () => {
  const store = new JsonFamilyCircleStore();
  setFamilyCircleStore(store);
  try {
    const created = await store.createCircle({ parentId: 1, parentName: "ولي", childName: "سارة", focus: ["البقرة"], familyNote: "ملاحظة" });
    assert.match(created.circle.inviteCode, /^KNX-[A-Z0-9]{4}$/);
    assert.equal(await store.join(created.circle.id, 2, "teacher", "معلم"), true);
    assert.equal(await store.join(created.circle.id, 9, "teacher", "معلم آخر"), false, "a taken slot refuses another user");
    await store.setConsent(created.circle.id, "teacher", true);
    const found = await store.findForUser(2);
    assert.equal(found?.circle.teacherStatus, "approved");
    const other = await store.findForUser(9);
    assert.equal(other, null, "a refused joiner finds no circle");
  } finally {
    setFamilyCircleStore(null);
  }
});