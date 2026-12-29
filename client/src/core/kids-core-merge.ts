/**
 * Pure merge + mapping helpers for the kids-core sync bridge.
 *
 * The server is the authority for points and badge grants; the local
 * ledgers are the offline working copy. Merges are unions by stable id
 * with the server (remote) row winning on conflict — event ids are
 * deterministic (`${world}:${activityKey}:${kind}`) and ledger ids derive
 * from the source event id, so the same logical row converges to one entry
 * no matter which side recorded it first.
 */
import type { PointsLedgerEntry, ProgressEvent, World, ProgressKind } from "./types";

/** Wire shapes returned by `/api/kids/profiles/:id/progress|points`. */
export interface ServerProgressEvent {
  id: number;
  clientId: string;
  childId: string;
  world: string;
  activityKey: string;
  kind: string;
  score: number;
  meta: Record<string, unknown>;
  createdAt: string;
}

export interface ServerPointsEntry {
  id: number;
  clientId: string;
  childId: string;
  delta: number;
  reason: string;
  sourceEventId: number | null;
  sourceClientId: string | null;
  createdAt: string;
}

export function toClientProgressEvent(row: ServerProgressEvent): ProgressEvent {
  return {
    id: row.clientId,
    childId: row.childId,
    world: row.world as World,
    activityKey: row.activityKey,
    kind: row.kind as ProgressKind,
    score: row.score,
    meta: row.meta ?? {},
    createdAt: row.createdAt,
  };
}

export function toClientPointsEntry(row: ServerPointsEntry): PointsLedgerEntry {
  return {
    id: row.clientId,
    childId: row.childId,
    delta: row.delta,
    reason: row.reason,
    sourceEventId: row.sourceClientId,
    createdAt: row.createdAt,
  };
}

/** Union by event id; remote (server) rows win conflicts. Chronological. */
export function mergeProgressEvents(
  local: readonly ProgressEvent[],
  remote: readonly ProgressEvent[],
): ProgressEvent[] {
  const byId = new Map<string, ProgressEvent>();
  for (const event of local) byId.set(event.id, event);
  for (const event of remote) byId.set(event.id, event);
  return [...byId.values()].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}

/** Union by ledger entry id; remote (server) rows win conflicts. */
export function mergePointsLedger(
  local: readonly PointsLedgerEntry[],
  remote: readonly PointsLedgerEntry[],
): PointsLedgerEntry[] {
  const byId = new Map<string, PointsLedgerEntry>();
  for (const entry of local) byId.set(entry.id, entry);
  for (const entry of remote) byId.set(entry.id, entry);
  return [...byId.values()].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}

/** Union of badge keys, preserving first-seen order, de-duplicated. */
export function mergeBadgeKeys(local: readonly string[], remote: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const key of [...local, ...remote]) {
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}
