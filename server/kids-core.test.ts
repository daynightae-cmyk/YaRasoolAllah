/**
 * Kids core server contract.
 *
 * The signed-in half of the client core store (profile / progress / points /
 * badges), exercised over real HTTP against the composed API app with an
 * in-memory JSON store. Locks down:
 *  - session required, profiles strictly parent-scoped (404 across parents)
 *  - progress appends are idempotent, and points/badges are granted by
 *    SERVER evaluation (first-step on first completion, quran-bridge on
 *    the third quran completion) — never double-credited on retry
 *  - there is no client-facing badge-award route (grants are derived)
 *  - favorites / recently-played round-trip; missions answer honestly
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import type { Express } from "express";

process.env.JWT_SECRET = "ci-test-jwt-secret-key-value-32chars";
process.env.NODE_ENV = "test";
delete process.env.SUPABASE_DATABASE_URL;

const { createApiApp } = await import("./create-app.js");
const { SESSION_COOKIE } = await import("./cookies.js");
const { JsonKidsCoreStore, setKidsCoreStore } = await import("./kids-core.js");

setKidsCoreStore(new JsonKidsCoreStore(null));
after(() => setKidsCoreStore(null));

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
  assert.ok(found, `expected a ${SESSION_COOKIE} Set-Cookie header`);
  return found!.split(";")[0];
}

async function register(base: string, tag: string): Promise<string> {
  const unique = `kids-${tag}-${randomBytes(4).toString("hex")}`;
  const res = await fetch(`${base}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: unique, email: `${unique}@example.com`, password: "long-enough-pass" }),
  });
  assert.equal(res.status, 201);
  return sessionCookie(res);
}

async function createProfile(base: string, cookie: string, nickname = "ليان"): Promise<string> {
  const res = await fetch(`${base}/api/kids/profiles`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ nickname, ageBand: "7-9", avatarKey: null }),
  });
  assert.equal(res.status, 201);
  const body = (await res.json()) as { profile: { id: string; parentUserId: string; nickname: string } };
  assert.equal(body.profile.nickname, nickname);
  assert.equal(typeof body.profile.parentUserId, "string");
  return body.profile.id;
}

test("kids core requires a session", async () => {
  await withServer(createApiApp(), async (base) => {
    assert.equal((await fetch(`${base}/api/kids/profiles`)).status, 401);
    assert.equal((await fetch(`${base}/api/kids/badges`)).status, 401);
    const post = await fetch(`${base}/api/kids/profiles`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nickname: "ليان", ageBand: "7-9" }),
    });
    assert.equal(post.status, 401);
  });
});

test("child profiles are parent-scoped and validated", async () => {
  await withServer(createApiApp(), async (base) => {
    const a = await register(base, "pa");
    const b = await register(base, "pb");
    const childId = await createProfile(base, a);

    // Validation: nickname too short, unknown age band.
    const badNick = await fetch(`${base}/api/kids/profiles`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: a },
      body: JSON.stringify({ nickname: "ل", ageBand: "7-9" }),
    });
    assert.equal(badNick.status, 400);
    const badBand = await fetch(`${base}/api/kids/profiles`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: a },
      body: JSON.stringify({ nickname: "ليان", ageBand: "13-15" }),
    });
    assert.equal(badBand.status, 400);

    // The other parent cannot see or touch this child.
    assert.equal((await fetch(`${base}/api/kids/profiles/${childId}`, { headers: { cookie: b } })).status, 404);
    const listB = (await (await fetch(`${base}/api/kids/profiles`, { headers: { cookie: b } })).json()) as {
      profiles: unknown[];
    };
    assert.deepEqual(listB.profiles, []);

    // Owner patch + delete lifecycle.
    const patched = await fetch(`${base}/api/kids/profiles/${childId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie: a },
      body: JSON.stringify({ nickname: "ليان الصغيرة", ageBand: "10-12" }),
    });
    assert.equal(patched.status, 200);
    const patchedBody = (await patched.json()) as { profile: { nickname: string; ageBand: string } };
    assert.equal(patchedBody.profile.nickname, "ليان الصغيرة");
    assert.equal(patchedBody.profile.ageBand, "10-12");

    assert.equal((await fetch(`${base}/api/kids/profiles/${childId}`, {
      method: "DELETE",
      headers: { cookie: a },
    })).status, 204);
    assert.equal((await fetch(`${base}/api/kids/profiles/${childId}`, { headers: { cookie: a } })).status, 404);
  });
});

test("progress appends grant points and badges server-side, exactly once", async () => {
  await withServer(createApiApp(), async (base) => {
    const cookie = await register(base, "pg");
    const childId = await createProfile(base, cookie);

    const record = async (activityKey: string, score = 5) =>
      fetch(`${base}/api/kids/profiles/${childId}/progress`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ world: "quran", activityKey, kind: "completed", score, meta: {} }),
      });

    // First completion: server awards the points and the first-step badge.
    const first = await record("bridge.1.1");
    assert.equal(first.status, 201);
    const firstBody = (await first.json()) as {
      event: { id: number; clientId: string };
      created: boolean;
      pointsAwarded: number;
      newBadges: string[];
    };
    assert.equal(firstBody.created, true);
    assert.equal(firstBody.pointsAwarded, 5);
    assert.deepEqual(firstBody.newBadges, ["first-step"]);
    assert.equal(firstBody.event.clientId, "quran:bridge.1.1:completed");

    // Retry: idempotent — no double credit, no duplicate badge.
    const retry = await record("bridge.1.1");
    assert.equal(retry.status, 200);
    const retryBody = (await retry.json()) as { created: boolean; pointsAwarded: number; newBadges: string[] };
    assert.equal(retryBody.created, false);
    assert.equal(retryBody.pointsAwarded, 0);
    assert.deepEqual(retryBody.newBadges, []);

    // The client cannot resurrect the ledger row with a manual points post.
    const manual = await fetch(`${base}/api/kids/profiles/${childId}/points`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ delta: 5, reason: "quran.bridge.1.1", sourceEventId: firstBody.event.id }),
    });
    assert.equal(manual.status, 200);
    const manualBody = (await manual.json()) as { created: boolean };
    assert.equal(manualBody.created, false);

    // A points row against an unknown source event is refused.
    const bogus = await fetch(`${base}/api/kids/profiles/${childId}/points`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ delta: 1, reason: "x", sourceEventId: 99999 }),
    });
    assert.equal(bogus.status, 400);

    // Third quran completion earns quran-bridge — evaluated server-side.
    assert.equal((await record("bridge.1.2")).status, 201);
    const third = await record("bridge.1.3");
    assert.equal(third.status, 201);
    const thirdBody = (await third.json()) as { newBadges: string[] };
    assert.deepEqual(thirdBody.newBadges, ["quran-bridge"]);

    const points = (await (await fetch(`${base}/api/kids/profiles/${childId}/points`, { headers: { cookie } })).json()) as {
      entries: unknown[];
      total: number;
    };
    assert.equal(points.entries.length, 3);
    assert.equal(points.total, 15);

    const badges = (await (await fetch(`${base}/api/kids/profiles/${childId}/badges`, { headers: { cookie } })).json()) as {
      badges: { badgeKey: string }[];
    };
    assert.deepEqual(badges.badges.map((b) => b.badgeKey).sort(), ["first-step", "quran-bridge"]);

    const progress = (await (await fetch(`${base}/api/kids/profiles/${childId}/progress?limit=10`, { headers: { cookie } })).json()) as {
      events: { clientId: string }[];
    };
    assert.equal(progress.events.length, 3);
    assert.equal(progress.events[0].clientId, "quran:bridge.1.3:completed");

    // Validation bounds: absurd score and malformed activity key refused.
    assert.equal((await record("bridge.9.9", 5000)).status, 400);
    const badKey = await fetch(`${base}/api/kids/profiles/${childId}/progress`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ world: "quran", activityKey: "Bad Key!", kind: "completed", score: 5 }),
    });
    assert.equal(badKey.status, 400);
  });
});

test("favorites, recently-played and missions round-trip", async () => {
  await withServer(createApiApp(), async (base) => {
    const cookie = await register(base, "fv");
    const other = await register(base, "fv2");
    const childId = await createProfile(base, cookie);

    const add = () =>
      fetch(`${base}/api/kids/profiles/${childId}/favorites`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ contentType: "story", contentId: "seerah-001" }),
      });
    assert.equal((await add()).status, 201);
    const again = await add();
    assert.equal(again.status, 200);
    assert.equal(((await again.json()) as { created: boolean }).created, false);

    const list = (await (await fetch(`${base}/api/kids/profiles/${childId}/favorites`, { headers: { cookie } })).json()) as {
      favorites: { contentId: string }[];
    };
    assert.deepEqual(list.favorites.map((f) => f.contentId), ["seerah-001"]);

    // Another parent gets 404, not the list.
    assert.equal(
      (await fetch(`${base}/api/kids/profiles/${childId}/favorites`, { headers: { cookie: other } })).status,
      404,
    );

    assert.equal(
      (await fetch(`${base}/api/kids/profiles/${childId}/favorites/story/seerah-001`, {
        method: "DELETE",
        headers: { cookie },
      })).status,
      204,
    );
    assert.equal(
      (await fetch(`${base}/api/kids/profiles/${childId}/favorites/story/seerah-001`, {
        method: "DELETE",
        headers: { cookie },
      })).status,
      404,
    );

    const touch = await fetch(`${base}/api/kids/profiles/${childId}/recent`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ world: "games", activityKey: "letters.bridge.stage1" }),
    });
    assert.equal(touch.status, 200);
    const recent = (await (await fetch(`${base}/api/kids/profiles/${childId}/recent`, { headers: { cookie } })).json()) as {
      recent: { activityKey: string }[];
    };
    assert.deepEqual(recent.recent.map((r) => r.activityKey), ["letters.bridge.stage1"]);

    const missions = (await (await fetch(`${base}/api/kids/missions?day=2026-12-29`, { headers: { cookie } })).json()) as {
      day: string;
      missions: unknown[];
    };
    assert.equal(missions.day, "2026-12-29");
    assert.deepEqual(missions.missions, []);
  });
});
