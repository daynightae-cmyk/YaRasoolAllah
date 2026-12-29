/**
 * Institution store hifzLedger contract.
 *
 * The ledger used to be a side-field the hifz/river pages grafted onto the
 * store's localStorage blob (any store save erased it). It is now a real
 * store field. These tests drive the module in Node (window/localStorage
 * stubbed before import) and pin:
 *  - applySyncedState replaces the ledger WITH a sanitized copy
 *  - an older account blob WITHOUT hifzLedger never wipes local progress
 *  - malformed ledger payloads sanitize to empty, never poison the store
 *  - storeSnapshot (the account mirror payload) carries the field
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

const backing = new Map<string, string>();
const storageStub = {
  getItem: (key: string) => backing.get(key) ?? null,
  setItem: (key: string, value: string) => {
    backing.set(key, String(value));
  },
  removeItem: (key: string) => {
    backing.delete(key);
  },
};
const globals = globalThis as unknown as Record<string, unknown>;
globals.window = globalThis;
globals.localStorage = storageStub;

const store = await import("../client/src/visual-golden/lib/institution/store.ts");

const SESSION = {
  id: "hifz-1-recite",
  surah: 1,
  stage: "recite",
  completedAyahs: 1,
  totalAyahs: 7,
  updatedAt: 1735400000000,
};
const MARK = { surah: 1, stage: "recite", mastered: true, updatedAt: 1735400001000 };

describe("institution store hifzLedger", () => {
  it("starts empty and applies a sanitized account ledger", () => {
    assert.deepEqual(store.readHifzLedger(), { sessions: [], marks: [] });
    const applied = store.applySyncedState({
      theme: "dark",
      hifzLedger: { sessions: [SESSION], marks: [MARK] },
    });
    assert.equal(applied, true);
    const ledger = store.readHifzLedger();
    assert.equal(ledger.sessions.length, 1);
    assert.equal(ledger.marks[0]?.mastered, true);
    assert.equal(ledger.marks[0]?.surah, 1);
  });

  it("an older blob without hifzLedger never wipes local progress", () => {
    const applied = store.applySyncedState({ theme: "light", lang: "en" });
    assert.equal(applied, true);
    const ledger = store.readHifzLedger();
    assert.equal(ledger.marks.length, 1, "local hifz progress survived the older blob");
    assert.equal(ledger.marks[0]?.mastered, true);
  });

  it("malformed ledger payloads sanitize to empty instead of poisoning state", () => {
    const applied = store.applySyncedState({
      hifzLedger: {
        sessions: [{ id: "", surah: 9999, stage: "warp", completedAyahs: -1, totalAyahs: 0, updatedAt: "x" }],
        marks: [{ surah: "one", mastered: "yes", updatedAt: null }],
      },
    });
    assert.equal(applied, true);
    assert.deepEqual(store.readHifzLedger(), { sessions: [], marks: [] });
  });

  it("the account snapshot carries the ledger field", () => {
    store.applySyncedState({ hifzLedger: { sessions: [SESSION], marks: [MARK] } });
    const snapshot = store.storeSnapshot() as { hifzLedger?: { marks?: { mastered?: boolean }[] } };
    assert.equal(snapshot.hifzLedger?.marks?.[0]?.mastered, true);
    assert.equal(snapshot.hifzLedger?.marks?.[0]?.surah, 1);
  });
});
