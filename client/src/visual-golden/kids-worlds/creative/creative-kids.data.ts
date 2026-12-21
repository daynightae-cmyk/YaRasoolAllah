/**
 * Kids Worlds — Creative («ورشة الزخرفة») data layer (K7).
 *
 * The workshop's signature table is a symmetry board: every tap is mirrored
 * across both axes, so the child's line repeats four times and a star grows
 * in front of them. Pure, deterministic geometry - no randomness, no timer.
 *
 * Finished stars are stored in the real gallery (`progress.gallery`), encoded
 * as JSON of the tapped cells - never HTML - so the gallery can re-render
 * them safely from geometry alone.
 */
import { registerLearnLine } from "../core/learn-lines";

/** The symmetry board is GRID × GRID cells. */
export const GRID = 8;
/** Taps needed for a completed star (each tap paints four mirrored marks). */
export const STAR_TAPS = 6;
export const MARKS_PER_TAP = 4;

export interface Cell {
  x: number;
  y: number;
}

export function cellIndex(x: number, y: number): number {
  return y * GRID + x;
}

export function indexCell(index: number): Cell {
  return { x: index % GRID, y: Math.floor(index / GRID) };
}

/**
 * The four mirror images of a tap (identity signature: symmetric repetition).
 * On this even grid they are always four distinct cells.
 */
export function mirrorCells(index: number): number[] {
  const { x, y } = indexCell(index);
  const set = new Set<number>([
    cellIndex(x, y),
    cellIndex(GRID - 1 - x, y),
    cellIndex(x, GRID - 1 - y),
    cellIndex(GRID - 1 - x, GRID - 1 - y),
  ]);
  return [...set].sort((a, b) => a - b);
}

/** Every marked cell for a list of taps, deduped and sorted. */
export function marksFor(taps: readonly number[]): number[] {
  const all = new Set<number>();
  for (const tap of taps) for (const mark of mirrorCells(tap)) all.add(mark);
  return [...all].sort((a, b) => a - b);
}

export function starComplete(taps: readonly number[]): boolean {
  return taps.length >= STAR_TAPS;
}

/** Encode a finished star for the gallery: JSON of the tapped cells only. */
export function encodePattern(taps: readonly number[]): string {
  return JSON.stringify({ v: 1, taps: [...taps].sort((a, b) => a - b) });
}

/** Decode a stored gallery pattern; anything malformed yields null. */
export function decodePattern(data: string): number[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const record = parsed as Record<string, unknown>;
  if (record.v !== 1 || !Array.isArray(record.taps)) return null;
  const taps: number[] = [];
  for (const value of record.taps) {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= GRID * GRID) {
      return null;
    }
    if (!taps.includes(value)) taps.push(value);
  }
  return taps;
}

/** The gallery slot that receives the golden frame (the third work). */
export const GOLDEN_FRAME_SLOT = 2;

export function hasGoldenFrame(index: number, total: number): boolean {
  return total > GOLDEN_FRAME_SLOT && index === GOLDEN_FRAME_SLOT;
}

registerLearnLine("creative", (kind, ref) => {
  if (kind === "creation.saved" && ref === "pattern:star") {
    return "رسمتَ نجمة متماثلة الأطراف في ورشة الزخرفة.";
  }
  if (kind === "creation.saved" && ref === "coloring:session") {
    return "لوّنتَ لوحة كاملة في ورشة الزخرفة.";
  }
  return null;
});
