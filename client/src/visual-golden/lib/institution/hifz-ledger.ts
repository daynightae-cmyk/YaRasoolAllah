/**
 * «محراب النور» hifz ledger (B01–B03, mission §6) — the user's own record.
 *
 * Every state on the hifz surfaces comes from THIS ledger: session history,
 * surah mastery marks, and the last playback position. Nothing here is a
 * fabricated percentage: a percentage renders only when the ledger can prove
 * both numerator and denominator; otherwise the surface says so honestly.
 *
 * Persistence is the institution store (localStorage, fail-closed sanitizer
 * pattern identical to reading-progress.ts). Counts are never invented and
 * never decrease without an explicit user action.
 */

export type HifzStage = "listen" | "repeat" | "half-hidden" | "first-words" | "recite";

export const HIFZ_STAGES: readonly HifzStage[] = ["listen", "repeat", "half-hidden", "first-words", "recite"] as const;

export interface HifzSession {
  id: string;
  surah: number;
  /** Last stage actually reached in this session. */
  stage: HifzStage;
  /** Ayahs completed inside the session (proven by the surface itself). */
  completedAyahs: number;
  totalAyahs: number;
  updatedAt: number;
}

export interface HifzSurahMark {
  surah: number;
  /** Highest stage the user personally completed for this surah. */
  stage: HifzStage | null;
  /** True when the user marked this surah mastered (their own claim). */
  mastered: boolean;
  updatedAt: number;
}

export interface HifzLedger {
  sessions: HifzSession[];
  marks: HifzSurahMark[];
}

const MAX_SESSIONS = 40;
const MAX_MARKS = 114;

function cleanSurah(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const surah = Math.floor(value);
  return surah >= 1 && surah <= 114 ? surah : null;
}

function cleanStage(value: unknown): HifzStage | null {
  return typeof value === "string" && (HIFZ_STAGES as readonly string[]).includes(value)
    ? (value as HifzStage)
    : null;
}

function cleanCount(value: unknown, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return Math.min(Math.floor(value), max);
}

function cleanTimestamp(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return value;
}

/** Sanitizes one untrusted/local-storage session without inventing progress. */
export function sanitizeHifzSession(value: unknown): HifzSession | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const id = typeof raw.id === "string" ? raw.id.trim().slice(0, 80) : "";
  const surah = cleanSurah(raw.surah);
  const stage = cleanStage(raw.stage);
  const completedAyahs = cleanCount(raw.completedAyahs, 286);
  const totalAyahs = cleanCount(raw.totalAyahs, 286);
  const updatedAt = cleanTimestamp(raw.updatedAt);
  if (!id || surah === null || !stage || completedAyahs === null || totalAyahs === null || updatedAt === null) {
    return null;
  }
  if (totalAyahs <= 0 || completedAyahs > totalAyahs) return null;
  return { id, surah, stage, completedAyahs, totalAyahs, updatedAt };
}

export function sanitizeHifzSurahMark(value: unknown): HifzSurahMark | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const surah = cleanSurah(raw.surah);
  const updatedAt = cleanTimestamp(raw.updatedAt);
  if (surah === null || updatedAt === null) return null;
  return {
    surah,
    stage: cleanStage(raw.stage),
    mastered: raw.mastered === true,
    updatedAt,
  };
}

export function sanitizeHifzLedger(value: unknown): HifzLedger {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { sessions: [], marks: [] };
  }
  const raw = value as Record<string, unknown>;
  const sessions = Array.isArray(raw.sessions)
    ? raw.sessions
        .map(sanitizeHifzSession)
        .filter((session): session is HifzSession => session !== null)
        .sort((left, right) => right.updatedAt - left.updatedAt)
        .slice(0, MAX_SESSIONS)
    : [];
  const marks = Array.isArray(raw.marks)
    ? raw.marks
        .map(sanitizeHifzSurahMark)
        .filter((mark): mark is HifzSurahMark => mark !== null)
        .sort((left, right) => right.updatedAt - left.updatedAt)
        .slice(0, MAX_MARKS)
    : [];
  return { sessions, marks };
}

/** Records (or resumes) one session; a repeat visit updates, never duplicates. */
export function mergeHifzSession(
  ledger: HifzLedger,
  input: Omit<HifzSession, "updatedAt"> & { updatedAt?: number },
): HifzLedger {
  const updatedAt = cleanTimestamp(input.updatedAt) ?? Date.now();
  const session = sanitizeHifzSession({ ...input, updatedAt });
  if (!session) return ledger;
  const sessions = [session, ...ledger.sessions.filter((item) => item.id !== session.id)]
    .sort((left, right) => right.updatedAt - left.updatedAt)
    .slice(0, MAX_SESSIONS);
  return { ...ledger, sessions };
}

/** Records the user's own mastery claim for one surah (never auto-mastered). */
export function mergeHifzSurahMark(
  ledger: HifzLedger,
  input: Omit<HifzSurahMark, "updatedAt"> & { updatedAt?: number },
): HifzLedger {
  const updatedAt = cleanTimestamp(input.updatedAt) ?? Date.now();
  const mark = sanitizeHifzSurahMark({ ...input, updatedAt });
  if (!mark) return ledger;
  const marks = [mark, ...ledger.marks.filter((item) => item.surah !== mark.surah)]
    .sort((left, right) => right.updatedAt - left.updatedAt)
    .slice(0, MAX_MARKS);
  return { ...ledger, marks };
}

/** True mastery percentage — only from the user's own marks, never invented. */
export function hifzMasteryPercent(ledger: HifzLedger): number | null {
  const mastered = ledger.marks.filter((mark) => mark.mastered).length;
  if (mastered === 0) return null;
  return Math.min(100, Math.round((mastered / 114) * 100));
}

/** The most recent session — the resume target for «متابعة آخر جلسة». */
export function hifzResumeTarget(ledger: HifzLedger): HifzSession | null {
  return ledger.sessions[0] ?? null;
}

/** LAMP_STATE derives from the ledger: a new visitor sees an invitation. */
export type LanternState = "new" | "soon" | "rooted";

export function lanternStateFor(ledger: HifzLedger): LanternState {
  if (ledger.sessions.length === 0 && ledger.marks.length === 0) return "new";
  const rooted = ledger.marks.filter((mark) => mark.mastered).length;
  return rooted >= 10 ? "rooted" : "soon";
}
