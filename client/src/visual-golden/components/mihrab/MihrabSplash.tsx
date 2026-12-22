import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./mihrab-splash.module.css";

/**
 * «فجر النور» — the mihrab entrance ceremony (master doc Ch. 4).
 *
 * The geometry follows `design-refs/splash.svg`: an eight-pointed star
 * centred on an ornament circle, the name in a framed plate, a dawn horizon
 * and two arched gates. No humans, no video, no sound.
 *
 * Choreography (≤ 2.8s, skippable at any moment):
 *   night → star draws → name reveals → dawn glow → gates open → done
 *
 * It never invents loading: `ready` is the real readiness signal from the app
 * (fonts, auth session check, first paint). When the app is ready earlier the
 * sequence keeps its natural rhythm; when it is slower the scene holds on the
 * light pulse (with a quiet hint after 4s) and never pretends to be finished.
 *
 * Once per session is enforced by the shell (`sessionStorage["yra-splash"]`
 * and the portal marker); `?ceremony=1` replays it on purpose.
 */

type Phase = "night" | "star" | "name" | "dawn" | "open";

/** Natural beat of each phase in ms (0..2600 + 480 exit ≈ 2.8s max). */
const STEPS: { phase: Phase; at: number }[] = [
  { phase: "star", at: 600 },
  { phase: "name", at: 1400 },
  { phase: "dawn", at: 2000 },
  { phase: "open", at: 2500 },
];

/** How long the gates take to swing before the shell is told it may unmount. */
const OPEN_HOLD_MS = 480;
/** A slower app keeps the light pulse on; after this long show a small hint. */
const SLOW_READY_MS = 4000;

interface Props {
  onDone: () => void;
  /** Real readiness: boot painted, fonts settled, session check resolved. */
  ready?: boolean;
  reducedMotion?: boolean;
}

const STAR_POINTS =
  "275,300 239.3,318.4 251.6,356.6 213.4,344.3 195,380 176.6,344.3 138.4,356.6 150.7,318.4 115,300 150.7,281.6 138.4,243.4 176.6,255.7 195,220 213.4,255.7 251.6,243.4 239.3,281.6";

/** Deterministic star field (12 gold + 4 teal specks), no random values. */
const SKY_STARS: { x: number; y: number; r: number; delay: number; teal?: boolean }[] = [
  { x: 42, y: 88, r: 1.2, delay: 0 },
  { x: 96, y: 148, r: 0.9, delay: 320 },
  { x: 318, y: 72, r: 1.3, delay: 140 },
  { x: 352, y: 168, r: 0.9, delay: 520 },
  { x: 62, y: 214, r: 1, delay: 240, teal: true },
  { x: 330, y: 236, r: 1, delay: 700, teal: true },
  { x: 120, y: 60, r: 0.8, delay: 460 },
  { x: 270, y: 104, r: 1.1, delay: 80 },
  { x: 30, y: 320, r: 0.9, delay: 600 },
  { x: 362, y: 330, r: 0.9, delay: 400 },
  { x: 76, y: 408, r: 1, delay: 180, teal: true },
  { x: 318, y: 420, r: 1.1, delay: 660 },
  { x: 145, y: 520, r: 0.8, delay: 560 },
  { x: 250, y: 540, r: 0.9, delay: 300, teal: true },
  { x: 48, y: 560, r: 0.8, delay: 740 },
  { x: 342, y: 570, r: 0.8, delay: 120 },
];

