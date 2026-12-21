/**
 * Games world («سوق القافلة») — market motifs and the caravan (K6).
 *
 * R1 contract: market objects, animals and geometry only. No figure.
 */
import type { GamesMotif } from "./games-kids.data";
import styles from "./games.module.css";

const INK = "var(--w-ink, #4A2B10)";
const ACCENT = "var(--w-accent, #F08A3C)";
const IVORY = "var(--kw-ivory, #F6EEDC)";
const GOLD = "var(--kw-gold, #C9A24B)";
const SAND = "var(--kw-sand, #E9D8B4)";
const LEAF = "var(--kw-leaf, #5FA85A)";
const ROSE = "var(--kw-rose, #E58A7B)";
const EMERALD = "var(--kw-emerald, #0F5B4A)";
const SKY = "var(--kw-sky, #8EC5E8)";

/** Compact 80×64 motif for memory cards and stall signs. */
export function MarketMotif({ motif }: { motif: GamesMotif }) {
  return (
    <svg
      className={styles["kw-games-motif"]}
      viewBox="0 0 80 64"
      aria-hidden="true"
      focusable="false"
    >
      <MotifGeometry motif={motif} />
    </svg>
  );
}

export function MotifGeometry({ motif }: { motif: GamesMotif }) {
  switch (motif) {
    case "date":
      return (
        <g>
          <ellipse cx="40" cy="36" rx="11" ry="15" fill={ACCENT} />
          <ellipse cx="40" cy="36" rx="6" ry="10" fill={GOLD} opacity="0.75" />
          <path d="M40 21 L40 12" stroke={EMERALD} strokeWidth="3" strokeLinecap="round" />
          <path d="M40 16 q10 -8 18 -2 q-10 6 -18 2 Z" fill={LEAF} />
          <path d="M40 16 q-10 -8 -18 -2 q10 6 18 2 Z" fill={LEAF} opacity="0.85" />
        </g>
      );
    case "lantern":
      return (
        <g>
          <path d="M40 6 L40 12" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M28 16 L52 16 L56 22 L24 22 Z" fill={ACCENT} />
          <path d="M26 22 L54 22 L50 46 L30 46 Z" fill={GOLD} />
          <path d="M30 46 L50 46 L44 54 L36 54 Z" fill={ACCENT} />
          <path d="M40 27 l2.2 5 5.4.7 -4 3.8 1 5.3 -4.6-2.7 -4.6 2.7 1-5.3 -4-3.8 5.4-.7 Z" fill={IVORY} />
        </g>
      );
    case "basket":
      return (
        <g>
          <path d="M18 28 L62 28 L56 52 Q40 58 24 52 Z" fill={SAND} stroke={INK} strokeWidth="1.6" />
          <path d="M24 28 Q40 8 56 28" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M22 36 L58 36 M24 44 L56 44" stroke={ACCENT} strokeWidth="2" opacity="0.7" />
          <circle cx="34" cy="24" r="4" fill={ACCENT} />
          <circle cx="44" cy="22" r="3.4" fill={GOLD} />
        </g>
      );
    case "jar":
      return (
        <g>
          <path d="M32 10 L48 10 L46 16 Q58 24 54 40 Q50 54 40 54 Q30 54 26 40 Q22 24 34 16 Z" fill={ROSE} opacity="0.85" />
          <path d="M26 32 Q40 38 54 32" fill="none" stroke={IVORY} strokeWidth="2.4" opacity="0.8" />
          <path d="M32 10 L48 10" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    case "saddle":
      return (
        <g>
          <path d="M16 34 Q40 20 64 34 L58 44 Q40 36 22 44 Z" fill={ACCENT} />
          <path d="M24 44 Q40 50 56 44 L52 52 Q40 56 28 52 Z" fill={INK} opacity="0.7" />
          <path d="M40 26 L40 12" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
          <path d="M34 14 L46 14" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "flag":
    default:
      return (
        <g>
          <path d="M26 56 L26 8" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
          <path d="M28 10 L58 20 L28 32 Z" fill={ACCENT} />
          <path d="M28 10 L58 20" stroke={GOLD} strokeWidth="2" />
          <circle cx="26" cy="8" r="3.4" fill={GOLD} />
        </g>
      );
  }
}

/**
 * The little caravan that walks between the stalls on each win
 * (identity signature). A train of saddle shapes on legs - no riders.
 */
export function Caravan({ position }: { position: number }) {
  return (
    <svg
      className={styles["kw-games-caravan"]}
      viewBox="0 0 200 60"
      data-caravan-position={position}
      data-caravan="true"
      aria-hidden="true"
      focusable="false"
    >
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${i * 62} 0)`} opacity={i === 0 ? 1 : 0.85}>
          <path d="M8 44 Q22 28 40 34 Q58 28 66 44 Z" fill={SAND} />
          <path d="M18 36 Q30 18 46 24 Q58 20 62 34" fill={ACCENT} opacity="0.9" />
          <path d="M18 44 L16 54 M28 44 L28 54 M46 44 L46 54 M56 44 L58 54" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M62 30 q8 -6 12 0 q-6 6 -12 0 Z" fill={SAND} />
        </g>
      ))}
      <circle cx="176" cy="22" r="4" fill={GOLD} opacity="0.9" />
      <path d="M170 34 l2 4 5 .6 -3.6 3.4.9 4.8 -4.3-2.5 -4.3 2.5.9-4.8 -3.6-3.4 5-.6 Z" fill={GOLD} opacity="0.85" />
    </svg>
  );
}

/** Awning stripes above each stall (geometry only). */
export function StallAwning({ motif }: { motif: GamesMotif }) {
  const tint = motif === "lantern" ? SKY : motif === "date" ? ACCENT : motif === "basket" ? LEAF : GOLD;
  return (
    <svg
      className={styles["kw-games-awning"]}
      viewBox="0 0 200 30"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M0 10 Q100 -6 200 10 L200 18 Q100 2 0 18 Z" fill={tint} />
      <path d="M0 18 Q100 2 200 18 L200 26 Q100 10 0 26 Z" fill={IVORY} opacity="0.9" />
      <path d="M0 26 Q100 10 200 26 L200 30 L0 30 Z" fill={tint} opacity="0.85" />
    </svg>
  );
}
