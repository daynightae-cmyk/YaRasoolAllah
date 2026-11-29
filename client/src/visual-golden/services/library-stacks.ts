import type { CatalogWork } from "./catalog-library";
import type { LibraryHallShelf } from "./library-3d";

/**
 * The physical geometry of the walkable Library's stack walls.
 *
 * Every hall is a contiguous run of shelving on one of the two long walls.
 * The runs are sized from the real catalog: a hall with more catalogued works
 * receives a longer wall, so the whole catalog can stand on the shelves without
 * inventing a single volume or hiding a collection behind an arbitrary cap.
 */
export const STACK_GEOMETRY = {
  /** Inner face of the architectural wall. */
  wallX: 5.98,
  /** Front plane of the book spines, used for pointer picking. */
  spineX: 5.54,
  baseY: 0.34,
  topY: 5.42,
  /** z span available for shelving, inside the end walls. */
  span: 24.6,
  gap: 0.55,
  bookWidth: 0.05,
  bookDepth: 0.22,
  minBandLength: 1.2,
  minBandAfterScale: 0.9,
  minRowPitch: 0.155,
  maxRowPitch: 0.3,
} as const;

export interface StackBand {
  hallIndex: number;
  /** +1 is the right wall, -1 the left wall. */
  side: 1 | -1;
  zStart: number;
  zEnd: number;
  centerZ: number;
  /** Books that fit side by side on one shelf board. */
  booksPerRow: number;
  rows: number;
  bookWidth: number;
  bookHeight: number;
  rowPitch: number;
  works: CatalogWork[];
  /** How many of these books the internal reader can open. */
  readableCount: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Lay the ten halls out along the two long walls.
 *
 * Lengths are proportional to each hall's real catalog count with a floor, so
 * a small wing still has a readable run of shelving. The result is
 * deterministic: the same catalog always produces the same wall map, and the
 * same book always occupies the same slot.
 */
export function layoutStackBands(shelves: LibraryHallShelf[]): StackBand[] {
  const bands: StackBand[] = [];
  if (!shelves.length) return bands;

  const half = Math.ceil(shelves.length / 2);
  const groups: Array<{
    side: 1 | -1;
    offset: number;
    shelves: LibraryHallShelf[];
  }> = [
    { side: 1, offset: 0, shelves: shelves.slice(0, half) },
    { side: -1, offset: half, shelves: shelves.slice(half) },
  ];

  for (const group of groups) {
    if (!group.shelves.length) continue;
    const counts = group.shelves.map((shelf) =>
      Math.max(1, shelf.catalogWorks.length),
    );
    const total = counts.reduce((sum, count) => sum + count, 0);
    const usable =
      STACK_GEOMETRY.span - STACK_GEOMETRY.gap * (group.shelves.length + 1);

    let lengths = counts.map((count) =>
      Math.max(STACK_GEOMETRY.minBandLength, (usable * count) / total),
    );
    let sum = lengths.reduce((value, length) => value + length, 0);
    if (sum > usable) {
      const scale = usable / sum;
      lengths = lengths.map((length) =>
        Math.max(STACK_GEOMETRY.minBandAfterScale, length * scale),
      );
      sum = lengths.reduce((value, length) => value + length, 0);
      let guard = 0;
      while (sum > usable + 0.01 && guard < 64) {
        guard += 1;
        let largest = 0;
        for (let index = 1; index < lengths.length; index += 1) {
          if (lengths[index] > lengths[largest]) largest = index;
        }
        const excess = sum - usable;
        lengths[largest] = Math.max(
          STACK_GEOMETRY.minBandAfterScale,
          lengths[largest] - excess,
        );
        sum = lengths.reduce((value, length) => value + length, 0);
      }
    }

    const occupied =
      sum + STACK_GEOMETRY.gap * Math.max(0, group.shelves.length - 1);
    let cursor = -occupied / 2;

    group.shelves.forEach((shelf, index) => {
      const length = lengths[index];
      const zStart = cursor;
      const zEnd = cursor + length;
      cursor = zEnd + STACK_GEOMETRY.gap;

      const works = shelf.catalogWorks;
      if (!works.length) return;

      // Let the volumes themselves set the shelf: a hall with many works gets
      // thinner spines, a small hall gets folios, and both settle near the
      // same number of shelf rows so the wall reads as one architecture.
      const targetRows = 12;
      const bookWidth = clamp(
        length / Math.max(1, Math.ceil(works.length / targetRows)),
        0.035,
        0.11,
      );
      const booksPerRow = Math.max(1, Math.floor(length / bookWidth));
      const rows = Math.max(1, Math.ceil(works.length / booksPerRow));
      const availableHeight = STACK_GEOMETRY.topY - STACK_GEOMETRY.baseY;
      const rowPitch = clamp(
        availableHeight / rows,
        STACK_GEOMETRY.minRowPitch,
        STACK_GEOMETRY.maxRowPitch,
      );
      const bookHeight = clamp(rowPitch - 0.045, 0.09, 0.24);

      bands.push({
        hallIndex: group.offset + index,
        side: group.side,
        zStart,
        zEnd,
        centerZ: (zStart + zEnd) / 2,
        booksPerRow,
        rows,
        bookWidth,
        bookHeight,
        rowPitch,
        works,
        readableCount: shelf.total,
      });
    });
  }

  return bands;
}

export interface StackSlot {
  row: number;
  column: number;
  x: number;
  y: number;
  z: number;
}

/** World-space centre of one shelved book. */
export function stackSlot(band: StackBand, index: number): StackSlot {
  const row = Math.floor(index / band.booksPerRow);
  const column = index % band.booksPerRow;
  return {
    row,
    column,
    x: band.side * (STACK_GEOMETRY.wallX - 0.22 - STACK_GEOMETRY.bookDepth / 2),
    y:
      STACK_GEOMETRY.baseY +
      row * band.rowPitch +
      band.bookHeight / 2 +
      0.01,
    z: band.zStart + (column + 0.5) * band.bookWidth,
  };
}

/** Height of a band's shelving, used by the plaque and the camera. */
export function stackBandHeight(band: StackBand): number {
  return band.rows * band.rowPitch;
}

export interface StackHit {
  band: StackBand;
  index: number;
  slot: StackSlot;
}

/**
 * Analytic picking for the stack walls.
 *
 * Ray-casting thousands of instanced boxes on every pointer move is wasteful.
 * The stacks are planar grids, so intersecting the ray with the two spine
 * planes and reading the grid cell is exact, cheap, and works identically on
 * touch and mouse.
 */
export function pickStack(
  bands: StackBand[],
  origin: { x: number; y: number; z: number },
  direction: { x: number; y: number; z: number },
): StackHit | null {
  if (Math.abs(direction.x) < 1e-5) return null;
  for (const side of [1, -1] as const) {
    const planeX = side * STACK_GEOMETRY.spineX;
    const distance = (planeX - origin.x) / direction.x;
    if (!Number.isFinite(distance) || distance <= 0) continue;
    const y = origin.y + direction.y * distance;
    const z = origin.z + direction.z * distance;
    if (
      y < STACK_GEOMETRY.baseY ||
      y > STACK_GEOMETRY.topY ||
      Math.abs(z) > STACK_GEOMETRY.span / 2
    ) {
      continue;
    }
    const band = bands.find(
      (candidate) =>
        candidate.side === side &&
        z >= candidate.zStart &&
        z <= candidate.zEnd,
    );
    if (!band) continue;
    const column = Math.floor((z - band.zStart) / band.bookWidth);
    const row = Math.floor(
      (y - STACK_GEOMETRY.baseY) / band.rowPitch,
    );
    if (
      column < 0 ||
      column >= band.booksPerRow ||
      row < 0 ||
      row >= band.rows
    ) {
      continue;
    }
    const index = row * band.booksPerRow + column;
    if (index >= band.works.length) continue;
    return { band, index, slot: stackSlot(band, index) };
  }
  return null;
}
