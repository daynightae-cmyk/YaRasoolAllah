/**
 * B13 «رفيق الصيام والتقويم الهجري» — /mihrab/service/calendar
 *
 * Owner reference «لوحة رفيق الصيام والتقويم الهجري.png»:
 *  - hero: crescent, mosque and lanterns over «رفيق الصيام والتقويم الهجري»
 *    + «صيامٌ يروي .. وحياة أطيب»;
 *  - «التاريخ الهجري» card + «التقويم الهجري» month grid (السبت…الجمعة,
 *    today highlighted) with prev/next month navigation — Umm al-Qura
 *    through the runtime Intl calendar;
 *  - the moon-sighting disclosure + «اعتماد جهة بلدي» (local authority saved
 *    on this device);
 *  - «صيام السنن» tiles (ست شوال، عاشوراء، عرفة، الأيام البيض، الاثنين
 *    والخميس) — today's applicable fasts are highlighted honestly;
 *  - «العد التنازلي لرمضان» (real days until 1 Ramadan);
 *  - «وضع رمضان للأسرة» checklist + progress, and «معلومات سريعة».
 *
 * Honesty: dates come from the runtime Umm al-Qura calendar and the page
 * discloses that month starts can differ by local sighting/authority; the
 * personal fasting log and family checklist are stored locally only.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  HIJRI_WEEKDAYS,
  SUNAN_FASTING,
  daysUntilRamadan,
  hijriMonthName,
  hijriMonthView,
  hijriParts,
  sunanForHijri,
  type HijriMonthView,
} from "@shared/hijri";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-calendar.module.css";

interface FastingStore {
  authority: string;
  fastLog: string[];
  family: { quran: boolean; adhkar: boolean; sadaqah: boolean };
}

const KEY = "yra-mihrab-fasting-v1";
const AUTHORITIES = ["مصر", "السعودية", "الإمارات", "المغرب", "حسب الجهة المحلية"] as const;

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function defaultStore(): FastingStore {
  return { authority: AUTHORITIES[0], fastLog: [], family: { quran: false, adhkar: false, sadaqah: false } };
}

function loadStore(): FastingStore {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FastingStore>;
      return {
        authority: typeof parsed.authority === "string" ? parsed.authority : AUTHORITIES[0],
        fastLog: Array.isArray(parsed.fastLog) ? parsed.fastLog.filter((v): v is string => typeof v === "string") : [],
        family: {
          quran: Boolean(parsed.family?.quran),
          adhkar: Boolean(parsed.family?.adhkar),
          sadaqah: Boolean(parsed.family?.sadaqah),
        },
      };
    }
  } catch {
    /* storage unavailable */
  }
  return defaultStore();
}

function saveStore(store: FastingStore): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable */
  }
}

