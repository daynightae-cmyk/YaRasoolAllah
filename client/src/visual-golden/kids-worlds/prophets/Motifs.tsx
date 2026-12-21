/**
 * Prophets world («خزانة الحكايات») — paper-cut motifs and scene layers (K5).
 *
 * R1 contract: every drawing here is a place, a tool, an animal or abstract
 * geometry. No figure, no face, no shadow of a presence. The prophet's story
 * is in the verbatim Quranic text, never in a picture.
 */
import type { ProphetsMotif } from "./prophets-kids.data";
import styles from "./prophets.module.css";

const W = "var(--w-ink, #3B2410)";
const A = "var(--w-accent, #9A5B1F)";
const IVORY = "var(--kw-ivory, #F6EEDC)";
const GOLD = "var(--kw-gold, #C9A24B)";
const SAND = "var(--kw-sand, #E9D8B4)";
const SKY = "var(--kw-sky, #8EC5E8)";
const LEAF = "var(--kw-leaf, #5FA85A)";
const ROSE = "var(--kw-rose, #E58A7B)";
const NIGHT = "var(--kw-night, #0E1A33)";
const EMERALD = "var(--kw-emerald, #0F5B4A)";

/** Compact 120×90 motif shown on the drawer face. */
export function DrawerMotif({ motif }: { motif: ProphetsMotif }) {
  return (
    <svg
      className={styles["kw-prophets-motif"]}
      viewBox="0 0 120 90"
      aria-hidden="true"
      focusable="false"
    >
      <MotifGeometry motif={motif} />
    </svg>
  );
}

