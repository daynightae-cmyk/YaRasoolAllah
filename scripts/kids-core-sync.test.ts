/**
 * Kids-core sync merge contracts (pure helpers).
 *
 * The bridge unions local and server ledgers by stable id with the server
 * row winning conflicts. These tests pin that convergence + the wire →
 * client mappers, independent of any network or DOM.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  mergeBadgeKeys,
  mergePointsLedger,
  mergeProgressEvents,
  toClientPointsEntry,
  toClientProgressEvent,
  type ServerPointsEntry,
  type ServerProgressEvent,
} from "../client/src/core/kids-core-merge.ts";
import type { PointsLedgerEntry, ProgressEvent } from "../client/src/core/types.ts";

const localEvent = (over: Partial<ProgressEvent>): ProgressEvent => ({
  id: "quran:bridge.1.1:completed",
  childId: "child-1",
  world: "quran",
  activityKey: "bridge.1.1",
  kind: "completed",
  score: 5,
  meta: {},
  createdAt: "2026-12-28T10:00:00.000Z",
  ...over,
});

describe("kids-core merge helpers", () => {
  it("unions progress events by id, server row wins, chronological order", () => {
    const local = [
      localEvent({}),
      localEvent({ id: "games:letters.bridge.stage1:completed", world: "games", activityKey: "letters.bridge.stage1", score: 3, createdAt: "2026-12-28T11:00:00.000Z" }),
    ];
    const remote = [
      // Same id as the first local event but the server's score/timestamp.
      localEvent({ score: 5, createdAt: "2026-12-28T10:00:01.000Z" }),
      localEvent({ id: "seerah:seerah.1:completed", world: "seerah", activityKey: "seerah.1", score: 5, createdAt: "2026-12-28T12:00:00.000Z" }),
    ];
    const merged = mergeProgressEvents(local, remote);
    assert.deepEqual(
      merged.map((e) => e.id),
      ["quran:bridge.1.1:completed", "games:letters.bridge.stage1:completed", "seerah:seerah.1:completed"],
    );
    const kept = merged.find((e) => e.id === "quran:bridge.1.1:completed");
    assert.equal(kept?.createdAt, "2026-12-28T10:00:01.000Z", "server row wins the conflict");
  });

  it("unions the points ledger by entry id, server row wins", () => {
    const local: PointsLedgerEntry[] = [
      { id: "quran:bridge.1.1:completed:ledger", childId: "child-1", delta: 5, reason: "quran.bridge.1.1", sourceEventId: "quran:bridge.1.1:completed", createdAt: "2026-12-28T10:00:00.000Z" },
    ];
    const remote: PointsLedgerEntry[] = [
      { id: "quran:bridge.1.1:completed:ledger", childId: "child-1", delta: 5, reason: "quran.bridge.1.1", sourceEventId: "quran:bridge.1.1:completed", createdAt: "2026-12-28T10:00:02.000Z" },
      { id: "points:manual-1", childId: "child-1", delta: 2, reason: "bonus", sourceEventId: null, createdAt: "2026-12-28T12:00:00.000Z" },
    ];
    const merged = mergePointsLedger(local, remote);
    assert.equal(merged.length, 2, "retry of the same award stays one entry");
    assert.equal(merged[0].createdAt, "2026-12-28T10:00:02.000Z");
    assert.equal(merged.reduce((sum, e) => sum + e.delta, 0), 7);
  });

  it("unions badge keys preserving first-seen order without duplicates", () => {
    assert.deepEqual(mergeBadgeKeys(["first-step"], ["first-step", "quran-bridge"]), [
      "first-step",
      "quran-bridge",
    ]);
    assert.deepEqual(mergeBadgeKeys([], []), []);
  });

  it("maps server rows to the client ledger shapes", () => {
    const serverEvent: ServerProgressEvent = {
      id: 41,
      clientId: "quran:bridge.1.1:completed",
      childId: "child-1",
      world: "quran",
      activityKey: "bridge.1.1",
      kind: "completed",
      score: 5,
      meta: { stars: 3 },
      createdAt: "2026-12-28T10:00:00.000Z",
    };
    const clientEvent = toClientProgressEvent(serverEvent);
    assert.equal(clientEvent.id, "quran:bridge.1.1:completed");
    assert.equal(clientEvent.childId, "child-1");
    assert.deepEqual(clientEvent.meta, { stars: 3 });

    const serverPoints: ServerPointsEntry = {
      id: 7,
      clientId: "quran:bridge.1.1:completed:ledger",
      childId: "child-1",
      delta: 5,
      reason: "quran.bridge.1.1",
      sourceEventId: 41,
      sourceClientId: "quran:bridge.1.1:completed",
      createdAt: "2026-12-28T10:00:00.000Z",
    };
    const clientPoints = toClientPointsEntry(serverPoints);
    assert.equal(clientPoints.id, "quran:bridge.1.1:completed:ledger");
    assert.equal(clientPoints.sourceEventId, "quran:bridge.1.1:completed");
  });
});
