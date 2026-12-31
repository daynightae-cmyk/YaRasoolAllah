/**
 * KidsWorld3D — mounts the genuine 3D world of one children's world behind
 * its gate/stage (owner directive 2026-12-30).
 *
 * One bounded ThreeRuntime per mounted stage. Fails closed: if WebGL cannot
 * run, `data-webgl="fallback"` is published and the existing SVG/CSS gate
 * stays exactly as it was (never a broken canvas).
 *
 * Rules: pointer-events none (the 3D is the scenery; the real gate button and
 * map stay on top in the DOM), reduced motion is respected through the kids
 * `useReducedMotion` hook (OS preference OR «الليلة الهادئة»).
 */
import { useEffect, useRef, useState } from "react";
import { ThreeRuntime } from "@/visual-golden/components/three/three-runtime";
import { useReducedMotion } from "../core/useReducedMotion";
import { kidsWorldAdapter, type KidsWorldId, type KidsWorldHandle } from "./world-scene";

interface KidsWorld3DProps {
  world: KidsWorldId;
  className?: string;
}

export function KidsWorld3D({ world, className }: KidsWorld3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<KidsWorldHandle | null>(null);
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

    // Pointer parallax: the world leans gently toward the child's finger.
    const onMove = (event: PointerEvent) => {
      const handle = handleRef.current;
      if (!handle) return;
      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      handle.setPointer(x, y);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      disposed = true;
      window.removeEventListener("pointermove", onMove);
      handleRef.current = null;
      runtime.stop();
    };
  }, [world, reduced]);

  return (
    <div
      ref={hostRef}
      className={`kw-kids-3d${className ? ` ${className}` : ""}`}
      data-kids-world-3d={world}
      data-webgl={failed ? "fallback" : "ok"}
      aria-hidden="true"
    />
  );
}