function MotifGeometry({ motif }: { motif: ProphetsMotif }) {
  switch (motif) {
    case "leaf":
      return (
        <g>
          <path d="M16 78 Q60 66 104 78 Z" fill={A} opacity="0.35" />
          <path d="M60 76 L60 44" stroke={EMERALD} strokeWidth="3" strokeLinecap="round" />
          <path d="M60 56 C46 54 36 46 32 32 C48 32 58 42 60 56 Z" fill={LEAF} />
          <path d="M60 60 C74 58 84 50 88 36 C72 36 62 46 60 60 Z" fill={LEAF} opacity="0.85" />
          <path d="M88 24 l2.4 5.2 5.6.7 -4.1 3.9 1.1 5.6 -5-2.9 -5 2.9 1.1-5.6 -4.1-3.9 5.6-.7 Z" fill={GOLD} />
        </g>
      );
    case "ark":
      return (
        <g>
          <path d="M8 66 q12 -8 24 0 t24 0 t24 0 t24 0 L104 78 L8 78 Z" fill={SKY} opacity="0.8" />
          <path d="M24 62 L36 36 L84 36 L96 62 Z" fill={A} />
          <path d="M36 36 L36 24 L78 24 L84 36 Z" fill={SAND} />
          <path d="M60 24 L60 8" stroke={W} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M60 10 C70 12 76 16 80 22 L60 22 Z" fill={GOLD} opacity="0.9" />
          <path d="M24 62 L96 62" stroke={W} strokeWidth="2" opacity="0.6" />
        </g>
      );
    case "flame":
      return (
        <g>
          <path d="M14 78 Q60 68 106 78 Z" fill={A} opacity="0.3" />
          <path d="M60 78 C44 78 36 66 40 54 C44 62 50 64 54 60 C48 48 56 30 68 22 C66 34 76 40 78 52 C84 48 86 42 86 36 C94 48 96 66 80 74 C74 78 68 78 60 78 Z" fill={ROSE} />
          <path d="M60 74 C52 74 48 68 50 62 C54 64 58 62 60 58 C64 62 70 64 72 68 C74 72 68 76 60 74 Z" fill={GOLD} />
          <path d="M84 40 q8 -12 18 -10 q-4 10 -12 12" fill="none" stroke={SKY} strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
          <path d="M60 78 C58 70 62 64 60 58" stroke={LEAF} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
      );
    case "staff":
      return (
        <g>
          <path d="M12 78 L12 20 Q24 36 24 78 Z" fill={SKY} opacity="0.9" />
          <path d="M108 78 L108 20 Q96 36 96 78 Z" fill={SKY} opacity="0.9" />
          <path d="M24 78 L96 78" stroke={SAND} strokeWidth="6" />
          <path d="M60 74 L68 30" stroke={W} strokeWidth="4" strokeLinecap="round" />
          <path d="M68 30 q10 -6 14 2 q-8 6 -14 -2 Z" fill={GOLD} />
          <path d="M30 46 q6 -6 12 0 M78 50 q6 -6 12 0" stroke={IVORY} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
      );
    case "bird":
      return (
        <g>
          <path d="M10 76 Q60 66 110 76 Z" fill={A} opacity="0.25" />
          <path d="M60 28 L84 44 L66 50 L78 72 L52 56 L22 68 L44 46 L36 30 Z" fill={IVORY} stroke={A} strokeWidth="2" strokeLinejoin="round" />
          <path d="M60 28 L62 42 L66 50" stroke={A} strokeWidth="1.6" fill="none" opacity="0.7" />
          <path d="M84 44 L96 40" stroke={W} strokeWidth="2" strokeLinecap="round" />
          <circle cx="88" cy="39" r="2.2" fill={W} />
          <path d="M14 24 q8 -6 16 0 M90 18 q8 -6 16 0" stroke={SKY} strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.7" />
        </g>
      );
    case "fish":
      return (
        <g>
          <path d="M8 78 q14 -10 28 0 t28 0 t28 0 t28 0" fill="none" stroke={SKY} strokeWidth="3" strokeLinecap="round" opacity="0.8" />
          <path d="M30 44 C42 24 82 22 96 44 C82 64 42 64 30 44 Z" fill={SKY} />
          <path d="M96 44 L112 30 L108 44 L112 58 Z" fill={SKY} opacity="0.85" />
          <circle cx="46" cy="42" r="3.4" fill={NIGHT} />
          <path d="M62 34 q8 10 0 20" stroke={IVORY} strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.75" />
          <circle cx="74" cy="18" r="4" fill="none" stroke={IVORY} strokeWidth="1.8" opacity="0.8" />
          <circle cx="56" cy="12" r="2.6" fill="none" stroke={IVORY} strokeWidth="1.6" opacity="0.7" />
        </g>
      );
    case "stars":
      return (
        <g>
          <path d="M8 80 Q60 70 112 80 Z" fill={A} opacity="0.3" />
          <path d="M76 20 a14 14 0 1 0 10 24 a11 11 0 1 1 -10 -24 Z" fill={GOLD} />
          <circle cx="30" cy="26" r="6" fill={GOLD} />
          {Array.from({ length: 7 }, (_, i) => (
            <circle
              key={i}
              cx={16 + i * 13}
              cy={44 + (i % 2) * 8}
              r={2.4}
              fill={IVORY}
            />
          ))}
          <path d="M36 80 L36 56 M36 62 q-8 -6 -12 0 M36 70 q8 -6 12 0" stroke={LEAF} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
      );
    case "lantern":
    default:
      return (
        <g>
          <path d="M60 6 L60 18" stroke={W} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M40 24 L80 24 L86 34 L34 34 Z" fill={A} />
          <path d="M38 34 L82 34 L78 68 L42 68 Z" fill={GOLD} />
          <path d="M42 68 L78 68 L70 80 L50 80 Z" fill={A} />
          <path d="M60 40 l3 7 8 1 -6 5 2 8 -7-4 -7 4 2-8 -6-5 8-1 Z" fill={IVORY} />
          <path d="M22 50 L14 46 M22 58 L12 58 M98 50 L106 46 M98 58 L108 58" stroke={GOLD} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
  }
}

/**
 * The far paper layer of the pulled drawer — a wide cut-out backdrop.
 * Always geometry (hills, waves, sky objects), never a figure.
 */
export function FarLayer({ motif }: { motif: ProphetsMotif }) {
  switch (motif) {
    case "ark":
    case "fish":
      return (
        <g>
          <rect x="0" y="0" width="400" height="160" fill={SKY} opacity="0.55" />
          <path d="M0 130 q30 -14 60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t40 0 L400 160 L0 160 Z" fill={SKY} opacity="0.9" />
          <path d="M40 40 q10 -8 20 0 M300 34 q10 -8 20 0 M200 26 q10 -8 20 0" stroke={IVORY} strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
        </g>
      );
    case "stars":
    case "lantern":
      return (
        <g>
          <rect x="0" y="0" width="400" height="160" fill={NIGHT} opacity="0.75" />
          {Array.from({ length: 12 }, (_, i) => (
            <circle key={i} cx={20 + ((i * 37) % 370)} cy={14 + ((i * 23) % 90)} r={2.2} fill={GOLD} opacity="0.9" />
          ))}
          <path d="M330 34 a22 22 0 1 0 14 34 a18 18 0 1 1 -14 -34 Z" fill={GOLD} />
        </g>
      );
    case "flame":
    case "staff":
      return (
        <g>
          <rect x="0" y="0" width="400" height="160" fill={SAND} opacity="0.6" />
          <path d="M0 132 Q100 84 200 128 T400 122 L400 160 L0 160 Z" fill={A} opacity="0.35" />
          <path d="M0 148 Q120 112 240 142 T400 140 L400 160 L0 160 Z" fill={A} opacity="0.45" />
        </g>
      );
    case "bird":
    case "leaf":
    default:
      return (
        <g>
          <rect x="0" y="0" width="400" height="160" fill={GOLD} opacity="0.3" />
          <circle cx="330" cy="42" r="24" fill={GOLD} opacity="0.9" />
          <path d="M0 132 Q90 92 180 128 T400 118 L400 160 L0 160 Z" fill={LEAF} opacity="0.55" />
          <path d="M0 150 Q120 120 240 146 T400 142 L400 160 L0 160 Z" fill={EMERALD} opacity="0.6" />
        </g>
      );
  }
}

/** The middle paper layer — a band of nearer cut-out shapes. */
export function MidLayer({ motif }: { motif: ProphetsMotif }) {
  switch (motif) {
    case "ark":
    case "fish":
      return (
        <g>
          <path d="M20 120 q26 -20 52 0 M150 128 q26 -20 52 0 M270 122 q26 -20 52 0 M330 130 q20 -14 40 0" stroke={IVORY} strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.85" />
          <path d="M0 150 Q200 132 400 150 L400 160 L0 160 Z" fill={SKY} />
        </g>
      );
    case "flame":
      return (
        <g>
          <path d="M30 140 C30 104 62 92 70 64 C82 92 108 102 108 140 Z" fill={ROSE} opacity="0.8" />
          <path d="M60 140 C60 122 74 116 78 104 C84 120 92 126 92 140 Z" fill={GOLD} />
          <path d="M250 140 C250 112 274 104 282 86 C292 106 310 114 310 140 Z" fill={ROSE} opacity="0.6" />
          <path d="M0 152 Q200 136 400 152 L400 160 L0 160 Z" fill={A} opacity="0.5" />
        </g>
      );
    case "staff":
      return (
        <g>
          <path d="M40 160 L40 40 Q120 76 120 160 Z" fill={SKY} opacity="0.95" />
          <path d="M360 160 L360 40 Q280 76 280 160 Z" fill={SKY} opacity="0.95" />
          <path d="M120 160 L280 160 L250 150 L150 150 Z" fill={SAND} />
        </g>
      );
    case "stars":
    case "lantern":
      return (
        <g>
          <path d="M0 154 Q100 136 200 150 T400 146 L400 160 L0 160 Z" fill={A} opacity="0.6" />
          <circle cx="90" cy="128" r="5" fill={GOLD} />
          <circle cx="320" cy="124" r="4" fill={GOLD} />
        </g>
      );
    case "bird":
      return (
        <g>
          <path d="M60 70 q20 -16 40 0 q20 -16 40 0" stroke={IVORY} strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.9" />
          <path d="M250 88 q16 -12 32 0 q16 -12 32 0" stroke={IVORY} strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.8" />
          <path d="M0 152 Q200 136 400 152 L400 160 L0 160 Z" fill={A} opacity="0.45" />
        </g>
      );
    case "leaf":
    default:
      return (
        <g>
          <path d="M40 160 L40 96 Q80 92 92 116 Q70 124 58 160 Z" fill={LEAF} />
          <path d="M300 160 L300 90 Q348 88 360 114 Q334 124 320 160 Z" fill={LEAF} opacity="0.9" />
          <path d="M0 156 Q200 140 400 156 L400 160 L0 160 Z" fill={A} opacity="0.4" />
        </g>
      );
  }
}
