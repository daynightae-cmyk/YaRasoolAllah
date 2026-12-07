import type { NextPrayerState, PrayerName, PrayerTimings } from "@/visual-golden/services/prayer/types";
import { PRAYER_LABELS } from "@/visual-golden/services/prayer/types";
import { prayerStatus, stripTime } from "@/visual-golden/services/prayer/time";
import { CloudSun, Moon, MoonStar, Sun, Sunrise, Sunset } from "lucide-react";
import styles from "./prayer.module.css";

const ORDER: PrayerName[] = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];

/** Decorative per-prayer glyphs (aria-hidden); the visible label carries the name. */
const PRAYER_ICONS: Record<PrayerName, typeof Moon> = {
  Fajr: Moon,
  Sunrise: Sunrise,
  Dhuhr: Sun,
  Asr: CloudSun,
  Maghrib: Sunset,
  Isha: MoonStar,
};

interface Props {
  timings: PrayerTimings;
  next: NextPrayerState | null;
  timezone: string;
  lang: "ar" | "en" | "fr" | "ur";
  onFocus?: (name: PrayerName) => void;
}

export function PrayerCards({ timings, next, timezone, lang, onFocus }: Props) {
  return (
    <div className={styles.prayerRow}>
      {ORDER.map((name) => {
        const st = prayerStatus(name, timings, next, timezone);
        const Icon = PRAYER_ICONS[name];
        return (
          <button
            key={name}
            type="button"
            className={`${styles.prayerCard} ${st === "next" ? styles.prayerNext : ""} ${st === "past" ? styles.prayerPast : ""}`}
            onClick={() => onFocus?.(name)}
            aria-current={st === "next" ? "true" : undefined}
          >
            <span className={styles.prayerIcon} aria-hidden="true">
              <Icon size={16} strokeWidth={1.75} />
            </span>
            <span>{lang === "ar" ? PRAYER_LABELS[name].ar : PRAYER_LABELS[name].en}</span>
            <b>{stripTime(timings[name])}</b>
            <small className="muted">
              {st === "next" ? (lang === "ar" ? "التالي" : "Next") : st === "past" ? (lang === "ar" ? "فاتت" : "Past") : lang === "ar" ? "قادمة" : "Upcoming"}
            </small>
          </button>
        );
      })}
    </div>
  );
}
