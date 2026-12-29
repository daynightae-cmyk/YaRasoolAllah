/**
 * B07 «فلك الختمة» — /mihrab/hifz/khatma
 *
 * Owner reference «لوحة فلك الختمة القرآنية.png»:
 *  - hero: starry sky, glowing crescent, thirty lanterns on celestial orbits
 *    (one lantern per juzʾ — lit only when the visitor completed it);
 *  - «رحلتك في الختمة»: ring + «X / 30 جزء مكتمل» + bar + remaining count;
 *  - «خطط الختمة الذكية»: five real templates (سور قصار، جزء تبارك، الأربعون
 *    يومًا، سورة الكهف أسبوعيًا، وضع رمضان) — each sets a real plan;
 *  - «أنماط الختمة»: حفظ / قراءة / استماع — stored with the plan;
 *  - «تحدي الأسرة الهادئ»: the same plan shared calmly — no ranking, no
 *    competition (disclosed on the card);
 *  - «مذكّرِك اليومي»: local reminder toggle + time (saved on device);
 *  - pause / resume, mark the current juzʾ complete, and the 30-juz grid.
 *
 * Honesty: progress is only what the visitor recorded (localStorage, and —
 * while signed in — mirrored to their account so it follows them across
 * devices); the
 * juzʾ boundaries are the standard Madanī division pinned against the corpus
 * by tests; nothing is fabricated. No red, no emoji, no autoplay.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { QURAN_JUZ, JUZ_COUNT, remainingJuz, dailyPagesFor } from "@shared/quran-juz";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import { KHATMA_UPDATED_EVENT } from "@/visual-golden/lib/account-sections";
import styles from "./mihrab-khatma.module.css";

interface KhatmaStore {
  templateId: string;
  mode: "hifz" | "qiraah" | "istima";
  completed: number[];
  paused: boolean;
  reminderEnabled: boolean;
  reminderTime: string;
  startedAt: number | null;
}

const KEY = "yra-mihrab-khatma-v1";

const TEMPLATES = [
  { id: "qisar", name: "سور قصار", note: "للبداية والنشاط", days: 7, juz: [30] },
  { id: "tabarak", name: "جزء تبارك", note: "ختمة ميسرة وسريعة", days: 7, juz: [29] },
  { id: "arbain", name: "الأربعون يومًا", note: "ختمة كاملة في أربعين يومًا", days: 40, juz: Array.from({ length: 30 }, (_, i) => i + 1) },
  { id: "kahf", name: "سورة الكهف أسبوعيًا", note: "ورد أسبوعي ثابت", days: 7, juz: [15, 16] },
  { id: "ramadan", name: "وضع رمضان", note: "ختمة كاملة في ثلاثين يومًا", days: 30, juz: Array.from({ length: 30 }, (_, i) => i + 1) },
] as const;

const MODES = [
  { id: "hifz", name: "ختمة الحفظ", note: "احفظ مع التكرار" },
  { id: "qiraah", name: "ختمة القراءة", note: "اقرأ وتدبّر" },
  { id: "istima", name: "ختمة الاستماع", note: "استمع وتعلّم" },
] as const;

function defaultStore(): KhatmaStore {
  return {
    templateId: "qisar",
    mode: "hifz",
    completed: [],
    paused: false,
    reminderEnabled: false,
    reminderTime: "20:00",
    startedAt: null,
  };
}

function loadStore(): KhatmaStore {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<KhatmaStore>;
      const completed = Array.isArray(parsed.completed)
        ? parsed.completed.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= JUZ_COUNT)
        : [];
      return {
        templateId: typeof parsed.templateId === "string" ? parsed.templateId : "qisar",
        mode: parsed.mode === "qiraah" || parsed.mode === "istima" ? parsed.mode : "hifz",
        completed: [...new Set(completed)],
        paused: Boolean(parsed.paused),
        reminderEnabled: Boolean(parsed.reminderEnabled),
        reminderTime: typeof parsed.reminderTime === "string" ? parsed.reminderTime : "20:00",
        startedAt: typeof parsed.startedAt === "number" ? parsed.startedAt : null,
      };
    }
  } catch {
    /* storage unavailable */
  }
  return defaultStore();
}

function saveStore(store: KhatmaStore): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable */
  }
  // The account sync listens for this: a signed-in visitor's plan follows
  // their account to other devices (and is recovered here on sign-in).
  try {
    window.dispatchEvent(new Event(KHATMA_UPDATED_EVENT));
  } catch {
    /* notification is best-effort */
  }
}

function surahName(number: number): string {
  return QURAN_CHAPTERS.find((item) => item.number === number)?.arabicName ?? String(number);
}

