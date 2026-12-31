/**
 * Values world («بستان الأخلاق») — the orchard gate (K8).
 *
 * A low orchard fence with three young trees and the sun, over verse 99:7
 * read verbatim from the governed corpus. One «ادخل» button. Wood, leaves,
 * fruits only (R1).
 */
import { useKidsText } from "../core/i18n";
import { getGatePhrase } from "./values-kids.data";
import styles from "./values.module.css";
import { OrchardSun } from "./Orchard";
import { KidsWorld3D } from "../three/KidsWorld3D";

export interface OrchardGateProps {
  onEnter: () => void;
}

export function OrchardGate({ onEnter }: OrchardGateProps) {
  const { t } = useKidsText();
  const phrase = getGatePhrase();
  return (
    <section
      className={styles["kw-values-gate"]}
      aria-label={t("values.gateAria")}
      data-kids-values-gate="true"
    >
      <KidsWorld3D world="values" />
      <div className={styles["kw-values-gate-scene"]} aria-hidden="true">
        <OrchardSun />
        <svg viewBox="0 0 600 260" preserveAspectRatio="xMidYMax meet" focusable="false">
          <path d="M0 236 Q150 210 300 232 T600 228 L600 260 L0 260 Z" fill="var(--kw-leaf, #5FA85A)" opacity="0.4" />
          {[110, 300, 490].map((x, i) => (
            <g key={x}>
              <path d={`M${x} 236 L${x} 176`} stroke="var(--w-ink, #123B30)" strokeWidth="7" strokeLinecap="round" />
              <circle cx={x} cy={168} r={26 - i * 3} fill="var(--kw-leaf, #5FA85A)" opacity="0.9" />
              <circle cx={x - 14} cy={178} r={14} fill="var(--kw-leaf, #5FA85A)" opacity="0.8" />
              <circle cx={x + 12} cy={180} r={12} fill="var(--w-accent, #0F5B4A)" opacity="0.7" />
            </g>
          ))}
          <path d="M40 236 L560 236" stroke="var(--kw-sand, #E9D8B4)" strokeWidth="8" strokeLinecap="round" />
          {Array.from({ length: 14 }, (_, i) => (
            <path key={i} d={`M${52 + i * 38} 236 L${52 + i * 38} 214`} stroke="var(--w-ink, #123B30)" strokeWidth="3" opacity="0.55" />
          ))}
        </svg>
      </div>
      <div className={styles["kw-values-gate-inner"]}>
        {phrase ? (
          <p className={styles["kw-values-gate-phrase"]} dir="rtl" lang="ar">
            {phrase}
          </p>
        ) : null}
        <button type="button" className={styles["kw-values-gate-enter"]} onClick={onEnter}>
          {t("values.enter")}
        </button>
      </div>
    </section>
  );
}
