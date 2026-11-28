/**
 * Pure Atlas transform mathematics.
 *
 * Every gesture (pinch, wheel, focus, reset) is expressed as a pure function
 * of an immutable gesture-start snapshot plus the current pointer readings.
 * Nothing here reads or mutates live component state, so repeated application
 * of the same gesture inputs is idempotent and cannot accumulate drift.
 *
 * Coordinate model: the stage is a CSS box transformed with
 * `translate(panX, panY) scale(scale)` and the default 50% 50% origin, so a
 * point p (in viewport pixels, stage at scale 1) maps to screen position:
 *   screen = viewportCenter + (p - viewportCenter) * scale + pan
 * Inverting: world point under a screen point s is
 *   world = viewportCenter + (s - pan - viewportCenter) / scale
 */

export const MIN_ZOOM = 0.4;
export const MAX_ZOOM = 3;

export interface ViewTransform {
  panX: number;
  panY: number;
  scale: number;
}

/** Immutable snapshot captured when a two-finger pinch gesture begins.
 *  midX/midY are the gesture midpoint in viewport-relative pixels. */
export interface PinchGestureStart extends ViewTransform {
  dist: number;
  midX: number;
  midY: number;
}

export function clampZoom(scale: number, min: number = MIN_ZOOM, max: number = MAX_ZOOM): number {
  return Math.min(max, Math.max(min, scale));
}

/**
 * Pinch transform from immutable gesture-start state.
 *
 * worldAnchor = (startMid - startPan) / startScale
 * newScale    = clamp(startScale * currentDist / startDist)
 * newPan      = currentMid - worldAnchor * newScale
 *
 * Because the anchor is derived only from gesture-start values, every frame
 * of a pinch recomputes the same world anchor — no cumulative drift.
 */
export function computePinchTransform(
  start: PinchGestureStart,
  currentDist: number,
  currentMidX: number,
  currentMidY: number,
  min: number = MIN_ZOOM,
  max: number = MAX_ZOOM,
): ViewTransform {
  const scale = clampZoom(start.scale * (currentDist / (start.dist || 1)), min, max);
  const anchorX = (start.midX - start.panX) / start.scale;
  const anchorY = (start.midY - start.panY) / start.scale;
  return {
    scale,
    panX: currentMidX - anchorX * scale,
    panY: currentMidY - anchorY * scale,
  };
}

/**
 * Wheel/button zoom that keeps the pointer point (px, py, viewport-relative)
 * pinned in place. Pure: same inputs always yield the same pan.
 */
export function zoomAtPoint(
  current: ViewTransform,
  nextScale: number,
  px: number,
  py: number,
  min: number = MIN_ZOOM,
  max: number = MAX_ZOOM,
): ViewTransform {
  const scale = clampZoom(nextScale, min, max);
  if (scale === current.scale) return { panX: current.panX, panY: current.panY, scale };
  return {
    scale,
    panX: px - (px - current.panX) * (scale / current.scale),
    panY: py - (py - current.panY) * (scale / current.scale),
  };
}

/**
 * Absolute pan that centers a marker at stage fraction (targetFracX/Y) in a
 * viewport of vw × vh at the given scale. Absolute (not incremental), so
 * focusing the same marker twice is idempotent.
 */
export function computeFocusPan(
  targetFracX: number,
  targetFracY: number,
  vw: number,
  vh: number,
  scale: number,
): { panX: number; panY: number } {
  return {
    panX: (0.5 - targetFracX) * vw * scale,
    panY: (0.5 - targetFracY) * vh * scale,
  };
}

/** Reset transform: identity pan at the initial scale. */
export function resetTransform(initialScale: number): ViewTransform {
  return { panX: 0, panY: 0, scale: initialScale };
}

/** Serialize a transform for the stage element's CSS `transform`. */
export function applyTransform(t: ViewTransform): string {
  return `translate(${t.panX}px, ${t.panY}px) scale(${t.scale})`;
}
