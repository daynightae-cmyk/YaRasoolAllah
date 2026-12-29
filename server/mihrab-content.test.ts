/**
 * Mihrab governed-content contract.
 *
 * Real HTTP against the composed API app with the JSON (catalog-derived)
 * store:
 *  - adhkar/ruqyah are PUBLIC reads of verified rows only (the exact
 *    catalogs the pages shipped with, seeded from shared/mihrab-content)
 *  - category/intent filters narrow correctly
 *  - the registry is signed-in only and carries adhkar + ruqyah + the
 *    recitation API asset + the mihrab service pages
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
const { JsonMihrabContentStore, setMihrabContentStore } = await import("./mihrab-content.js");

setMihrabContentStore(new JsonMihrabContentStore());
after(() => setMihrabContentStore(null));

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
  const unique = `mc-${tag}-${randomBytes(4).toString("hex")}`;
  const res = await fetch(`${base}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: unique, email: `${unique}@example.com`, password: "long-enough-pass" }),
  });
  assert.equal(res.status, 201);
  return sessionCookie(res);
}

test("adhkar serves the verified catalog publicly, filterable by category", async () => {
  await withServer(createApiApp(), async (base) => {
    const all = (await (await fetch(`${base}/api/mihrab/adhkar`)).json()) as {
      items: { key: string; category: string; surahNumber: number; ayahFrom: number; status: string }[];
    };
    assert.equal(all.items.length, 8);
    assert.ok(all.items.every((item) => item.status === "verified"));
    const kursi = all.items.find((item) => item.key === "ayat-al-kursi");
    assert.equal(kursi?.surahNumber, 2);
    assert.equal(kursi?.ayahFrom, 255);
    assert.equal(kursi?.category, "morning-evening");

    const sleep = (await (await fetch(`${base}/api/mihrab/adhkar?category=sleep`)).json()) as {
      items: { key: string }[];
    };
    assert.deepEqual(
      sleep.items.map((i) => i.key).sort(),
      ["baqarah-end", "falaq", "ikhlas", "nas"],
    );
  });
});

test("ruqyah evidence serves verified rows filterable by intent", async () => {
  await withServer(createApiApp(), async (base) => {
    const all = (await (await fetch(`${base}/api/mihrab/ruqyah`)).json()) as {
      items: { itemKey: string; intent: string; quranRef: string; evidenceKind: string }[];
    };
    assert.equal(all.items.length, 7);
    assert.ok(all.items.every((item) => item.evidenceKind === "quran"));
    const kursiRefs = all.items.filter((i) => i.itemKey === "kursi").map((i) => i.quranRef);
    assert.deepEqual(kursiRefs, ["2:255", "2:255"]);

    const illness = (await (await fetch(`${base}/api/mihrab/ruqyah?intent=illness`)).json()) as {
      items: { itemKey: string }[];
    };
    assert.deepEqual(illness.items.map((i) => i.itemKey), ["fatiha"]);

    const sleep = (await (await fetch(`${base}/api/mihrab/ruqyah?intent=before_sleep`)).json()) as {
      items: { itemKey: string }[];
    };
    assert.equal(sleep.items.length, 5);
  });
});

test("the registry is signed-in and carries catalogs, audio API and service pages", async () => {
  await withServer(createApiApp(), async (base) => {
    assert.equal((await fetch(`${base}/api/mihrab/registry`)).status, 401);
    const cookie = await register(base, "reg");

    const all = (await (await fetch(`${base}/api/mihrab/registry`, { headers: { cookie } })).json()) as {
      entries: { kind: string; refTable: string; refId: string; status: string }[];
    };
    // 8 adhkar + 6 ruqyah keys + 1 recitation API asset + 9 service pages.
    assert.equal(all.entries.length, 24);

    const adhkar = all.entries.filter((e) => e.kind === "adhkar");
    assert.equal(adhkar.length, 8);
    assert.ok(adhkar.every((e) => e.refTable === "mh_adhkar_items" && e.status === "verified"));

    const recitation = all.entries.find((e) => e.kind === "recitation");
    assert.equal(recitation?.refTable, "/api/content/audio/reciters");
    assert.equal(recitation?.refId, "mp3quran");
    assert.equal(recitation?.status, "licensed_asset");

    const services = all.entries.filter((e) => e.kind === "service");
    assert.equal(services.length, 9);
    assert.ok(services.some((e) => e.refId === "/mihrab/service/zakat"));
    assert.ok(services.every((e) => e.status === "original_reviewed"));

    const filtered = (await (
      await fetch(`${base}/api/mihrab/registry?kind=ruqyah&status=verified`, { headers: { cookie } })
    ).json()) as { entries: unknown[] };
    assert.equal(filtered.entries.length, 6);
  });
});
