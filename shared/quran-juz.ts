/**
 * The thirty ajzāʾ (parts) of the muṣḥaf — the well-known Madanī division:
 * each entry is the opening verse of the juzʾ. The division is standard Quran
 * metadata; the verse text itself always comes from the governed Tanzil
 * corpus (never from here).
 *
 * The unit test pins the boundaries against the corpus: every start verse
 * must exist and the sequence must be strictly increasing.
 */

export interface JuzBoundary {
  /** 1..30 */
  number: number;
  surah: number;
  ayah: number;
}

export const QURAN_JUZ: readonly JuzBoundary[] = [
  { number: 1, surah: 1, ayah: 1 },
  { number: 2, surah: 2, ayah: 142 },
  { number: 3, surah: 2, ayah: 253 },
  { number: 4, surah: 3, ayah: 93 },
  { number: 5, surah: 4, ayah: 24 },
  { number: 6, surah: 4, ayah: 148 },
  { number: 7, surah: 5, ayah: 82 },
  { number: 8, surah: 6, ayah: 111 },
  { number: 9, surah: 7, ayah: 88 },
  { number: 10, surah: 8, ayah: 41 },
  { number: 11, surah: 9, ayah: 93 },
  { number: 12, surah: 11, ayah: 6 },
  { number: 13, surah: 12, ayah: 53 },
  { number: 14, surah: 15, ayah: 1 },
  { number: 15, surah: 17, ayah: 1 },
  { number: 16, surah: 18, ayah: 75 },
  { number: 17, surah: 21, ayah: 1 },
  { number: 18, surah: 23, ayah: 1 },
  { number: 19, surah: 25, ayah: 21 },
  { number: 20, surah: 27, ayah: 56 },
  { number: 21, surah: 29, ayah: 46 },
  { number: 22, surah: 33, ayah: 31 },
  { number: 23, surah: 36, ayah: 28 },
  { number: 24, surah: 39, ayah: 32 },
  { number: 25, surah: 41, ayah: 47 },
  { number: 26, surah: 46, ayah: 1 },
  { number: 27, surah: 51, ayah: 31 },
  { number: 28, surah: 58, ayah: 1 },
  { number: 29, surah: 67, ayah: 1 },
  { number: 30, surah: 78, ayah: 1 },
] as const;

export const JUZ_COUNT = QURAN_JUZ.length;

/** The juzʾ that contains a given surah:ayah (last boundary <= the verse). */
export function juzOfVerse(surah: number, ayah: number): number {
  let found = 1;
  for (const boundary of QURAN_JUZ) {
    if (boundary.surah < surah || (boundary.surah === surah && boundary.ayah <= ayah)) {
      found = boundary.number;
    } else {
      break;
    }
  }
  return found;
}

/** Remaining juzʾ given a list of completed juzʾ numbers. */
export function remainingJuz(completed: readonly number[]): number[] {
  const done = new Set(completed);
  return QURAN_JUZ.map((juz) => juz.number).filter((number) => !done.has(number));
}

/** Pages-per-day for a khatma in `days` days (604 Madanī pages — disclosed). */
export function dailyPagesFor(days: number, totalPages = 604): number {
  if (!Number.isFinite(days) || days < 1) return totalPages;
  return Math.ceil(totalPages / days);
}