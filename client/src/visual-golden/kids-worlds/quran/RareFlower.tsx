/**
 * The rare flower of the oasis (K4 identity surprise): six rose petals around
 * a golden heart — pure geometry, no being (R1). It blooms when a surah is
 * completed, and the garden map shows it on every completed gate; a larger
 * one opens when every gate is done.
 */
import styles from "./quran.module.css";

export interface RareFlowerProps {
  /** Extra class (e.g. map placement). */
  className?: string;
  /** Accessible label; omit when purely decorative. */
  label?: string;
  /** Rendered box size in SVG user units / CSS pixels. */
  size?: number;
}

export function RareFlower({ className, label, size = 48 }: RareFlowerProps) {
  const petals = [0, 60, 120, 180, 240, 300];
  return (
    <svg
      className={`${styles["kw-quran-flower"]}${className ? ` ${className}` : ""}`}
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : "true"}
      focusable="false"
    >
      {petals.map((angle) => (
        <ellipse
          key={angle}
          cx="60"
          cy="38"
          rx="13"
          ry="21"
          fill="var(--kw-rose, #E58A7B)"
          transform={`rotate(${angle} 60 60)`}
        />
      ))}
      {petals.map((angle) => (
        <ellipse
          key={`inner-${angle}`}
          cx="60"
          cy="46"
          rx="6"
          ry="11"
          fill="var(--kw-gold-soft, #E8D3A0)"
          transform={`rotate(${angle} 60 60)`}
          opacity="0.85"
        />
      ))}
      <circle cx="60" cy="60" r="12" fill="var(--kw-gold, #C9A24B)" />
      <circle cx="60" cy="60" r="4.5" fill="var(--kw-ivory, #F6EEDC)" />
    </svg>
  );
}
