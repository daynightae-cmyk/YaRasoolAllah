import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  CheckCircle2,
  Compass,
  Crosshair,
  LocateFixed,
  MapPin,
  Navigation,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  currentLocation,
  useInstitution,
} from "@/visual-golden/lib/institution/store";
import {
  PRAYER_LOCATIONS,
  citiesForCountry,
  countriesFromCatalog,
  findLocation,
  gpsLocation,
} from "@/visual-golden/services/prayer/locations";
import {
  compassCardinal,
  distanceToKaabaKm,
  qiblaBearing,
} from "@/visual-golden/services/prayer/qibla";
import {
  headingAlignment,
  normalizeDegrees,
  signedHeadingDelta,
} from "@/visual-golden/services/worship-tools";
import styles from "./QiblaCompassPage.module.css";

const QUICK_CITY_IDS = ["sa-mak", "sa-med", "eg-cai", "tr-ist"] as const;

function useDeviceHeading(live: boolean) {
  const [heading, setHeading] = useState<number | null>(null);
  const [mode, setMode] = useState<"absolute" | "relative" | null>(null);

  useEffect(() => {
    if (!live) {
      setHeading(null);
      setMode(null);
      return;
    }

    const onOrientation = (event: DeviceOrientationEvent) => {
      const webkit = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkit === "number" && Number.isFinite(webkit)) {
        setHeading(normalizeDegrees(webkit));
        setMode("absolute");
        return;
      }
      if (typeof event.alpha === "number" && Number.isFinite(event.alpha)) {
        const absolute = (event as DeviceOrientationEvent & { absolute?: boolean }).absolute === true;
        setHeading(normalizeDegrees(absolute ? 360 - event.alpha : event.alpha));
        setMode(absolute ? "absolute" : "relative");
      }
    };
    const onAbsolute = (event: Event) => onOrientation(event as DeviceOrientationEvent);

    window.addEventListener("deviceorientationabsolute", onAbsolute);
    window.addEventListener("deviceorientation", onOrientation);
    return () => {
      window.removeEventListener("deviceorientationabsolute", onAbsolute);
      window.removeEventListener("deviceorientation", onOrientation);
    };
  }, [live]);

  return { heading, mode };
}