export function MihrabSplash({ onDone, ready = true, reducedMotion = false }: Props) {
  const [phase, setPhase] = useState<Phase>("night");
  const [slow, setSlow] = useState(false);
  const finished = useRef(false);
  const doneTimer = useRef<number | null>(null);

  // `useEffectiveMotion` (passed down by the shell) already combines the
  // user's accessibility choice with the system prefers-reduced-motion; the
  // CSS also has a prefers-reduced-motion fallback.
  const reduced = reducedMotion;

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    if (doneTimer.current !== null) window.clearTimeout(doneTimer.current);
    onDone();
  }, [onDone]);

  useEffect(() => {
    // Reduced motion: a calm static frame, a short fade, then the page.
    if (reduced) {
      const t = window.setTimeout(finish, 600);
      return () => window.clearTimeout(t);
    }
    const timers = STEPS.map((step) =>
      window.setTimeout(() => setPhase(step.phase), step.at),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [finish, reduced]);

  // Once the gates are opening, the ceremony may finish when the app is ready.
  // If the app is slower, it stays in "light pulse" until `ready` turns true.
  useEffect(() => {
    if (reduced || phase !== "open" || !ready) return;
    doneTimer.current = window.setTimeout(finish, OPEN_HOLD_MS);
    return () => {
      if (doneTimer.current !== null) window.clearTimeout(doneTimer.current);
    };
  }, [phase, ready, reduced, finish]);

  // Honest slow-arrival hint: only when the scene has finished its own beat
  // (the gates are open) and the application still is not ready after 4s.
  useEffect(() => {
    if (reduced || ready || phase !== "open") {
      setSlow(false);
      return;
    }
    const t = window.setTimeout(() => setSlow(true), SLOW_READY_MS);
    return () => window.clearTimeout(t);
  }, [phase, ready, reduced]);

  const dataPhase = reduced ? "static" : phase;
  const compact = phase === "open" || phase === "dawn";
  const starDrawn = phase !== "night";
  const nameShown = phase === "name" || compact;

  return (
    <div
      className={styles.splash}
      role="dialog"
      aria-modal="true"
      aria-label="يا رسول الله"
      data-ceremony="splash"
      data-phase={dataPhase}
      data-ready={ready ? "true" : "false"}
      dir="rtl"
    >
      <div className={styles.stage}>
        <div className={styles.sky} aria-hidden="true">
          {SKY_STARS.map((star, index) => (
            <i
              key={index}
              className={star.teal ? styles.speckTeal : styles.speck}
              style={
                {
                  left: `${(star.x / 390) * 100}%`,
                  top: `${(star.y / 844) * 100}%`,
                  animationDelay: `${star.delay}ms`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        {/* The dawn horizon: strokes in during the glow phase. */}
        <svg
          className={`${styles.art} ${compact ? styles.artDawn : ""}`}
          viewBox="0 0 390 844"
          preserveAspectRatio="xMidYMax meet"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="mhSplashDawn" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#ffd9a0" stopOpacity="0.85" />
              <stop offset="0.45" stopColor="#ffab3d" stopOpacity="0.4" />
              <stop offset="1" stopColor="#ffab3d" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="mhSplashHorizon" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffab3d" stopOpacity="0.35" />
              <stop offset="1" stopColor="#ffab3d" stopOpacity="0.05" />
            </linearGradient>
            <radialGradient id="mhSplashStarGlow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#ffc46b" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ffc46b" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Soft dawn glow behind the horizon, visible once dawn arrives. */}
          <ellipse
            className={styles.glow}
            cx="195"
            cy="640"
            rx="230"
            ry="180"
            fill="url(#mhSplashDawn)"
          />

          {/* Horizon path from splash.svg: M0 640 Q195 560 390 640 V844 H0 Z */}
          <path
            className={styles.horizon}
            d="M0 640Q195 560 390 640V844H0z"
            fill="url(#mhSplashHorizon)"
            stroke="#ffab3d"
            strokeWidth="3"
            strokeOpacity="0.35"
          />

          {/* Ornament circle (teal) around the star. */}
          <circle
            className={styles.ring}
            cx="195"
            cy="300"
            r="108"
            fill="none"
            stroke="#3fd1c4"
            strokeWidth="2"
            pathLength={1}
          />

          {/* Eight-pointed star, drawn by stroke first, then filled in gold.
              The star polygon is the splash.svg point list. */}
          <circle
            className={styles.starHalo}
            cx="195"
            cy="300"
            r="86"
            fill="url(#mhSplashStarGlow)"
          />
          <polygon
            className={styles.starFill}
            points={STAR_POINTS}
            fill="#ffc46b"
          />
          <polygon
            className={styles.starStroke}
            points={STAR_POINTS}
            fill="none"
            stroke="#ffd9a0"
            strokeWidth="2"
            strokeLinejoin="round"
            pathLength={1}
          />
          {/* Centre light point that "unfolds" into the star. */}
          <circle
            className={styles.spark}
            cx="195"
            cy="300"
            r="6"
            fill="#fff9ee"
            opacity={starDrawn ? 0 : 1}
          />

          {/* Name plate from splash.svg: x75 y460 w240 h56 rx12, gold 0.5. */}
          <rect
            className={styles.plate}
            x="75"
            y="460"
            width="240"
            height="56"
            rx="12"
            fill="rgba(18, 28, 69, 0.55)"
            stroke="#ffc46b"
            strokeOpacity="0.5"
          />
        </svg>

        {/* The name: a mask sweeps right-to-left across the real text (RTL),
            so the calligraphy appears as if written by light. It is a
            paragraph element, never a document heading, so the page
            underneath keeps its single heading. */}
        <p
          className={`${styles.name} ${nameShown ? styles.nameOn : ""}`}
          dir="rtl"
          lang="ar"
        >
          يا رسول الله
        </p>

        {/* The two arched gates from splash.svg. They swing outward once the
            scene reaches the open phase, revealing the page underneath. */}
        <svg
          className={styles.gates}
          viewBox="0 0 390 844"
          preserveAspectRatio="xMidYMax slice"
          aria-hidden="true"
        >
          <g className={`${styles.gateLeft} ${compact ? styles.gateOpenLeft : ""}`}>
            <path
              d="M-60 844V580.0a60.0 60.0 0 0 1 120 0V844z"
              fill="#1b2a63"
              stroke="#ffab3d"
              strokeWidth="2"
            />
            <path
              d="M-30 844V600a30 30 0 0 1 60 0V844z"
              fill="none"
              stroke="#ffc46b"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
          </g>
          <g className={`${styles.gateRight} ${compact ? styles.gateOpenRight : ""}`}>
            <path
              d="M330 844V580.0a60.0 60.0 0 0 1 120 0V844z"
              fill="#1b2a63"
              stroke="#ffab3d"
              strokeWidth="2"
            />
            <path
              d="M360 844V600a30 30 0 0 1 60 0V844z"
              fill="none"
              stroke="#ffc46b"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
          </g>
        </svg>

        {/* Light pulse while waiting for a slower app. */}
        <div
          className={`${styles.pulse} ${phase === "open" && !ready ? styles.pulseOn : ""}`}
          aria-hidden="true"
        />
      </div>

      <div className={styles.controls}>
        {slow ? (
          <p className={styles.slowHint} role="status" aria-live="polite">
            نُهيّئ التجربة لك… لم نُكمل بعد
          </p>
        ) : null}
        <button
          type="button"
          className={styles.skip}
          onClick={finish}
          data-testid="mihrab-splash-skip"
        >
          تخطَّ
        </button>
      </div>
    </div>
  );
}
