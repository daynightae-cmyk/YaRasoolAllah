/**
 * Sounds world («سماء الأذكار») — the night dome (K9, layout «star-dome»).
 *
 * Three stars of the day ride the dome arc. A star is lit ONLY when the real
 * ledger holds its recited ref (`dua.recited` uniq `azkar:<id>`); lit stars
 * are joined by constellation threads (identity signature). When all three
 * are lit, one calm shooting star crosses the sky (identity surprise).
 * Calm night / reduced motion is honoured through `useReducedMotion`.
 */
import { useKidsText } from "../core/i18n";
import { useReducedMotion } from "../core/useReducedMotion";
import { DOME_SIZE, starPoint, type DomeAzkar } from "./sounds-kids.data";
import styles from "./sounds.module.css";

export interface NightDomeProps {
  azkar: readonly DomeAzkar[];
  /** Azkar ids recited in the real ledger. */
  lit: readonly string[];
  onOpen: (id: string) => void;
}

export function NightDome({ azkar, lit, onOpen }: NightDomeProps) {
  const { t } = useKidsText();
  const reduced = useReducedMotion();
  const complete = azkar.length > 0 && azkar.every((item) => lit.includes(item.id));
  const points = azkar.map((_, index) => starPoint(index, azkar.length));

  return (
    <div className={styles["kw-sounds-dome-wrap"]} data-kids-sounds-dome="true" data-complete={complete ? "true" : "false"}>
      <div className={styles["kw-sounds-dome"]} role="group" aria-label={t("sounds.domeAria")}>
        <svg
          className={styles["kw-sounds-dome-svg"]}
          viewBox="0 0 100 72"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M0 72 Q50 -14 100 72" fill="none" stroke="var(--w-accent, #9FB7FF)" strokeWidth="0.4" opacity="0.5" />
          <path d="M0 72 Q50 4 100 72" fill="none" stroke="var(--w-accent, #9FB7FF)" strokeWidth="0.25" opacity="0.3" />
          {points.map((point, index) => {
            const next = points[index + 1];
            const thisLit = azkar[index] ? lit.includes(azkar[index]!.id) : false;
            if (!next || !thisLit || !lit.includes(azkar[index + 1]?.id ?? "")) return null;
            return (
              <line
                key={`line-${index}`}
                x1={point.x}
                y1={point.y}
                x2={next.x}
                y2={next.y}
                stroke="var(--kw-gold, #C9A24B)"
                strokeWidth="0.35"
                strokeDasharray="1 0.8"
                opacity="0.8"
              />
            );
          })}
        </svg>
        {azkar.map((item, index) => {
          const point = points[index]!;
          const isLit = lit.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={styles["kw-sounds-star"]}
              style={{ left: `${point.x}%`, top: `${point.y}%` }}
              data-kids-sounds-star={item.id}
              data-lit={isLit ? "true" : "false"}
              data-twinkle={!reduced && !isLit ? "true" : "false"}
              aria-label={t(isLit ? "sounds.starLitAria" : "sounds.starAria")}
              aria-pressed={isLit ? "true" : "false"}
              onClick={() => onOpen(item.id)}
            >
              <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
                <path
                  d="M20 2 L24 15 L38 20 L24 25 L20 38 L16 25 L2 20 L16 15 Z"
                  fill={isLit ? "var(--kw-gold, #C9A24B)" : "var(--w-accent, #9FB7FF)"}
                  opacity={isLit ? "1" : "0.55"}
                />
              </svg>
            </button>
          );
        })}
        {complete ? (
          <span className={styles["kw-sounds-shooting-star"]} data-kids-sounds-shooting-star="true" aria-hidden="true">
            <svg viewBox="0 0 120 40" focusable="false">
              <path d="M4 32 Q60 8 116 12" fill="none" stroke="var(--kw-gold, #C9A24B)" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
              <circle cx="116" cy="12" r="3.4" fill="var(--kw-ivory, #F6EEDC)" />
            </svg>
          </span>
        ) : null}
      </div>
      <p className={styles["kw-sounds-progress"]} dir="rtl" lang="ar" data-kids-sounds-progress="true">
        {t("sounds.progress", {
          done: String(lit.filter((id) => azkar.some((item) => item.id === id)).length).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]),
          total: String(azkar.length).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]),
        })}
      </p>
    </div>
  );
}
