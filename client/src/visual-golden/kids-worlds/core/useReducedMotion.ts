import { useEffect, useState } from "react";
import { CALM_NIGHT_EVENT, isCalmNight } from "./motion";

/**
 * True when the operating system asks for reduced motion OR a parent enabled
 * calm night. Re-evaluates when either signal changes.
 */
export function useReducedMotion(): boolean {
  const query = typeof matchMedia !== "undefined" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const [reduced, setReduced] = useState<boolean>(() => !!query?.matches || isCalmNight());

  useEffect(() => {
    const update = () => setReduced(!!query?.matches || isCalmNight());
    update();
    query?.addEventListener("change", update);
    if (typeof window !== "undefined") window.addEventListener(CALM_NIGHT_EVENT, update);
    return () => {
      query?.removeEventListener("change", update);
      if (typeof window !== "undefined") window.removeEventListener(CALM_NIGHT_EVENT, update);
    };
  }, [query]);

  return reduced;
}
