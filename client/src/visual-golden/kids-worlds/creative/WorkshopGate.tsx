/**
 * Creative world («ورشة الزخرفة») — the workshop gate (K7).
 *
 * A carpenter's bench under a hanging star, over the basmala read verbatim
 * from the governed corpus (1:1). One «ادخل» button opens the workshop.
 */
import { useKidsText } from "../core/i18n";
import { UTHMANI_VERSES } from "@/data/quranCorpus";
import styles from "./creative.module.css";
import { KidsWorld3D } from "../three/KidsWorld3D";

export interface WorkshopGateProps {
  onEnter: () => void;
}

export function WorkshopGate({ onEnter }: WorkshopGateProps) {
  const { t } = useKidsText();
  const phrase = UTHMANI_VERSES["1:1"] ?? null;
  return (
    <section
      className={styles["kw-creative-gate"]}
      aria-label={t("creative.gateAria")}
      data-kids-creative-gate="true"
    >
      <KidsWorld3D world="creative" />
      <div className={styles["kw-creative-gate-stars"]} aria-hidden="true">
        <svg viewBox="0 0 600 300" preserveAspectRatio="xMidYMax meet" focusable="false">
          <path d="M60 300 L60 120 M540 300 L540 120" stroke="var(--w-ink, #2A1F4A)" strokeWidth="8" strokeLinecap="round" />
          <path d="M60 120 Q300 60 540 120" fill="none" stroke="var(--w-ink, #2A1F4A)" strokeWidth="3" />
          {[120, 220, 300, 380, 480].map((x, i) => (
            <path
              key={x}
              d={`M${x} ${96 + (i % 2) * 10} l6 13 14 2 -10 10 2 14 -12-6 -12 6 2-14 -10-10 14-2 Z`}
              fill={i % 2 === 0 ? "var(--w-accent, #6B49C0)" : "var(--kw-gold, #C9A24B)"}
              opacity="0.9"
            />
          ))}
          <path d="M40 300 L560 300" stroke="var(--kw-gold, #C9A24B)" strokeWidth="10" strokeLinecap="round" opacity="0.7" />
          <path d="M120 240 L200 240 L188 268 L132 268 Z" fill="var(--kw-sand, #E9D8B4)" stroke="var(--w-ink, #2A1F4A)" strokeWidth="2" />
          <path d="M430 232 l10 22 24 3 -17 16 4 24 -21-11 -21 11 4-24 -17-16 24-3 Z" fill="var(--w-accent, #6B49C0)" opacity="0.8" />
        </svg>
      </div>
      <div className={styles["kw-creative-gate-inner"]}>
        {phrase ? (
          <p className={styles["kw-creative-gate-phrase"]} dir="rtl" lang="ar">
            {phrase}
          </p>
        ) : null}
        <button type="button" className={styles["kw-creative-gate-enter"]} onClick={onEnter}>
          {t("creative.enter")}
        </button>
      </div>
    </section>
  );
}
