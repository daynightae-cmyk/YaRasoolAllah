import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./mihrab-splash.module.css";

/**
 * «قبة النور» — Dome of Light — the exclusive mihrab entrance ceremony
 * (owner mandate: replace the previous «فجر النور» gate-opening variant with
 * something nobody expects).
 *
 * The camera looks UP into a dome ceiling. The scene is read bottom-to-top:
 *   0.0s: night dome; muqarnas cells fade in ring by ring around the oculus
 *   0.9s: a hanging lantern descends from the oculus and its ember ignites
 *   1.7s: light climbs the muqarnas rings; the oculus blooms open and light
 *         pours down the walls like liquid gold
 *   2.3s: the bloom floods the whole dome, and the light-sea dissolves into
 *         the application
 *
 * Everything is procedural geometry and CSS/SVG light: no text, no human or
 * created being, no video, no audio. `ready` stays the real readiness signal;
 * the ceremony holds on the breathing lantern and shows a quiet hint after
 * 4s — it never pretends the app arrived.
 *
 * Choreography (≤ 2.7s + 400ms dissolve, skippable at any moment).
 */

type Phase = "night" | "lantern" | "climb" | "bloom";

/** Natural beat of each phase in ms (0..2300 + 400 dissolve ≈ 2.7s max). */
const STEPS: { phase: Phase; at: number }[] = [
  { phase: "lantern", at: 900 },
  { phase: "climb", at: 1700 },
  { phase: "bloom", at: 2300 },
];

/** How long the light-sea dissolve takes before the shell may unmount. */
const OPEN_HOLD_MS = 400;
/** A slower app keeps the lantern breathing; after this long show a hint. */
const SLOW_READY_MS = 4000;

interface Props {
  onDone: () => void;
  /** Real readiness: boot painted, fonts settled, session check resolved. */
  ready?: boolean;
  reducedMotion?: boolean;
}

/**
 * Muqarnas rings of the dome, drawn in code around the oculus at (195, 348)
 * on the 390×844 canvas. Each ring is a layer of cells; the dome is rotated
 * 4° so the geometry reads as a real ceiling seen from below, not a flat
 * target-like diagram.
 */
const OCULUS = { cx: 195, cy: 348 };
const RINGS: { r: number; count: number; cell: number; depth: number }[] = [
  { r: 34, count: 8, cell: 15, depth: 10 },
  { r: 74, count: 12, cell: 19, depth: 16 },
  { r: 118, count: 16, cell: 22, depth: 22 },
  { r: 164, count: 20, cell: 24, depth: 28 },
];

