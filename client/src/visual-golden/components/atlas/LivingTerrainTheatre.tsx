import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type { AtlasMarker, CampaignForces, OverlayPath, Weather } from "@/visual-golden/data/living-atlas";
import { CERTAINTY_LABEL } from "@/visual-golden/data/living-atlas";
import { ForceColumns } from "./ForceColumns";
import { layoutMarkerSlots } from "./atlasMarkerLayout";
import styles from "./LivingTerrainTheatre.module.css";
import {
  applyTransform,
  clampZoom,
  computeFocusPan,
  computePinchTransform,
  MAX_ZOOM,
  MIN_ZOOM,
  resetTransform,
  zoomAtPoint,
} from "./atlasTransform";

interface Props {
  plate: string;
  plateAlt: string;
  weather: Weather;
  overlays: OverlayPath[];
  markers: AtlasMarker[];
  selectedId: string;
  activeIds: string[];
  showOverlays: boolean;
  showMarkers: boolean;
  /** Schematic force columns for the active phase (theatre mode only). */
  forces?: CampaignForces;
  /** Active phase id used to filter which force columns are on the plate. */
  phaseId?: string;
  /** Whether the force-column layer is shown (default true). */
  showForces?: boolean;
  /** Honour the user's reduced-motion preference for the columns. */
  reducedMotion?: boolean;
  /** Initial zoom scale (default 1). The theatre manages its own zoom state
   *  internally so that pan, wheel, pinch and reset share one authoritative
   *  transform state. */
  initialZoom?: number;
  onSelect: (id: string) => void;
  onFocus?: (id: string) => void;
  onReset?: () => void;
  bounds?: [number, number, number, number];
}

/** Imperative handle exposed to the page for programmatic focus and reset. */
export interface LivingTerrainTheatreRef {
  reset(): void;
  focus(id: string): void;
  zoomIn(): void;
  zoomOut(): void;
  getZoom(): number;
}

/** The map surface is an artistic plate, not a surveyed terrain. Markers live
 *  on this surface in illustration slots (x/y percent). The theatre maps those
 *  slots into CSS percentage coordinates through a coherent origin/scale so
 *  markers never drift when the viewport resizes. */
