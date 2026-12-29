/**
 * Mihrab hifz backend contract.
 *
 * Real HTTP against the composed API app with an in-memory JSON store:
 *  - session required; children/items/reviews strictly parent-scoped
 *  - child nickname unique per parent (409)
 *  - reviews are idempotent by client_id and apply the SERVER SRS
 *    transition exactly once (ease/interval/stage/due are server-computed)
 *  - a client_id already used by another child is a 409, never a merge
 *  - game sessions create/patch/list per child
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
const { JsonMihrabHifzStore, setMihrabHifzStore } = await import("./mihrab-hifz.js");

setMihrabHifzStore(new JsonMihrabHifzStore(null));
after(() => setMihrabHifzStore(null));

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
  const unique = `mh-${tag}-${randomBytes(4).toString("hex")}`;
  const res = await fetch(`${base}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: unique, email: `${unique}@example.com`, password: "long-enough-pass" }),
  });
  assert.equal(res.status, 201);
  return sessionCookie(res);
}

async function createChild(base: string, cookie: string, nickname = "يوسف"): Promise<number> {
  const res = await fetch(`${base}/api/mihrab/children`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ nickname, ageBand: "7-9" }),
  });
  assert.equal(res.status, 201);
  return ((await res.json()) as { child: { id: number } }).child.id;
}

async function createItem(base: string, cookie: string, childId: number, surah = 1, ayahTo = 7): Promise<number> {
  const res = await fetch(`${base}/api/mihrab/children/${childId}/hifz/items`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ surah, ayahFrom: 1, ayahTo }),
  });
  assert.equal(res.status, 201);
  return ((await res.json()) as { item: { id: number } }).item.id;
}

interface ItemView {
  ease: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  strength: number;
  stage: string;
  dueAt: string;
}

function closeTo(actual: number, expected: number): boolean {
  return Math.abs(actual - expected) < 1e-9;
}

test("mihrab hifz requires a session and scopes children to the parent", async () => {
  await withServer(createApiApp(), async (base) => {
    assert.equal((await fetch(`${base}/api/mihrab/children`)).status, 401);
    const a = await register(base, "a");
    const b = await register(base, "b");
    const childId = await createChild(base, a);

    // Duplicate nickname for the same parent is a conflict.
    const dup = await fetch(`${base}/api/mihrab/children`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: a },
      body: JSON.stringify({ nickname: "يوسف", ageBand: "4-6" }),
    });
    assert.equal(dup.status, 409);

    // The other parent sees nothing and gets 404 everywhere.
    const listB = (await (await fetch(`${base}/api/mihrab/children`, { headers: { cookie: b } })).json()) as {
      children: unknown[];
    };
    assert.deepEqual(listB.children, []);
    assert.equal((await fetch(`${base}/api/mihrab/children/${childId}`, { headers: { cookie: b } })).status, 404);
    assert.equal(
      (await fetch(`${base}/api/mihrab/children/${childId}/hifz/items`, { headers: { cookie: b } })).status,
      404,
    );
  });
});

test("reviews apply the server SRS transition exactly once", async () => {
  await withServer(createApiApp(), async (base) => {
    const cookie = await register(base, "srs");
    const childId = await createChild(base, cookie);
    const itemId = await createItem(base, cookie, childId);

    const review = (clientId: string, quality: number, mode = "recite_self") =>
      fetch(`${base}/api/mihrab/children/${childId}/hifz/items/${itemId}/reviews`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ clientId, mode, quality }),
      });

    // q5: first repetition — interval 1d, ease 2.3 -> 2.4, still learning.
    const r1 = await review("hifz-1-recite", 5);
    assert.equal(r1.status, 201);
    const r1Body = (await r1.json()) as { created: boolean; item: ItemView };
    assert.equal(r1Body.created, true);
    assert.equal(r1Body.item.repetitions, 1);
    assert.equal(r1Body.item.intervalDays, 1);
    assert.equal(r1Body.item.stage, "learning");
    assert.ok(closeTo(r1Body.item.ease, 2.4), `ease ${r1Body.item.ease}`);
    assert.ok(closeTo(r1Body.item.strength, 0.2));

    // Replay of the same client_id: no double transition.
    const replay = await review("hifz-1-recite", 5);
    assert.equal(replay.status, 200);
    const replayBody = (await replay.json()) as { created: boolean; item: ItemView };
    assert.equal(replayBody.created, false);
    assert.equal(replayBody.item.repetitions, 1);

    // q4: second repetition — interval 6d, sabqi, ease unchanged.
    const r2 = await review("hifz-1-r2", 4);
    const r2Body = (await r2.json()) as { item: ItemView };
    assert.equal(r2Body.item.repetitions, 2);
    assert.equal(r2Body.item.intervalDays, 6);
    assert.equal(r2Body.item.stage, "sabqi");
    assert.ok(closeTo(r2Body.item.ease, 2.4));

    // q5: third repetition — manzil, interval round(6 * 2.5) = 15.
    const r3 = await review("hifz-1-r3", 5);
    const r3Body = (await r3.json()) as { item: ItemView };
    assert.equal(r3Body.item.repetitions, 3);
    assert.equal(r3Body.item.stage, "manzil");
    assert.equal(r3Body.item.intervalDays, 15);
    assert.ok(closeTo(r3Body.item.ease, 2.5));

    // q2 lapse: repetitions reset, due tomorrow, back to learning.
    const r4 = await review("hifz-1-r4", 2);
    const r4Body = (await r4.json()) as { item: ItemView };
    assert.equal(r4Body.item.repetitions, 0);
    assert.equal(r4Body.item.lapses, 1);
    assert.equal(r4Body.item.stage, "learning");
    assert.equal(r4Body.item.intervalDays, 1);

    // Validation: quality ceiling and mode vocabulary are enforced.
    assert.equal((await review("bad-q", 6)).status, 400);
    const badMode = await fetch(`${base}/api/mihrab/children/${childId}/hifz/items/${itemId}/reviews`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ clientId: "bad-mode", mode: "speedrun", quality: 5 }),
    });
    assert.equal(badMode.status, 400);

    // A client_id already spent on another child conflicts, never merges.
    const siblingId = await createChild(base, cookie, "مريم");
    const siblingItem = await createItem(base, cookie, siblingId, 2, 5);
    const clash = await fetch(`${base}/api/mihrab/children/${siblingId}/hifz/items/${siblingItem}/reviews`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ clientId: "hifz-1-recite", mode: "listen", quality: 5 }),
    });
    assert.equal(clash.status, 409);
  });
});

test("due items filter and game sessions round-trip", async () => {
  await withServer(createApiApp(), async (base) => {
    const cookie = await register(base, "due");
    const childId = await createChild(base, cookie);
    const itemId = await createItem(base, cookie, childId);

    // Fresh item is due immediately.
    const due1 = (await (await fetch(`${base}/api/mihrab/children/${childId}/hifz/items?due=1`, { headers: { cookie } })).json()) as {
      items: unknown[];
    };
    assert.equal(due1.items.length, 1);

    // After a successful review it is scheduled tomorrow — not due today.
    await fetch(`${base}/api/mihrab/children/${childId}/hifz/items/${itemId}/reviews`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ clientId: "due-q5", mode: "recite_self", quality: 5 }),
    });
    const due2 = (await (await fetch(`${base}/api/mihrab/children/${childId}/hifz/items?due=1`, { headers: { cookie } })).json()) as {
      items: unknown[];
    };
    assert.equal(due2.items.length, 0);

    const sessionRes = await fetch(`${base}/api/mihrab/children/${childId}/game-sessions`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ game: "river", surah: 1, state: { reps: 3 } }),
    });
    assert.equal(sessionRes.status, 201);
    const session = ((await sessionRes.json()) as { session: { id: number; completedAt: string | null } }).session;
    assert.equal(session.completedAt, null);

    const patched = await fetch(`${base}/api/mihrab/children/${childId}/game-sessions/${session.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ state: { reps: 9 }, completed: true }),
    });
    assert.equal(patched.status, 200);
    const patchedBody = ((await patched.json()) as { session: { state: { reps: number }; completedAt: string | null } }).session;
    assert.equal(patchedBody.state.reps, 9);
    assert.ok(patchedBody.completedAt);

    const list = (await (await fetch(`${base}/api/mihrab/children/${childId}/game-sessions?game=river`, { headers: { cookie } })).json()) as {
      sessions: unknown[];
    };
    assert.equal(list.sessions.length, 1);
  });
});
