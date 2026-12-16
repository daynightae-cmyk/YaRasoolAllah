/**
 * Core progress store contract.
 *
 * Regression guard for the shared-key incident: the core ledger and the legacy
 * kids-hub ledger (`client/src/core/kids-progress.ts`) once used the same
 * localStorage key (`yra-kids-progress-v1`) with incompatible event shapes,
 * so each writer silently dropped the other ledger's records.
 *
 * These tests pin three rules:
 * 1. The two ledgers use distinct keys.
 * 2. Writing core progress never removes legacy records.
 * 3. Core-shaped records left under the legacy key are migrated once, and
 *    legacy records stay where the kids hub can read them.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  LOCAL_PROGRESS_STORAGE_KEY,
  LOCAL_POINTS_STORAGE_KEY,
} from "../client/src/core/types.ts";
import {
  ensureLocalChildId,
  readProgressEvents,
  readPointsLedger,
  recordProgress,
} from "../client/src/core/local-store.ts";
import { evaluateBadge } from "../client/src/core/badges-engine.ts";
import { KIDS_PROGRESS_STORAGE_KEY } from "../client/src/core/kids-progress.ts";

class MemoryStorage {
  private readonly values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
}

const LEGACY_EVENT = {
  id: "games:values-garden:completed",
  world: "games",
  activityKey: "values-garden",
  kind: "completed",
  completedAt: "2026-12-15T10:00:00.000Z",
};

const CORE_EVENT = {
  id: "quran:bridge.1.1:perfect",
  childId: "child-1",
  world: "quran",
  activityKey: "bridge.1.1",
  kind: "perfect",
  score: 10,
  meta: { ayah: "1:1" },
  createdAt: "2026-12-16T00:00:00.000Z",
};

describe("kids core progress store", () => {
  it("uses a ledger key distinct from the legacy kids-hub key", () => {
    assert.notEqual(LOCAL_PROGRESS_STORAGE_KEY, KIDS_PROGRESS_STORAGE_KEY);
    assert.notEqual(LOCAL_POINTS_STORAGE_KEY, KIDS_PROGRESS_STORAGE_KEY);
  });

  it("records a core event without touching the legacy ledger", () => {
    const storage = new MemoryStorage();
    storage.setItem(KIDS_PROGRESS_STORAGE_KEY, JSON.stringify([LEGACY_EVENT]));

    const result = recordProgress(
      "child-1",
      {
        world: "games",
        activityKey: "letters.bridge.stage1",
        kind: "perfect",
        score: 10,
        meta: { mistakes: 0 },
      },
      storage,
    );
    assert.equal(result.stored, true);
    assert.equal(result.points, 10);

    const core = readProgressEvents(storage);
    assert.equal(core.length, 1);
    assert.equal(core[0].activityKey, "letters.bridge.stage1");

    const legacyRaw = storage.getItem(KIDS_PROGRESS_STORAGE_KEY);
    assert.ok(legacyRaw);
    const legacy = JSON.parse(legacyRaw as string) as Array<{ id: string }>;
    assert.deepEqual(legacy.map((event) => event.id), [LEGACY_EVENT.id]);
  });

  it("migrates core-shaped records out of the legacy key exactly once", () => {
    const storage = new MemoryStorage();
    storage.setItem(
      KIDS_PROGRESS_STORAGE_KEY,
      JSON.stringify([LEGACY_EVENT, CORE_EVENT]),
    );

    const migrated = readProgressEvents(storage);
    assert.equal(migrated.length, 1);
    assert.equal(migrated[0].id, CORE_EVENT.id);

    const coreRaw = JSON.parse(
      storage.getItem(LOCAL_PROGRESS_STORAGE_KEY) ?? "[]",
    ) as Array<{ id: string }>;
    assert.deepEqual(coreRaw.map((event) => event.id), [CORE_EVENT.id]);

    const legacyRaw = JSON.parse(
      storage.getItem(KIDS_PROGRESS_STORAGE_KEY) ?? "[]",
    ) as Array<{ id: string }>;
    assert.deepEqual(legacyRaw.map((event) => event.id), [LEGACY_EVENT.id]);

    // A second read must not duplicate the migrated record.
    assert.equal(readProgressEvents(storage).length, 1);
  });

  it("keeps the append-only ledger idempotent per activity and kind", () => {
    const storage = new MemoryStorage();
    const event = {
      world: "values" as const,
      activityKey: "values.garden.session",
      kind: "completed" as const,
      score: 5,
      meta: {},
    };
    assert.equal(recordProgress("child-1", event, storage).stored, true);
    assert.equal(recordProgress("child-1", event, storage).stored, false);
    assert.equal(readProgressEvents(storage).length, 1);
    assert.equal(readPointsLedger(storage).length, 1);
  });

  it("fails closed on malformed storage instead of dropping records", () => {
    const storage = new MemoryStorage();
    storage.setItem(KIDS_PROGRESS_STORAGE_KEY, "{not json");
    assert.deepEqual(readProgressEvents(storage), []);
    assert.equal(storage.getItem(KIDS_PROGRESS_STORAGE_KEY), "{not json");
  });

  it("creates one stable local visitor child id", () => {
    const storage = new MemoryStorage();
    const first = ensureLocalChildId(storage);
    const second = ensureLocalChildId(storage);
    assert.equal(first, second);
    assert.ok(first.length > 0);
  });
});

describe("badge criteria semantics", () => {
  const event = (
    kind: "completed" | "reviewed" | "perfect",
    world: "quran" | "games" = "games",
  ) => ({
    id: `${world}:${kind}:${Math.random()}`,
    childId: "child-1",
    world,
    activityKey: "letters.bridge.stage1",
    kind,
    score: 10,
    meta: {},
    createdAt: "2026-12-16T00:00:00.000Z",
  });

  it("counts a perfect run towards a completion criterion", () => {
    const badge = {
      key: "letters-bridge",
      world: "games" as const,
      titleAr: "حروف النور",
      criteria: { kind: "completed", count: 1, world: "games" },
      icon: "Puzzle",
    };
    assert.equal(evaluateBadge(badge, [event("perfect")]).earned, true);
    assert.equal(evaluateBadge(badge, [event("completed")]).earned, true);
  });

  it("does not count a completion towards a perfect criterion", () => {
    const badge = {
      key: "perfect-ayah",
      world: "quran" as const,
      titleAr: "آية بلا أخطاء",
      criteria: { kind: "perfect", count: 1, world: "quran" },
      icon: "Shield",
    };
    assert.equal(evaluateBadge(badge, [event("completed", "quran")]).earned, false);
    assert.equal(evaluateBadge(badge, [event("perfect", "quran")]).earned, true);
  });

  it("does not count a completion towards a reviewed criterion", () => {
    const badge = {
      key: "reviewed-five",
      world: "values" as const,
      titleAr: "مراجعة",
      criteria: { kind: "reviewed", count: 1, world: "values" },
      icon: "Star",
    };
    assert.equal(evaluateBadge(badge, [event("completed")]).earned, false);
  });
});