export const LivingTerrainTheatre = forwardRef<LivingTerrainTheatreRef, Props>((props, ref) => {
  const {
    plate,
    plateAlt,
    weather,
    overlays,
    markers,
    selectedId,
    activeIds,
    showOverlays,
    showMarkers,
    forces,
    phaseId,
    showForces = true,
    reducedMotion = false,
    initialZoom = 1,
    onSelect,
    onFocus,
    onReset,
    bounds = [0, 0, 100, 100],
  } = props;
  const stageRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const selected = markers.find((m) => m.id === selectedId);

  // The plate is measured, not assumed: the marker layout depends on the
  // real pixel size of the viewport so a phone keeps every place reachable.
  const [plateSize, setPlateSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      setPlateSize((previous) => (
        Math.abs(previous.width - rect.width) < 0.5 && Math.abs(previous.height - rect.height) < 0.5
          ? previous
          : { width: rect.width, height: rect.height }
      ));
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  /** Final marker slots after the collision-aware layout. */
  const placements = useMemo(
    () => layoutMarkerSlots(
      markers.map((marker) => ({ id: marker.id, x: marker.x, y: marker.y })),
      { width: plateSize.width, height: plateSize.height },
    ),
    [markers, plateSize.width, plateSize.height],
  );
  const placementOf = useCallback(
    (id: string) => placements[id] ?? { x: 0, y: 0 },
    [placements],
  );

  const origin = useMemo(() => {
    if (!selected) return "50% 50%";
    const placement = placementOf(selected.id);
    return `${placement.x}% ${placement.y}%`;
  }, [selected, placementOf]);

  // Drag-to-pan state.
  const pan = useRef({ x: 0, y: 0 });
  const dragStart = useRef<{
    x: number;
    y: number;
    px: number;
    py: number;
    mx: number;
    my: number;
    active: boolean;
    pointerId?: number;
    dist?: number;
    zoom?: number;
  }>({ x: 0, y: 0, px: 0, py: 0, mx: 0, my: 0, active: false });
  const pointerCount = useRef(0);
  const center = useRef({ x: 0, y: 0 });

  // Internal zoom state — the single source of truth for map scale. All
  // interaction (wheel, pinch, reset, focus) updates this, so pan, zoom and
  // reset always share one authoritative transform state.
  const [zoom, setZoom] = useState(initialZoom);

  const focusMarker = useCallback(
    (id: string) => {
      const marker = markers.find((m) => m.id === id);
      if (!marker) return;
      // Focus follows the *drawn* marker: when the layout moved a crowded
      // marker, the viewport still centres the pin the reader can see.
      const placement = placementOf(id);
      const targetX = placement.x / 100;
      const targetY = placement.y / 100;
      const el = viewportRef.current;
      const stage = stageRef.current;
      if (!el || !stage) return;
      const vw = el.clientWidth;
      const vh = el.clientHeight;
      // Place the marker at the center of the viewport. The pan is computed
      // absolutely from the marker position (not accumulated), so focusing the
      // same marker repeatedly is idempotent.
      const focused = computeFocusPan(targetX, targetY, vw, vh, zoom);
      pan.current = { x: focused.panX, y: focused.panY };
      dragStart.current.active = false;
      // No rounding here: the JSX style below serializes the same pan ref, so
      // direct DOM writes and React re-renders produce byte-identical strings.
      stage.style.transform = applyTransform({ panX: focused.panX, panY: focused.panY, scale: zoom });
      onFocus?.(id);
    },
    [markers, zoom, onFocus, placementOf],
  );

  // Re-entrancy guard: a page may wire onReset back to the imperative reset()
  // handle; without this guard that wiring recurses until stack overflow.
  const resetGuard = useRef(false);
  const resetView = useCallback(() => {
    if (resetGuard.current) return;
    resetGuard.current = true;
    pan.current = { x: 0, y: 0 };
    setZoom(initialZoom);
    const stage = stageRef.current;
    if (stage) stage.style.transform = applyTransform(resetTransform(initialZoom));
    if (onReset) onReset();
    resetGuard.current = false;
  }, [initialZoom, onReset]);

  useImperativeHandle(ref, () => ({
    reset: resetView,
    focus: focusMarker,
    zoomIn: () => {
      const next = Math.min(3, zoom + 0.15);
      if (next === zoom) return;
      setZoom(next);
      const stage = stageRef.current;
      if (!stage) return;
      stage.style.transform = `translate(${pan.current.x}px, ${pan.current.y}px) scale(${next})`;
    },
    zoomOut: () => {
      const next = Math.max(0.4, zoom - 0.15);
      if (next === zoom) return;
      setZoom(next);
      const stage = stageRef.current;
      if (!stage) return;
      stage.style.transform = `translate(${pan.current.x}px, ${pan.current.y}px) scale(${next})`;
    },
    getZoom: () => zoom,
  }));

  const handlePointerDown = useCallback(
    (event: React.PointerEvent) => {
      const stage = stageRef.current;
      if (!stage) return;
      // Touch gestures are handled through Touch Events below; processing the
      // compatibility Pointer Events as well would apply every pan twice.
      if (event.pointerType === "touch") return;
      // Keep marker activation on the marker itself instead of capturing its
      // pointer sequence on the map surface.
      if ((event.target as HTMLElement).closest("[data-marker]")) return;
      dragStart.current.active = true;
      dragStart.current.x = event.clientX;
      dragStart.current.y = event.clientY;
      dragStart.current.px = pan.current.x;
      dragStart.current.py = pan.current.y;
      dragStart.current.pointerId = event.pointerId;
      stage.setPointerCapture(event.pointerId);
    },
    [],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent) => {
      if (event.pointerType === "touch") return;
      if (!dragStart.current.active) return;
      const stage = stageRef.current;
      if (!stage) return;
      const dx = event.clientX - dragStart.current.x;
      const dy = event.clientY - dragStart.current.y;
      pan.current = { x: dragStart.current.px + dx, y: dragStart.current.py + dy };
      stage.style.transform = `translate(${pan.current.x}px, ${pan.current.y}px) scale(${zoom})`;
    },
    [zoom],
  );

  const handlePointerUp = useCallback((event: React.PointerEvent) => {
    if (event.pointerType === "touch") return;
    dragStart.current.active = false;
    const stage = stageRef.current;
    if (!stage) return;
    if (dragStart.current.pointerId !== undefined) {
      stage.releasePointerCapture(dragStart.current.pointerId);
      dragStart.current.pointerId = undefined;
    }
  }, []);

  const handleWheel = useCallback(
    (event: React.WheelEvent) => {
      event.preventDefault();
      const stage = stageRef.current;
      const el = viewportRef.current;
      if (!stage || !el) return;
      const rect = el.getBoundingClientRect();
      const cx = event.clientX - rect.left;
      const cy = event.clientY - rect.top;
      const delta = -Math.sign(event.deltaY) * 0.12;
      const next = clampZoom(zoom + delta, MIN_ZOOM, MAX_ZOOM);
      if (next === zoom) return;
      // Zoom toward the pointer, keeping it pinned in place (pure transform).
      const t = zoomAtPoint(
        { panX: pan.current.x, panY: pan.current.y, scale: zoom },
        next,
        cx,
        cy,
        MIN_ZOOM,
        MAX_ZOOM,
      );
      pan.current = { x: t.panX, y: t.panY };
      setZoom(next);
      stage.style.transform = applyTransform(t);
    },
    [zoom],
  );

  const handleTouchStart = useCallback(
    (event: React.TouchEvent) => {
      const touches = event.touches;
      pointerCount.current = touches.length;
      if (touches.length === 2) {
        // A pinch always takes a fresh snapshot — even when a finger lands
        // on a marker. Reusing the previous gesture's snapshot (distance 0
        // after a tap) made the zoom jump to the maximum instead of the
        // pinch ratio, and threw the map to a random position.
        dragStart.current.active = false;
        const [a, b] = Array.from(touches) as [Touch, Touch];
        const dx = a.clientX - b.clientX;
        const dy = a.clientY - b.clientY;
        const midX = (a.clientX + b.clientX) / 2;
        const midY = (a.clientY + b.clientY) / 2;
        center.current = { x: midX, y: midY };
        // Snapshot the immutable gesture-start state: pan, scale and the
        // gesture midpoint in viewport-relative pixels. Every pinch frame
        // recomputes the transform from this snapshot, never from the
        // continuously mutated pan, so drift cannot accumulate.
        const el = viewportRef.current;
        const rect = el ? el.getBoundingClientRect() : { left: 0, top: 0 };
        dragStart.current.px = pan.current.x;
        dragStart.current.py = pan.current.y;
        dragStart.current.mx = midX - rect.left;
        dragStart.current.my = midY - rect.top;
        dragStart.current.dist = Math.hypot(dx, dy);
        dragStart.current.zoom = zoom;
        return;
      }
      if (touches.length === 1) {
        const t = touches[0];
        // A finger that lands on a marker belongs to the marker: the map
        // must not pan under the reader's tap. The snapshot is still taken,
        // so a second finger can start a clean pinch.
        const onMarker = Boolean((event.target as HTMLElement).closest("[data-marker]"));
        dragStart.current.active = !onMarker;
        dragStart.current.x = t.clientX;
        dragStart.current.y = t.clientY;
        dragStart.current.px = pan.current.x;
        dragStart.current.py = pan.current.y;
        dragStart.current.dist = 0;
        center.current = { x: t.clientX, y: t.clientY };
      }
    },
    [zoom],
  );

  const handleTouchMove = useCallback(
    (event: React.TouchEvent) => {
      const touches = event.touches;
      if (touches.length === 1 && dragStart.current.active) {
        event.preventDefault();
        const t = touches[0];
        const dx = t.clientX - dragStart.current.x;
        const dy = t.clientY - dragStart.current.y;
        pan.current = { x: dragStart.current.px + dx, y: dragStart.current.py + dy };
        const stage = stageRef.current;
        if (stage) stage.style.transform = `translate(${pan.current.x}px, ${pan.current.y}px) scale(${zoom})`;
      } else if (touches.length === 2 && !dragStart.current.active) {
        event.preventDefault();
        // Without a fresh two-finger snapshot there is no distance ratio to
        // honour, and the map would jump. The snapshot is taken on every
        // two-finger start, so this only guards a lost gesture.
        if (!dragStart.current.dist) return;
        const [a, b] = Array.from(touches) as [Touch, Touch];
        const dx = a.clientX - b.clientX;
        const dy = a.clientY - b.clientY;
        const dist = Math.hypot(dx, dy);
        const midX = (a.clientX + b.clientX) / 2;
        const midY = (a.clientY + b.clientY) / 2;
        const stage = stageRef.current;
        const el = viewportRef.current;
        if (!stage || !el) return;
        const rect = el.getBoundingClientRect();
        const cx = midX - rect.left;
        const cy = midY - rect.top;
        // Pure transform from the immutable gesture-start snapshot: the world
        // anchor under the start midpoint stays under the current midpoint.
        const t = computePinchTransform(
          {
            panX: dragStart.current.px,
            panY: dragStart.current.py,
            scale: dragStart.current.zoom || 1,
            dist: dragStart.current.dist || 1,
            midX: dragStart.current.mx,
            midY: dragStart.current.my,
          },
          dist,
          cx,
          cy,
          MIN_ZOOM,
          MAX_ZOOM,
        );
        pan.current = { x: t.panX, y: t.panY };
        setZoom(t.scale);
        stage.style.transform = applyTransform(t);
      }
    },
    [zoom],
  );

  const handleTouchEnd = useCallback(
    (event: React.TouchEvent) => {
      pointerCount.current = event.touches.length;
      if (event.touches.length === 1) {
        // A pinch becoming a one-finger pan starts a fresh gesture from the
        // current authoritative transform; it never inherits the old origin.
        const t = event.touches[0];
        dragStart.current.active = true;
        dragStart.current.x = t.clientX;
        dragStart.current.y = t.clientY;
        dragStart.current.px = pan.current.x;
        dragStart.current.py = pan.current.y;
        dragStart.current.dist = 0;
      } else if (event.touches.length === 0) {
        dragStart.current.active = false;
        dragStart.current.dist = 0;
      }
    },
    [],
  );

  const handlePointerCancel = useCallback((event: React.PointerEvent) => {
    if (event.pointerType === "touch") return;
    if (dragStart.current.pointerId === event.pointerId) {
      dragStart.current.active = false;
      dragStart.current.pointerId = undefined;
      const stage = stageRef.current;
      if (stage) {
        stage.releasePointerCapture(event.pointerId);
      }
    }
  }, []);

  const handleLostPointerCapture = useCallback((event: React.PointerEvent) => {
    if (event.pointerType === "touch") return;
    if (dragStart.current.pointerId === event.pointerId) {
      dragStart.current.active = false;
      dragStart.current.pointerId = undefined;
    }
  }, []);

  const handleTouchCancel = useCallback((event: React.TouchEvent) => {
    dragStart.current.active = false;
    dragStart.current.dist = 0;
    dragStart.current.pointerId = undefined;
    pointerCount.current = event.touches.length;
  }, []);

  return (
    <div
      className={styles.viewport}
      data-weather={weather}
      role="region"
      aria-label={plateAlt}
      ref={viewportRef}
      style={{ touchAction: "none" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handleLostPointerCapture}
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
    >
      <div
        className={styles.stage}
        ref={stageRef}
        style={{ transform: `translate(${pan.current.x}px, ${pan.current.y}px) scale(${zoom})` }}
      >
        <img className={styles.plate} src={plate} alt="" />
        <div className={styles.grade} aria-hidden />
        <div className={styles.contours} aria-hidden />
        <div className={styles.weather} aria-hidden>
          <span className={styles.sheet} />
          <span className={styles.sheetB} />
        </div>
        {selected ? (
          <div
            className={styles.lantern}
            style={{ left: `${placementOf(selected.id).x}%`, top: `${placementOf(selected.id).y}%` }}
            aria-hidden
          />
        ) : null}
        <svg className={styles.overlay} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {showOverlays
            ? overlays.map((path) => {
                const stroke =
                  path.kind === "ridge"
                    ? styles.ridge
                    : path.kind === "harrah"
                      ? styles.harrah
                      : path.kind === "wadi" || path.kind === "basin"
                        ? styles.wadi
                        : styles.trench;
                return (
                  <g key={path.id}>
                    <path className={stroke} d={path.d} />
                    <text className={styles.ridgeLabel} x={path.labelAt.x} y={path.labelAt.y}>
                      {path.labelAr}
                    </text>
                  </g>
                );
              })
            : null}
        </svg>
        {showMarkers
          ? markers.map((marker) => {
              const selectedMarker = marker.id === selectedId;
              const active = activeIds.includes(marker.id);
              const maqam = marker.kind === "maqam-nur";
              return (
                <button
                  key={marker.id}
                  type="button"
                  data-marker={marker.id}
                  className={`${styles.marker} ${selectedMarker ? styles.markerSel : ""} ${active ? styles.markerOn : ""} ${maqam ? styles.maqam : ""}`}
                  style={{ left: `${placementOf(marker.id).x}%`, top: `${placementOf(marker.id).y}%` }}
                  onClick={() => {
                    focusMarker(marker.id);
                    onSelect(marker.id);
                  }}
                  aria-pressed={selectedMarker}
                  aria-label={`${marker.labelAr} — ${CERTAINTY_LABEL[marker.certainty]}`}
                >
                  {maqam ? <span className={styles.arch} aria-hidden /> : <span className={styles.pin} aria-hidden />}
                  <span className={styles.caption}>
                    <strong>{marker.labelAr}</strong>
                    <em>{maqam ? "بلا تجسيد" : CERTAINTY_LABEL[marker.certainty].split(" — ")[0]}</em>
                  </span>
                </button>
              );
            })
          : null}
        {forces && phaseId ? (
          <ForceColumns
            forces={forces}
            phaseId={phaseId}
            show={showForces}
            reduced={reducedMotion}
          />
        ) : null}
        <div className={styles.vignette} aria-hidden />
      </div>
    </div>
  );
});
