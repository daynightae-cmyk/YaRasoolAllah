import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { apiUrl } from "@/lib/api-origin";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { readHifzLedger, subscribeInstitution } from "@/visual-golden/lib/institution/store";
import type { HifzLedger, HifzStage } from "@/visual-golden/lib/institution/hifz-ledger";

/**
 * Hifz ledger → mh_hifz_* bridge (push-out archive).
 *
 * The hifz ledger itself now lives in the institution store and rides the
 * account blob (device-to-device recovery). This bridge additionally
 * mirrors it into the relational 0019 backend — every mastery mark becomes
 * a whole-surah mh_hifz_item, every recorded session becomes an
 * mh_hifz_review (client_id = the session's stable id, so retries are
 * idempotent and the server applies its SRS transition exactly once).
 * That server copy is the child-scoped record future teacher/SRS surfaces
 * read; the ledger stays the display truth on the device.
 *
 * Stage → review-mode mapping mirrors the client's own vocabulary:
 * listening stays `listen`, repetition and full recitation are
 * `recite_self`, the hidden-text drills are `fill`. A completed stage step
 * is recorded at quality 4 (a good self-assessed pass — the server's
 * scheduling policy, see server/mihrab-srs.ts).
 *
 * Fail-soft: offline or a server hiccup leaves the local ledger untouched;
 * the next ledger change (or sign-in) retries the push.
 */

const MODE_BY_STAGE: Record<HifzStage, string> = {
  listen: "listen",
  repeat: "recite_self",
  "half-hidden": "fill",
  "first-words": "fill",
  recite: "recite_self",
};

const REVIEW_QUALITY = 4;
const PUSH_DEBOUNCE_MS = 1200;

interface MhChild {
  id: number;
  nickname: string;
  ageBand: string;
}

interface MhItem {
  id: number;
  surah: number;
  ayahFrom: number;
  ayahTo: number;
  stage: string;
}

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

function ayahCountFor(surah: number, fallback?: number): number {
  const chapter = QURAN_CHAPTERS.find((c) => c.number === surah);
  return chapter?.ayahCount ?? fallback ?? 286;
}

function ledgerSignature(ledger: HifzLedger): string {
  return [
    ledger.marks.map((m) => `${m.surah}:${m.mastered ? 1 : 0}`).join(","),
    ledger.sessions.map((s) => s.id).join(","),
  ].join("|");
}

export function useMihrabHifzSync(): void {
  const { user, loading } = useAuth();
  const signedIn = !loading && Boolean(user);
  const userId = user?.id ?? null;

  const childIdRef = useRef<number | null>(null);
  const lastSignatureRef = useRef<string>("");
  const runningRef = useRef(false);

  async function ensureChild(ledger: HifzLedger): Promise<number | null> {
    if (childIdRef.current !== null) return childIdRef.current;
    const list = await apiGet<{ children: MhChild[] }>("/api/mihrab/children");
    if (!list) return null;
    if (list.children.length > 0) {
      childIdRef.current = list.children[0].id;
      return childIdRef.current;
    }
    if (ledger.sessions.length === 0 && ledger.marks.length === 0) return null;
    const created = await apiJson<{ child: MhChild }>("POST", "/api/mihrab/children", {
      nickname: "الطفل",
      ageBand: "7-9",
    });
    if (created.body?.child) {
      childIdRef.current = created.body.child.id;
      return childIdRef.current;
    }
    return null;
  }

  async function pushLedger(ledger: HifzLedger): Promise<void> {
    if (runningRef.current) return;
    const sig = ledgerSignature(ledger);
    if (sig === lastSignatureRef.current) return;
    runningRef.current = true;
    try {
      const childId = await ensureChild(ledger);
      if (childId === null) return;
      const itemBySurah = new Map<number, MhItem>();
      const upsert = async (surah: number, ayahTo: number): Promise<MhItem | null> => {
        const cached = itemBySurah.get(surah);
        if (cached && cached.ayahTo >= ayahTo) return cached;
        const res = await apiJson<{ item: MhItem; created: boolean }>(
          "POST",
          `/api/mihrab/children/${childId}/hifz/items`,
          { surah, ayahFrom: 1, ayahTo },
        );
        if (res.body?.item) {
          itemBySurah.set(surah, res.body.item);
          return res.body.item;
        }
        return cached ?? null;
      };

      // Sessions → reviews first (idempotent by the session's stable client
      // id); the server applies its SRS transition for each.
      for (const session of ledger.sessions) {
        const item = await upsert(session.surah, session.totalAyahs || ayahCountFor(session.surah));
        if (!item) continue;
        await apiJson("POST", `/api/mihrab/children/${childId}/hifz/items/${item.id}/reviews`, {
          clientId: session.id,
          mode: MODE_BY_STAGE[session.stage] ?? "recite_self",
          quality: REVIEW_QUALITY,
        });
      }

      // Mastery marks → whole-surah items, patched to mastered last so the
      // claim survives the SRS transitions above. An un-mark leaves the
      // server item untouched (it is an append-mostly record — the
      // ledger/blob stays the display truth).
      for (const mark of ledger.marks) {
        const item = await upsert(mark.surah, ayahCountFor(mark.surah));
        if (item && mark.mastered && item.stage !== "mastered") {
          const patched = await apiJson<{ item: MhItem }>(
            "PATCH",
            `/api/mihrab/children/${childId}/hifz/items/${item.id}`,
            { stage: "mastered" },
          );
          if (patched.body?.item) itemBySurah.set(mark.surah, patched.body.item);
        }
      }
      lastSignatureRef.current = sig;
    } catch {
      // Fail-soft: the local ledger remains the device's working record.
    } finally {
      runningRef.current = false;
      // A ledger change that landed mid-push gets its own pass.
      const current = readHifzLedger();
      if (ledgerSignature(current) !== lastSignatureRef.current) {
        void pushLedger(current);
      }
    }
  }

  // Push on sign-in (adopt the server child / create it when the ledger has
  // recorded anything).
  useEffect(() => {
    if (!signedIn || userId === null) return;
    void pushLedger(readHifzLedger());
  }, [signedIn, userId]);

  // Push whenever the ledger changes in the store.
  useEffect(() => {
    if (!signedIn) return;
    let lastSeen = readHifzLedger();
    let timer: number | undefined;
    const unsubscribe = subscribeInstitution(() => {
      const next = readHifzLedger();
      if (next === lastSeen) return;
      lastSeen = next;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void pushLedger(next);
      }, PUSH_DEBOUNCE_MS);
    });
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [signedIn]);

  // Session ended: allow the next sign-in to reconcile from scratch.
  useEffect(() => {
    if (!signedIn && !loading) {
      childIdRef.current = null;
      lastSignatureRef.current = "";
    }
  }, [signedIn, loading]);
}