/** Ring radii order in which the light climbs outward (inner rings first). */
const RING_LIT_DELAYS = [0, 120, 260, 420];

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

  // Once the light-sea floods the dome, the ceremony may finish when the app
  // is ready. If the app is slower, the lantern keeps breathing until ready.
  useEffect(() => {
    if (reduced || phase !== "bloom" || !ready) return;
    doneTimer.current = window.setTimeout(finish, OPEN_HOLD_MS);
    return () => {
      if (doneTimer.current !== null) window.clearTimeout(doneTimer.current);
    };
  }, [phase, ready, reduced, finish]);

  // Honest slow-arrival hint: only when the scene finished its own beat and
  // the application still is not ready after 4s.
  useEffect(() => {
    if (reduced || ready || phase !== "bloom") {
      setSlow(false);
      return;
    }
    const t = window.setTimeout(() => setSlow(true), SLOW_READY_MS);
    return () => window.clearTimeout(t);
  }, [phase, ready, reduced]);

  const dataPhase = reduced ? "static" : phase;
  const lanternShown = phase !== "night";
  const climbShown = phase === "climb" || phase === "bloom";
  const bloomShown = phase === "bloom";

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
        {/* The dome interior: one SVG composition, read bottom-to-top. */}
        <svg
          className={styles.art}
          viewBox="0 0 390 844"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="mhDomeEmber" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#fff9ee" stopOpacity="0.95" />
              <stop offset="0.35" stopColor="#ffc46b" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ffc46b" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="mhDomeBloom" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#fff9ee" stopOpacity="0.9" />
              <stop offset="0.4" stopColor="#ffd9a0" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ffab3d" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="mhDomeShell" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#121c45" />
              <stop offset="1" stopColor="#070b1f" />
            </linearGradient>
            <linearGradient id="mhDomePour" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#ffc46b" stopOpacity="0" />
              <stop offset="0.28" stopColor="#ffc46b" stopOpacity="0.5" />
              <stop offset="0.5" stopColor="#ffd9a0" stopOpacity="0.68" />
              <stop offset="0.72" stopColor="#ffc46b" stopOpacity="0.5" />
              <stop offset="1" stopColor="#ffc46b" stopOpacity="0" />
            </linearGradient>
            <filter id="mhDomeSoft" x="-40%" y="-10%" width="180%" height="120%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
          </defs>

          {/* Dome shell: a vaulted ceiling that darkens toward the walls. */}
          <path d="M0 0H390V844H0Z" fill="url(#mhDomeShell)" />
          <circle
            cx={OCULUS.cx}
            cy={OCULUS.cy}
            r="228"
            fill="#0b1230"
            stroke="#1b2a63"
            strokeWidth="2"
          />

          {/* Muqarnas rings: cells placed in code and rotated to point
              radially outward from the oculus, so they read as corbel steps
              of a real ceiling seen from below. */}
          {RINGS.map((ring, ringIndex) => {
            const litDelay = RING_LIT_DELAYS[ringIndex] ?? ringIndex * 120;
            return (
              <g key={ring.r}>
                {/* The ring line itself, a circle around the oculus. */}
                <circle
                  cx={OCULUS.cx}
                  cy={OCULUS.cy}
                  r={ring.r}
                  fill="none"
                  stroke="#1b2a63"
                  strokeWidth="1"
                  strokeOpacity="0.6"
                />
                {Array.from({ length: ring.count }, (_, cellIndex) => {
                  const angle =
                    (cellIndex / ring.count) * Math.PI * 2 - Math.PI / 2 + 0.07 * ringIndex;
                  const x = OCULUS.cx + Math.cos(angle) * ring.r;
                  const y = OCULUS.cy + Math.sin(angle) * ring.r;
                  const deg = (angle * 180) / Math.PI + 90;
                  const w = ring.cell;
                  const d = ring.depth;
                  return (
                    <g
                      key={cellIndex}
                      className={styles.cell}
                      transform={`translate(${x} ${y}) rotate(${deg})`}
                      style={{ ["--mh-cell-delay" as string]: `${litDelay + cellIndex * 60}ms` }}
                    >
                      <path
                        d={`M${-w / 2} 0v${d}a${w / 2} ${w / 2} 0 0 0 ${w} 0v${-d}z`}
                        fill="rgba(255,196,107,0.06)"
                        stroke="#ffc46b"
                        strokeOpacity="0.4"
                        strokeWidth="1.4"
                      />
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* The oculus blooms open: light pours down like liquid gold. */}
          <g className={`${styles.bloom} ${bloomShown ? styles.bloomOn : ""}`}>
            <circle
              cx={OCULUS.cx}
              cy={OCULUS.cy}
              r="230"
              fill="url(#mhDomeBloom)"
            />
          </g>
          {/* Light pouring from the oculus down the walls during the climb:
              a soft tapered cone that widens and fades toward the floor. */}
          <g className={`${styles.pour} ${climbShown ? styles.pourOn : ""}`}>
            <path
              d={`M${OCULUS.cx - 16} ${OCULUS.cy}H${OCULUS.cx + 16}L${OCULUS.cx + 120} 844H${OCULUS.cx - 120}Z`}
              fill="url(#mhDomePour)"
              filter="url(#mhDomeSoft)"
            />
          </g>

          {/* The lantern: a hanging geometry-light beneath the oculus. */}
          <g className={`${styles.lantern} ${lanternShown ? styles.lanternOn : ""}`}>
            {/* Hanging chain */}
            <line
              x1={OCULUS.cx}
              y1="0"
              x2={OCULUS.cx}
              y2={OCULUS.cy - 26}
              stroke="#ffc46b"
              strokeOpacity="0.4"
              strokeWidth="1.5"
            />
            {/* Lantern body: an octagonal geometry lamp, pure object geometry. */}
            <path
              d={`M${OCULUS.cx - 22} ${OCULUS.cy + 26}L${OCULUS.cx - 12} ${OCULUS.cy - 18}H${OCULUS.cx + 12}L${OCULUS.cx + 22} ${OCULUS.cy + 26}Z`}
              fill="#0b1230"
              stroke="#ffab3d"
              strokeWidth="2"
            />
            <path
              d={`M${OCULUS.cx - 12} ${OCULUS.cy - 18}L${OCULUS.cx} ${OCULUS.cy - 30}L${OCULUS.cx + 12} ${OCULUS.cy - 18}Z`}
              fill="none"
              stroke="#ffc46b"
              strokeOpacity="0.5"
              strokeWidth="1.5"
            />
            {/* The ember inside: ignites during the lantern phase. */}
            <circle
              cx={OCULUS.cx}
              cy={OCULUS.cy + 8}
              r="30"
              fill="url(#mhDomeEmber)"
              className={styles.emberHalo}
            />
            <circle cx={OCULUS.cx} cy={OCULUS.cy + 8} r="5" fill="#fff9ee" />
          </g>
        </svg>

        {/* Light-sea dissolve: the whole dome floods, then the page shows. */}
        <div
          className={`${styles.lightSea} ${bloomShown && ready ? styles.seaRise : ""}`}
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
