import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import { PROPHETIC_DAY_STATIONS, type DailyStation } from "@/data/propheticDailyData";
import styles from "./PropheticDayPage.module.css";

const PERIOD_ICONS = {
  fajr: Sunrise,
  morning: Sun,
  noon: Sun,
  afternoon: Sun,
  maghrib: Sunset,
  night: Moon,
} as const;

export function PropheticDayPage() {
  const { recordVisit } = useInstitution((state) => state);
  const [activeStationId, setActiveStationId] = useState(PROPHETIC_DAY_STATIONS[0].id);
  const [readStations, setReadStations] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("prophetic-day-read-v1");
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  });

  useEffect(() => {
    recordVisit("/prophetic-day", "يوم النبي ﷺ");
  }, [recordVisit]);

  const activeStation = PROPHETIC_DAY_STATIONS.find((s) => s.id === activeStationId) ?? PROPHETIC_DAY_STATIONS[0];
  const currentIndex = PROPHETIC_DAY_STATIONS.findIndex((s) => s.id === activeStationId);
  const totalRead = readStations.length;
  const totalStations = PROPHETIC_DAY_STATIONS.length;
  const percent = Math.round((totalRead / totalStations) * 100);

  const PeriodIcon = PERIOD_ICONS[activeStation.period];

  const toggleRead = (id: string) => {
    setReadStations((current) => {
      const next = current.includes(id)
        ? current.filter((v) => v !== id)
        : [...current, id];
      try { localStorage.setItem("prophetic-day-read-v1", JSON.stringify(next)); } catch { }
      return next;
    });
  };

  const goTo = (id: string) => {
    setActiveStationId(id);
    if (typeof window !== "undefined") {
      document.getElementById("station-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handlePrev = () => { if (currentIndex > 0) goTo(PROPHETIC_DAY_STATIONS[currentIndex - 1].id); };
  const handleNext = () => { if (currentIndex < PROPHETIC_DAY_STATIONS.length - 1) goTo(PROPHETIC_DAY_STATIONS[currentIndex + 1].id); };

  return (
    <div className={styles.page} data-visual="prophetic-day">
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kick}><Sparkles size={15} aria-hidden="true" /> 24 ساعة في رحاب الهدي النبوي</p>
          <h1>يوم النبي ﷺ</h1>
          <p className={styles.lead}>
            معايشة يومية دقيقة لأخلاق النبي ﷺ وتعامله في بيته، وسوقه، ومجتمعه، ومحرابه؛
            وكيف نترجم هذا الهدي الرفيع إلى ممارسة أخلاقية حيّة في واقعنا المعاصر.
          </p>
          <div className={styles.progressLine} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <div className={styles.progressTrack}><span style={{ width: `${percent}%` }} /></div>
            <span>{totalRead} / {totalStations} — {percent}%</span>
          </div>
        </div>
        <div className={styles.heroArt} aria-hidden>
          <img src={worldPlateForWing("practice").plate} alt="" />
          <div className={styles.heroShade} />
        </div>
      </header>

      <main className={styles.main}>
        {/* Sundial timeline rail */}
        <nav className={styles.sundial} role="group" aria-label="محطات اليوم النبوي" data-visual="prophetic-sundial">
          {PROPHETIC_DAY_STATIONS.map((station) => {
            const isActive = station.id === activeStationId;
            const Icon = PERIOD_ICONS[station.period];
            return (
              <button
                key={station.id}
                type="button"
                className={`${styles.sundialNode} ${isActive ? styles.active : ""} ${readStations.includes(station.id) ? styles.read : ""}`}
                onClick={() => goTo(station.id)}
                aria-pressed={isActive}
                aria-controls="station-panel"
              >
                <span className={styles.nodeOrb}><Icon size={18} aria-hidden="true" /></span>
                <span className={styles.nodeLabel}>{station.titleAr}</span>
                <span className={styles.nodeTime} dir="ltr">{station.timeframeEn}</span>
              </button>
            );
          })}
        </nav>

        {/* Active station deep dive */}
        <article id="station-panel" className={styles.alcove} aria-labelledby={`station-control-${activeStation.id}`} data-period={activeStation.period} data-visual="prophetic-station">
          <header className={styles.alcoveHeader}>
            <div className={styles.alcoveIcon} data-period={activeStation.period}>
              <PeriodIcon size={28} aria-hidden="true" />
            </div>
            <div>
              <span className={styles.alcoveTimeframe}>{activeStation.timeframeAr}</span>
              <h2 className={styles.alcoveTitle}>{activeStation.titleAr}</h2>
            </div>
            <span className={styles.alcoveSource}><ShieldCheck size={12} aria-hidden="true" /> {activeStation.sourceReference}</span>
          </header>

          {/* Hadith cartouche */}
          <div className={styles.cartouche}>
            <div className={styles.cartoucheLabel}>
              <span><Sparkles size={14} aria-hidden="true" /> النص النبوي المسند</span>
              <span className={styles.cartoucheRef}>{activeStation.sourceReference}</span>
            </div>
            <p className={styles.cartoucheArabic} lang="ar" dir="rtl">{activeStation.hadithTextAr}</p>
            <p className={styles.cartoucheTranslation} dir="ltr" lang="en">"{activeStation.hadithTextEn}"</p>
          </div>

          {/* Ethical principle */}
          <div className={styles.principle}>
            <h3><ShieldCheck size={14} aria-hidden="true" /> المبدأ القيمي والأخلاقي</h3>
            <p>{activeStation.ethicalPrincipleAr}</p>
          </div>

          {/* Modern application */}
          <div className={styles.application}>
            <h3><Heart size={14} aria-hidden="true" /> التطبيق العملي في حياتنا المعاصرة</h3>
            <p>{activeStation.modernApplicationAr}</p>
          </div>

          {/* Reflective prompt */}
          <div className={styles.prompt}>
            <h3><Sparkles size={14} aria-hidden="true" /> تأمل شخصي</h3>
            <p>{activeStation.reflectivePromptAr}</p>
          </div>

          {/* Navigation */}
          <div className={styles.alcoveNav}>
            <button
              type="button"
              className={styles.navBtn}
              onClick={handlePrev}
              disabled={currentIndex === 0}
              aria-label="المحطة السابقة"
            >
              <ChevronRight size={16} aria-hidden="true" /> المحطة السابقة
            </button>
            <div className={styles.navProgress}>
              <span>المحطة {currentIndex + 1} من {PROPHETIC_DAY_STATIONS.length}</span>
              <div className={styles.miniProgress} role="progressbar" aria-valuenow={Math.round(((currentIndex + 1) / PROPHETIC_DAY_STATIONS.length) * 100)} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${((currentIndex + 1) / PROPHETIC_DAY_STATIONS.length) * 100}%` }} />
              </div>
            </div>
            <button
              type="button"
              className={styles.navBtn}
              onClick={handleNext}
              disabled={currentIndex === PROPHETIC_DAY_STATIONS.length - 1}
              aria-label="المحطة التالية"
            >
              المحطة التالية <ChevronLeft size={16} aria-hidden="true" />
            </button>
          </div>

          {/* Mark as read */}
          <div className={styles.readToggle}>
            <button
              type="button"
              className={`${styles.markBtn} ${readStations.includes(activeStation.id) ? styles.marked : ""}`}
              onClick={() => toggleRead(activeStation.id)}
            >
              <Check size={14} aria-hidden="true" />
              {readStations.includes(activeStation.id) ? "تمت القراءة" : "علِّم كمقروء"}
            </button>
          </div>
        </article>
      </main>
    </div>
  );
}

function toggleRead(this: void, id: string) {
  // This is a workaround for the inline function - in real code use useState setter
  const raw = localStorage.getItem("prophetic-day-read-v1");
  const current = raw ? JSON.parse(raw) : [];
  const next = current.includes(id) ? current.filter((v: string) => v !== id) : [...current, id];
  try { localStorage.setItem("prophetic-day-read-v1", JSON.stringify(next)); } catch { }
}