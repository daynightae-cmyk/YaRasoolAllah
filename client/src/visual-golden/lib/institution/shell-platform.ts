/**
 * Shell platform detection — one source of truth for the institution shell's
 * device adaptations (T-006).
 *
 * The packaged builds (Windows exe webview, Android WebView, PWA) and the
 * browser all run the same shell; this module decides *how* the shell adapts:
 *
 *  - `desktop`: a fine pointer with hover and ≥1025px of width gets the
 *    command rail (always-visible wing launcher) so the exe/desktop reads as a
 *    real application instead of a website with a hidden drawer.
 *  - `touch`: a coarse pointer gets the bottom dock and 48px targets.
 *
 * Detection is capability-driven (matchMedia/pointer/display-mode), never
 * user-agent driven, so the same code behaves correctly on every packaged
 * target. Every helper is SSR-safe and degrades to the web baseline.
 */

export type ShellPlatform = "desktop" | "touch";

export interface ShellPlatformState {
  /** True when the command rail owns navigation (fine pointer + hover + width). */
  desktop: boolean;
  /** True on touch-first devices (coarse pointer, phone/tablet). */
  touch: boolean;
  /** True when running as an installed app (PWA/standalone webview). */
  standalone: boolean;
}

function mediaQuery(query: string): MediaQueryList | null {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return null;
  try {
    return window.matchMedia(query);
  } catch {
    return null;
  }
}

/** True when the display runs as an installed app (PWA / packaged webview). */
export function isStandaloneDisplay(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
    nav.standalone === true
  );
}

/**
 * The desktop command rail owns navigation on mid-width fine-pointer screens
 * (1025–1279px: the band where the fixed sidebar collapses into a drawer).
 * At ≥1280px the full sidebar is the navigation and the rail stands down; on
 * touch the bottom dock owns it. Touch devices keep the dock even at wide
 * widths (tablet landscape).
 */
export function isDesktopCommandPlatform(): boolean {
  if (typeof window === "undefined") return false;
  const fine = window.matchMedia?.("(pointer: fine)")?.matches === true;
  const hover = window.matchMedia?.("(hover: hover)")?.matches === true;
  const mid = window.innerWidth >= 1025 && window.innerWidth < 1280;
  return fine && hover && mid;
}

export function readShellPlatform(): ShellPlatformState {
  const coarse = mediaQuery("(pointer: coarse)")?.matches === true;
  return {
    desktop: isDesktopCommandPlatform(),
    touch: coarse,
    standalone: isStandaloneDisplay(),
  };
}