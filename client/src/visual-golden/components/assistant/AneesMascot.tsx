import { useId } from "react";
import styles from "./AneesMascot.module.css";

interface Props {
  /** Rendered pixel size (the viewBox is square). */
  size?: number;
  className?: string;
  /** When provided the mascot is exposed as an image with this label. */
  ariaLabel?: string;
  /** Quieter motion for inline, non-hero placements. */
  calm?: boolean;
  /** Livelier bob while Anees is thinking/answering. */
  thinking?: boolean;
  /** The «نور» form: golden wings and a halo, matching the 3D companion. */
  winged?: boolean;
}

/**
 * «أنيس» — a small, cheerful robot-charm companion.
 *
 * An original emerald-and-gold child robot: crescent-tipped antenna, a friendly
 * visor face, a little body and a waving arm. Drawn entirely in SVG code (never
 * traced from, or embedded as, any screenshot) so it stays crisp and safe to
 * animate. It floats, sways, blinks, waves and twinkles — all motion is disabled
 * under `prefers-reduced-motion`.
 */
export function AneesMascot({ size = 40, className, ariaLabel, calm = false, thinking = false, winged = false }: Props) {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const glowId = `an-glow-${raw}`;
  const bodyId = `an-body-${raw}`;
  const goldId = `an-gold-${raw}`;

  return (
    <svg
      className={[className, calm ? styles.calm : "", thinking ? styles.thinking : ""].filter(Boolean).join(" ")}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role={ariaLabel ? "img" : "presentation"}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      focusable="false"
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="42%" r="55%">
          <stop offset="0%" stopColor="#f6d86b" stopOpacity="0.45" />
          <stop offset="60%" stopColor="#d4a017" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#d4a017" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={bodyId} cx="38%" cy="28%" r="80%">
          <stop offset="0%" stopColor="#249167" />
          <stop offset="55%" stopColor="#125741" />
          <stop offset="100%" stopColor="#0a2e23" />
        </radialGradient>
        <linearGradient id={goldId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbe9a2" />
          <stop offset="100%" stopColor="#d4a017" />
        </linearGradient>
      </defs>

      {/* soft halo behind the charm */}
      <circle cx="32" cy="36" r="30" fill={`url(#${glowId})`} />

      <g className={styles.float}>
        <g className={styles.sway}>
          {winged ? (
            <>
              {/* halo of light */}
              <ellipse
                className={styles.halo}
                cx="32"
                cy="4.6"
                rx="9.4"
                ry="2.3"
                fill="none"
                stroke="#f6d86b"
                strokeWidth="1.5"
                strokeOpacity="0.9"
              />
              {/* feathered wings — three layered feathers per side */}
              <g className={styles.wingLeft}>
                <path d="M14 33 C4 30 0.5 22 1.5 14 C6 18 10 21 13 24 Z" fill="#f6e6a8" fillOpacity="0.95" />
                <path d="M14.5 34.5 C6.5 33 3 27.5 3.5 21 C7.5 24 11 26.5 14 29 Z" fill={`url(#${goldId})`} />
                <path d="M15 36 C9 35.5 6.5 31.5 6.5 27 C9.5 29.5 12.5 31.5 14.5 33.5 Z" fill="#fbf7ea" fillOpacity="0.92" />
              </g>
              <g className={styles.wingRight}>
                <path d="M50 33 C60 30 63.5 22 62.5 14 C58 18 54 21 51 24 Z" fill="#f6e6a8" fillOpacity="0.95" />
                <path d="M49.5 34.5 C57.5 33 61 27.5 60.5 21 C56.5 24 53 26.5 50 29 Z" fill={`url(#${goldId})`} />
                <path d="M49 36 C55 35.5 57.5 31.5 57.5 27 C54.5 29.5 51.5 31.5 49.5 33.5 Z" fill="#fbf7ea" fillOpacity="0.92" />
              </g>
            </>
          ) : null}
          {/* antenna + crescent spark */}
          <line x1="32" y1="16" x2="32" y2="9" stroke={`url(#${goldId})`} strokeWidth="2" strokeLinecap="round" />
          <path
            d="M32 2 l1.5 3.3 3.3 1.5 -3.3 1.5 -1.5 3.3 -1.5 -3.3 -3.3 -1.5 3.3 -1.5 z"
            fill="#f6e6a8"
            className={styles.antenna}
          />

          {/* head */}
          <rect x="12" y="15" width="40" height="31" rx="13" fill={`url(#${bodyId})`} stroke="#e8c547" strokeWidth="1.6" />
          <rect x="15" y="18" width="34" height="10" rx="7" fill="#ffffff" fillOpacity="0.06" />

          {/* visor + face */}
          <rect x="17" y="22" width="30" height="18" rx="8" fill="#06221a" fillOpacity="0.62" stroke="#f6e6a8" strokeOpacity="0.28" strokeWidth="0.8" />

          <g className={styles.eyes}>
            <circle cx="26" cy="30.5" r="3.1" fill="#fbf7ea" />
            <circle cx="38" cy="30.5" r="3.1" fill="#fbf7ea" />
            <circle cx="26.7" cy="30.9" r="1.55" fill="#0b1f1a" />
            <circle cx="38.7" cy="30.9" r="1.55" fill="#0b1f1a" />
            <circle cx="25.7" cy="29.7" r="0.6" fill="#ffffff" />
            <circle cx="37.7" cy="29.7" r="0.6" fill="#ffffff" />
          </g>

          <path d="M27.6 36.2 Q32 39.4 36.4 36.2" fill="none" stroke="#f6e6a8" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="21.6" cy="35" r="1.6" fill="#e08a6b" fillOpacity="0.5" />
          <circle cx="42.4" cy="35" r="1.6" fill="#e08a6b" fillOpacity="0.5" />

          {/* left arm */}
          <rect x="7.5" y="30" width="5.2" height="11.5" rx="2.6" fill={`url(#${goldId})`} />

          {/* right arm (waves hello) */}
          <g className={styles.arm}>
            <rect x="51.3" y="30" width="5.2" height="11.5" rx="2.6" fill={`url(#${goldId})`} />
          </g>

          {/* little body + buttons */}
          <rect x="23" y="46" width="18" height="8.5" rx="3.4" fill={`url(#${bodyId})`} stroke="#e8c547" strokeWidth="1.3" />
          <circle cx="28.5" cy="50.2" r="1.15" fill="#f6e6a8" />
          <circle cx="35.5" cy="50.2" r="1.15" fill="#f6e6a8" />

          {/* hovering feet */}
          <ellipse cx="26.5" cy="57" rx="3" ry="2" fill={`url(#${goldId})`} />
          <ellipse cx="37.5" cy="57" rx="3" ry="2" fill={`url(#${goldId})`} />
          <ellipse cx="32" cy="60.4" rx="8" ry="1.6" fill="#000000" fillOpacity="0.18" />
        </g>
      </g>
    </svg>
  );
}