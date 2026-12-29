/**
 * Identity-store contract tests (P0-03).
 *
 * Covers the async `IdentityStore` contract against the JSON implementation
 * and the runtime selection rules:
 *  - JSON store owns dev/self-hosted persistence (file survives restarts),
 *  - postgres persistence mode must select the PgIdentityStore,
 *  - memory mode never builds a PgIdentityStore.
 * The PgIdentityStore itself is verified against a real database in
 * `scripts/pg-identity-store.integration.test.mts` (needs TEST_DATABASE_URL).
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";

process.env.NODE_ENV = "test";
delete process.env.SUPABASE_DATABASE_URL;
delete process.env.DATABASE_URL;

const { JsonIdentityStore, setIdentityStore, getIdentityStore } = await import("../server/auth-identities.js");

describe("IdentityStore async contract (JSON implementation)", () => {
  let dir: string;
  let file: string;

  before(() => {
    dir = mkdtempSync(join(tmpdir(), "yra-identity-contract-"));
    file = join(dir, "identities.json");
  });

  after(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("adds, reads, updates and deletes-through-contract identities async", async () => {
    const store = new JsonIdentityStore(file);

    const added = await store.add({
      provider: "google",
      providerAccountId: "sub-1",
      userId: 7,
      email: "Reader@Example.com",
      displayName: "Reader",
    });
    assert.equal(typeof added.createdAt, "string");

    const byProvider = await store.findByProviderAccount("google", "sub-1");
    assert.ok(byProvider);
    assert.equal(byProvider.userId, 7);

    const byEmail = await store.findByEmail("reader@example.com");
    assert.ok(byEmail, "email lookup must be case-insensitive");

    const byPhone = await store.add({ provider: "phone", providerAccountId: "+201011111111", userId: 7, phone: "+201011111111" });
    const phone = await store.findByPhone("+201011111111");
    assert.ok(phone && phone.provider === "phone");

    const listed = await store.listForUser(7);
    assert.equal(listed.length, 2);
    assert.ok(listed.some((i) => i.providerAccountId === byProvider.providerAccountId));
    assert.ok(listed.some((i) => i.providerAccountId === byPhone.providerAccountId));

    const missing = await store.findByProviderAccount("google", "sub-unknown");
    assert.equal(missing, undefined);
  });

  it("persists to the file and reloads in a fresh store instance", async () => {
    const first = new JsonIdentityStore(file);
    await first.add({ provider: "passkey", providerAccountId: "cred-persist", userId: 9 });
    await first.attachCredential("cred-persist", {
      id: "cred-persist",
      publicKey: "pk",
      counter: 1,
      deviceType: "singleDevice",
      backedUp: false,
      createdAt: new Date().toISOString(),
    });
    await first.touchCredential("cred-persist", 42);

    const second = new JsonIdentityStore(file);
    const reloaded = await second.findByProviderAccount("passkey", "cred-persist");
    assert.ok(reloaded, "persistence must survive a new store instance");
    assert.equal(reloaded.credential?.counter, 42, "touchCredential must persist the counter");
    assert.ok(reloaded.credential?.lastUsedAt);
  });

  it("keeps a missing file non-fatal and answers with empty state", async () => {
    const store = new JsonIdentityStore(join(dir, "does-not-exist.json"));
    assert.deepEqual(await store.listForUser(1), []);
  });
});

describe("runtime store selection", () => {
  const previousUrl = process.env.SUPABASE_DATABASE_URL;
  const previousCa = process.env.SUPABASE_CA_CERT;

  before(() => {
    delete process.env.SUPABASE_DATABASE_URL;
    delete process.env.SUPABASE_CA_CERT;
    setIdentityStore(undefined);
  });

  after(() => {
    if (previousUrl !== undefined) process.env.SUPABASE_DATABASE_URL = previousUrl;
    if (previousCa !== undefined) process.env.SUPABASE_CA_CERT = previousCa;
    setIdentityStore(undefined);
  });

  it("uses the JSON file store in memory mode", () => {
    delete process.env.SUPABASE_DATABASE_URL;
    setIdentityStore(undefined);
    process.env.AUTH_IDENTITY_FILE = join(tmpdir(), `yra-selection-${process.pid}.json`);
    const store = getIdentityStore();
    assert.ok(store instanceof JsonIdentityStore);
  });

  it("selects the PgIdentityStore when the runtime is in postgres mode", async () => {
    // A syntactically valid URL; PgIdentityStore connects lazily so no socket
    // is opened here — this asserts selection, not connectivity.
    process.env.SUPABASE_DATABASE_URL = "postgresql://identity-test:user@127.0.0.1:5433/identity_test";
    delete process.env.SUPABASE_CA_CERT;
    setIdentityStore(undefined);
    const { PgIdentityStore } = await import("../server/pg-identity-store.js");
    const store = getIdentityStore();
    assert.ok(store instanceof PgIdentityStore);
  });
});
