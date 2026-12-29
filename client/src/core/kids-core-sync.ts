import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { apiUrl } from "@/lib/api-origin";
import type { ChildProfile } from "./types";
import {
  readChildProfile,
  readEarnedBadges,
  readPointsLedger,
  readProgressEvents,
  remapLocalChildIds,
  replaceEarnedBadges,
  replacePointsLedger,
  replaceProgressEvents,
  VISITOR_CHILD_ID,
  writeChildProfile,
} from "./local-store";
import {
  mergeBadgeKeys,
  mergePointsLedger,
  mergeProgressEvents,
  toClientPointsEntry,
  toClientProgressEvent,
  type ServerPointsEntry,
  type ServerProgressEvent,
} from "./kids-core-merge";

const PUSH_DEBOUNCE_MS = 1000;

async function apiGet<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(apiUrl(path), { credentials: "same-origin" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function apiJson<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; body: T | null }> {
  try {
    const res = await fetch(apiUrl(path), {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const parsed = res.ok ? ((await res.json().catch(() => null)) as T | null) : null;
    return { status: res.status, body: parsed };
  } catch {
    return { status: 0, body: null };
  }
}

interface ProgressPostResponse {
  event: ServerProgressEvent;
  created: boolean;
  pointsAwarded: number;
  newBadges: string[];
}

/**
 * Signed-in bridge for the kids CORE store (profile, progress events,
 * points ledger, earned badges) — the third kids ledger, designed from the
 * start to be server-backed when a parent signs in
 * (`client/src/core/local-store.ts` header).
 *
 * Model: local-first, server-authoritative grants.
 *   - Visitors keep the pure local store; nothing here runs signed-out.
 *   - On sign-in the bridge adopts (or creates) the parent's server child
 *     profile, remaps the visitor-local history into that identity, pulls
 *     the server ledgers and merges them into the local store (union by
 *     stable id, server rows win), then pushes any local-only rows up.
 *   - Afterwards every local progress write (`yra:core-progress-updated`)
 *     pushes the missing rows; the server appends the points ledger entry
 *     and evaluates badge criteria itself, and the response badges merge
 *     back down. A pull+merge after each push converges both sides.
 *   - Profile edits (`yra:core-profile-updated`) PATCH to the server.
 *
 * Fail-soft throughout: a network hiccup leaves the device's local ledgers
 * intact (they remain fully usable offline) and the next write retries.
 * The bridge never touches the institution-store blob or the other two
 * kids ledgers (worlds/legacy), which the account mirror already carries.
 */
export function useKidsCoreSync(): void {
  const { user, loading } = useAuth();
  const signedIn = !loading && Boolean(user);
  const userId = user?.id ?? null;

  const applyingRemote = useRef(false);
  const reconciledFor = useRef<number | null>(null);
  const knownEventClientIds = useRef<Set<string>>(new Set());
  const knownLedgerClientIds = useRef<Set<string>>(new Set());
  const knownBadgeKeys = useRef<Set<string>>(new Set());
  const serverEventIdByClientId = useRef<Map<string, number>>(new Map());

  function adoptProfile(profile: ChildProfile): void {
    applyingRemote.current = true;
    try {
      writeChildProfile(profile);
    } finally {
      applyingRemote.current = false;
    }
  }

  async function ensureActiveProfile(): Promise<ChildProfile | null> {
    const list = await apiGet<{ profiles: ChildProfile[] }>("/api/kids/profiles");
    if (!list) return null;
    const local = readChildProfile();
    if (list.profiles.length > 0) {
      const active = list.profiles.find((p) => p.id === local?.id) ?? list.profiles[0];
      if (local && local.id !== active.id) {
        remapLocalChildIds(local.id, active.id);
      }
      const same =
        local &&
        local.id === active.id &&
        local.nickname === active.nickname &&
        local.ageBand === active.ageBand &&
        (local.avatarKey ?? null) === (active.avatarKey ?? null);
      if (!same) adoptProfile(active);
      return active;
    }
    if (!local) return null;
    const created = await apiJson<{ profile: ChildProfile }>("POST", "/api/kids/profiles", {
      nickname: local.nickname,
      ageBand: local.ageBand,
      avatarKey: local.avatarKey ?? null,
    });
    const profile = created.body?.profile;
    if (!profile) return null;
    remapLocalChildIds(local.id, profile.id);
    adoptProfile(profile);
    return profile;
  }

  async function pullAndMerge(childId: string): Promise<void> {
    const [progressRes, pointsRes, badgesRes] = await Promise.all([
      apiGet<{ events: ServerProgressEvent[] }>(`/api/kids/profiles/${childId}/progress?limit=2000`),
      apiGet<{ entries: ServerPointsEntry[] }>(`/api/kids/profiles/${childId}/points`),
      apiGet<{ badges: { badgeKey: string }[] }>(`/api/kids/profiles/${childId}/badges`),
    ]);
    const remoteRows = progressRes?.events ?? [];
    for (const row of remoteRows) {
      serverEventIdByClientId.current.set(row.clientId, row.id);
    }
    const remoteEvents = remoteRows.map(toClientProgressEvent);
    const remotePoints = (pointsRes?.entries ?? []).map(toClientPointsEntry);
    const remoteBadgeKeys = (badgesRes?.badges ?? []).map((b) => b.badgeKey);

    const allEvents = readProgressEvents();
    const localEvents = allEvents.filter((e) => e.childId === childId);
    const otherEvents = allEvents.filter((e) => e.childId !== childId);
    const allPoints = readPointsLedger();
    const localPoints = allPoints.filter((e) => e.childId === childId);
    const otherPoints = allPoints.filter((e) => e.childId !== childId);

    applyingRemote.current = true;
    try {
      replaceProgressEvents([...mergeProgressEvents(localEvents, remoteEvents), ...otherEvents]);
      replacePointsLedger([...mergePointsLedger(localPoints, remotePoints), ...otherPoints]);
      replaceEarnedBadges(mergeBadgeKeys(readEarnedBadges(), remoteBadgeKeys));
    } finally {
      applyingRemote.current = false;
    }

    knownEventClientIds.current = new Set(remoteEvents.map((e) => e.id));
    knownLedgerClientIds.current = new Set(remotePoints.map((e) => e.id));
    knownBadgeKeys.current = new Set(remoteBadgeKeys);
  }

  async function pushLocal(): Promise<void> {
    const profile = await ensureActiveProfile();
    if (!profile) return;
    const childId = profile.id;

    const localEvents = readProgressEvents().filter((e) => e.childId === childId);
    const missing = localEvents.filter((e) => !knownEventClientIds.current.has(e.id));
    for (const event of missing) {
      const res = await apiJson<ProgressPostResponse>("POST", `/api/kids/profiles/${childId}/progress`, {
        world: event.world,
        activityKey: event.activityKey,
        kind: event.kind,
        score: event.score,
        meta: event.meta ?? {},
      });
      const body = res.body;
      if (!body?.event) continue;
      knownEventClientIds.current.add(body.event.clientId);
      serverEventIdByClientId.current.set(body.event.clientId, body.event.id);
      if (body.newBadges.length > 0) {
        const merged = mergeBadgeKeys(readEarnedBadges(), body.newBadges);
        replaceEarnedBadges(merged);
        knownBadgeKeys.current = new Set(merged);
      }
    }

    // Ledger rows the server did not create itself (e.g. recorded before
    // the event was pushed, or zero-score rows): append them against the
    // now-known server event id. The unique source index keeps retries
    // from ever double-crediting.
    const ledger = readPointsLedger().filter((e) => e.childId === childId);
    for (const entry of ledger) {
      if (knownLedgerClientIds.current.has(entry.id)) continue;
      const sourceId = entry.sourceEventId
        ? serverEventIdByClientId.current.get(entry.sourceEventId)
        : undefined;
      if (!sourceId) continue;
      const res = await apiJson<{ entry: ServerPointsEntry | null; created: boolean }>(
        "POST",
        `/api/kids/profiles/${childId}/points`,
        { delta: entry.delta, reason: entry.reason, sourceEventId: sourceId },
      );
      if (res.body?.entry) knownLedgerClientIds.current.add(res.body.entry.clientId);
    }

    // Badge grants are server-evaluated (progress POST above); there is no
    // client award path. The pull below merges whatever the server granted.

    // Converge: server-created ledger rows and grants flow back down.
    await pullAndMerge(childId);
  }

  // Reconcile once per sign-in: adopt/create the profile, pull+merge, then
  // push whatever this device recorded while signed out.
  useEffect(() => {
    if (!signedIn || userId === null) return;
    if (reconciledFor.current === userId) return;
    reconciledFor.current = userId;
    let cancelled = false;
    void (async () => {
      const profile = await ensureActiveProfile();
      if (cancelled || !profile) return;
      await pullAndMerge(profile.id);
      if (!cancelled) await pushLocal();
    })();
    return () => {
      cancelled = true;
    };
  }, [signedIn, userId]);

  // Ongoing pushes: local progress writes and profile edits.
  useEffect(() => {
    if (!signedIn) return;
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void pushLocal().catch(() => {
          // Fail-soft: local ledgers remain intact; the next write retries.
        });
      }, PUSH_DEBOUNCE_MS);
    };
    const onProgressUpdated = () => {
      if (!applyingRemote.current) schedule();
    };
    const onProfileUpdated = () => {
      if (applyingRemote.current) return;
      const local = readChildProfile();
      if (!local || local.id === VISITOR_CHILD_ID) {
        schedule();
        return;
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void apiJson("PATCH", `/api/kids/profiles/${local.id}`, {
          nickname: local.nickname,
          ageBand: local.ageBand,
          avatarKey: local.avatarKey ?? null,
        });
      }, PUSH_DEBOUNCE_MS);
    };
    window.addEventListener("yra:core-progress-updated", onProgressUpdated);
    window.addEventListener("yra:core-profile-updated", onProfileUpdated);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("yra:core-progress-updated", onProgressUpdated);
      window.removeEventListener("yra:core-profile-updated", onProfileUpdated);
    };
  }, [signedIn]);

  // Session ended: allow the next sign-in to reconcile from scratch.
  useEffect(() => {
    if (!signedIn && !loading) {
      reconciledFor.current = null;
      knownEventClientIds.current = new Set();
      knownLedgerClientIds.current = new Set();
      knownBadgeKeys.current = new Set();
      serverEventIdByClientId.current = new Map();
    }
  }, [signedIn, loading]);
}
