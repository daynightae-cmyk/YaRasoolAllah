/**
 * Sounds world («سماء الأذكار») — the night gate (K9).
 *
 * A dome of thin constellation threads over the verse about remembrance,
 * read verbatim from the governed corpus (33:41). One «ادخل» button. Calm:
 * no glow pulses when reduced motion / calm night is on.
 */
import { useKidsText } from "../core/i18n";
import { getGatePhrase } from "./sounds-kids.data";
import styles from "./sounds.module.css";
import { KidsWorld3D } from "../three/KidsWorld3D";

export interface DomeGateProps {
  onEnter: () => void;
}

export function DomeGate({ onEnter }: DomeGateProps) {
  const { t } = useKidsText();
  const phrase = getGatePhrase();
  return (
    <section
      className={styles["kw-sounds-gate"]}
      aria-label={t("sounds.gateAria")}
      data-kids-sounds-gate="true"
    >
      <KidsWorld3D world="sounds" />
      <div className={styles["kw-sounds-gate-sky"]} aria-hidden="true">
        <svg viewBox="0 0 600 300" preserveAspectRatio="xMidYMax meet" focusable="false">
          {Array.from({ length: 26 }, (_, i) => (
            <circle
              key={i}
              cx={(i * 61) % 590 + 5}
              cy={(i * 37) % 210 + 10}
              r={i % 5 === 0 ? 2.4 : 1.4}
              fill="var(--kw-ivory, #F6EEDC)"
              opacity={i % 3 === 0 ? 0.9 : 0.55}
            />
          ))}
          <path d="M20 300 Q300 120 580 300" fill="none" stroke="var(--w-accent, #9FB7FF)" strokeWidth="2" opacity="0.6" />
          <path d="M60 300 Q300 160 540 300" fill="none" stroke="var(--w-accent, #9FB7FF)" strokeWidth="1.4" strokeDasharray="8 7" opacity="0.45" />
          <path d="M120 60 Q220 130 180 240" fill="none" stroke="var(--kw-gold, #C9A24B)" strokeWidth="1.2" strokeDasharray="5 6" opacity="0.5" />
          <path d="M480 50 Q380 140 430 250" fill="none" stroke="var(--kw-gold, #C9A24B)" strokeWidth="1.2" strokeDasharray="5 6" opacity="0.5" />
          <path d="M180 140 a16 16 0 1 0 12 26 a12 12 0 1 1 -12 -26 Z" fill="var(--kw-gold, #C9A24B)" opacity="0.9" />
        </svg>
      </div>
      <div className={styles["kw-sounds-gate-inner"]}>
        {phrase ? (
          <p className={styles["kw-sounds-gate-phrase"]} dir="rtl" lang="ar">
            {phrase}
          </p>
        ) : null}
        <button type="button" className={styles["kw-sounds-gate-enter"]} onClick={onEnter}>
          {t("sounds.enter")}
        </button>
      </div>
    </section>
  );
}
