/**
 * Responsive placement for the Atlas plate markers.
 *
 * The Atlas is a *schematic* plate: every marker lives in an illustration
 * slot expressed in percent. The slots were authored for a wide table — the
 * Badr cluster sits inside a 30×25 percent patch. On a phone the plate is
 * ~370px wide, so that patch becomes a ~30×25px area: five named places
 * under a single fingertip. With a 44px minimum touch target the buttons
 * overlap, so a tap lands on whichever marker was painted last instead of
 * the one the reader aimed at.
 *
 * This module spreads colliding markers apart. It is deliberately pure and
 * deterministic:
 *
 *  - markers that already have room keep their authored slot exactly;
 *  - a colliding marker is moved the shortest distance that clears every
 *    placed neighbour, searching in rings so the result is stable;
 *  - the result is always inside the plate, so nothing leaves the map;
 *  - the same input always produces the same output, so the plate never
 *    jitters between renders.
 *
 * The plate stays schematic by design (see the Atlas pledge: "بلا إحداثيات"),
 * so nudging a marker inside the illustration is a layout decision, not a
 * claim about geography.
 */

export interface AtlasMarkerSlot {
  id: string;
  /** Authored slot, in percent of the plate. */
  x: number;
  /** Authored slot, in percent of the plate. */
  y: number;
}

export interface MarkerPlacement {
  /** Final slot, in percent of the plate. */
  x: number;
  /** Final slot, in percent of the plate. */
  y: number;
}

export interface MarkerLayoutOptions {
  /** Measured plate width in pixels. */
  width: number;
  /** Measured plate height in pixels. */
  height: number;
  /** Minimum distance between two marker centres, in pixels. */
  minGap?: number;
  /** Distance kept between a marker centre and the plate edge, in pixels. */
  padding?: number;
  /** Largest distance a marker may be moved, in pixels. */
  maxSearchRadius?: number;
}

/** Default clearance between two marker centres: a 44px target plus a gap. */
export const MARKER_MIN_GAP_PX = 52;

const DEFAULT_MAX_SEARCH_RADIUS = 420;
const RING_STEP = 13;
const RING_SAMPLES = 24;

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Places every slot so that no two marker centres are closer than `minGap`.
 * Returns a map of marker id → final percent position.
 */
export function layoutMarkerSlots(
  slots: readonly AtlasMarkerSlot[],
  options: MarkerLayoutOptions,
): Record<string, MarkerPlacement> {
  const { width, height } = options;
  const minGap = Math.max(0, options.minGap ?? MARKER_MIN_GAP_PX);
  const padding = Math.max(0, options.padding ?? minGap / 2);
  const maxSearchRadius = Math.max(minGap, options.maxSearchRadius ?? DEFAULT_MAX_SEARCH_RADIUS);

  const placement: Record<string, MarkerPlacement> = {};
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    // Nothing is measured yet: keep the authored slots and measure later.
    for (const slot of slots) placement[slot.id] = { x: slot.x, y: slot.y };
    return placement;
  }

  const minX = padding;
  const maxX = Math.max(minX, width - padding);
  const minY = padding;
  const maxY = Math.max(minY, height - padding);

  const placed: Array<{ id: string; x: number; y: number }> = [];

  for (const slot of slots) {
    const desired = {
      x: clamp((slot.x / 100) * width, minX, maxX),
      y: clamp((slot.y / 100) * height, minY, maxY),
    };
    if (placed.every((other) => distance(other, desired) >= minGap)) {
      placed.push({ id: slot.id, ...desired });
      placement[slot.id] = { x: (desired.x / width) * 100, y: (desired.y / height) * 100 };
      continue;
    }

    // Search outwards in rings: the first ring that yields a clear spot wins,
    // and inside a ring the candidate closest to the authored slot wins.
    let chosen: { x: number; y: number } | null = null;
    for (let radius = minGap; radius <= maxSearchRadius && !chosen; radius += RING_STEP) {
      let best: { x: number; y: number } | null = null;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (let sample = 0; sample < RING_SAMPLES; sample += 1) {
        const angle = (sample / RING_SAMPLES) * Math.PI * 2;
        const candidate = {
          x: clamp(desired.x + Math.cos(angle) * radius, minX, maxX),
          y: clamp(desired.y + Math.sin(angle) * radius, minY, maxY),
        };
        if (placed.some((other) => distance(other, candidate) < minGap)) continue;
        const travel = distance(candidate, desired);
        if (travel < bestDistance) {
          best = candidate;
          bestDistance = travel;
        }
      }
      if (best) chosen = best;
    }

    const final = chosen ?? desired;
    placed.push({ id: slot.id, ...final });
    placement[slot.id] = { x: (final.x / width) * 100, y: (final.y / height) * 100 };
  }

  return placement;
}

/**
 * True when no two marker centres are closer than `minGap` — the guarantee
 * the Atlas marker layout makes to touch input.
 */
export function markersAreSeparated(
  slots: readonly AtlasMarkerSlot[],
  layout: Record<string, MarkerPlacement>,
  width: number,
  height: number,
  minGap = MARKER_MIN_GAP_PX,
): boolean {
  const points = slots.map((slot) => {
    const position = layout[slot.id];
    if (!position) return null;
    return { x: (position.x / 100) * width, y: (position.y / 100) * height };
  });
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    if (!a) return false;
    for (let j = i + 1; j < points.length; j += 1) {
      const b = points[j];
      if (!b) return false;
      if (distance(a, b) < minGap - 0.5) return false;
    }
  }
  return true;
}
