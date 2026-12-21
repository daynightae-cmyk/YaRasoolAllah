/**
 * Values world («بستان الأخلاق») — orchard geometry (K8).
 *
 * Trees, fruits, leaves, a visiting bird and the gentle sun. Places and
 * nature only (R1) - and every fruit/bird is a ledger fact passed in by the
 * caller, never painted by this component on its own.
 */
import styles from "./values.module.css";

const INK = "var(--w-ink, #123B30)";
const ACCENT = "var(--w-accent, #0F5B4A)";
const LEAF = "var(--kw-leaf, #5FA85A)";
const GOLD = "var(--kw-gold, #C9A24B)";
const ROSE = "var(--kw-rose, #E58A7B)";
const SAND = "var(--kw-sand, #E9D8B4)";
const SKY = "var(--kw-sky, #8EC5E8)";

export interface OrchardTreeProps {
  /** Fruits really hanging on this tree (0 unless the deed was confirmed). */
  fruits: number;
  /** Leaves grown in this session (0..3). */
  leaves: number;
  /** A bird visits only a completed tree (identity surprise). */
  bird: boolean;
}

/** One tree: trunk, canopy, grown leaves and confirmed fruits. */
export function OrchardTree({ fruits, leaves, bird }: OrchardTreeProps) {
  return (
    <svg
      className={styles["kw-values-tree-svg"]}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
      data-kw-tree-fruits={fruits}
      data-kw-tree-leaves={leaves}
      data-kw-tree-bird={bird ? "true" : "false"}
    >
      <ellipse cx="60" cy="112" rx="34" ry="6" fill={SAND} opacity="0.8" />
      <path d="M56 112 L56 70 L64 70 L64 112 Z" fill={INK} opacity="0.85" />
      <path d="M60 84 Q46 80 40 68 M60 90 Q74 86 82 74" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.7" />
      <circle cx="60" cy="56" r="26" fill={LEAF} opacity="0.92" />
      <circle cx="44" cy="64" r="16" fill={LEAF} opacity="0.85" />
      <circle cx="76" cy="64" r="16" fill={LEAF} opacity="0.85" />
      {Array.from({ length: leaves }, (_, i) => (
        <path
          key={`leaf-${i}`}
          d={`M${40 + i * 16} ${78 - (i % 2) * 8} q6 -6 12 0 q-6 8 -12 0 Z`}
          fill={ACCENT}
          opacity="0.9"
        />
      ))}
      {Array.from({ length: fruits }, (_, i) => (
        <circle
          key={`fruit-${i}`}
          cx={44 + ((i * 13) % 32)}
          cy={50 + ((i * 7) % 18)}
          r="5"
          fill={i % 3 === 0 ? GOLD : i % 3 === 1 ? ROSE : ACCENT}
        />
      ))}
      {bird ? (
        <g transform="translate(84 30)">
          <path d="M0 6 q5 -7 10 0 q5 -7 10 0" stroke={SKY} strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <circle cx="10" cy="12" r="3" fill={INK} />
          <path d="M13 12 L18 11" stroke={GOLD} strokeWidth="2" strokeLinecap="round" />
        </g>
      ) : null}
    </svg>
  );
}

/** The gentle sun of the orchard header. */
export function OrchardSun() {
  return (
    <svg className={styles["kw-values-sun"]} viewBox="0 0 80 80" aria-hidden="true" focusable="false">
      <circle cx="40" cy="40" r="16" fill={GOLD} opacity="0.9" />
      {Array.from({ length: 8 }, (_, i) => {
        const angle = (i * Math.PI) / 4;
        return (
          <line
            key={i}
            x1={40 + Math.cos(angle) * 22}
            y1={40 + Math.sin(angle) * 22}
            x2={40 + Math.cos(angle) * 30}
            y2={40 + Math.sin(angle) * 30}
            stroke={GOLD}
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.75"
          />
        );
      })}
    </svg>
  );
}