export function QiblaCompassPage() {
  const locationId = useInstitution((state) => state.locationId);
  const customLocation = useInstitution((state) => state.customLocation);
  const setLocation = useInstitution((state) => state.setLocation);
  const location = customLocation ?? findLocation(locationId) ?? currentLocation();

  const bearing = useMemo(
    () => qiblaBearing(location.lat, location.lng),
    [location.lat, location.lng],
  );
  const km = useMemo(
    () => distanceToKaabaKm(location.lat, location.lng),
    [location.lat, location.lng],
  );
  const cardinal = compassCardinal(bearing, "ar");
  const countries = useMemo(() => countriesFromCatalog(), []);

  const [live, setLive] = useState(false);
  const [denied, setDenied] = useState(false);
  const [sensorAvailable, setSensorAvailable] = useState(false);
  const [geoState, setGeoState] = useState<"idle" | "locating" | "denied" | "error">("idle");
  const { heading, mode } = useDeviceHeading(live);

  useEffect(() => {
    setSensorAvailable(typeof window !== "undefined" && "DeviceOrientationEvent" in window);
  }, []);

  const needleAngle = bearing;
  const delta = live && heading !== null ? signedHeadingDelta(bearing, heading) : null;
  const alignment = live && heading !== null ? headingAlignment(bearing, heading) : null;
  const isCustomLocation = !PRAYER_LOCATIONS.some((entry) => entry.id === location.id);

  async function enableLive() {
    const DOE = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<string>;
    };
    try {
      if (typeof DOE.requestPermission === "function") {
        const result = await DOE.requestPermission();
        if (result !== "granted") {
          setDenied(true);
          return;
        }
      }
      setDenied(false);
      setLive(true);
    } catch {
      setDenied(true);
    }
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setGeoState("error");
      return;
    }
    setGeoState("locating");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation(gpsLocation(position.coords.latitude, position.coords.longitude));
        setGeoState("idle");
      },
      (error) => {
        setGeoState(error.code === error.PERMISSION_DENIED ? "denied" : "error");
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  }

  const alignmentLabel =
    alignment === "aligned"
      ? "أنت تواجه القبلة"
      : alignment === "turn-right"
        ? "لفّ الجهاز يمينًا"
        : alignment === "turn-left"
          ? "لفّ الجهاز يسارًا"
          : "شغّل البوصلة الحية";

  return (
    <div className={styles.page} data-visual="qibla-compass">
      <div className={styles.stars} aria-hidden />
      <div className={styles.aurora} aria-hidden />

      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>
            <Sparkles size={15} aria-hidden /> مرصد القبلة
          </p>
          <h1>أينما كنت، إلى البيت الحرام</h1>
          <p className={styles.lead}>
            زاوية القبلة محسوبة هندسيًا من إحداثيات موقعك على الكرة الأرضية. شغّل بوصلة
            الجهاز لمحاذاة الاتجاه، أو استخدم الزاوية الظاهرة مع شمال موثوق في مكانك.
          </p>
          <ul className={styles.heroChips} aria-label="ملخص القبلة">
            <li><Compass size={14} aria-hidden /> {bearing.toFixed(1)}° من الشمال</li>
            <li><Navigation size={14} aria-hidden /> {cardinal}</li>
            <li><MapPin size={14} aria-hidden /> {location.cityAr}</li>
          </ul>
          <div className={styles.heroActions}>
            <button type="button" className={styles.primaryAction} onClick={locateMe}>
              <LocateFixed size={16} aria-hidden />
              {geoState === "locating" ? "جارٍ تحديد موقعك…" : "استخدم موقعي الحالي"}
            </button>
            <Link href="/daily#daily-prayer" className={styles.ghostAction}>
              <Compass size={16} aria-hidden /> مواقيت الصلاة
            </Link>
          </div>
          {geoState === "denied" ? (
            <p className={styles.status} role="status">
              رُفض إذن الموقع؛ اختر مدينة من القائمة بدلًا من ذلك.
            </p>
          ) : geoState === "error" ? (
            <p className={styles.status} role="status">
              تعذّر تحديد الموقع على هذا الجهاز؛ اختر مدينة من القائمة.
            </p>
          ) : null}
        </div>

        <div className={styles.compassCard}>
          <div className={styles.compassWrap}>
            <svg
              className={styles.compassSvg}
              viewBox="0 0 360 360"
              role="img"
              aria-label={`بوصلة القبلة: ${bearing.toFixed(1)} درجة من الشمال، ${cardinal}`}
            >
              <defs>
                <radialGradient id="qiblaDial" cx="50%" cy="46%" r="62%">
                  <stop offset="0%" stopColor="#0d3a2e" />
                  <stop offset="62%" stopColor="#06231c" />
                  <stop offset="100%" stopColor="#03110d" />
                </radialGradient>
                <linearGradient id="qiblaNeedle" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f8e39a" />
                  <stop offset="55%" stopColor="#e8c547" />
                  <stop offset="100%" stopColor="#9b7613" />
                </linearGradient>
                <filter id="qiblaGlow" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <circle cx="180" cy="180" r="168" fill="rgba(232,197,71,0.05)" stroke="rgba(232,197,71,0.34)" strokeWidth="1.5" />
              <circle cx="180" cy="180" r="154" fill="url(#qiblaDial)" stroke="rgba(232,197,71,0.5)" strokeWidth="2" />
              <circle cx="180" cy="180" r="138" fill="none" stroke="rgba(232,197,71,0.16)" strokeWidth="1" />
              <circle cx="180" cy="180" r="108" fill="none" stroke="rgba(110,231,183,0.14)" strokeWidth="1" />
              <circle
                cx="180"
                cy="180"
                r="120"
                fill="none"
                stroke="rgba(232,197,71,0.22)"
                strokeWidth="1"
                strokeDasharray="2 10"
                className={styles.orbit}
              />

              {Array.from({ length: 72 }, (_, index) => {
                const major = index % 6 === 0;
                return (
                  <line
                    key={index}
                    x1="180"
                    y1={major ? 28 : 32}
                    x2="180"
                    y2={major ? 42 : 38}
                    transform={`rotate(${index * 5} 180 180)`}
                    stroke={major ? "rgba(232,197,71,0.72)" : "rgba(232,197,71,0.3)"}
                    strokeWidth={major ? 2 : 1}
                  />
                );
              })}

              <text x="180" y="20" textAnchor="middle" fill="#f6da74" fontSize="11" fontFamily="Cairo, sans-serif">شمال</text>
              <text x="344" y="184" textAnchor="end" fill="rgba(232,197,71,0.78)" fontSize="11" fontFamily="Cairo, sans-serif">شرق</text>
              <text x="180" y="350" textAnchor="middle" fill="rgba(232,197,71,0.78)" fontSize="11" fontFamily="Cairo, sans-serif">جنوب</text>
              <text x="16" y="184" textAnchor="start" fill="rgba(232,197,71,0.78)" fontSize="11" fontFamily="Cairo, sans-serif">غرب</text>

              {live && heading !== null ? (
                <g transform={`rotate(${heading} 180 180)`}>
                  <polygon points="180,8 189,24 171,24" fill="#6ee7b7" filter="url(#qiblaGlow)" />
                </g>
              ) : null}

              <g transform={`rotate(${needleAngle} 180 180)`}>
                <polygon points="180,54 192,180 180,168 168,180" fill="url(#qiblaNeedle)" filter="url(#qiblaGlow)" />
                <polygon points="180,306 188,180 180,192 172,180" fill="rgba(232,197,71,0.22)" />
                <g transform="translate(180 44)">
                  <rect x="-10" y="-10" width="20" height="20" rx="3" fill="#0b2a22" stroke="#f6da74" strokeWidth="1.5" />
                  <path d="M -10 -2 L 10 -2" stroke="rgba(246,218,116,0.7)" strokeWidth="1" />
                  <path d="M -2 -10 L -2 10" stroke="rgba(246,218,116,0.7)" strokeWidth="1" />
                </g>
              </g>

              <circle cx="180" cy="180" r="18" fill="#07231b" stroke="rgba(232,197,71,0.65)" strokeWidth="2" />
              <circle cx="180" cy="180" r="6" fill="#f6da74" />
              <text x="180" y="224" textAnchor="middle" fill="rgba(246,218,116,0.82)" fontSize="10" fontFamily="Cairo, sans-serif">القبلة</text>
            </svg>

            <div className={styles.compassReadout} aria-live="polite">
              <strong>{bearing.toFixed(1)}°</strong>
              <span>{cardinal}</span>
            </div>
          </div>

          <div className={styles.compassActions}>
            {sensorAvailable ? (
              live ? (
                <button type="button" className={styles.liveOn} onClick={() => setLive(false)}>
                  <Crosshair size={15} aria-hidden /> إيقاف البوصلة الحية
                </button>
              ) : (
                <button type="button" className={styles.liveOff} onClick={enableLive}>
                  <Compass size={15} aria-hidden /> تشغيل البوصلة الحية
                </button>
              )
            ) : (
              <span className={styles.sensorNote}>مستشعر الاتجاه غير متاح على هذا الجهاز.</span>
            )}
            {denied ? <span className={styles.status}>رُفض إذن البوصلة.</span> : null}
          </div>
        </div>
      </header>

      <div className={styles.layout}>
        <section className={styles.panel} aria-labelledby="qibla-location-title">
          <header className={styles.panelHead}>
            <MapPin size={17} aria-hidden />
            <h2 id="qibla-location-title">موقع الحساب</h2>
          </header>
          <label className={styles.selectLabel} htmlFor="qibla-city">المدينة</label>
          <select
            id="qibla-city"
            className={styles.select}
            value={isCustomLocation ? "__gps" : location.id}
            onChange={(event) => {
              const next = findLocation(event.target.value);
              if (next) setLocation(next);
            }}
          >
            {isCustomLocation ? (
              <option value="__gps">{location.cityAr} — إحداثيات الجهاز</option>
            ) : null}
            {countries.map((country) => (
              <optgroup key={country.code} label={country.ar}>
                {citiesForCountry(country.code).map((city) => (
                  <option key={city.id} value={city.id}>{city.cityAr}</option>
                ))}
              </optgroup>
            ))}
          </select>

          <div className={styles.quickCities} aria-label="مدن سريعة">
            {QUICK_CITY_IDS.map((id) => {
              const city = findLocation(id);
              if (!city) return null;
              return (
                <button
                  key={id}
                  type="button"
                  className={city.id === location.id ? styles.quickCityOn : styles.quickCity}
                  onClick={() => setLocation(city)}
                >
                  {city.cityAr}
                </button>
              );
            })}
          </div>

          <dl className={styles.facts}>
            <div><dt>الإحداثيات</dt><dd>{location.lat.toFixed(4)}، {location.lng.toFixed(4)}</dd></div>
            <div><dt>المسافة إلى الكعبة</dt><dd>{km.toFixed(0)} كم</dd></div>
            <div><dt>المنطقة الزمنية</dt><dd>{location.timezoneHint ?? "—"}</dd></div>
            <div><dt>الكعبة</dt><dd>21.4225، 39.8262</dd></div>
          </dl>
        </section>

        <section className={styles.panel} aria-labelledby="qibla-live-title">
          <header className={styles.panelHead}>
            <Navigation size={17} aria-hidden />
            <h2 id="qibla-live-title">محاذاة الجهاز</h2>
          </header>
          <div
            className={styles.alignment}
            data-state={alignment ?? "idle"}
            aria-live="polite"
          >
            {alignment === "aligned" ? (
              <CheckCircle2 size={30} aria-hidden />
            ) : alignment === "turn-right" ? (
              <RotateCw size={30} aria-hidden />
            ) : alignment === "turn-left" ? (
              <RotateCcw size={30} aria-hidden />
            ) : (
              <Compass size={30} aria-hidden />
            )}
            <strong>{alignmentLabel}</strong>
            <span>
              {delta !== null
                ? `فرق ${Math.abs(delta).toFixed(0)}° عن اتجاه القبلة`
                : "لم تصل إشارة من مستشعر الاتجاه بعد."}
            </span>
          </div>

          <div className={styles.headingRow}>
            <div>
              <span>اتجاه الجهاز</span>
              <strong>{heading !== null ? `${heading.toFixed(0)}°` : "—"}</strong>
            </div>
            <div>
              <span>اتجاه القبلة</span>
              <strong>{bearing.toFixed(0)}°</strong>
            </div>
            <div>
              <span>نوع الإشارة</span>
              <strong>{mode === "absolute" ? "مطلقة" : mode === "relative" ? "نسبية" : "—"}</strong>
            </div>
          </div>

          {mode === "relative" ? (
            <p className={styles.note}>
              الإشارة من مستشعر نسبي؛ حرّك الجهاز على شكل رقم 8 للمعايرة، أو استخدم الزاوية
              الظاهرة مع شمال موثوق.
            </p>
          ) : null}
          {live && heading === null ? (
            <p className={styles.note} role="status">
              البوصلة مفعّلة، لكن لم تصل قراءة بعد. جرّب تحريك الجهاز بلطف.
            </p>
          ) : null}
        </section>

        <section className={styles.panel} aria-labelledby="qibla-method-title">
          <header className={styles.panelHead}>
            <ShieldCheck size={17} aria-hidden />
            <h2 id="qibla-method-title">كيف تُحسب الزاوية؟</h2>
          </header>
          <p className={styles.note}>
            تُحسب الزاوية كاتجاه الدائرة العظمى الابتدائي من إحداثيات موقعك إلى إحداثيات
            الكعبة (21.422487، 39.826206)، ثم تُعرض بالدرجات من الشمال الحقيقي.
          </p>
          <p className={styles.note}>
            البوصلة المغناطيسية قد تنحرف عن الشمال الحقيقي، ولا يعوّض هذا الحساب الانحراف
            المغناطيسي. عند الاعتماد على بوصلة الجهاز، تحقّق من الشمال المحلي أو استخدم
            زاوية القبلة مع علامة شمال موثوقة.
          </p>
          <div className={styles.methodStats}>
            <div><span>الزاوية</span><strong>{bearing.toFixed(2)}°</strong></div>
            <div><span>المسافة</span><strong>{km.toFixed(0)} كم</strong></div>
            <div><span>المصدر</span><strong>حساب هندسي محلي</strong></div>
          </div>
        </section>
      </div>

      <section className={styles.tools} aria-labelledby="qibla-tools-title">
        <header>
          <Sparkles size={17} aria-hidden />
          <h2 id="qibla-tools-title">أدوات مرتبطة</h2>
        </header>
        <div className={styles.toolGrid}>
          <Link href="/prayer-guide" className={styles.toolLink}>
            <Compass size={18} aria-hidden />
            <span>محراب الصلاة</span>
            <small>محاور الصلاة الأربعة</small>
          </Link>
          <Link href="/daily#daily-prayer" className={styles.toolLink}>
            <Navigation size={18} aria-hidden />
            <span>مواقيت الصلاة</span>
            <small>مرصد العبادة اليومي</small>
          </Link>
          <Link href="/digital-tasbih" className={styles.toolLink}>
            <Sparkles size={18} aria-hidden />
            <span>مسبحة النور</span>
            <small>عدّاد ذكر خاص</small>
          </Link>
        </div>
      </section>
    </div>
  );
}
