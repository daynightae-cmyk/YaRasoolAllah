import { useEffect, useState } from "react";
import {
  isDesktopCommandPlatform,
  isStandaloneDisplay,
  readShellPlatform,
  type ShellPlatformState,
} from "@/visual-golden/lib/institution/shell-platform";

/**
 * Live shell-platform state (T-006). Re-reads the capability signals on
 * resize, display-mode change and pointer changes so the command rail and the
 * bottom dock swap correctly when a window is resized or a display is
 * attached — without forking the shell per platform.
 */
export function useShellPlatform(): ShellPlatformState {
  const [state, setState] = useState<ShellPlatformState>(() => readShellPlatform());

  useEffect(() => {
    if (typeof window === "undefined") return;
    let frame = 0;
    const read = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setState((previous) => {
          const next = readShellPlatform();
          return previous.desktop === next.desktop &&
            previous.touch === next.touch &&
            previous.standalone === next.standalone
            ? previous
            : next;
        });
      });
    };
    const onResize = () => read();
    const onDisplayMode = () => read();
    const onPointer = () => read();
    window.addEventListener("resize", onResize);
    window.matchMedia?.("(display-mode: standalone)")?.addEventListener?.("change", onDisplayMode);
    window.matchMedia?.("(pointer: coarse)")?.addEventListener?.("change", onPointer);
    window.matchMedia?.("(pointer: fine)")?.addEventListener?.("change", onPointer);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      window.matchMedia?.("(display-mode: standalone)")?.removeEventListener?.("change", onDisplayMode);
      window.matchMedia?.("(pointer: coarse)")?.removeEventListener?.("change", onPointer);
      window.matchMedia?.("(pointer: fine)")?.removeEventListener?.("change", onPointer);
    };
  }, []);

  return state;
}

export { isDesktopCommandPlatform, isStandaloneDisplay };