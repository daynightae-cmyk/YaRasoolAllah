/**
 * Games world («سوق القافلة») — the entrance gate (K6).
 *
 * A market arch with hanging lanterns and a passing caravan flag, over the
 * basmala read verbatim from the governed corpus (1:1). One «ادخل» button.
 * Geometry only (R1): fabric, baskets, dates, lanterns.
 */
import { useKidsText } from "../core/i18n";
import { UTHMANI_VERSES } from "@/data/quranCorpus";
import styles from "./games.module.css";
import { Caravan } from "./Motifs";
import { KidsWorld3D } from "../three/KidsWorld3D";

export interface CaravanGateProps {
  onEnter: () => void;
}

export function CaravanGate({ onEnter }: CaravanGateProps) {
  const { t } = useKidsText();
  const phrase = UTHMANI_VERSES["1:1"] ?? null;
  return (
    <section
      className={styles["kw-games-gate"]}
      aria-label={t("games.gateAria")}
      data-kids-games-gate="true"
    >
      <KidsWorld3D world="games" />
      <div className={styles["kw-games-gate-arch"]} aria-hidden="true">
        <svg viewBox="0 0 600 320" preserveAspectRatio="xMidYMax meet" focusable="false">
          <path d="M40 320 L40 140 Q40 40 300 40 Q560 40 560 140 L560 320" fill="none" stroke="var(--w-accent, #F08A3C)" strokeWidth="18" opacity="0.85" />
          <path d="M70 320 L70 150 Q70 70 300 70 Q530 70 530 150 L530 320" fill="none" stroke="var(--kw-gold, #C9A24B)" strokeWidth="4" strokeDasharray="10 8" opacity="0.8" />
          {[120, 240, 360, 480].map((x, i) => (
            <g key={x} transform={`translate(${x} ${86 + (i % 2) * 18})`}>
              <path d="M0 0 L0 -10" stroke="var(--w-ink, #4A2B10)" strokeWidth="2" />
              <path d="M-9 0 L9 0 L12 6 L-12 6 Z" fill="var(--w-accent, #F08A3C)" />
              <path d="M-10 6 L10 6 L8 22 L-8 22 Z" fill="var(--kw-gold, #C9A24B)" />
              <path d="M-8 22 L8 22 L5 28 L-5 28 Z" fill="var(--w-accent, #F08A3C)" />
            </g>
          ))}
        </svg>
      </div>
      <div className={styles["kw-games-gate-inner"]}>
        {phrase ? (
          <p className={styles["kw-games-gate-phrase"]} dir="rtl" lang="ar">
            {phrase}
          </p>
        ) : null}
        <button type="button" className={styles["kw-games-gate-enter"]} onClick={onEnter}>
          {t("games.enter")}
        </button>
      </div>
      <div className={styles["kw-games-gate-caravan"]} aria-hidden="true">
        <Caravan position={0} />
      </div>
    </section>
  );
}