export default function MihrabCalendarPage() {
  const [today] = useState(() => new Date());
  const [viewMonth, setViewMonth] = useState<Date>(() => new Date());
  const [store, setStore] = useState<FastingStore>(() => loadStore());
  const [notice, setNotice] = useState("");

  const view: HijriMonthView = useMemo(() => hijriMonthView(viewMonth), [viewMonth]);
  const todayHijri = useMemo(() => hijriParts(today), [today]);
  const todaySunan = useMemo(() => sunanForHijri(todayHijri, today), [todayHijri, today]);
  const ramadanIn = useMemo(() => daysUntilRamadan(today), [today]);
  const todayKey = dateKey(today);
  const fastedToday = store.fastLog.includes(todayKey);

  const patch = useCallback((partial: Partial<FastingStore>) => {
    setStore((previous) => {
      const next = { ...previous, ...partial, family: partial.family ?? previous.family };
      saveStore(next);
      return next;
    });
  }, []);

  const moveMonth = useCallback((direction: -1 | 1) => {
    setViewMonth((previous) => {
      const next = new Date(previous);
      next.setDate(previous.getDate() + direction * 30);
      return next;
    });
  }, []);

  const toggleFastToday = useCallback(() => {
    setStore((previous) => {
      const has = previous.fastLog.includes(todayKey);
      const fastLog = has ? previous.fastLog.filter((item) => item !== todayKey) : [...previous.fastLog, todayKey];
      const next = { ...previous, fastLog };
      saveStore(next);
      return next;
    });
    setNotice(fastedToday ? "أُزيل تسجيل صيام اليوم." : "سُجّل صيام اليوم على هذا الجهاز.");
  }, [fastedToday, todayKey]);

  const toggleFamily = useCallback((key: keyof FastingStore["family"]) => {
    setStore((previous) => {
      const next = { ...previous, family: { ...previous.family, [key]: !previous.family[key] } };
      saveStore(next);
      return next;
    });
  }, []);

  const familyDone = [store.family.quran, store.family.adhkar, store.family.sadaqah].filter(Boolean).length;
  const familyPercent = Math.round((familyDone / 3) * 100);

  const firstWeekday = view.days[0]?.weekday ?? 0;

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-calendar" dir="rtl" lang="ar">
      {/* ---- Hero ---- */}
      <header className={styles.hero}>
        <svg className={styles.heroArt} viewBox="0 0 1200 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b13Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#031a18" />
              <stop offset="1" stopColor="#0a3a2b" />
            </linearGradient>
            <linearGradient id="b13Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe1a6" />
              <stop offset="1" stopColor="#e0902a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="220" fill="url(#b13Sky)" />
          {Array.from({ length: 40 }, (_, i) => (
            <circle key={i} cx={(i * 173) % 1190 + 5} cy={(i * 61) % 130 + 5} r={i % 5 === 0 ? 1.7 : 1} fill="#fff3d6" opacity={i % 3 === 0 ? 0.7 : 0.35} />
          ))}
          <path d="M220 40a70 70 0 1 0 48 120a56 56 0 1 1 -48 -120z" fill="url(#b13Gold)" opacity="0.95" />
          <g fill="#0d3b2c">
            <rect x="600" y="170" width="520" height="50" />
            {[660, 760, 860, 960, 1050].map((x, i) => (
              <g key={x}>
                <rect x={x - 22} y={132 - (i % 2) * 16} width="44" height="40" />
                <path d={`M${x - 28} ${132 - (i % 2) * 16}q28 -40 56 0z`} fill="url(#b13Gold)" opacity="0.55" />
              </g>
            ))}
            <rect x="1060" y="70" width="10" height="104" />
            <path d="M1056 72l9 -18 9 18z" fill="url(#b13Gold)" opacity="0.8" />
          </g>
          {[420, 540].map((x) => (
            <g key={x}>
              <line x1={x} y1="0" x2={x} y2="38" stroke="#f6e3ae" strokeWidth="1.4" opacity="0.7" />
              <rect x={x - 10} y="38" width="20" height="30" rx="5" fill="#ffd685" opacity="0.85" />
            </g>
          ))}
        </svg>
        <MihrabPlate name="cards/card-crescent" position="50% 22%" />
        <div className={styles.heroText}>
          <h1>رفيق الصيام والتقويم الهجري</h1>
          <p>صيامٌ يروي .. وحياة أطيب</p>
        </div>
      </header>

      {/* ---- Row 1: today card | calendar | authority ---- */}
      <div className={styles.topRow}>
        <section className={styles.todayCard} aria-labelledby="cal-today-title">
          <h2 id="cal-today-title">التاريخ الهجري</h2>
          <p className={styles.todayYear} data-cal-today-year>{todayHijri.year} هـ</p>
          <p className={styles.todayMonth} data-cal-today-month>{hijriMonthName(todayHijri.month)}</p>
          <p className={styles.todayDay}>{todayHijri.day} — {dateKey(today)}</p>
          <button
            type="button"
            className={fastedToday ? styles.fastBtnOn : styles.fastBtn}
            onClick={toggleFastToday}
            aria-pressed={fastedToday}
            data-cal-fast-today
          >
            {fastedToday ? "✓ صيام اليوم مسجّل" : "تسجيل صيام اليوم"}
          </button>
          <p className={styles.note}>سجل صيامك: {store.fastLog.length} يومًا محفوظة على الجهاز.</p>
        </section>

        <section className={styles.calendarCard} aria-labelledby="cal-grid-title">
          <header className={styles.calHead}>
            <button type="button" className={styles.arrowBtn} onClick={() => moveMonth(-1)} aria-label="الشهر السابق" data-cal-prev>›</button>
            <h2 id="cal-grid-title" className={styles.calTitle}>
              {view.monthName} <span>{view.year} هـ</span>
            </h2>
            <button type="button" className={styles.arrowBtn} onClick={() => moveMonth(1)} aria-label="الشهر التالي" data-cal-next>‹</button>
          </header>
          <ul className={styles.weekdayRow} aria-hidden="true">
            {HIJRI_WEEKDAYS.map((day) => (
              <li key={day}>{day}</li>
            ))}
          </ul>
          <ol className={styles.dayGrid} aria-label={`أيام شهر ${view.monthName} ${view.year} هـ`}>
            {Array.from({ length: firstWeekday }, (_, i) => (
              <li key={`pad-${i}`} className={styles.dayPad} aria-hidden="true" />
            ))}
            {view.days.map((cell) => {
              const weekday = HIJRI_WEEKDAYS[cell.weekday];
              return (
                <li key={cell.day}>
                  <span
                    className={`${styles.dayCell} ${cell.isToday ? styles.dayToday : ""} ${cell.isRamadan ? styles.dayRamadan : ""}`}
                    data-cal-day={cell.day}
                    data-today={cell.isToday ? "true" : "false"}
                    aria-current={cell.isToday ? "date" : undefined}
                    aria-label={`${weekday} ${cell.day} ${view.monthName} ${view.year} هـ`}
                  >
                    {cell.day}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        <section className={styles.authorityCard} aria-labelledby="cal-authority-title">
          <h2 id="cal-authority-title">بداية الشهور</h2>
          <p className={styles.note}>
            بداية الشهور الهجرية قد تختلف حسب رؤية الهلال أو الجهة المحلية؛ التقويم هنا على حساب أم القرى.
          </p>
          <label className={styles.field}>
            اعتماد جهة بلدي
            <select
              value={store.authority}
              onChange={(event) => patch({ authority: event.target.value })}
              data-cal-authority
            >
              {AUTHORITIES.map((authority) => (
                <option key={authority} value={authority}>{authority}</option>
              ))}
            </select>
          </label>
          <p className={styles.note}>الجهة المختارة: <strong>{store.authority}</strong></p>
        </section>
      </div>

      {/* ---- Row 2: sunan fasting | ramadan countdown ---- */}
      <div className={styles.midRow}>
        <section className={styles.sunanPanel} aria-labelledby="cal-sunan-title">
          <h2 id="cal-sunan-title" className={styles.panelTitle}>صيام السنن</h2>
          <ul className={styles.sunanGrid}>
            {SUNAN_FASTING.map((item) => {
              const appliesToday = todaySunan.includes(item.id);
              return (
                <li key={item.id}>
                  <div className={appliesToday ? styles.sunanCardToday : styles.sunanCard} data-sunan={item.id} data-today={appliesToday ? "true" : "false"}>
                    <span className={styles.sunanGlyph} aria-hidden="true"><SunanGlyph id={item.id} /></span>
                    <strong>{item.name}</strong>
                    <small>{item.note}</small>
                    {appliesToday ? <span className={styles.todayBadge}>اليوم</span> : null}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className={styles.note}>
            الأيام الملوّنة توافق تاريخ اليوم الهجري ({todayHijri.day} {hijriMonthName(todayHijri.month)}).
          </p>
        </section>

        <section className={styles.countdownPanel} aria-labelledby="cal-countdown-title">
          <h2 id="cal-countdown-title" className={styles.panelTitle}>العد التنازلي لرمضان</h2>
          <div className={styles.countdownBody}>
            <div className={styles.countdownNum} data-cal-countdown>
              <strong>{ramadanIn >= 0 ? ramadanIn : "—"}</strong>
              <span>يوم</span>
            </div>
            <p className={styles.note}>
              {ramadanIn === 0 ? "بلغنا الله رمضان وأعاننا على صيامه." : `بقي ${ramadanIn} يومًا على أول رمضان (تقدير هجري).`}
            </p>
          </div>
        </section>
      </div>

      {notice ? <p className={styles.noticeBar} role="status">{notice}</p> : null}

      {/* ---- Row 3: family ramadan mode | quick info ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.familyPanel} aria-labelledby="cal-family-title">
          <h2 id="cal-family-title" className={styles.panelTitle}>وضع رمضان للأسرة</h2>
          <p className={styles.note}>معًا .. نعيش روح رمضان</p>
          <div className={styles.bar} role="img" aria-label={`تقدم خطة الأسرة ${familyPercent}٪`}>
            <span style={{ inlineSize: `${familyPercent}%` }} />
          </div>
          <ul className={styles.familyList}>
            <li>
              <label className={styles.checkLabel}>
                <input type="checkbox" checked={store.family.quran} onChange={() => toggleFamily("quran")} />
                إتمام جزء من القرآن
              </label>
            </li>
            <li>
              <label className={styles.checkLabel}>
                <input type="checkbox" checked={store.family.adhkar} onChange={() => toggleFamily("adhkar")} />
                الأذكار اليومية
              </label>
            </li>
            <li>
              <label className={styles.checkLabel}>
                <input type="checkbox" checked={store.family.sadaqah} onChange={() => toggleFamily("sadaqah")} />
                الصدقات والخير
              </label>
            </li>
          </ul>
          <Link href="/mihrab/hifz/khatma" className={styles.ghostBtn}>عرض المزيد</Link>
        </section>

        <section className={styles.quickPanel} aria-labelledby="cal-quick-title">
          <h2 id="cal-quick-title" className={styles.panelTitle}>معلومات سريعة</h2>
          <ul className={styles.quickGrid}>
            <li>
              <Link href="/mihrab/hifz/khatma" className={styles.quickItem}>
                <span className={styles.quickGlyph} aria-hidden="true"><QuickGlyph kind="quran" /></span>
                إكمال القرآن
              </Link>
            </li>
            <li>
              <Link href="/mihrab/fortress/shield" className={styles.quickItem}>
                <span className={styles.quickGlyph} aria-hidden="true"><QuickGlyph kind="adhkar" /></span>
                الأذكار
              </Link>
            </li>
            <li>
              <span className={styles.quickItem}>
                <span className={styles.quickGlyph} aria-hidden="true"><QuickGlyph kind="good" /></span>
                الأعمال الصالحة
                <small>{familyDone} من 3</small>
              </span>
            </li>
            <li>
              <span className={styles.quickItem}>
                <span className={styles.quickGlyph} aria-hidden="true"><QuickGlyph kind="fast" /></span>
                أيام الصيام
                <small>{store.fastLog.length} يومًا</small>
              </span>
            </li>
          </ul>
        </section>
      </div>

      <footer className={styles.footnote}>
        <p>صيامٌ يروي .. وحياة أطيب</p>
        <Link href="/mihrab">العودة إلى المحراب</Link>
      </footer>
    </main>
  );
}

function SunanGlyph({ id }: { id: string }) {
  if (id === "arafah") {
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M2 20l7-12 4 6 3-4 6 10z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === "bayd") {
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
        <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 1 0 10.5 10.5z" />
      </svg>
    );
  }
  if (id === "mon-thu") {
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 11h18M9 15l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z" strokeLinejoin="round" />
    </svg>
  );
}

function QuickGlyph({ kind }: { kind: string }) {
  if (kind === "quran") {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" strokeLinejoin="round" />
        <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "adhkar") {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="4" />
      </svg>
    );
  }
  if (kind === "good") {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10Z" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18" strokeLinecap="round" />
    </svg>
  );
}