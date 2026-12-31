/**
 * Dawn Thread splash (section 5) — kids routes only.
 *
 * A night sky, a thin dawn thread that widens (transform only), then an
 * eight-point star drawn with stroke-dashoffset (two SVG paths max), then the
 * brand name, then the horizon opens onto the page.
 *
 * Rules honoured:
 * - Once per session via the shared `sessionStorage["yra-splash"]` key (D-AUTO-4):
 *   the adult portal ceremony and this kids ceremony never stack.
 * - Duration 3.2–4.5s, tied to real app readiness (`appReady`), never before it
 *   and never more than 1s after (D09 measures with the splash disabled).
 * - Skip button visible after 600ms, >= 56px, keyboard operable.
 * - `prefers-reduced-motion`: a static beautiful frame for 800ms, then on.
 * - Fixed overlay (`inset: 0`) so CLS stays 0.
 * - Safety valve: force-finish after 6s even if `appReady` never lands (D10).
 * - No routing changes; the artwork is geometry and horizon only (R1).
 * - All interface text flows through the kids i18n system (R9).
 */
import { useEffect, useRef, useState } from "react";
import { CeremonyStage, type CeremonyStageHandle } from "@/visual-golden/components/ceremony/CeremonyStage";
import { useReducedMotion } from "../core/useReducedMotion";
import { useKidsText } from "../core/i18n";
import "./dawn-thread.css";

export interface DawnThreadSplashProps {
  /** True once the app has actually painted its first frame. */
  appReady: boolean;
  /** Called after the leaving transition completes. */
  onDone: () => void;
  /** Override the skip label (defaults to the kids i18n string). */
  skipLabel?: string;
  /** Override the brand name (defaults to the kids i18n string). */
  brandLabel?: string;
}

export const SPLASH_SESSION_KEY = "yra-splash";
const MIN_MS = 3200;
const REDUCED_MS = 800;
const SKIP_AFTER_MS = 600;
const LEAVE_MS = 700;
const FORCE_MS = 6000;

/** The canonical kids routes that receive the dawn ceremony (D-AUTO-4). */
export function isKidsCeremonyPath(pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0];
  return (
    path === "/kids" ||
    path.startsWith("/kids/") ||
    path.endsWith("-kids") ||
    path === "/children-tv"
  );
}

export function shouldShowDawnSplash(pathname: string): boolean {
  if (typeof window === "undefined") return false;
  if (!isKidsCeremonyPath(pathname)) return false;
  try {
    return sessionStorage.getItem(SPLASH_SESSION_KEY) !== "1";
  } catch {
    return true;
  }
}

export function DawnThreadSplash({
  appReady,
  onDone,
  skipLabel,
  brandLabel,
}: DawnThreadSplashProps) {
  const reduced = useReducedMotion();
  const { t } = useKidsText();
  const skip = skipLabel ?? t("splash.skip");
  const brand = brandLabel ?? t("splash.brand");
  const [minElapsed, setMinElapsed] = useState(false);
  const [skipVisible, setSkipVisible] = useState(false);
  const [forced, setForced] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const stageRef = useRef<CeremonyStageHandle | null>(null);
  const doneRef = useRef(false);

  const finish = useRef(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // Storage unavailable: still finish for this session.
    }
    setLeaving(true);
    window.setTimeout(onDone, LEAVE_MS);
  }).current;

  useEffect(() => {
    const timer = window.setTimeout(() => setMinElapsed(true), reduced ? REDUCED_MS : MIN_MS);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  useEffect(() => {
    const skipTimer = window.setTimeout(() => setSkipVisible(true), SKIP_AFTER_MS);
    const forceTimer = window.setTimeout(() => setForced(true), FORCE_MS);
    return () => {
      window.clearTimeout(skipTimer);
      window.clearTimeout(forceTimer);
    };
  }, []);

  // Real readiness gate: finish only after the minimum AND readiness (or force).
  useEffect(() => {
    if (!minElapsed) return;
    if (!appReady && !forced) return;
    finish();
  }, [minElapsed, appReady, forced, finish]);

  // The genuine 3D dawn follows the ceremony beats: night → thread/star after
  // the minimum beat, then the horizon opens when leaving starts.
  useEffect(() => {
    stageRef.current?.setPhase(minElapsed ? "mercy" : "night");
  }, [minElapsed]);

  useEffect(() => {
    stageRef.current?.setOpen(leaving);
  }, [leaving]);

  useEffect(() => {
    stageRef.current?.setReduced(reduced);
  }, [reduced]);

  return (
    <div
      className={`kw-splash${leaving ? " kw-splash-leaving" : ""}`}
      role="presentation"
      aria-hidden={leaving ? "true" : undefined}
      data-kids-splash="true"
      data-visual="dawn-splash-3d"
    >
      {/* The genuine 3D dawn: a night horizon, a widening dawn thread and an
          eight-point star drawn as two progressive line loops. The SVG below
          stays as the calm WebGL-failure fallback. */}
      <CeremonyStage
        mode="dawn"
        motion={reduced ? "reduced" : "full"}
        onReady={(handle) => {
          stageRef.current = handle;
          handle?.setReduced(reduced);
          handle?.setOpen(leaving);
          handle?.setPhase(minElapsed ? "mercy" : "night");
        }}
        onUnavailable={() => setWebglFailed(true)}
      />
      <div className="kw-splash-stars" />
      <div className="kw-splash-glow" />
      <div className="kw-splash-dawn" />
      {webglFailed ? (
      <svg
        className="kw-splash-star"
        viewBox="0 0 120 120"
        role="img"
        aria-label={t("splash.logoAria")}
        focusable="false"
      >
        {/* Two overlapped squares drawn as one octagram path — geometry only. */}
        <path
          className="kw-splash-draw"
          pathLength={1}
          d="M60 6 L80 40 L114 60 L80 80 L60 114 L40 80 L6 60 L40 40 Z"
        />
        <path
          className="kw-splash-draw2"
          pathLength={1}
          d="M60 22 L74 46 L98 60 L74 74 L60 98 L46 74 L22 60 L46 46 Z"
        />
      </svg>
      ) : null}
      <p className="kw-splash-name">{brand}</p>
      {skipVisible && !leaving ? (
        <button type="button" className="kw-splash-skip" onClick={finish}>
          {skip}
        </button>
      ) : null}
    </div>
  );
}
