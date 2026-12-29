/**
 * Account-backed personal-state sync contract.
 *
 * The institution store mirrors its personal state to the signed-in account so
 * a new device recovers it. This locks the server side down with real HTTP:
 *  - the state is only reachable with a valid session (anonymous -> 401)
 *  - a PUT/GET round-trips the exact blob
 *  - two users never see each other's state
 *  - the blob is opaque but bounded (the server does not invent a shape);
 *    the khatma/kids sections ride the same document, and a section-sized
 *    body (past the global 64kb) is accepted on this route alone
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type { Express } from "express";

process.env.JWT_SECRET = "ci-test-jwt-secret-key-value-32chars";
process.env.NODE_ENV = "test";
delete process.env.SUPABASE_DATABASE_URL;

const { createApiApp } = await import("./create-app.js");
const { SESSION_COOKIE } = await import("./cookies.js");

async function withServer(app: Express, run: (base: string) => Promise<void>): Promise<void> {
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
}

function sessionCookie(response: Response): string {
  const raw = response.headers.getSetCookie?.() ?? [];
  const found = raw.find((value) => value.startsWith(`${SESSION_COOKIE}=`));
  assert.ok(found, `expected a ${SESSION_COOKIE} Set-Cookie header, saw ${JSON.stringify(raw)}`);
  return found!.split(";")[0];
}

async function register(base: string, tag: string): Promise<string> {
  const unique = `sync-${tag}-${randomBytes(4).toString("hex")}`;
  const res = await fetch(`${base}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: unique, email: `${unique}@example.com`, password: "long-enough-pass" }),
  });
  assert.equal(res.status, 201);
  return sessionCookie(res);
}

test("personal state requires a session", async () => {
  await withServer(createApiApp(), async (base) => {
    const get = await fetch(`${base}/api/user/state`);
    assert.equal(get.status, 401);
    const put = await fetch(`${base}/api/user/state`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ theme: "light" }),
    });
    assert.equal(put.status, 401);
  });
});

test("personal state round-trips and is isolated per user", async () => {
  await withServer(createApiApp(), async (base) => {
    const a = await register(base, "a");
    const b = await register(base, "b");

    // An empty account reports no state to recover.
    const emptyA = await fetch(`${base}/api/user/state`, { headers: { cookie: a } });
    assert.equal(emptyA.status, 200);
    assert.deepEqual(await emptyA.json(), { state: null, updatedAt: null });

    // A full personal-state blob (the shape the institution store persists),
    // including the device's last-meaningful-write clock used for
    // last-write-wins reconciliation, plus the two section stores that ride
    // the same document: the khatma plan and both kids ledgers (the Kids
    // Worlds gallery travels only as metadata — artwork data stays local).
    const blob = {
      theme: "dark",
      lang: "ar",
      favorites: [{ id: "library:work-1", title: "ابن هشام", path: "/library/work/x", at: 1 }],
      notes: [{ id: "n-1", title: "نقطة", body: "متن", at: 2 }],
      tasbih: { count: 33, dhikr: "سبحان الله" },
      locationId: "eg-cai",
      readingProgress: [{ id: "work-1", versionId: "v1", page: 7, total: 20, at: 3 }],
      lastLocalWriteAt: 1735400000000,
      mihrabKhatma: {
        templateId: "arbain",
        mode: "qiraah",
        completed: [1, 2, 3],
        paused: false,
        reminderEnabled: true,
        reminderTime: "21:30",
        startedAt: 1735400000000,
      },
      kidsProgress: {
        worlds: {
          v: 1,
          dates: 5,
          events: [{ t: 1735400000000, world: "quran", kind: "ayah-read", ref: "1:1" }],
          counts: { "ayah-read": 1 },
          uniq: { "ayah-read": ["1:1"] },
          memorized: { "2:255": { box: 2, next: 1735500000000 } },
          badges: ["first-steps"],
          gallery: [{ id: "art-1", kind: "pattern", data: "", t: 1735400000001 }],
        },
        legacy: [
          {
            id: "games:memory-1:completed",
            world: "games",
            activityKey: "memory-1",
            kind: "completed",
            completedAt: "2026-12-28T10:00:00.000Z",
          },
        ],
      },
    };
    const putA = await fetch(`${base}/api/user/state`, {
      method: "PUT",
      headers: { "content-type": "application/json", cookie: a },
      body: JSON.stringify(blob),
    });
    assert.equal(putA.status, 200);
    const putBody = (await putA.json()) as { state: Record<string, unknown>; updatedAt: string };
    assert.ok(putBody.updatedAt, "the mirror records when the account was last updated");
    assert.deepEqual(putBody.state, blob);

    // Same account, second request: the blob is exactly what was stored.
    const getA = await fetch(`${base}/api/user/state`, { headers: { cookie: a } });
    assert.equal(getA.status, 200);
    const gotA = (await getA.json()) as { state: Record<string, unknown> };
    assert.deepEqual(gotA.state, blob);

    // A different user, same endpoint: their account is still empty, so the
    // blob never crosses the user boundary.
    const getB = await fetch(`${base}/api/user/state`, { headers: { cookie: b } });
    assert.equal(getB.status, 200);
    const gotB = (await getB.json()) as { state: Record<string, unknown> | null };
    assert.equal(gotB.state, null);
  });
});

test("an over-large state document is rejected, not stored", async () => {
  await withServer(createApiApp(), async (base) => {
    const cookie = await register(base, "big");
    // 70 fields x ~60 bytes is well past the client's own caps (40 favorites /
    // 50 notes / 40 journey entries) and near the 64kb body limit: a request
    // this large can only be an attack, not the institution store.
    const fields: Record<string, unknown> = {};
    for (let i = 0; i < 70; i += 1) fields[`k${i}`] = `value-${"x".repeat(48)}-${i}`;
    const res = await fetch(`${base}/api/user/state`, {
      method: "PUT",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify(fields),
    });
    assert.equal(res.status, 400);
    const after = await fetch(`${base}/api/user/state`, { headers: { cookie } });
    assert.deepEqual((await after.json()) as { state: unknown }, { state: null, updatedAt: null });
  });
});

test("a section-sized document past the global 64kb body limit is accepted on this route", async () => {
  await withServer(createApiApp(), async (base) => {
    const cookie = await register(base, "wide");
    // ~77KB of kids events in a 3-field document: the global API parser
    // (64kb) would refuse this, the route parser (512kb) must accept it —
    // a genuinely full kids ledger is legitimate personal state.
    const events = Array.from({ length: 1100 }, (_, i) => ({
      t: 1735400000000 + i,
      world: "quran",
      kind: "ayah-read",
      ref: `${(i % 114) + 1}:${(i % 286) + 1}`,
    }));
    const blob = {
      theme: "dark",
      lastLocalWriteAt: 1735400001000,
      kidsProgress: {
        worlds: { v: 1, dates: 1100, events, counts: { "ayah-read": 1100 }, uniq: {}, memorized: {}, badges: [], gallery: [] },
      },
    };
    const body = JSON.stringify(blob);
    assert.ok(body.length > 64 * 1024, `fixture must exceed the global limit, got ${body.length} bytes`);
    const res = await fetch(`${base}/api/user/state`, {
      method: "PUT",
      headers: { "content-type": "application/json", cookie },
      body,
    });
    assert.equal(res.status, 200);
    const after = await fetch(`${base}/api/user/state`, { headers: { cookie } });
    const got = (await after.json()) as { state: { kidsProgress: { worlds: { events: unknown[]; dates: number } } } };
    assert.equal(got.state.kidsProgress.worlds.events.length, 1100);
    assert.equal(got.state.kidsProgress.worlds.dates, 1100);
  });
});
