/**
 * The Garden Gate (K4) — the entrance to the children's Quran world,
 * «واحة الحروف» (Oasis of Letters).
 *
 * A leaf-vined garden arch frames the opening ayah of the governed corpus,
 * shown verbatim (`UTHMANI_VERSES["1:1"]`). Then a single «ادخل» button
 * opens the oasis. No timers, no counters, no pressure.
 *
 * Geometry is leaves, vines and an arch only (R1 — no being). Colors come
 * from the world tokens and the shared kids palette; reduced motion disables
 * the entrance transitions (tokens.css owns the global guard).
 */
import { useKidsText } from "../core/i18n";
import { getGatePhrase } from "./quran-kids.data";
import styles from "./quran.module.css";
import { KidsWorld3D } from "../three/KidsWorld3D";

export interface GardenGateProps {
  onEnter: () => void;
}

export function GardenGate({ onEnter }: GardenGateProps) {
  const { t } = useKidsText();
  const phrase = getGatePhrase();

  return (
    <section
      className={styles["kw-quran-gate"]}
      aria-label={t("quran.gateAria")}
      data-kids-quran-gate="true"
    >
      <KidsWorld3D world="quran" />
      <GardenArch />
      <div className={styles["kw-quran-gate-inner"]}>
        {phrase ? (
          <p className={styles["kw-quran-gate-phrase"]} dir="rtl" lang="ar">
            {phrase}
          </p>
        ) : null}
        <button
          type="button"
          className={styles["kw-quran-gate-enter"]}
          onClick={onEnter}
        >
          {t("quran.enter")}
        </button>
      </div>
    </section>
  );
}

/**
 * Garden arch: an open gate of olive wood framed by vines and leaves —
 * pure geometry, never a figure.
 */
function GardenArch() {
  const leaves = [
    { x: 210, y: 150, r: -24 },
    { x: 270, y: 92, r: -12 },
    { x: 350, y: 58, r: -4 },
    { x: 450, y: 46, r: 0 },
    { x: 550, y: 46, r: 0 },
    { x: 650, y: 58, r: 4 },
    { x: 730, y: 92, r: 12 },
    { x: 790, y: 150, r: 24 },
  ];
  return (
    <svg
      className={styles["kw-quran-arch"]}
      viewBox="0 0 1000 320"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
      focusable="false"
    >
      {/* The arch frame */}
      <path
        d="M300 320 L300 150 Q300 40 500 40 Q700 40 700 150 L700 320"
        fill="none"
        stroke="var(--w-accent, #2F7D3A)"
        strokeWidth="10"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path
        d="M332 320 L332 158 Q332 74 500 74 Q668 74 668 158 L668 320"
        fill="none"
        stroke="var(--kw-gold, #C9A24B)"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* The trailing vine */}
      <path
        d="M232 230 Q240 120 360 64 Q440 34 500 34 Q560 34 640 64 Q760 120 768 230"
        fill="none"
        stroke="var(--kw-leaf, #5FA85A)"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.85"
      />
      {/* Leaves along the vine */}
      {leaves.map((leaf, index) => (
        <g key={index} transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.r})`}>
          <path
            d="M0 0 C10 -16 30 -18 42 -6 C28 6 10 8 0 0 Z"
            fill="var(--kw-leaf, #5FA85A)"
            opacity="0.9"
          />
          <path
            d="M0 0 C14 -8 28 -8 42 -6"
            stroke="var(--kw-emerald, #0F5B4A)"
            strokeWidth="1"
            fill="none"
            opacity="0.45"
          />
        </g>
      ))}
      {/* A small golden bud at the crown of the arch */}
      <circle cx="500" cy="30" r="7" fill="var(--kw-gold, #C9A24B)" />
      <circle cx="500" cy="30" r="3" fill="var(--kw-ivory, #F6EEDC)" />
    </svg>
  );
}
