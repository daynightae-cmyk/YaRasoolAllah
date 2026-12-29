import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { apiUrl } from "@/lib/api-origin";
import {
  applySyncedState,
  closeSyncGate,
  markPersonalStateWritten,
  openSyncGate,
  storeSnapshot,
  subscribeInstitution,
} from "@/visual-golden/lib/institution/store";
import {
  applyAccountSections,
  buildKidsSections,
  KHATMA_UPDATED_EVENT,
  KIDS_PROGRESS_UPDATED_EVENT,
  readKhatmaSection,
  readMihrabToolDocs,
  subscribeKidsWorlds,
} from "@/visual-golden/lib/account-sections";

const SYNC_DEBOUNCE_MS = 1200;
/** Allow the account's clock a small tolerance over the device's (clock skew). */
const RECOVERY_GAP_MS = 500;

type StatePayload = { state: Record<string, unknown> | null; updatedAt: string | null };

function asClock(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * Account-backed personal-state sync.
 *
 * The institution store (theme, language, favorites, notes, journey, reading
 * progress, tasbih, prayer location/settings) is the user's personal state. It
 * always stays in device localStorage, but while a session is active the same
 * blob is mirrored to the account:
 *
 *   - on sign-in: the account snapshot is pulled, and the NEWER side wins
 *     (last-meaningful-write, compared via the blob's `lastLocalWriteAt`);
 *   - on every local change: the current snapshot is pushed (debounced) so a
 *     different device can recover it;
 *   - on sign-out: the mirror stops and the local state is preserved.
 *
 * The reconciliation window opens the store's write-clock gate so a fresh
 * device's one-time legacy seeds (the theme provider's default) cannot look
 * like user writes newer than the account. `visits` is device-local
 * ephemera: stored on the account opaquely (harmless) but never applied over
 * this device's own history on recovery, and never advancing the clock. The
 * server stores the blob opaquely; the client's own sanitizers remain the
 * source of truth for its shape. Nothing here is a piety score or a
 * cross-user feed — it is the same user's own state following their account
 * across devices.
 *
 * Two further personal stores ride the same blob as sections (see
 * `account-sections.ts`): the mihrab khatma plan (`mihrabKhatma`) and both
 * kids ledgers (`kidsProgress`). Their writes advance the same clock, so the
 * whole personal state — institution store included — reconciles as one
 * last-meaningful-write-wins document.
 */
export function useAccountSync(): void {
  const { user, loading } = useAuth();
  const signedIn = !loading && Boolean(user);
  const userId = user?.id ?? null;
  // True after the first sign-in reconciliation has resolved (or there was
  // nothing to reconcile), so local changes made before that are not pushed
  // over an unrecovered account.
  const recovered = useRef(false);
  // A kids ledger written during this session belongs in the next push even
  // when it was deliberately cleared (empty but written). Reset on sign-out.
  const worldsTouched = useRef(false);
  const legacyTouched = useRef(false);

  // The write-clock gate opens from app start — BEFORE the session is known —
  // because a fresh device's one-time legacy seeds (the theme provider's
  // default) run on initial mount, while the session cookie is still being
  // read. It closes when reconciliation resolves, or as soon as the session
  // is confirmed anonymous.
  useEffect(() => {
    openSyncGate();
  }, []);

  // Confirmed anonymous: there is no account to reconcile with.
  useEffect(() => {
    if (!loading && !user) {
      recovered.current = false;
      worldsTouched.current = false;
      legacyTouched.current = false;
      closeSyncGate();
    }
  }, [loading, user]);

  // Reconcile on sign-in: pull the account, let the newer side win.
  useEffect(() => {
    if (!signedIn || userId === null) return;
    let cancelled = false;
    recovered.current = false;
    openSyncGate();
    void (async () => {
      let payload: StatePayload | null = null;
      try {
        const res = await fetch(apiUrl("/api/user/state"), { credentials: "same-origin" });
        if (res.ok) payload = (await res.json()) as StatePayload;
      } catch {
        // Network hiccup: the device keeps its local state; a later change
        // will attempt a push and a later sign-in will re-attempt the pull.
      }
      if (cancelled) return;
      if (payload) {
        const remoteState =
          payload.state && Object.keys(payload.state).length > 0 ? payload.state : null;
        if (remoteState) {
          // Last-meaningful-write wins. Both clocks come from the blob's own
          // `lastLocalWriteAt` (the account's from the synced blob; this
          // device's from the local store). Visit telemetry and one-time
          // legacy seeds never advance the local clock, so a fresh device
          // that merely opened the app is not mistaken for a newer one.
          // The row's updatedAt is the fallback clock for blobs written
          // before the field existed.
          const remoteClock =
            asClock((remoteState as Record<string, unknown>).lastLocalWriteAt) ??
            (typeof payload.updatedAt === "string" && Number.isFinite(Date.parse(payload.updatedAt))
              ? Date.parse(payload.updatedAt)
              : null);
          const localClock = asClock((storeSnapshot() as Record<string, unknown>).lastLocalWriteAt);
          if (remoteClock === null || (localClock ?? 0) <= remoteClock + RECOVERY_GAP_MS) {
            // Account is newer (or this device has no meaningful local
            // state): recover it. Applying the account preserves this
            // device's visits and adopts the account's write clock; the
            // khatma/kids sections land through their own sanitizers.
            applySyncedState(remoteState, remoteClock);
            applyAccountSections(remoteState);
          } else {
            // This device is newer than the account: push the current local
            // state over the stale account.
            await pushNow();
          }
        } else {
          // The account carries no personal state (first sign-in, or a
          // brand-new account): seed it with this device's state so a later
          // device can recover it. A clean device simply stores its current
          // state, which is harmless.
          await pushNow();
        }
      }
      recovered.current = true;
      closeSyncGate();
    })();
    return () => {
      cancelled = true;
      closeSyncGate();
    };
  }, [signedIn, userId]);

  // Push local changes while signed in — from the institution store itself
  // and from the section stores (khatma plan, kids ledgers), whose writes
  // first advance the shared write clock.
  useEffect(() => {
    if (!signedIn) return;
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void pushNow();
      }, SYNC_DEBOUNCE_MS);
    };
    const bumpSectionWrite = () => {
      if (!recovered.current) return;
      markPersonalStateWritten();
      schedule();
    };
    const unsubscribeInstitution = subscribeInstitution(() => {
      if (recovered.current) schedule();
    });
    const unsubscribeWorlds = subscribeKidsWorlds(() => {
      worldsTouched.current = true;
      bumpSectionWrite();
    });
    const onKhatmaWrite = () => bumpSectionWrite();
    const onLegacyKidsWrite = () => {
      legacyTouched.current = true;
      bumpSectionWrite();
    };
    window.addEventListener(KHATMA_UPDATED_EVENT, onKhatmaWrite);
    window.addEventListener(KIDS_PROGRESS_UPDATED_EVENT, onLegacyKidsWrite);
    return () => {
      window.clearTimeout(timer);
      unsubscribeInstitution();
      unsubscribeWorlds();
      window.removeEventListener(KHATMA_UPDATED_EVENT, onKhatmaWrite);
      window.removeEventListener(KIDS_PROGRESS_UPDATED_EVENT, onLegacyKidsWrite);
    };
  }, [signedIn]);

  // Reset the "recovered" guard (and the write-clock gate) when the session
  // ends so the next sign-in reconciles again.
  useEffect(() => {
    if (!signedIn && !loading) {
      recovered.current = false;
      worldsTouched.current = false;
      legacyTouched.current = false;
      closeSyncGate();
    }
  }, [signedIn, loading]);

  async function pushNow(): Promise<void> {
    try {
      const snapshot = storeSnapshot();
      // A device with no meaningful write clock yet (pure first run) stamps
      // one when it first mirrors itself, so the account carries a real
      // last-meaningful-write time for the next device to compare against.
      if (asClock(snapshot.lastLocalWriteAt) === null) {
        snapshot.lastLocalWriteAt = Date.now();
      }
      // Section stores ride the same blob. Each is included only when this
      // device actually holds it, so an untouched surface never overwrites
      // the account's section with empty defaults.
      const khatma = readKhatmaSection();
      if (khatma) snapshot.mihrabKhatma = khatma;
      const kids = buildKidsSections(worldsTouched.current, legacyTouched.current);
      if (kids) snapshot.kidsProgress = kids;
      const tools = readMihrabToolDocs();
      if (tools) snapshot.mihrabTools = tools;
      await fetch(apiUrl("/api/user/state"), {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(snapshot),
      });
    } catch {
      // Offline / transient failure: the device already holds the state in
      // localStorage, so nothing is lost; the next change retries.
    }
  }
}
