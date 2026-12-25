/**
 * B11 «مواقيت وقبلة» — /mihrab/service/times
 *
 * Owner reference «لوحة مواقيت الصلاة والقبلة الإسلامية.png»:
 *  - hero: «مواقيت وقبلة» + «دقة ومحلية» over the night skyline;
 *  - the golden compass (شمال / شرق / جنوب / غرب, the Kaaba in the centre,
 *    the needle turning to the true qibla bearing — device heading is used
 *    when the browser exposes it) + «اتجاه القبلة» card with the degrees;
 *  - «المدينة» selector + «استخدام موقعي الحالي» (geolocation consent) +
 *    «طريقة الحساب» (أم القرى / رابطة العالم الإسلامي / الهيئة المصرية) +
 *    «المذهب الفقهي» (الشافعي / الحنفي) — all stored in the institution
 *    store (the same settings the prayer observatory uses);
 *  - «مواقيت الصلاة»: الفجر / الظهر / العصر / المغرب / العشاء from the
 *    governed provider (AlAdhan) with an honest cached/last-good state;
 *  - «معايرة البوصلة», «تنبيه الأذان» (permission + toggle) and
 *    «موقعك التقريبي» cards; the footer discloses the cache honestly.
 *
 * Honesty: times always come from the provider (loadPrayerTimes) — errors
 * are shown as errors, never synthesized times; geolocation is only used
 * after an explicit user action; nothing is invented.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { useInstitution, currentLocation } from "@/visual-golden/lib/institution/store";
import {
  CALC_METHODS,
  PRAYER_LABELS,
  cacheKey,
  compassCardinal,
  distanceToKaabaKm,
  gpsLocation,
  loadPrayerTimes,
  qiblaBearing,
  readCache,
  writeCache,
  type NextPrayerState,
  type PrayerLocation,
  type PrayerName,
  type PrayerTimesResult,
} from "@/visual-golden/services/prayer";
import { PRAYER_LOCATIONS } from "@/visual-golden/services/prayer/locations";
import { computeNextPrayer, formatRemain } from "@/visual-golden/services/prayer/time";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-times.module.css";

const PRAYER_ORDER: PrayerName[] = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
const METHOD_CHOICES = [4, 5, 3];

export default function MihrabTimesPage() {
  const locationId = useInstitution((s) => s.locationId);
  const customLocation = useInstitution((s) => s.customLocation);
  const calc = useInstitution((s) => s.calc);
  const setLocation = useInstitution((s) => s.setLocation);
  const setCalc = useInstitution((s) => s.setCalc);
  const notifyEnabled = useInstitution((s) => s.notifyPrayers.length > 0);
  const setNotify = useInstitution((s) => s.setNotify);
  const hydrated = useInstitution((s) => s.hydrated);

  const [result, setResult] = useState<PrayerTimesResult | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error" | "offline">("loading");
  const [error, setError] = useState("");
  const [heading, setHeading] = useState<number | null>(null);
  const [geoState, setGeoState] = useState<"idle" | "requesting" | "denied" | "error">("idle");
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [reload, setReload] = useState(0);
  const headingRef = useRef<number>(0);

  const location = useMemo<PrayerLocation>(() => customLocation ?? currentLocation(), [customLocation, locationId]);
  const bearing = useMemo(() => qiblaBearing(location.lat, location.lng), [location.lat, location.lng]);
  const distanceKm = useMemo(() => Math.round(distanceToKaabaKm(location.lat, location.lng)), [location.lat, location.lng]);

  /* ---- provider times (with honest cache) ---- */
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    const key = cacheKey(location.lat, location.lng, new Date().toISOString().slice(0, 10), calc.method, calc.school);
    const cached = readCache(key);
    if (cached) {
      setResult(cached);
      setState("ready");
    } else {
      setState("loading");
    }
    loadPrayerTimes(location, calc)
      .then((fresh) => {
        if (cancelled) return;
        setResult(fresh);
        setState("ready");
        writeCache(key, fresh);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "تعذّر جلب المواقيت من المصدر.");
        setState(cached ? "offline" : "error");
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, location, calc, reload]);

  /* ---- clock + next prayer ---- */
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const next = useMemo<NextPrayerState | null>(() => {
    if (!result) return null;
    try {
      return computeNextPrayer(result.timings, result.tomorrowFajr, result.timezone, now);
    } catch {
      return null;
    }
  }, [result, now]);

  /* ---- device heading (compass) ---- */
  const attachHeading = useCallback(() => {
    if (typeof window === "undefined") return;
    const onOrientation = (event: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
      const value =
        typeof event.webkitCompassHeading === "number"
          ? event.webkitCompassHeading
          : event.alpha !== null && event.alpha !== undefined
            ? 360 - event.alpha
            : null;
      if (value !== null && Number.isFinite(value)) {
        headingRef.current = value;
        setHeading(value);
      }
    };
    window.addEventListener("deviceorientationabsolute", onOrientation as EventListener, true);
    window.addEventListener("deviceorientation", onOrientation as EventListener, true);
    return () => {
      window.removeEventListener("deviceorientationabsolute", onOrientation as EventListener, true);
      window.removeEventListener("deviceorientation", onOrientation as EventListener, true);
    };
  }, []);

  useEffect(() => attachHeading(), [attachHeading]);

  const recalibrate = useCallback(() => {
    setHeading(null);
    headingRef.current = 0;
    setNotice("أُعيدت المعايرة — أبعد الجهاز عن المعادن وأعد التوجيه.");
    attachHeading();
  }, [attachHeading]);

  const useMyLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoState("error");
      return;
    }
    setGeoState("requesting");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const gps = gpsLocation(position.coords.latitude, position.coords.longitude);
        setLocation(gps);
        setGeoState("idle");
        setNotice("تم استخدام موقعك الحالي.");
      },
      (err) => {
        setGeoState(err.code === 1 ? "denied" : "error");
      },
      { timeout: 10000, enableHighAccuracy: true },
    );
  }, [setLocation]);

  const enableAdhan = useCallback(async () => {
    try {
      if (typeof Notification === "undefined") {
        setNotice("تنبيه المتصفح غير متاح هنا — تُحفظ الإعدادات محليًا.");
        setNotify({ notifyPrayers: ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] });
        return;
      }
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission === "granted") {
        setNotify({ notifyPrayers: ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] });
        setNotice("تم منح الإذن — التذكير بالأذان مفعّل على هذا الجهاز.");
      } else {
        setNotice("لم يُمنح إذن الإشعارات — يمكنك تفعيله من إعدادات المتصفح.");
      }
    } catch {
      setNotice("تعذّر طلب إذن الإشعارات.");
    }
  }, [setNotify]);

  const toggleAdhan = useCallback(() => {
    if (notifyEnabled) {
      setNotify({ notifyPrayers: [] });
      setNotice("أُوقف تنبيه الأذان.");
    } else {
      void enableAdhan();
    }
  }, [notifyEnabled, enableAdhan, setNotify]);

  const dialRotation = heading !== null ? -heading : 0;
  const needleRotation = bearing - (heading ?? 0);

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-times" dir="rtl" lang="ar">
      {/* ---- Hero ---- */}
      <header className={styles.hero}>
        <svg className={styles.heroArt} viewBox="0 0 1200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b11Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#05202e" />
              <stop offset="1" stopColor="#0b3a2e" />
            </linearGradient>
            <linearGradient id="b11Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe1a6" />
              <stop offset="1" stopColor="#e0902a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="200" fill="url(#b11Sky)" />
          <circle cx="1050" cy="40" r="20" fill="#ffd685" opacity="0.9" />
          <circle cx="1058" cy="34" r="18" fill="#05202e" />
          <g fill="#0d3b2c">
            <rect x="0" y="158" width="1200" height="42" />
            {[80, 170, 270, 390, 500, 640, 760, 880, 1000, 1110].map((x, i) => (
              <g key={x}>
                <rect x={x - 20} y={122 - (i % 2) * 14} width="40" height="42" />
                <path d={`M${x - 26} ${122 - (i % 2) * 14}q26 -36 52 0z`} fill="url(#b11Gold)" opacity="0.55" />
              </g>
            ))}
          </g>
        </svg>
        <MihrabPlate name="times-hero" position="50% 45%" />
        <div className={styles.heroText}>
          <h1>مواقيت وقبلة</h1>
          <p>دقة ومحلية</p>
        </div>
      </header>

      {/* ---- Row 1: compass + qibla | times | settings ---- */}
      <div className={styles.topRow}>
        <section className={styles.compassCol} aria-label="البوصلة والقبلة">
          <div className={styles.compassCard}>
            <div className={styles.compass} role="img" aria-label={`اتجاه القبلة ${Math.round(bearing)} درجة من الشمال`}>
              <svg viewBox="0 0 220 220" className={styles.compassSvg} aria-hidden="true">
                <defs>
                  <radialGradient id="b11Dial" cx="50%" cy="50%" r="50%">
                    <stop offset="0" stopColor="#0d4a3a" />
                    <stop offset="1" stopColor="#04201a" />
                  </radialGradient>
                </defs>
                <g transform={`rotate(${dialRotation} 110 110)`}>
                  <circle cx="110" cy="110" r="104" fill="url(#b11Dial)" stroke="#ffd685" strokeWidth="2.5" />
                  <circle cx="110" cy="110" r="88" fill="none" stroke="rgba(255,214,133,0.45)" strokeWidth="1" />
                  <circle cx="110" cy="110" r="56" fill="none" stroke="rgba(255,214,133,0.35)" strokeWidth="1" />
                  {Array.from({ length: 36 }, (_, i) => (
                    <line
                      key={i}
                      x1="110"
                      y1="14"
                      x2="110"
                      y2={i % 3 === 0 ? 24 : 19}
                      stroke="#ffd685"
                      strokeWidth={i % 3 === 0 ? 1.6 : 1}
                      opacity="0.7"
                      transform={`rotate(${i * 10} 110 110)`}
                    />
                  ))}
                  <text x="110" y="20" textAnchor="middle" fill="#ffe9b5" fontSize="15">شمال</text>
                  <text x="196" y="114" textAnchor="middle" fill="#ffe9b5" fontSize="15">شرق</text>
                  <text x="110" y="210" textAnchor="middle" fill="#ffe9b5" fontSize="15">جنوب</text>
                  <text x="24" y="114" textAnchor="middle" fill="#ffe9b5" fontSize="15">غرب</text>
                </g>
                {/* the qibla needle */}
                <g transform={`rotate(${needleRotation} 110 110)`}>
                  <path d="M110 110 L102 110 L110 26 L118 110 Z" fill="#ffab3d" />
                  <path d="M110 110 L104 110 L110 44 L116 110 Z" fill="#ffe9b5" />
                </g>
                {/* the Kaaba at the centre */}
                <rect x="100" y="100" width="20" height="20" rx="2" fill="#0a0a0a" stroke="#ffd685" strokeWidth="1.5" />
                <rect x="100" y="104" width="20" height="3" fill="#ffd685" />
              </svg>
            </div>
            <div className={styles.qiblaBody}>
              <h2>اتجاه القبلة</h2>
              <p className={styles.qiblaLabel}>اتجاه القبلة من موقعك</p>
              <p className={styles.bearing} data-times-bearing>{Math.round(bearing)}°</p>
              <p className={styles.qiblaMeta}>
                {compassCardinal(bearing, "ar")} — على بعد نحو {distanceKm.toLocaleString("ar-EG")} كم من الكعبة
                {heading !== null ? ` · اتجاه الجهاز ${Math.round(heading)}°` : ""}
              </p>
              <Link href="/qibla-compass" className={styles.ghostBtn}>عرض على الخريطة</Link>
            </div>
          </div>
        </section>

        <section className={styles.timesCol} aria-labelledby="times-title">
          <h2 id="times-title" className={styles.colTitle}>مواقيت الصلاة</h2>
          {state === "loading" && !result ? (
            <p className={styles.status} role="status">جارٍ جلب المواقيت من المصدر…</p>
          ) : state === "error" && !result ? (
            <div className={styles.status} role="alert">
              <span>{error || "تعذّر جلب المواقيت من المصدر."}</span>
              <button type="button" className={styles.ghostBtn} onClick={() => setReload((n) => n + 1)}>إعادة المحاولة</button>
            </div>
          ) : result ? (
            <>
              <ul className={styles.prayerGrid}>
                {PRAYER_ORDER.map((name) => {
                  const isNext = next?.name === name;
                  return (
                    <li key={name} className={isNext ? styles.prayerCardNext : styles.prayerCard}>
                      <span className={styles.prayerName}>{PRAYER_LABELS[name].ar}</span>
                      <span className={styles.prayerTime} data-times-prayer={name}>{result.timings[name]}</span>
                      {isNext ? <span className={styles.prayerBadge}>التالية</span> : null}
                    </li>
                  );
                })}
              </ul>
              <div className={styles.timesMeta}>
                <span className={styles.nextLine} role="status">
                  {next
                    ? `الصلاة التالية: ${PRAYER_LABELS[next.name].ar} بعد ${formatRemain(next.remainingSeconds)}`
                    : "انتهت مواقيت اليوم."}
                </span>
                <span className={styles.sourceLine}>
                  {result.date.hijri} · {result.date.gregorian} · {result.meta.methodName}
                  {state === "offline" ? " (آخر نسخة محفوظة)" : ""}
                </span>
              </div>
            </>
          ) : null}
        </section>

        <aside className={styles.settingsCol} aria-label="إعدادات الحساب">
          <section className={styles.settingCard} aria-labelledby="times-city-title">
            <h2 id="times-city-title">المدينة</h2>
            <label className={styles.field}>
              <span className={styles.srOnly}>اختر المدينة</span>
              <select
                value={customLocation ? "__custom" : location.id}
                onChange={(event) => {
                  if (event.target.value === "__custom") return;
                  const chosen = PRAYER_LOCATIONS.find((item) => item.id === event.target.value);
                  if (chosen) setLocation(chosen);
                }}
                data-times-city
              >
                {customLocation ? <option value="__custom">{customLocation.cityAr} (موقعي)</option> : null}
                {PRAYER_LOCATIONS.map((item) => (
                  <option key={item.id} value={item.id}>{item.cityAr} — {item.countryAr}</option>
                ))}
              </select>
            </label>
            <button type="button" className={styles.goldBtn} onClick={useMyLocation} disabled={geoState === "requesting"} data-times-geo>
              {geoState === "requesting" ? "جارٍ تحديد الموقع…" : "استخدام موقعي الحالي"}
            </button>
            {geoState === "denied" ? <p className={styles.warnNote} role="status">رُفض إذن الموقع — اختر مدينتك يدويًا.</p> : null}
            {geoState === "error" ? <p className={styles.warnNote} role="status">تعذّر تحديد الموقع — اختر مدينتك يدويًا.</p> : null}
          </section>

          <section className={styles.settingCard} aria-labelledby="times-method-title">
            <h2 id="times-method-title">طريقة الحساب</h2>
            <div className={styles.choiceRow}>
              {METHOD_CHOICES.map((id) => {
                const method = CALC_METHODS.find((item) => item.id === id);
                const active = calc.method === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`${styles.choiceBtn} ${active ? styles.choiceActive : ""}`}
                    onClick={() => setCalc({ method: id })}
                    aria-pressed={active}
                    data-times-method={id}
                  >
                    {method?.ar.split(" — ")[0] ?? id}
                  </button>
                );
              })}
            </div>
            <p className={styles.note}>طريقة الحساب المختارة تحكم المواقيت المعروضة وتُحفظ على هذا الجهاز.</p>
          </section>

          <section className={styles.settingCard} aria-labelledby="times-school-title">
            <h2 id="times-school-title">المذهب الفقهي</h2>
            <div className={styles.choiceRow}>
              <button
                type="button"
                className={`${styles.choiceBtn} ${calc.school === 0 ? styles.choiceActive : ""}`}
                onClick={() => setCalc({ school: 0 })}
                aria-pressed={calc.school === 0}
                data-times-school="shafii"
              >
                الشافعي
              </button>
              <button
                type="button"
                className={`${styles.choiceBtn} ${calc.school === 1 ? styles.choiceActive : ""}`}
                onClick={() => setCalc({ school: 1 })}
                aria-pressed={calc.school === 1}
                data-times-school="hanafi"
              >
                الحنفي
              </button>
            </div>
            <p className={styles.note}>يؤثر المذهب في وقت العصر (الظهر والعصر).</p>
          </section>
        </aside>
      </div>

      {notice ? <p className={styles.noticeBar} role="status">{notice}</p> : null}

      {/* ---- Row 2: calibration | adhan | approximate location ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.bottomCard} aria-labelledby="times-calib-title">
          <h2 id="times-calib-title">معايرة البوصلة</h2>
          <p className={styles.warnNote}>
            قد تتأثر البوصلة بالأجسام المعدنية؛ يُرجى الابتعاد عن المعادن قبل الاعتماد على القراءة.
          </p>
          <button type="button" className={styles.ghostBtn} onClick={recalibrate} data-times-recalibrate>إعادة المعايرة</button>
        </section>

        <section className={styles.bottomCard} aria-labelledby="times-adhan-title">
          <h2 id="times-adhan-title">تنبيه الأذان</h2>
          <div className={styles.adhanRow}>
            <button
              type="button"
              role="switch"
              aria-checked={notifyEnabled}
              className={`${styles.switch} ${notifyEnabled ? styles.switchOn : ""}`}
              onClick={toggleAdhan}
              data-times-adhan
            >
              <span className={styles.switchTrack} aria-hidden="true"><i /></span>
              <span>{notifyEnabled ? "تنبيه الأذان مفعّل" : "تنبيه الأذان متوقف"}</span>
            </button>
          </div>
          <p className={styles.note}>
            {notifyEnabled
              ? "تم منح الإذن — تُحفظ المواقيت محليًا وينبّهك المتصفح عند توفر الإشعارات."
              : "عند التفعيل نطلب إذن الإشعارات من المتصفح أولًا."}
          </p>
        </section>

        <section className={styles.bottomCard} aria-labelledby="times-place-title">
          <h2 id="times-place-title">موقعك التقريبي</h2>
          <p className={styles.placeLine}>{location.cityAr}، {location.countryAr}</p>
          <p className={styles.coords}>خط العرض {location.lat.toFixed(4)} · خط الطول {location.lng.toFixed(4)}</p>
          <p className={styles.note}>
            {customLocation ? "الموقع من جهازك بعد إذنك." : "موقع مختار من الكتالوج؛ استخدم «موقعي الحالي» لتحديد موقعك."}
          </p>
        </section>
      </div>

      <footer className={styles.footnote}>
        <p>تُحفظ آخر المواقيت محليًا (١٢ ساعة) للعمل دون اتصال عند توفر نسخة محفوظة</p>
        <Link href="/mihrab">العودة إلى المحراب</Link>
      </footer>
    </main>
  );
}