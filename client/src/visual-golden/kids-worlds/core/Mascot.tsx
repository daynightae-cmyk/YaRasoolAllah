/**
 * The little camel companion — an animal, never a human figure.
 * Plain inline SVG, no external asset, animation-safe.
 */
import { useReducedMotion } from "./useReducedMotion";
import { useKidsText } from "./i18n";
import styles from "./core.module.css";

export type MascotMood = "idle" | "happy" | "think" | "sleep";

interface MascotProps {
  mood?: MascotMood;
  size?: number;
  /**
   * Reverent worlds (the Seerah) keep the camel still in the corner: no hop,
   * no breathing bounce, regardless of mood.
   */
  still?: boolean;
  label?: string;
  className?: string;
}

export function Mascot({ mood = "idle", size = 120, still = false, label, className }: MascotProps) {
  const reduced = useReducedMotion();
  const { t } = useKidsText();
  const ariaLabel = label ?? t("mascot.label");
  const animate = !reduced && !still;
  const groupClass = animate
    ? mood === "happy"
      ? styles.hop
      : mood === "sleep"
        ? ""
        : styles.breath
    : "";

  return (
    <svg
      viewBox="0 0 200 180"
      width={size}
      height={Math.round(size * 0.9)}
      role="img"
      aria-label={ariaLabel}
      className={`${styles.mascot} ${className ?? ""}`}
      focusable="false"
      data-mascot-mood={mood}
    >
      <g className={groupClass}>
        <ellipse cx="100" cy="162" rx="52" ry="8" fill="rgb(0 0 0 / .12)" />
        {/* body */}
        <rect x="58" y="96" width="84" height="48" rx="24" fill="#D9A867" />
        {/* hump */}
        <ellipse cx="100" cy="94" rx="20" ry="16" fill="#CF9858" />
        {/* neck */}
        <rect x="46" y="62" width="22" height="58" rx="11" fill="#D9A867" transform="rotate(-14 57 90)" />
        {/* head */}
        <ellipse cx="44" cy="58" rx="22" ry="16" fill="#E2B47A" />
        <circle cx="38" cy="54" r="3.4" fill="#2B1B0E" />
        {mood === "happy" ? (
          <path d="M32 64 q7 7 15 0" stroke="#2B1B0E" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        ) : null}
        {mood === "sleep" ? (
          <path d="M33 54 h10" stroke="#2B1B0E" strokeWidth="2.6" strokeLinecap="round" />
        ) : null}
        {mood === "think" ? (
          <circle cx="52" cy="42" r="4" fill="none" stroke="#2B1B0E" strokeWidth="1.8" />
        ) : null}
        {/* ears */}
        <path d="M26 46 q-6 -10 2 -12 q4 2 4 8" fill="#CF9858" />
        {/* legs */}
        <rect x="68" y="136" width="10" height="26" rx="5" fill="#C58E4E" />
        <rect x="122" y="136" width="10" height="26" rx="5" fill="#C58E4E" />
        {/* saddle in the current world accent */}
        <rect x="80" y="100" width="40" height="18" rx="9" fill="var(--w-accent, #C9A24B)" opacity="0.9" />
      </g>
    </svg>
  );
}
