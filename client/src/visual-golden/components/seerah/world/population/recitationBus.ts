/**
 * Recitation yield bus — a tiny window event contract between any documented
 * recitation / narration player in the app and the single WorldAudio engine.
 *
 * WorldAudio never plays recitation itself (AU-02). When a documented recitation
 * starts, the player dispatches `yara:recitation-start`; the world yields all
 * ambience to silence within ~1.2 s. On stop/ended it dispatches
 * `yara:recitation-stop` and the world fades back in.
 */
export const RECITATION_EVENTS = {
  start: "yara:recitation-start",
  stop: "yara:recitation-stop",
} as const;

export type RecitationReason = "quran" | "documented-narration";

export interface RecitationEventDetail {
  sourceId: string;
  reason?: RecitationReason;
}

export function notifyRecitationStart(sourceId = "quran", reason: RecitationReason = "quran"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<RecitationEventDetail>(RECITATION_EVENTS.start, { detail: { sourceId, reason } }));
}

export function notifyRecitationStop(sourceId = "quran"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<RecitationEventDetail>(RECITATION_EVENTS.stop, { detail: { sourceId } }));
}

export interface RecitationYieldTarget {
  yieldToRecitation(sourceId: string, reason?: RecitationReason): void;
  releaseRecitationYield(sourceId: string): void;
}

/** Subscribe the world audio to the recitation bus. Returns an unsubscribe fn. */
export function subscribeRecitationYield(target: RecitationYieldTarget, onState?: (yielding: boolean) => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const onStart = (event: Event) => {
    const detail = (event as CustomEvent<RecitationEventDetail>).detail;
    const sourceId = detail?.sourceId || "quran";
    target.yieldToRecitation(sourceId, detail?.reason ?? "quran");
    onState?.(true);
  };
  const onStop = (event: Event) => {
    const detail = (event as CustomEvent<RecitationEventDetail>).detail;
    target.releaseRecitationYield(detail?.sourceId || "quran");
    onState?.(targetYieldingCount(target) === 0);
  };
  window.addEventListener(RECITATION_EVENTS.start, onStart);
  window.addEventListener(RECITATION_EVENTS.stop, onStop);
  return () => {
    window.removeEventListener(RECITATION_EVENTS.start, onStart);
    window.removeEventListener(RECITATION_EVENTS.stop, onStop);
  };
}

// Track active yields locally for the UI state callback (the audio engine is the source of truth).
const activeSources = new Set<string>();
const targetYieldingCount = (_target: RecitationYieldTarget) => activeSources.size;
// Wrap start/stop bookkeeping without touching the target API.
if (typeof window !== "undefined") {
  window.addEventListener(RECITATION_EVENTS.start, (event) => {
    const detail = (event as CustomEvent<RecitationEventDetail>).detail;
    activeSources.add(detail?.sourceId || "quran");
  });
  window.addEventListener(RECITATION_EVENTS.stop, (event) => {
    const detail = (event as CustomEvent<RecitationEventDetail>).detail;
    activeSources.delete(detail?.sourceId || "quran");
  });
}
