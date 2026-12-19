/**
 * View Transitions API with a plain fallback (owner mandate §14.3).
 * Transitions stay optional: reduced motion and unsupported browsers get an
 * instant update, and data loading is never delayed for the animation.
 */
export function runViewTransition(update: () => void): void {
  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => unknown;
  };
  const reduced = typeof window !== "undefined"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduced && typeof doc.startViewTransition === "function") {
    doc.startViewTransition(update);
    return;
  }
  update();
}
