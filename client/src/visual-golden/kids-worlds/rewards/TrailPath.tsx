/**
 * Rewards world («درب الإنجاز») — the trail of stations (K10, layout
 * «trail-path»).
 *
 * A winding copper trail with one milestone per children's world. A milestone
 * is lit only from the ledger; the little camel stands at the last lit one
 * (identity signature); the golden station at the end exists only when the
 * whole trail is walked (identity surprise). Every number comes from
 * `summarizeTrail`.
 */
import { useKidsText } from "../core/i18n";
import { useReducedMotion } from "../core/useReducedMotion";
import {
  relativeDayLabel,
  type StationSummary,
  type TrailSummary,
} from "./rewards-kids.data";
import styles from "./rewards.module.css";

export interface TrailPathProps {
  trail: TrailSummary;
  now: number;
}

export function TrailPath({ trail, now }: TrailPathProps) {
  const { t } = useKidsText();
  const reduced = useReducedMotion();
  const digits = (value: number) =>
    String(value).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);

  return (
    <div className={styles["kw-rewards-trail-wrap"]} data-kids-rewards-trail="true">
      <div className={styles["kw-rewards-stats"]}>
        <span className={styles["kw-rewards-stat"]} data-kids-rewards-dates="true">
          {t("rewards.seeds")}: {digits(trail.totalDates)}
        </span>
        <span className={styles["kw-rewards-stat"]} data-kids-rewards-feats="true">
          {t("rewards.feats")}: {digits(trail.totalFeats)}
        </span>
        <span className={styles["kw-rewards-stat"]} data-kids-rewards-days="true">
          {t("rewards.days")}: {digits(trail.daysRecorded)}
        </span>
      </div>

      <ol className={styles["kw-rewards-trail"]} aria-label={t("rewards.trailAria")}>
        {trail.stations.map((station, index) => (
          <Station
            key={station.world}
            station={station}
            index={index}
            camel={trail.camelAt > 0 && index === trail.camelAt - 1}
            reduced={reduced}
            now={now}
          />
        ))}
        <li
          className={styles["kw-rewards-golden"]}
          data-kids-rewards-station="golden"
          data-unlocked={trail.goldenUnlocked ? "true" : "false"}
        >
          <span className={styles["kw-rewards-node"]} aria-hidden="true">
            <svg viewBox="0 0 40 40" focusable="false">
              <circle cx="20" cy="20" r="11" fill={trail.goldenUnlocked ? "var(--kw-gold, #C9A24B)" : "none"} stroke="var(--kw-gold, #C9A24B)" strokeWidth="2" opacity={trail.goldenUnlocked ? "1" : "0.45"} />
              <path d="M20 10 L22.6 17 L30 20 L22.6 23 L20 30 L17.4 23 L10 20 L17.4 17 Z" fill={trail.goldenUnlocked ? "var(--w-bg-from, #FFF3D6)" : "var(--kw-gold, #C9A24B)"} opacity={trail.goldenUnlocked ? "0.95" : "0.5"} />
            </svg>
          </span>
          <div className={styles["kw-rewards-station-card"]}>
            <h3 className={styles["kw-rewards-station-title"]}>{t("rewards.goldenName")}</h3>
            <p className={styles["kw-rewards-station-meta"]}>
              {trail.goldenUnlocked
                ? trail.goldenLogged
                  ? t("rewards.goldenDone")
                  : t("rewards.goldenReady")
                : t("rewards.goldenLocked")}
            </p>
          </div>
        </li>
      </ol>
      <div className={styles["kw-rewards-camel-row"]} data-camel-at={trail.camelAt}>
        <svg
          className={styles["kw-rewards-camel"]}
          viewBox="0 0 90 60"
          data-kw-camel="true"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M10 46 Q24 30 38 36 Q50 28 58 40 Q70 34 78 46 Z" fill="var(--kw-sand, #E9D8B4)" />
          <path d="M20 38 Q32 20 46 26 Q58 22 62 36" fill="var(--w-accent, #24739B)" opacity="0.9" />
          <path d="M20 46 L18 56 M30 46 L30 56 M46 46 L46 56 M56 46 L58 56" stroke="var(--w-ink, #4A3910)" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M78 42 q10 -6 8 2 q-2 6 -10 2 Z" fill="var(--kw-sand, #E9D8B4)" />
        </svg>
        <p className={styles["kw-rewards-camel-text"]} data-kids-rewards-camel-text="true">
          {trail.camelAt > 0
            ? t("rewards.camelAt", { n: digits(trail.camelAt), total: digits(trail.stations.length) })
            : t("rewards.camelStart")}
        </p>
      </div>
    </div>
  );
}

interface StationProps {
  station: StationSummary;
  index: number;
  camel: boolean;
  reduced: boolean;
  now: number;
}

function Station({ station, index, camel, reduced, now }: StationProps) {
  const { t } = useKidsText();
  const digits = (value: number) =>
    String(value).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
  const last = relativeDayLabel(station.lastAt, now);
  return (
    <li
      className={styles["kw-rewards-station"]}
      data-kids-rewards-station={station.world}
      data-visited={station.visited ? "true" : "false"}
      data-side={index % 2 === 0 ? "start" : "end"}
    >
      <span
        className={styles["kw-rewards-node"]}
        data-kw-node="true"
        aria-hidden="true"
      >
        {station.visited ? (
          <svg viewBox="0 0 40 40" focusable="false">
            <circle cx="20" cy="20" r="11" fill="var(--w-accent, #24739B)" />
            <path d="M20 12 L22.2 18 L28.5 20 L22.2 22 L20 28 L17.8 22 L11.5 20 L17.8 18 Z" fill="var(--kw-ivory, #F6EEDC)" />
          </svg>
        ) : (
          <svg viewBox="0 0 40 40" focusable="false">
            <circle cx="20" cy="20" r="9" fill="none" stroke="var(--w-ink, #4A3910)" strokeWidth="2" opacity="0.35" strokeDasharray="3 3" />
          </svg>
        )}
      </span>
      <div className={styles["kw-rewards-station-card"]}>
        <h3 className={styles["kw-rewards-station-title"]}>{station.titleAr}</h3>
        <p className={styles["kw-rewards-station-meta"]}>
          {station.visited
            ? t("rewards.stationMeta", {
                activities: digits(station.activities),
                feats: digits(station.feats.length),
              })
            : t("rewards.notVisited")}
        </p>
        {last ? (
          <p className={styles["kw-rewards-station-last"]} data-kids-rewards-last={station.world}>
            {t("rewards.lastVisit")}: {last}
          </p>
        ) : null}
      </div>
      {camel ? (
        <span
          className={styles["kw-rewards-camel-mark"]}
          data-kw-camel-mark={station.world}
          data-reduced={reduced ? "true" : "false"}
          aria-hidden="true"
        >
          <svg viewBox="0 0 90 60" focusable="false">
            <path d="M10 46 Q24 30 38 36 Q50 28 58 40 Q70 34 78 46 Z" fill="var(--kw-gold, #C9A24B)" />
            <path d="M20 38 Q32 20 46 26 Q58 22 62 36" fill="var(--w-accent, #24739B)" opacity="0.9" />
            <path d="M20 46 L18 56 M30 46 L30 56 M46 46 L46 56 M56 46 L58 56" stroke="var(--w-ink, #4A3910)" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M78 42 q10 -6 8 2 q-2 6 -10 2 Z" fill="var(--kw-gold, #C9A24B)" />
          </svg>
        </span>
      ) : null}
    </li>
  );
}
