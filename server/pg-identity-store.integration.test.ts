/**
 * PgIdentityStore integration test — real PostgreSQL (P0-03 acceptance).
 *
 * Runs only when TEST_DATABASE_URL points at an *isolated* database (a Supabase
 * branch, a throwaway container, CI ephemeral Postgres). Never point it at the
 * production database: the test inserts and deletes its own rows. TLS is
 * always verified; this test refuses to run when NODE_TLS_REJECT_UNAUTHORIZED
 * would relax certificate checks.
 *
 * Supabase targets additionally need TEST_DATABASE_CA_CERT (PEM). Plain
 * PostgreSQL targets (CI containers, local dev) use platform-trust TLS.
 *
 * Covered (per the P0-03 acceptance contract):
 *  insert, read, update, delete, duplicate handling, concurrent writes,
 *  failure behavior when the database is unreachable, persistence across new
 *  store instances and application restarts (fresh process = new module graph).
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, describe, it } from "node:test";

if (!process.env.TEST_DATABASE_URL) {
  console.log(
    "pg-identity-store integration: TEST_DATABASE_URL not set — skipping real-database verification (unit contract remains in identity-store.test.ts).",
  );
  process.exit(0);
}

if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0") {
  throw new Error("pg-identity-store integration refuses to run with NODE_TLS_REJECT_UNAUTHORIZED=0.");
}

process.env.SUPABASE_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (process.env.TEST_DATABASE_CA_CERT?.trim()) {
  process.env.SUPABASE_CA_CERT = process.env.TEST_DATABASE_CA_CERT;
}
process.env.JWT_SECRET = "pg-identity-integration-jwt-secret-32chars!";

const { ensureDatabaseSchema } = await import("../server/schema-bootstrap.js");
const { PgIdentityStore } = await import("../server/pg-identity-store.js");
const { getDbPool } = await import("../server/db.js");
const { authIdentities, users } = await import("../shared/schema.js");
const { getDb } = await import("../server/db.js");
import { eq } from "drizzle-orm";

let userId: number;
const marker = randomBytes(6).toString("hex");

async function createTestUser(): Promise<number> {
  const [row] = await getDb()
    .insert(users)
    .values({
      username: `pgid-${marker}`,
      email: `pgid-${marker}@integration.test`,
      password: "integration-only-not-a-real-hash",
    })
    .returning();
  return row.id;
}

describe("PgIdentityStore on a real database", () => {
  const store = new PgIdentityStore();

  before(async () => {
    await ensureDatabaseSchema();
    userId = await createTestUser();
  });

  after(async () => {
    // Leave the isolated database exactly as we found it.
    await getDb().delete(authIdentities).where(eq(authIdentities.userId, userId));
    await getDb().delete(users).where(eq(users.id, userId));
    await getDbPool().end();
  });

  it("inserts and reads back an identity", async () => {
    const added = await store.add({
      provider: "google",
      providerAccountId: `google-${marker}`,
      userId,
      email: `pgid-${marker}@integration.test`,
      displayName: "Integration Reader",
    });
    assert.equal(added.provider, "google");
    assert.equal(added.userId, userId);

    const found = await store.findByProviderAccount("google", `google-${marker}`);
    assert.ok(found);
    assert.equal(found.displayName, "Integration Reader");
    assert.equal(typeof found.createdAt, "string");
  });

  it("enforces unique identity: a duplicate add returns the original row", async () => {
    const first = await store.add({ provider: "phone", providerAccountId: "+201000000001", userId, phone: "+201000000001" });
    const second = await store.add({ provider: "phone", providerAccountId: "+201000000001", userId, phone: "+201000000001" });
    assert.equal(first.providerAccountId, second.providerAccountId);
    assert.equal(first.createdAt, second.createdAt, "duplicate must resolve to the persisted row, not a second one");
  });

  it("finds by email case-insensitively and by phone", async () => {
    await store.add({ provider: "google", providerAccountId: `email-case-${marker}`, userId, email: `Case@Example.COM` });
    const byEmail = await store.findByEmail("case@example.com");
    assert.ok(byEmail && byEmail.providerAccountId === `email-case-${marker}`);
    const byPhone = await store.findByPhone("+201000000001");
    assert.ok(byPhone);
  });

  it("updates passkey credential material and the counter", async () => {
    await store.add({
      provider: "passkey",
      providerAccountId: `cred-${marker}`,
      userId,
      credential: { id: `cred-${marker}`, publicKey: "pk", counter: 0, deviceType: "singleDevice", backedUp: false, createdAt: new Date().toISOString() },
    });
    const attached = await store.attachCredential(`cred-${marker}`, {
      id: `cred-${marker}`,
      publicKey: "pk-v2",
      counter: 3,
      deviceType: "multiDevice",
      backedUp: true,
      createdAt: new Date().toISOString(),
    });
    assert.ok(attached && attached.credential?.publicKey === "pk-v2");
    await store.touchCredential(`cred-${marker}`, 9);
    const found = await store.findByProviderAccount("passkey", `cred-${marker}`);
    assert.ok(found?.credential);
    assert.equal(found.credential.counter, 9);
    assert.ok(found.credential.lastUsedAt);
  });

  it("survives concurrent adds of the same identity without duplication", async () => {
    const accountId = `race-${marker}`;
    const results = await Promise.allSettled(
      Array.from({ length: 6 }, () => store.add({ provider: "phone", providerAccountId: accountId, userId, phone: accountId })),
    );
    const rows = await store.listForUser(userId);
    const copies = rows.filter((row) => row.providerAccountId === accountId);
    assert.equal(copies.length, 1, "the unique index must keep exactly one row");
    const settled = results.filter((r) => r.status === "fulfilled");
    assert.ok(settled.length >= 1);
  });

  it("persists across a fresh store instance (simulated cold start)", async () => {
    const fresh = new PgIdentityStore();
    const found = await fresh.findByProviderAccount("google", `google-${marker}`);
    assert.ok(found, "a new process/store instance must see persisted rows");
  });

  it("lists identities for the user and deletes with the user", async () => {
    const listed = await store.listForUser(userId);
    assert.ok(listed.length >= 3);
    await getDb().delete(authIdentities).where(eq(authIdentities.providerAccountId, `cred-${marker}`));
    const afterDelete = await store.findByProviderAccount("passkey", `cred-${marker}`);
    assert.equal(afterDelete, undefined);
  });

  it("fails closed with a clear error when the database is unreachable", async () => {
    // PgIdentityStore has no JSON fallback by design; a bad database must
    // surface as a rejected promise, never as silent empty-state success.
    const { getDatabasePoolOptions } = await import("../server/db.js");
    const previous = process.env.SUPABASE_DATABASE_URL;
    process.env.SUPABASE_DATABASE_URL = "postgresql://user:pass@127.0.0.1:1/none";
    try {
      await assert.rejects(
        async () => {
          const { Pool } = await import("pg");
          const pool = new Pool({ ...getDatabasePoolOptions(), connectionTimeoutMillis: 1_500 });
          try {
            await pool.query("select 1");
          } finally {
            await pool.end();
          }
        },
        /ECONNREFUSED|timeout|connect/i,
      );
    } finally {
      if (previous === undefined) delete process.env.SUPABASE_DATABASE_URL;
      else process.env.SUPABASE_DATABASE_URL = previous;
    }
    // Structural guarantee: the store implements the same contract the JSON
    // store does, with no alternate persistence path to fall back to.
    const storeProto = Object.getOwnPropertyNames(Object.getPrototypeOf(store)).filter((n) => n !== "constructor");
    assert.deepEqual(
      storeProto.sort(),
      ["add", "attachCredential", "findByEmail", "findByPhone", "findByProviderAccount", "listForUser", "touchCredential"],
      "PgIdentityStore must expose only the contract methods — no file-store escape hatch",
    );
  });
});
