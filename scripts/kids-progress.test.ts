import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  countKidsCompletedActivities,
  KIDS_PROGRESS_STORAGE_KEY,
  KIDS_PROGRESS_UPDATED_EVENT,
  readKidsProgress,
  recordKidsActivityCompletion,
} from "../client/src/core/kids-progress.ts";

class MemoryStorage {
  private readonly values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
}

describe("kids local progress ledger", () => {
  it("records a completed activity and reads the same event back", () => {
    const storage = new MemoryStorage();
    assert.equal(recordKidsActivityCompletion("games", "values-garden", storage), true);

    const [event] = readKidsProgress(storage);
    assert.equal(event.world, "games");
    assert.equal(event.activityKey, "values-garden");
    assert.equal(event.kind, "completed");
    assert.ok(Number.isFinite(Date.parse(event.completedAt)));
    assert.equal(countKidsCompletedActivities("games", storage), 1);
    assert.equal(countKidsCompletedActivities("quran", storage), 0);
  });

  it("notifies the mounted kids hub after the first successful completion", () => {
    const storage = new MemoryStorage();
    const target = new EventTarget();
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    let notifications = 0;
    target.addEventListener(KIDS_PROGRESS_UPDATED_EVENT, () => { notifications += 1; });

    Object.defineProperty(globalThis, "window", { configurable: true, value: target });
    try {
      assert.equal(recordKidsActivityCompletion("games", "values-garden", storage), true);
      assert.equal(notifications, 1);
      assert.equal(recordKidsActivityCompletion("games", "values-garden", storage), false);
      assert.equal(notifications, 1);
    } finally {
      if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
      else Reflect.deleteProperty(globalThis, "window");
    }
  });

  it("is idempotent and does not award or duplicate points on retries", () => {
    const storage = new MemoryStorage();
    assert.equal(recordKidsActivityCompletion("games", "wisdom-house", storage), true);
    assert.equal(recordKidsActivityCompletion("games", "wisdom-house", storage), false);
    assert.equal(readKidsProgress(storage).length, 1);
    assert.equal(storage.getItem(KIDS_PROGRESS_STORAGE_KEY)?.includes("points"), false);
  });

  it("rejects malformed identifiers and worlds", () => {
    const storage = new MemoryStorage();
    assert.equal(recordKidsActivityCompletion("games", "../private", storage), false);
    assert.equal(recordKidsActivityCompletion("games", "", storage), false);
    assert.equal(recordKidsActivityCompletion("unknown-world" as never, "valid-activity", storage), false);
    assert.deepEqual(readKidsProgress(storage), []);
  });

  it("fails closed for malformed stored JSON and unavailable storage", () => {
    const broken = new MemoryStorage();
    broken.setItem(KIDS_PROGRESS_STORAGE_KEY, "{");
    assert.deepEqual(readKidsProgress(broken), []);
    assert.equal(recordKidsActivityCompletion("games", "light-caravan", undefined), false);
  });

  it("filters invalid records without discarding valid prior events", () => {
    const storage = new MemoryStorage();
    storage.setItem(KIDS_PROGRESS_STORAGE_KEY, JSON.stringify([
      { id: "bad", world: "games", activityKey: "../bad", kind: "completed", completedAt: "yesterday" },
      { id: "games:good:completed", world: "games", activityKey: "good", kind: "completed", completedAt: "2026-12-16T00:00:00.000Z" },
    ]));
    assert.deepEqual(readKidsProgress(storage).map((event) => event.activityKey), ["good"]);
  });
});