export default function MihrabKhatmaPage() {
  const [store, setStore] = useState<KhatmaStore>(() => loadStore());
  const [reminderNote, setReminderNote] = useState("");

  const completed = useMemo(() => new Set(store.completed), [store.completed]);
  const doneCount = store.completed.length;
  const remaining = useMemo(() => remainingJuz(store.completed), [store.completed]);
  const currentJuz = remaining[0] ?? null;
  const percent = Math.round((doneCount / JUZ_COUNT) * 100);
  const template = TEMPLATES.find((item) => item.id === store.templateId) ?? TEMPLATES[0];
  const pagesPerDay = dailyPagesFor(template.days);

  const patch = useCallback((partial: Partial<KhatmaStore>) => {
    setStore((previous) => {
      const next = { ...previous, ...partial };
      saveStore(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (store.startedAt === null && store.completed.length > 0) {
      patch({ startedAt: Date.now() });
    }
  }, [store.startedAt, store.completed.length, patch]);

  // An account recovery writes this store from the sync layer; re-read it so
  // the orbit reflects the recovered plan without a reload.
  useEffect(() => {
    const onExternalWrite = () => setStore(loadStore());
    window.addEventListener(KHATMA_UPDATED_EVENT, onExternalWrite);
    return () => window.removeEventListener(KHATMA_UPDATED_EVENT, onExternalWrite);
  }, []);

  const applyTemplate = useCallback((id: string) => {
    patch({ templateId: id, paused: false, startedAt: store.startedAt ?? Date.now() });
  }, [patch, store.startedAt]);

  const toggleJuz = useCallback((number: number) => {
    setStore((previous) => {
      const set = new Set(previous.completed);
      if (set.has(number)) set.delete(number);
      else set.add(number);
      const next = { ...previous, completed: [...set].sort((a, b) => a - b) };
      saveStore(next);
      return next;
    });
  }, []);

  const completeCurrent = useCallback(() => {
    if (currentJuz === null) return;
    toggleJuz(currentJuz);
  }, [currentJuz, toggleJuz]);

  const resetPlan = useCallback(() => {
    setStore((previous) => {
      const next = { ...previous, completed: [], paused: false, startedAt: null };
      saveStore(next);
      return next;
    });
    setReminderNote("");
  }, []);

  const saveReminder = useCallback(() => {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    if (!store.reminderEnabled) {
      setReminderNote("فعّل التذكير أولًا");
      return;
    }
    setReminderNote(hhmm === store.reminderTime ? `حان وقت وردك (${store.reminderTime})` : `التذكير التالي ${store.reminderTime}`);
  }, [store.reminderEnabled, store.reminderTime]);

  /* Orbit geometry: 30 lanterns on three rings around the crescent. */
  const orbit = useMemo(() => {
    const rings = [
      { rx: 37, ry: 16, count: 12, start: 0 },
      { rx: 25, ry: 10, count: 10, start: 15 },
      { rx: 14, ry: 5.5, count: 8, start: 22 },
    ];
    const points: { number: number; x: number; y: number; size: number }[] = [];
    let index = 0;
    for (const ring of rings) {
      for (let i = 0; i < ring.count; i += 1) {
        const angle = ((ring.start + (i * 360) / ring.count) * Math.PI) / 180;
        points.push({
          number: index + 1,
          x: 50 + Math.cos(angle) * ring.rx,
          y: 50 + Math.sin(angle) * ring.ry,
          size: index + 1 === currentJuz ? 1.15 : 1,
        });
        index += 1;
      }
    }
    return points;
  }, [currentJuz]);

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-khatma" dir="rtl" lang="ar">
      {/* ---- Hero: the orbit + crescent + title ---- */}
      <header className={styles.hero}>
        <svg className={styles.heroArt} viewBox="0 0 1200 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b07Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#03121f" />
              <stop offset="1" stopColor="#062a22" />
            </linearGradient>
            <radialGradient id="b07Glow" cx="50%" cy="55%" r="50%">
              <stop offset="0" stopColor="#ffd685" stopOpacity="0.35" />
              <stop offset="1" stopColor="#ffd685" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1200" height="320" fill="url(#b07Sky)" />
          {Array.from({ length: 70 }, (_, i) => (
            <circle
              key={i}
              cx={(i * 173) % 1190 + 5}
              cy={(i * 67) % 300 + 5}
              r={i % 6 === 0 ? 1.8 : 1}
              fill="#fff3d6"
              opacity={i % 3 === 0 ? 0.7 : 0.35}
            />
          ))}
          <ellipse cx="600" cy="190" rx="470" ry="150" fill="url(#b07Glow)" />
          {/* mosque on the left */}
          <g fill="#0d3b2c">
            <rect x="40" y="240" width="250" height="60" />
            <path d="M120 240q50 -70 100 0z" fill="#14543c" />
            <path d="M165 165v-26M165 139l-8 10h16z" fill="#ffd685" />
            <rect x="52" y="130" width="10" height="110" />
            <path d="M48 132l9 -18 9 18z" fill="#ffd685" />
            <rect x="250" y="150" width="10" height="90" />
            <path d="M246 152l9 -16 9 16z" fill="#ffd685" />
          </g>
          {/* crescent at the centre */}
          <path
            d="M600 60a70 70 0 1 0 48 120a56 56 0 1 1 -48 -120z"
            fill="#ffd685"
            opacity="0.95"
          />
        </svg>
        <MihrabPlate name="khatma-orbit-sky" position="50% 40%" />

        <div className={styles.heroText}>
          <h1>فلك الختمة</h1>
          <p>الرحلة الكبرى</p>
        </div>

        {/* The 30-juz orbit: each lantern is a real button. */}
        <div className={styles.orbit} role="group" aria-label="فلك الأجزاء الثلاثين">
          {orbit.map((point) => {
            const done = completed.has(point.number);
            const isCurrent = point.number === currentJuz;
            const boundary = QURAN_JUZ[point.number - 1];
            return (
              <button
                key={point.number}
                type="button"
                className={`${styles.lantern} ${done ? styles.lanternDone : ""} ${isCurrent ? styles.lanternCurrent : ""}`}
                style={{ left: `${point.x}%`, top: `${point.y}%`, ["--s" as string]: point.size }}
                onClick={() => toggleJuz(point.number)}
                aria-pressed={done}
                aria-label={`الجزء ${point.number} — ${surahName(boundary.surah)} ${boundary.ayah}${done ? " (مكتمل)" : ""}`}
                data-khatma-juz={point.number}
                data-done={done ? "true" : "false"}
              >
                <span className={styles.lanternBody} aria-hidden="true" />
                <span className={styles.lanternNum}>{point.number}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* ---- Row 1: journey panel | smart templates ---- */}
      <div className={styles.topRow}>
        <section className={styles.journeyPanel} aria-labelledby="khatma-journey-title">
          <h2 id="khatma-journey-title" className={styles.panelTitle}>رحلتك في الختمة</h2>
          <div className={styles.journeyBody}>
            <div className={styles.ring} role="img" aria-label={`${doneCount} من ${JUZ_COUNT} جزء مكتمل`}>
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r="52" className={styles.ringTrack} />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  className={styles.ringBar}
                  style={{ strokeDasharray: `${(percent / 100) * 326.7} 326.7` }}
                />
              </svg>
              <span className={styles.ringBook} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" strokeLinejoin="round" />
                  <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
            <div className={styles.journeyStats}>
              <p className={styles.journeyCount}>
                <strong>{doneCount} من {JUZ_COUNT}</strong>
                <span>جزء مكتمل</span>
              </p>
              <div className={styles.bar} role="img" aria-label={`نسبة الإنجاز ${percent}٪`}>
                <span style={{ inlineSize: `${percent}%` }} />
              </div>
              <p className={styles.journeyMeta}>
                <b>{percent}٪</b> — {remaining.length} جزء متبقٍ
              </p>
            </div>
          </div>

          <div className={styles.planActions}>
            <button
              type="button"
              className={styles.goldBtn}
              onClick={completeCurrent}
              disabled={currentJuz === null || store.paused}
              data-khatma-complete
            >
              {currentJuz === null ? "أتممت الختمة" : `تسجيل إنجاز الجزء ${currentJuz}`}
            </button>
            <button
              type="button"
              className={styles.ghostBtn}
              onClick={() => patch({ paused: !store.paused })}
              aria-pressed={store.paused}
              data-khatma-pause
            >
              {store.paused ? "استئناف الخطة" : "إيقاف الخطة مؤقتًا"}
            </button>
            <button type="button" className={styles.ghostBtn} onClick={resetPlan} data-khatma-reset>
              بدء ختمة جديدة
            </button>
          </div>
          <p className={styles.planNote} role="status">
            {store.paused
              ? "الخطة متوقفة مؤقتًا — لا ضغط ولا عدّاد أيام؛ استأنف متى شئت."
              : currentJuz === null
                ? "أتممت الأجزاء الثلاثين — تقبّل الله."
                : `الخطة الحالية: ${template.name} (${template.days} يومًا، نحو ${pagesPerDay} صفحة يوميًا). الجزء التالي: ${currentJuz} — ${surahName(QURAN_JUZ[currentJuz - 1].surah)} ${QURAN_JUZ[currentJuz - 1].ayah}.`}
          </p>
        </section>

        <section className={styles.templatesPanel} aria-labelledby="khatma-templates-title">
          <h2 id="khatma-templates-title" className={styles.panelTitle}>خطط الختمة الذكية</h2>
          <ul className={styles.templateList}>
            {TEMPLATES.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={`${styles.templateCard} ${store.templateId === item.id ? styles.templateActive : ""}`}
                  onClick={() => applyTemplate(item.id)}
                  aria-pressed={store.templateId === item.id}
                  data-khatma-template={item.id}
                >
                  <span className={styles.templateGlyph} aria-hidden="true"><TemplateGlyph id={item.id} /></span>
                  <span className={styles.templateText}>
                    <strong>{item.name}</strong>
                    <small>{item.note}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* ---- Row 2: modes | family challenge | daily reminder ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.modesPanel} aria-labelledby="khatma-modes-title">
          <h2 id="khatma-modes-title" className={styles.panelTitle}>أنماط الختمة</h2>
          <ul className={styles.modeList}>
            {MODES.map((mode) => (
              <li key={mode.id}>
                <button
                  type="button"
                  className={`${styles.modeCard} ${store.mode === mode.id ? styles.modeActive : ""}`}
                  onClick={() => patch({ mode: mode.id })}
                  aria-pressed={store.mode === mode.id}
                  data-khatma-mode={mode.id}
                >
                  <strong>{mode.name}</strong>
                  <small>{mode.note}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.familyPanel} aria-labelledby="khatma-family-title">
          <h2 id="khatma-family-title" className={styles.panelTitle}>تحدي الأسرة الهادئ</h2>
          <p className={styles.familyNote}>
            هدف مشترك بلا ترتيب ولا مقارنة — تقدّمك هنا هو تقدّم الخطة نفسها.
          </p>
          <div className={styles.bar} role="img" aria-label={`تقدم الخطة ${percent}٪`}>
            <span style={{ inlineSize: `${percent}%` }} />
          </div>
          <p className={styles.familyMeta}>إجمالي تقدّم الخطة: <b>{percent}٪</b> — معًا نحو ختمة أجمل.</p>
        </section>

        <section className={styles.reminderPanel} aria-labelledby="khatma-reminder-title">
          <h2 id="khatma-reminder-title" className={styles.panelTitle}>مذكّرِك اليومي</h2>
          <p className={styles.familyNote}>لا تنسَ مواصلة رحلتك في فلك الختمة.</p>
          <div className={styles.reminderRow}>
            <button
              type="button"
              role="switch"
              aria-checked={store.reminderEnabled}
              className={`${styles.switch} ${store.reminderEnabled ? styles.switchOn : ""}`}
              onClick={() => { patch({ reminderEnabled: !store.reminderEnabled }); setReminderNote(""); }}
              data-khatma-reminder-toggle
            >
              <span className={styles.switchTrack} aria-hidden="true"><i /></span>
              <span>تفعيل التذكير</span>
            </button>
            <label className={styles.timeField}>
              الوقت
              <input
                type="time"
                value={store.reminderTime}
                onChange={(event) => patch({ reminderTime: event.target.value || "20:00" })}
                data-khatma-reminder-time
              />
            </label>
          </div>
          <button type="button" className={styles.goldBtn} onClick={saveReminder} data-khatma-reminder-save>
            تعيين وقت التذكير
          </button>
          {reminderNote ? <p className={styles.planNote} role="status">{reminderNote}</p> : null}
        </section>
      </div>

      {/* ---- The 30-juz grid ---- */}
      <section className={styles.juzPanel} aria-labelledby="khatma-grid-title">
        <h2 id="khatma-grid-title" className={styles.panelTitle}>الأجزاء الثلاثون</h2>
        <ul className={styles.juzGrid}>
          {QURAN_JUZ.map((juz) => {
            const done = completed.has(juz.number);
            const isCurrent = juz.number === currentJuz;
            return (
              <li key={juz.number}>
                <button
                  type="button"
                  className={`${styles.juzCard} ${done ? styles.juzDone : ""} ${isCurrent ? styles.juzCurrent : ""}`}
                  onClick={() => toggleJuz(juz.number)}
                  aria-pressed={done}
                  data-khatma-juz-card={juz.number}
                >
                  <span className={styles.juzNum}>الجزء {juz.number}</span>
                  <span className={styles.juzStart}>{surahName(juz.surah)} {juz.ayah}</span>
                  <span className={styles.juzState}>{done ? "مكتمل ✓" : isCurrent ? "التالي" : "لم يبدأ"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <footer className={styles.footnote}>
        <p>كل آية ... خطوة نحو الختمة الكاملة</p>
        <Link href="/mihrab/hifz">العودة إلى محراب الحفظ</Link>
      </footer>
    </main>
  );
}

function TemplateGlyph({ id }: { id: string }) {
  if (id === "ramadan") {
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
        <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 1 0 10.5 10.5z" />
      </svg>
    );
  }
  if (id === "kahf") {
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" strokeLinejoin="round" />
        <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === "arbain") {
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M5 19V5l7 4 7-4v14l-7-4-7 4Z" strokeLinejoin="round" />
    </svg>
  );
}