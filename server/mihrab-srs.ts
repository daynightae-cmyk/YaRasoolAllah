/**
 * Server-side hifz scheduling policy (SM-2 shaped).
 *
 * A review with quality q (0..5, self/teacher assessed) transitions the
 * item's schedule deterministically HERE, on the server — the client
 * records the attempt, the server owns the schedule:
 *   - q < 3 (lapse): repetitions reset, ease drops, due tomorrow, stage
 *     back to `learning`.
 *   - q >= 3: repetitions grow; intervals 1d → 6d → round(prev × ease);
 *     ease moves by the classic SM-2 delta and stays within [1.3, 2.8];
 *     stage advances learning → sabqi → manzil → mastered at repetition
 *     thresholds 2 / 3 / 5; strength = repetitions/5 capped at 1.
 *
 * `mastered` by schedule is distinct from a surah mark's `mastered` claim
 * on the client — both are the user's own record, neither is fabricated.
 */

export type HifzItemStage = "learning" | "sabqi" | "manzil" | "mastered";

export interface HifzScheduleState {
  stage: string;
  ease: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  strength: number;
}

export interface NextHifzSchedule extends HifzScheduleState {
  lastReviewedAt: Date;
  dueAt: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function nextHifzSchedule(
  current: HifzScheduleState,
  quality: number,
  now: Date = new Date(),
): NextHifzSchedule {
  const q = clamp(Math.round(quality), 0, 5);
  if (q < 3) {
    const dueAt = new Date(now.getTime() + DAY_MS);
    return {
      stage: "learning",
      ease: clamp(current.ease - 0.2, 1.3, 2.8),
      intervalDays: 1,
      repetitions: 0,
      lapses: current.lapses + 1,
      strength: 0,
      lastReviewedAt: now,
      dueAt,
    };
  }
  const ease = clamp(current.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)), 1.3, 2.8);
  const repetitions = current.repetitions + 1;
  const intervalDays =
    repetitions === 1 ? 1 : repetitions === 2 ? 6 : Math.max(1, Math.round(current.intervalDays * ease));
  const stage: HifzItemStage =
    repetitions >= 5 ? "mastered" : repetitions >= 3 ? "manzil" : repetitions >= 2 ? "sabqi" : "learning";
  return {
    stage,
    ease,
    intervalDays,
    repetitions,
    lapses: current.lapses,
    strength: Math.min(1, repetitions / 5),
    lastReviewedAt: now,
    dueAt: new Date(now.getTime() + intervalDays * DAY_MS),
  };
}
