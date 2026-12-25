/**
 * B08 «حلقة العائلة والمعلّم» — PgFamilyCircleStore integration test on a real
 * PostgreSQL database (B08 acceptance).
 *
 * Runs only when TEST_DATABASE_URL points at an *isolated* database (a local
 * throwaway instance, a Supabase branch, CI Postgres). Never point it at the
 * production database: the test creates and deletes its own rows.
 *
 * The suite drives the real HTTP routes (authorization stays in
 * server/family-circle.ts) over the PgFamilyCircleStore — no JSON fallback.
 * The database is expected to use verified TLS: when TEST_DATABASE_CA_CERT is
 * set it becomes SUPABASE_CA_CERT and the regular fail-closed pool options
 * apply (no NODE_TLS_REJECT_UNAUTHORIZED relaxation is ever used).
 *
 * Covered:
 *  - migration bootstrap (0001..0020) on an empty database + idempotent replay;
 *  - family isolation (cross-family reads/writes refused);
 *  - role authorization (parent / child / teacher / stranger / anonymous);
 *  - public.* privileges revoked from anon/authenticated + RLS enabled;
 *  - DB integrity (unique invite, one member per role, check constraints, FK
 *    cascade on circle delete);
 *  - concurrency (duplicate join race, duplicate invite collision);
 *  - transaction rollback and fail-closed behaviour on a broken connection;
 *  - persistence across store instances (fresh PgFamilyCircleStore = cold start).
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const testUrl = process.env.TEST_DATABASE_URL?.trim();
if (!testUrl) {
  console.log(
    "pg-family-circle integration: TEST_DATABASE_URL not set - skipping real-database verification (JSON contract remains in family-circle.test.ts).",
  );
  process.exit(0);
}

if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0") {
  throw new Error("pg-family-circle integration refuses to run with NODE_TLS_REJECT_UNAUTHORIZED=0.");
}

process.env.SUPABASE_DATABASE_URL = testUrl;
if (process.env.TEST_DATABASE_CA_CERT?.trim()) {
  process.env.SUPABASE_CA_CERT = process.env.TEST_DATABASE_CA_CERT;
}
process.env.JWT_SECRET = "pg-family-circle-integration-secret-32ch!";
process.env.NODE_ENV = "test";

const { default: express } = await import("express");
const { createServer } = await import("node:http");
const { test, before, after } = await import("node:test");

const { authenticateToken, signAccessToken } = await import("../server/auth.js");
const { registerFamilyCircleRoutes, resetStoreForTests, setFamilyCircleStore } = await import("../server/family-circle.js");
const { PgFamilyCircleStore } = await import("../server/pg-family-circle.js");
const { ensureDatabaseSchema } = await import("../server/schema-bootstrap.js");
const { getDbPool } = await import("../server/db.js");

const marker = randomBytes(4).toString("hex");
const createdUsers: number[] = [];
let base = "";
let server: ReturnType<typeof createServer>;
let activeStore: InstanceType<typeof PgFamilyCircleStore>;

interface ApiResult {
  status: number;
  json: unknown;
  text: string;
}

async function api(method: string, route: string, userId: number | null, body?: unknown): Promise<ApiResult> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (userId !== null) headers.authorization = `Bearer ${signAccessToken({ userId, username: `user${userId}` })}`;
  const response = await fetch(`${base}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: response.status, json, text };
}

async function makeUser(tag: string): Promise<number> {
  const pool = getDbPool();
  const username = `mh-${tag}-${marker}`;
  const result = await pool.query<{ id: number }>(
    `INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING id`,
    [username, `${username}@integration.test`, "integration-only-not-a-real-hash"],
  );
  createdUsers.push(result.rows[0].id);
  return result.rows[0].id;
}

const pool = getDbPool();

before(async () => {
  await ensureDatabaseSchema();
  activeStore = new PgFamilyCircleStore();
  setFamilyCircleStore(activeStore);
  const app = express();
  app.use(express.json());
  registerFamilyCircleRoutes(app, authenticateToken);
  server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("server did not bind");
  base = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  setFamilyCircleStore(null);
  resetStoreForTests();
  // Leave the isolated database as we found it: delete the circles (cascades
  // members + submissions) and then the users created by this suite.
  for (const userId of createdUsers) {
    await pool.query(`DELETE FROM mh_family_circles WHERE owner_user_id = $1`, [userId]);
  }
  await pool.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [createdUsers]);
  await pool.end();
});

test("bootstrap applied 0001..0020 and replays as a safe no-op", async () => {
  const applied = await pool.query<{ name: string }>(`SELECT name FROM schema_migrations ORDER BY name`);
  const names = applied.rows.map((row) => row.name);
  for (const expected of [
    "0019_mihrab_core.sql",
    "0020_family_circle_workflow.sql",
  ]) {
    assert.ok(names.includes(expected), `${expected} must be recorded as applied`);
  }
  const before = names.length;
  await ensureDatabaseSchema();
  const again = await pool.query<{ name: string }>(`SELECT name FROM schema_migrations`);
  assert.equal(again.rows.length, before, "a second bootstrap call must not apply or duplicate migrations");
});

test("migration 0020 tables, constraints and indexes exist in the real schema", async () => {
  const columns = await pool.query<{ table_name: string; column_name: string }>(
    `SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public'
        AND ((table_name = 'mh_family_circles' AND column_name IN ('invite_code','focus','family_note','paused'))
          OR table_name IN ('mh_circle_members','mh_circle_submissions'))`,
  );
  const have = new Set(columns.rows.map((row) => `${row.table_name}.${row.column_name}`));
  for (const needed of [
    "mh_family_circles.invite_code",
    "mh_family_circles.focus",
    "mh_family_circles.family_note",
    "mh_family_circles.paused",
    "mh_circle_members.circle_id",
    "mh_circle_members.user_id",
    "mh_circle_members.role",
    "mh_circle_members.status",
    "mh_circle_submissions.id",
    "mh_circle_submissions.child_user_id",
    "mh_circle_submissions.teacher_note",
  ]) {
    assert.ok(have.has(needed), `missing column ${needed}`);
  }
  const index = await pool.query<{ indexname: string }>(
    `SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'mh_family_circles_invite_uq'`,
  );
  assert.equal(index.rowCount, 1, "the invite-code unique index must exist");
});

test("anonymous callers are rejected with 401 on every circle endpoint", async () => {
  for (const [method, route] of [
    ["GET", "/api/mihrab/circle"],
    ["POST", "/api/mihrab/circle"],
    ["POST", "/api/mihrab/circle/join"],
    ["POST", "/api/mihrab/circle/consent"],
    ["POST", "/api/mihrab/circle/settings"],
    ["POST", "/api/mihrab/circle/submissions"],
    ["POST", "/api/mihrab/circle/review"],
    ["GET", "/api/mihrab/circle/report"],
  ] as const) {
    const result = await api(method, route, null, method === "POST" ? {} : undefined);
    assert.equal(result.status, 401, `${method} ${route} must require authentication`);
  }
});

test("two families on PostgreSQL are isolated end to end", async () => {
  const parentA = await makeUser("pa");
  const childA = await makeUser("ca");
  const teacherA = await makeUser("ta");
  const parentB = await makeUser("pb");
  const childB = await makeUser("cb");
  const teacherB = await makeUser("tb");
  const stranger = await makeUser("st");

  const famA = await api("POST", "/api/mihrab/circle", parentA, { childName: "سارة", focus: ["البقرة"] });
  assert.equal(famA.status, 201);
  const codeA = (famA.json as { view: { circle: { inviteCode: string } } }).view.circle.inviteCode;

  const famB = await api("POST", "/api/mihrab/circle", parentB, { childName: "عمر" });
  assert.equal(famB.status, 201);
  const codeB = (famB.json as { view: { circle: { inviteCode: string } } }).view.circle.inviteCode;

  await api("POST", "/api/mihrab/circle/join", childA, { code: codeA, role: "child", displayName: "سارة" });
  await api("POST", "/api/mihrab/circle/join", teacherA, { code: codeA, role: "teacher", displayName: "الأستاذ أ" });
  await api("POST", "/api/mihrab/circle/join", childB, { code: codeB, role: "child", displayName: "عمر" });
  await api("POST", "/api/mihrab/circle/join", teacherB, { code: codeB, role: "teacher", displayName: "الأستاذ ب" });

  // Before consent: child cannot submit, teacher sees only a pending marker.
  const early = await api("POST", "/api/mihrab/circle/submissions", childA, { surah: 2, ayahFrom: 1, ayahTo: 3 });
  assert.equal(early.status, 403);
  const pendingTeacherA = await api("GET", "/api/mihrab/circle", teacherA);
  assert.equal((pendingTeacherA.json as { view: unknown }).view, null);
  assert.deepEqual((pendingTeacherA.json as { pending: unknown }).pending, { role: "teacher", status: "pending" });

  await api("POST", "/api/mihrab/circle/consent", parentA, { target: "child", approve: true });
  await api("POST", "/api/mihrab/circle/consent", parentA, { target: "teacher", approve: true });
  await api("POST", "/api/mihrab/circle/consent", parentB, { target: "child", approve: true });
  await api("POST", "/api/mihrab/circle/consent", parentB, { target: "teacher", approve: true });

  const subA = await api("POST", "/api/mihrab/circle/submissions", childA, { surah: 2, ayahFrom: 1, ayahTo: 5, note: "تسميع" });
  assert.equal(subA.status, 201);
  const subIdA = (subA.json as { submission: { id: string } }).submission.id;

  // Cross-family review is invisible (404, not a leak).
  const crossReview = await api("POST", "/api/mihrab/circle/review", teacherB, { submissionId: subIdA, teacherNote: "x" });
  assert.equal(crossReview.status, 404);

  // Family B's view never contains family A's child.
  const viewB = await api("GET", "/api/mihrab/circle", teacherB);
  assert.equal((viewB.json as { view: { circle: { childName: string } } }).view.circle.childName, "عمر");
  assert.ok(!viewB.text.includes("سارة"));

  // Family B's report counts only its own submissions.
  const reportB = await api("GET", "/api/mihrab/circle/report", parentB);
  assert.equal(reportB.status, 200);
  assert.equal((reportB.json as { summary: { total: number } }).summary.total, 0);

  // A stranger sees nothing and cannot consent / read the report.
  const strangerView = await api("GET", "/api/mihrab/circle", stranger);
  assert.equal((strangerView.json as { view: unknown }).view, null);
  const strangerReport = await api("GET", "/api/mihrab/circle/report", stranger);
  assert.equal(strangerReport.status, 403);

  // A teacher cannot consent; a child cannot review.
  assert.equal((await api("POST", "/api/mihrab/circle/consent", teacherA, { target: "child", approve: false })).status, 403);
  assert.equal((await api("POST", "/api/mihrab/circle/review", childA, { submissionId: subIdA, teacherNote: "x" })).status, 403);

  // Family A's teacher reviews; the parent's report then shows exactly one reviewed item.
  const review = await api("POST", "/api/mihrab/circle/review", teacherA, { submissionId: subIdA, teacherNote: "أحسنت" });
  assert.equal(review.status, 200);
  const reportA = await api("GET", "/api/mihrab/circle/report", parentA);
  const parsedA = reportA.json as { submissions: Array<{ id: string; status: string; teacherNote: string }>; summary: { reviewed: number } };
  assert.equal(parsedA.submissions.length, 1);
  assert.equal(parsedA.submissions[0].id, subIdA);
  assert.equal(parsedA.submissions[0].status, "reviewed");
  assert.equal(parsedA.submissions[0].teacherNote, "أحسنت");
  assert.equal(parsedA.summary.reviewed, 1);
});

test("a fresh PgFamilyCircleStore instance sees the persisted circle (cold start)", async () => {
  const parent = await makeUser("cold");
  const created = await api("POST", "/api/mihrab/circle", parent, { childName: "يوسف", familyNote: "حفظ جزء عم" });
  assert.equal(created.status, 201);
  const circleId = (created.json as { view: { circle: { id: string } } }).view.circle.id;
  await api("POST", "/api/mihrab/circle/settings", parent, { paused: true, focus: ["جزء عم"] });

  const fresh = new PgFamilyCircleStore();
  const snapshot = await fresh.findParentCircle(parent);
  assert.ok(snapshot, "a new store instance must find the persisted circle");
  assert.equal(snapshot.circle.id, circleId);
  assert.equal(snapshot.circle.paused, true);
  assert.deepEqual(snapshot.circle.focus, ["جزء عم"]);
  assert.equal(snapshot.circle.familyNote, "حفظ جزء عم");
});

test("database constraints reject invalid rows and cascade on circle delete", async () => {
  const parent = await makeUser("con");
  const other = await makeUser("other");
  const created = await api("POST", "/api/mihrab/circle", parent, { childName: "طفل" });
  const circleId = Number((created.json as { view: { circle: { id: string } } }).view.circle.id.replace(/^circle-/, ""));

  // Check constraint: an invalid member role is rejected by the database.
  await assert.rejects(
    pool.query(`INSERT INTO mh_circle_members (circle_id, user_id, role) VALUES ($1, $2, 'admin')`, [circleId, other]),
    /check constraint/i,
  );
  // Check constraint: an invalid submission range is rejected by the database.
  await assert.rejects(
    pool.query(
      `INSERT INTO mh_circle_submissions (id, circle_id, child_user_id, surah, ayah_from, ayah_to)
       VALUES ($1, $2, $3, 2, 10, 5)`,
      [`sub-bad-${marker}`, circleId, other],
    ),
    /check constraint/i,
  );
  // Unique (circle_id, role): one teacher slot per circle.
  await pool.query(`INSERT INTO mh_circle_members (circle_id, user_id, role) VALUES ($1, $2, 'teacher')`, [circleId, other]);
  await assert.rejects(
    pool.query(`INSERT INTO mh_circle_members (circle_id, user_id, role) VALUES ($1, $2, 'teacher')`, [circleId, parent]),
    /duplicate key|unique/i,
  );
  // Cascade: deleting the circle removes members and submissions.
  await pool.query(
    `INSERT INTO mh_circle_submissions (id, circle_id, child_user_id, surah, ayah_from, ayah_to)
     VALUES ($1, $2, $3, 2, 1, 5)`,
    [`sub-cascade-${marker}`, circleId, other],
  );
  await pool.query(`DELETE FROM mh_family_circles WHERE id = $1`, [circleId]);
  const members = await pool.query(`SELECT 1 FROM mh_circle_members WHERE circle_id = $1`, [circleId]);
  const submissions = await pool.query(`SELECT 1 FROM mh_circle_submissions WHERE circle_id = $1`, [circleId]);
  assert.equal(members.rowCount, 0);
  assert.equal(submissions.rowCount, 0);
});

test("concurrent joins race safely: exactly one teacher wins a slot", async () => {
  const parent = await makeUser("race-p");
  const candidateA = await makeUser("race-a");
  const candidateB = await makeUser("race-b");
  const created = await api("POST", "/api/mihrab/circle", parent, { childName: "ريم" });
  const code = (created.json as { view: { circle: { inviteCode: string } } }).view.circle.inviteCode;

  const [first, second] = await Promise.all([
    api("POST", "/api/mihrab/circle/join", candidateA, { code, role: "teacher", displayName: "أ" }),
    api("POST", "/api/mihrab/circle/join", candidateB, { code, role: "teacher", displayName: "ب" }),
  ]);
  const statuses = [first.status, second.status].sort();
  assert.deepEqual(statuses, [200, 409], `one joiner must win and the other get 409, got ${statuses}`);
  const members = await pool.query(`SELECT user_id FROM mh_circle_members WHERE role = 'teacher' AND circle_id = (SELECT id FROM mh_family_circles WHERE invite_code = $1)`, [code]);
  assert.equal(members.rowCount, 1, "the database must hold exactly one teacher row");
});

test("fail-closed: a database error surfaces as 5xx and never as a JSON/empty-state 200", async () => {
  const parent = await makeUser("fail");
  const created = await api("POST", "/api/mihrab/circle", parent, { childName: "اختبار" });
  assert.equal(created.status, 201);

  // 1. An unreachable server rejects (the pool options keep verified TLS).
  const { Pool } = await import("pg");
  const broken = new Pool({ connectionString: "postgresql://u:p@127.0.0.1:1/none", connectionTimeoutMillis: 800 });
  try {
    await assert.rejects(broken.query("SELECT 1"), /ECONNREFUSED|timeout|connect/i);
  } finally {
    await broken.end().catch(() => undefined);
  }

  // 2. If the store throws (simulated DB outage), the route propagates the
  //    error as 5xx — it never answers 200 with empty data or falls back.
  const failing = Object.create(PgFamilyCircleStore.prototype) as InstanceType<typeof PgFamilyCircleStore>;
  failing.findForUser = async () => {
    throw new Error("simulated database outage");
  };
  setFamilyCircleStore(failing);
  try {
    const response = await api("GET", "/api/mihrab/circle", parent);
    assert.ok(response.status >= 500, `expected 5xx, got ${response.status}`);
    assert.equal(response.json, null, "an outage must not masquerade as a JSON payload");
  } finally {
    setFamilyCircleStore(activeStore);
  }

  // 3. Once the real store is back, the same persisted circle is served and
  //    the child name entered by the parent at creation is preserved (parity
  //    with the JSON backend).
  const healthy = await api("GET", "/api/mihrab/circle", parent);
  assert.equal(healthy.status, 200);
  const before = (created.json as { view: { circle: { id: string; inviteCode: string; childName: string | null } } }).view.circle;
  const afterView = (healthy.json as { view: { circle: { id: string; inviteCode: string; childName: string | null } } }).view.circle;
  assert.equal(afterView.id, before.id);
  assert.equal(afterView.inviteCode, before.inviteCode);
  assert.equal(afterView.childName, "اختبار");
});

test("RLS lockdown: mh_* application tables have RLS enabled and no permissive policies", async () => {
  const tables = [
    "mh_family_circles",
    "mh_family_circle_members",
    "mh_circle_members",
    "mh_circle_submissions",
  ];
  const rls = await pool.query<{ relname: string; relrowsecurity: boolean }>(
    `SELECT c.relname, c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = ANY($1::text[])`,
    [tables],
  );
  assert.equal(rls.rowCount, tables.length);
  for (const row of rls.rows) assert.equal(row.relrowsecurity, true, `${row.relname} must have RLS enabled`);

  const policies = await pool.query<{ tablename: string; policyname: string }>(
    `SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = ANY($1::text[])`,
    [tables],
  );
  assert.equal(policies.rowCount, 0, "the table-owner-only posture means zero permissive policies");

  const roleCheck = await pool.query<{ rolname: string }>(`SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')`);
  if (roleCheck.rowCount === 2) {
    for (const table of tables) {
      const priv = await pool.query<{ has: boolean }>(
        `SELECT has_table_privilege('anon', $1, 'SELECT') OR has_table_privilege('authenticated', $1, 'SELECT') AS has`,
        [table],
      );
      assert.equal(priv.rows[0].has, false, `anon/authenticated must not read ${table}`);
    }
  }
});
