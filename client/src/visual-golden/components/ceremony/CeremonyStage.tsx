/**
 * CeremonyStage — the real-3D canvas behind an arrival ceremony.
 *
 * Owns one bounded `ThreeRuntime` running the shared ceremony engine
 * (`ceremony-scene.ts`) and exposes a tiny imperative handle so the ceremony
 * components drive phases / progress / open / pointer / reduced-motion without
 * touching Three.js themselves.
 *
 * Fails closed: if WebGL cannot run, `onUnavailable` fires once and the caller
 * keeps its own (already-built, calm) surface.
 */
import { useEffect, useRef } from "react";
import {
  ThreeRuntime,
  type ThreeRuntimeState,
} from "@/visual-golden/components/three/three-runtime";
import {
  ceremonyAdapter,
  type CeremonyMode,
  type CeremonyPhase,
  type CeremonySceneHandle,
} from "./ceremony-scene";

function asSceneHandle(handle: { frame: unknown }): CeremonySceneHandle {
  return handle as CeremonySceneHandle;
}

export interface CeremonyStageHandle {
  setPhase(phase: CeremonyPhase): void;
  setProgress(value: number): void;
  setOpen(open: boolean): void;
  setPointer(x: number, y: number): void;
  setReduced(reduced: boolean): void;
}

interface CeremonyStageProps {
  mode: CeremonyMode;
  /** Effective motion of the shell ("full" | "reduced"). */
  motion: "full" | "reduced";
  onReady?: (handle: CeremonyStageHandle | null) => void;
  onUnavailable?: () => void;
  onStateChange?: (state: ThreeRuntimeState) => void;
}

export function CeremonyStage({
  mode,
  motion,
  onReady,
  onUnavailable,
  onStateChange,
}: CeremonyStageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<ThreeRuntime | null>(null);
  const sceneRef = useRef<CeremonySceneHandle | null>(null);
  const readyRef = useRef(onReady);
  const unavailableRef = useRef(onUnavailable);
  const stateRef = useRef(onStateChange);
  readyRef.current = onReady;
  unavailableRef.current = onUnavailable;
  stateRef.current = onStateChange;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let disposed = false;
    const runtime = new ThreeRuntime({
      host,
      motion,
      adapter: {
        build: (context) => {
          const scene = asSceneHandle(ceremonyAdapter(mode).build(context));
          sceneRef.current = scene;
          return scene;
        },
      },
      onStateChange: (state) => stateRef.current?.(state),
      onFallback: () => {
        if (disposed) return;
        unavailableRef.current?.();
      },
    });
    runtimeRef.current = runtime;
    void runtime.start().then(() => {
      if (disposed) return;
      readyRef.current?.(sceneRef.current);
    });
    return () => {
      disposed = true;
      sceneRef.current = null;
      runtimeRef.current = null;
      readyRef.current?.(null);
      runtime.stop();
    };
    // Motion changes rebuild the scene (the runtime resets adaptive scale);
    // phase/progress are pushed through the handle, never rebuilt.
  }, [mode, motion]);

  return (
    <div
      ref={hostRef}
      className="ceremony-stage"
      aria-hidden="true"
      style={{ position: "absolute", inset: 0 }}
    />
  );
}