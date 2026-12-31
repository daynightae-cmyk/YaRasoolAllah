/**
 * KidsWorld3D — mounts the genuine 3D world of one children's world.
 *
 * Two modes:
 *  - scenery (`interactive` off): the 3D stands behind the gate's DOM content
 *    (pointer-events: none);
 *  - interactive (`interactive` on): the 3D itself is the world map — stations
 *    inside the scene are raycast-picked on hover and on tap/click, and the
 *    page opens the same card/game its DOM map used to open (`onPick(id)`).
 *
 * Fails closed: if WebGL cannot run, `data-webgl="fallback"` is published and
 * the DOM map/gate stays exactly as it was (never a broken canvas).
 */
import { useEffect, useRef, useState } from "react";
import { ThreeRuntime } from "@/visual-golden/components/three/three-runtime";
import { useReducedMotion } from "../core/useReducedMotion";
import { kidsWorldAdapter, type KidsWorldId, type KidsWorldHandle } from "./world-scene";

interface KidsWorld3DProps {
  world: KidsWorldId;
  className?: string;
  /** Turn the scene into the interactive map (raycast stations). */
  interactive?: boolean;
  /** Called with the station id when a child taps/clicks a station. */
  onPick?: (id: string) => void;
}

export function KidsWorld3D({ world, className, interactive = false, onPick }: KidsWorld3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<KidsWorldHandle | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let disposed = false;
    setFailed(false);
    const runtime = new ThreeRuntime({
      host,
      motion: reduced ? "reduced" : "full",
      // Handsets stay smooth: one pixel per CSS pixel, 30fps, no shadows.
      pixelRatioCap: 1,
      frameIntervalMs: 1000 / 30,
      shadows: "off",
      adapter: {
        build: (context) => {
          const handle = kidsWorldAdapter(world).build(context) as KidsWorldHandle;
          handleRef.current = handle;
          return handle;
        },
      },
      onFallback: () => {
        if (!disposed) setFailed(true);
      },
    });
    void runtime.start();

    const toNdc = (event: PointerEvent): { x: number; y: number } | null => {
      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      return {
        x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
        y: -(((event.clientY - rect.top) / rect.height) * 2 - 1),
      };
    };

    const onMove = (event: PointerEvent) => {
      const handle = handleRef.current;
      if (!handle) return;
      const point = toNdc(event);
      if (!point) return;
      handle.setPointer(point.x, -point.y);
      if (!interactive) return;
      const hit = handle.pick(point.x, point.y);
      handle.setHover(hit);
      host.style.cursor = hit ? "pointer" : "";
    };

    const onClick = (event: MouseEvent) => {
      if (!interactive) return;
      const handle = handleRef.current;
      if (!handle) return;
      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
      // A tap runs the in-scene mini-game action (colour a ring / collect a
      // date) and hands the page the id it should react to.
      const hit = handle.click(nx, ny);
      if (hit) onPickRef.current?.(hit);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("click", onClick);
    return () => {
      disposed = true;
      window.removeEventListener("pointermove", onMove);
      host.removeEventListener("click", onClick);
      handleRef.current = null;
      runtime.stop();
    };
  }, [world, reduced, interactive]);

  return (
    <div
      ref={hostRef}
      className={`kw-kids-3d${interactive ? " kw-kids-3d-interactive" : ""}${className ? ` ${className}` : ""}`}
      data-kids-world-3d={world}
      data-webgl={failed ? "fallback" : "ok"}
      data-kids-interactive={interactive ? "true" : "false"}
      aria-hidden="true"
    />
  );
}
