import { useEffect, useState } from "react";

/**
 * Real boot milestones (owner mandate §14.2): the loading scene advances only
 * when something actually finished loading — never on a decorative timer.
 *
 *   0.08 module evaluated (the bundle itself arrived)
 *   0.30 DOM ready
 *   0.52 document fonts settled (or font loading unsupported)
 *   0.74 window load (critical subresources)
 *   1.00 window load AND the first application frame painted
 *
 * `done` never fires before both the window load and the first real paint, so
 * the scene never delays interaction and never fakes completion.
 */
export function useBootProgress() {
  const [progress, setProgress] = useState(0.08);
  const [loaded, setLoaded] = useState(() => document.readyState === "complete");
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const advance = (value: number) => {
      if (!cancelled) setProgress((current) => Math.max(current, value));
    };

    if (document.readyState !== "loading") advance(0.3);
    else {
      document.addEventListener("DOMContentLoaded", () => advance(0.3), { once: true });
    }

    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (fonts?.ready) fonts.ready.then(() => advance(0.52)).catch(() => advance(0.52));
    else advance(0.52);

    if (document.readyState === "complete") advance(0.74);
    const onLoad = () => {
      if (cancelled) return;
      advance(0.74);
      setLoaded(true);
    };
    window.addEventListener("load", onLoad, { once: true });

    // Two RAFs mean the browser actually presented the tree, not just that
    // React returned from render.
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (!cancelled) setPainted(true);
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      window.removeEventListener("load", onLoad);
    };
  }, []);

  const done = loaded && painted;
  return { progress: done ? 1 : progress, done };
}
