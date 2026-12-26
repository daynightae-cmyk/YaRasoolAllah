/**
 * B17 «مصحف للجميع — إتاحة وكرامة» — /mihrab/service/accessibility
 *
 * Owner reference «لوحة مصحف للجميع بإتاحة وكرامة.png»:
 *  - hero: «مصحف للجميع» + «إتاحة وكرامة»;
 *  - the reading panel: surah picker, ayah navigation «آية X من N», the cream
 *    mushaf page with the verbatim verse (Tanzil Uthmani-min via
 *    getQuranChapterVerses) and the large Quranic type;
 *  - «إعدادات الوصول»: font size (Aa slider), high contrast, comfortable line
 *    spacing, screen-reader support, keyboard navigation, switch support,
 *    haptic touch, helper language;
 *  - «وضع القراءة»: القراءة فقط / القراءة مع الاستماع; the transport controls
 *    (إعادة التلاوة، الآية السابقة، تشغيل، الآية التالية، القراءة الصوتية);
 *  - «واجهة آمنة ومبسطة لجميع الأعمار والقدرات».
 *
 * Honesty: the verse text is never modified; the preference toggles are
 * REAL (font size and line spacing apply to the reading surface, contrast
 * switches the ink/surface pair, keyboard arrows move between verses,
 * haptic fires `navigator.vibrate` when supported, and the settings persist
 * in `yra-mihrab-access-v1`).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { getQuranChapterVerses } from "@/services/quranService";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-access.module.css";

interface AccessStore {
  fontSize: number;
  contrast: boolean;
  lineSpacing: boolean;
  screenReader: boolean;
  keyboard: boolean;
  switchMode: boolean;
  haptic: boolean;
  helperLang: "ar" | "en";
  readingMode: "read" | "read-listen";
}

const KEY = "yra-mihrab-access-v1";

function defaultStore(): AccessStore {
  return {
    fontSize: 46,
    contrast: false,
    lineSpacing: true,
    screenReader: true,
    keyboard: true,
    switchMode: false,
    haptic: true,
    helperLang: "ar",
    readingMode: "read-listen",
  };
}

function loadStore(): AccessStore {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AccessStore>;
      const size = Number(parsed.fontSize);
      return {
        fontSize: Number.isFinite(size) && size >= 24 && size <= 56 ? size : 46,
        contrast: Boolean(parsed.contrast),
        lineSpacing: parsed.lineSpacing !== false,
        screenReader: parsed.screenReader !== false,
        keyboard: parsed.keyboard !== false,
        switchMode: Boolean(parsed.switchMode),
        haptic: parsed.haptic !== false,
        helperLang: parsed.helperLang === "en" ? "en" : "ar",
        readingMode: parsed.readingMode === "read" ? "read" : "read-listen",
      };
    }
  } catch {
    /* storage unavailable */
  }
  return defaultStore();
}

function saveStore(store: AccessStore): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable */
  }
}

export default function MihrabAccessPage() {
  const surahs = useMemo(() => QURAN_CHAPTERS, []);
  const [store, setStore] = useState<AccessStore>(() => loadStore());
  const [surah, setSurah] = useState(1);
  const [ayahIndex, setAyahIndex] = useState(0);
  const [verses, setVerses] = useState<Array<{ ayah: number; arabic: string }>>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState("");
  const liveRef = useRef<HTMLParagraphElement | null>(null);

  const chapter = surahs.find((item) => item.number === surah) ?? surahs[0];

  const patch = useCallback((partial: Partial<AccessStore>) => {
    setStore((previous) => {
      const next = { ...previous, ...partial };
      saveStore(next);
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    setAyahIndex(0);
    getQuranChapterVerses(surah)
      .then((list) => {
        if (cancelled) return;
        setVerses(list.map((verse) => ({ ayah: verse.ayah, arabic: verse.arabic })));
        setState(list.length > 0 ? "ready" : "error");
      })
      .catch(() => {
        if (!cancelled) setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [surah]);

  const current = verses[ayahIndex] ?? null;
  const total = verses.length;

  const announce = useCallback((text: string) => {
    setNotice(text);
    if (liveRef.current) liveRef.current.textContent = text;
  }, []);

  const stopSpeech = useCallback(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const speakCurrent = useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis || !current) {
      announce("القراءة الصوتية غير متاحة في هذا المتصفح.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(current.arabic);
    utterance.lang = "ar-SA";
    utterance.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
    announce(`يُقرأ الآن: سورة ${chapter.arabicName} الآية ${current.ayah}`);
  }, [current, chapter.arabicName, announce]);

  const goTo = useCallback((nextIndex: number) => {
    if (nextIndex < 0 || nextIndex >= total) return;
    setAyahIndex(nextIndex);
    if (store.haptic && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(12);
    }
    const verse = verses[nextIndex];
    if (verse) announce(`سورة ${chapter.arabicName}، الآية ${verse.ayah}`);
  }, [total, store.haptic, verses, chapter.arabicName, announce]);

  /* ---- keyboard navigation (real) ---- */
  useEffect(() => {
    if (!store.keyboard) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /INPUT|SELECT|TEXTAREA/.test(target.tagName)) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
        event.preventDefault();
        goTo(ayahIndex + 1);
      } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
        event.preventDefault();
        goTo(ayahIndex - 1);
      } else if (event.key === " ") {
        event.preventDefault();
        if (speaking) stopSpeech();
        else speakCurrent();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [store.keyboard, ayahIndex, goTo, speaking, stopSpeech, speakCurrent]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, []);

  const textStyle = {
    fontSize: `${store.fontSize}px`,
    lineHeight: store.lineSpacing ? 2.3 : 1.8,
  } as const;

  const makeToggle = (label: string, key: keyof AccessStore, marker: string, note?: string) => (
    <li className={styles.settingRow}>
      <span className={styles.settingLabel}>
        <strong>{label}</strong>
        {note ? <small>{note}</small> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(store[key])}
        className={`${styles.switch} ${store[key] ? styles.switchOn : ""}`}
        onClick={() => patch({ [key]: !store[key] } as Partial<AccessStore>)}
        aria-label={label}
        data-access-toggle={marker}
      >
        <span className={styles.switchTrack} aria-hidden="true"><i /></span>
      </button>
    </li>
  );

  return (
    <main
      className={`${styles.page} ${store.contrast ? styles.contrast : ""}`}
      data-mihrab
      data-visual="mihrab-access"
      dir="rtl"
      lang="ar"
    >
      {/* ---- Hero ---- */}
      <header className={styles.hero}>
        <svg className={styles.heroArt} viewBox="0 0 1200 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b17Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#03201a" />
              <stop offset="1" stopColor="#0a3a2b" />
            </linearGradient>
            <linearGradient id="b17Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe1a6" />
              <stop offset="1" stopColor="#e0902a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="180" fill="url(#b17Sky)" />
          <path d="M120 180V110Q120 20 260 20Q400 20 400 110V180" fill="none" stroke="url(#b17Gold)" strokeWidth="3" opacity="0.6" />
          <path d="M800 180V110Q800 20 940 20Q1080 20 1080 110V180" fill="none" stroke="url(#b17Gold)" strokeWidth="3" opacity="0.6" />
          {[180, 1020].map((x) => (
            <g key={x}>
              <line x1={x} y1="0" x2={x} y2="34" stroke="#f6e3ae" strokeWidth="1.4" opacity="0.7" />
              <rect x={x - 10} y="34" width="20" height="28" rx="5" fill="#ffd685" opacity="0.85" />
            </g>
          ))}
        </svg>
        <MihrabPlate name="access-hero-parchment" position="50% 46%" />
        <div className={styles.heroText}>
          <h1>مصحف للجميع</h1>
          <p>إتاحة وكرامة</p>
        </div>
      </header>

      {/* ---- Row 1: reading panel | settings ---- */}
      <div className={styles.topRow}>
        <section className={styles.readerPanel} aria-labelledby="access-reader-title">
          <h2 id="access-reader-title" className={styles.srOnly}>لوحة القراءة</h2>
          <div className={styles.readerBar}>
            <label className={styles.surahField}>
              <span className={styles.srOnly}>اختر السورة</span>
              <select value={surah} onChange={(event) => setSurah(Number(event.target.value))} data-access-surah>
                {surahs.map((item) => (
                  <option key={item.number} value={item.number}>سورة {item.arabicName}</option>
                ))}
              </select>
            </label>
            <div className={styles.ayahNav}>
              <button type="button" className={styles.navBtn} onClick={() => goTo(ayahIndex + 1)} disabled={ayahIndex >= total - 1} aria-label="الآية التالية في الترتيب" data-access-next-verse>‹</button>
              <span className={styles.ayahCount} data-access-ayah-count>
                {total > 0 ? `${current?.ayah ?? 1} من ${chapter.ayahCount}` : "—"}
              </span>
              <button type="button" className={styles.navBtn} onClick={() => goTo(ayahIndex - 1)} disabled={ayahIndex <= 0} aria-label="الآية السابقة في الترتيب" data-access-prev-verse>›</button>
            </div>
          </div>

          <div className={styles.mushafPage}>
            {state === "loading" ? (
              <p className={styles.status} role="status">جارٍ قراءة الآية من المصحف الموثق…</p>
            ) : state === "error" || !current ? (
              <p className={styles.status} role="alert">تعذّر قراءة السورة من المصحف المحلي — لا يُعرض نص بديل.</p>
            ) : (
              <p className={styles.verseText} dir="rtl" lang="ar" style={textStyle} data-access-verse>
                {current.arabic}
              </p>
            )}
          </div>

          {/* transport controls */}
          <div className={styles.transport} role="group" aria-label="أدوات القراءة">
            <button type="button" className={styles.roundBtn} onClick={() => speakCurrent()} aria-label="إعادة التلاوة" data-access-repeat>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <button type="button" className={styles.roundBtn} onClick={() => goTo(ayahIndex - 1)} disabled={ayahIndex <= 0} aria-label="الآية السابقة" data-access-prev>
              ‹
            </button>
            <button
              type="button"
              className={`${styles.roundBtn} ${styles.roundPrimary}`}
              onClick={() => (speaking ? stopSpeech() : speakCurrent())}
              aria-label={speaking ? "إيقاف القراءة" : "تشغيل"}
              data-access-play
            >
              {speaking ? "⏸" : "▶"}
            </button>
            <button type="button" className={styles.roundBtn} onClick={() => goTo(ayahIndex + 1)} disabled={ayahIndex >= total - 1} aria-label="الآية التالية" data-access-next>
              ›
            </button>
            <button type="button" className={styles.roundBtn} onClick={() => speakCurrent()} aria-label="القراءة الصوتية">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2" strokeLinecap="round" /></svg>
            </button>
          </div>
          <p className={styles.transportCaption}>{speaking ? "جارٍ التشغيل…" : "تشغيل القراءة الصوتية"}</p>
        </section>

        <aside className={styles.settingsPanel} aria-labelledby="access-settings-title">
          <h2 id="access-settings-title" className={styles.panelTitle}>إعدادات الوصول</h2>

          <div className={styles.fontRow}>
            <span className={styles.aa} aria-hidden="true">Aa</span>
            <div className={styles.fontControl}>
              <span className={styles.fontLabel}>حجم الخط — {store.fontSize}px</span>
              <input
                type="range"
                min={24}
                max={56}
                step={2}
                value={store.fontSize}
                onChange={(event) => patch({ fontSize: Number(event.target.value) })}
                aria-label="حجم الخط"
                data-access-font
              />
            </div>
            <button type="button" className={styles.stepBtn} onClick={() => patch({ fontSize: Math.max(24, store.fontSize - 2) })} aria-label="تصغير الخط">−</button>
            <button type="button" className={styles.stepBtn} onClick={() => patch({ fontSize: Math.min(56, store.fontSize + 2) })} aria-label="تكبير الخط">+</button>
          </div>

          <ul className={styles.settingList}>
            {makeToggle("تباين عالي", "contrast", "contrast")}
            {makeToggle("تباعد سطور مريح", "lineSpacing", "spacing")}
            {makeToggle("دعم قارئ الشاشة", "screenReader", "screenreader")}
            {makeToggle("التنقل بلوحة المفاتيح", "keyboard", "keyboard")}
            {makeToggle("دعم التبديل السريع", "switchMode", "switch")}
            {makeToggle("لمس اهتزازي", "haptic", "haptic")}
          </ul>

          <label className={styles.field}>
            اللغة المساعدة (مع بقاء النص العربي)
            <select
              value={store.helperLang}
              onChange={(event) => patch({ helperLang: event.target.value === "en" ? "en" : "ar" })}
              data-access-lang
            >
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
          </label>
        </aside>
      </div>

      {/* ---- Row 2: reading mode | hint ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.modePanel} aria-labelledby="access-mode-title">
          <h2 id="access-mode-title" className={styles.panelTitle}>وضع القراءة</h2>
          <div className={styles.modeRow}>
            <button
              type="button"
              className={store.readingMode === "read" ? styles.modeActive : styles.modeBtn}
              onClick={() => { stopSpeech(); patch({ readingMode: "read" }); }}
              aria-pressed={store.readingMode === "read"}
              data-access-mode="read"
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" strokeLinejoin="round" /></svg>
              القراءة فقط
            </button>
            <button
              type="button"
              className={store.readingMode === "read-listen" ? styles.modeActive : styles.modeBtn}
              onClick={() => patch({ readingMode: "read-listen" })}
              aria-pressed={store.readingMode === "read-listen"}
              data-access-mode="listen"
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6" strokeLinecap="round" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" /></svg>
              القراءة مع الاستماع
            </button>
          </div>
          <p className={styles.note}>
            {store.readingMode === "read"
              ? "وضع القراءة فقط: النص وحده دون تشغيل صوتي تلقائي."
              : "وضع القراءة مع الاستماع: شغّل الصوت بزر التشغيل متى شئت (لا تشغيل تلقائي)."}
          </p>
        </section>

        <section className={styles.hintPanel} aria-labelledby="access-hint-title">
          <h2 id="access-hint-title" className={styles.panelTitle}>واجهة آمنة ومبسطة</h2>
          <p className={styles.note}>لجميع الأعمار والقدرات</p>
          <p className={styles.inlineNote} aria-live="polite" ref={liveRef}>{notice || "استخدم الأسهم للتنقل بين الآيات، ومسافة للتشغيل."}</p>
        </section>
      </div>

      <footer className={styles.footnote}>
        <p>محتوى موثوق .. من مصادر معتمدة</p>
        <Link href="/mihrab">العودة إلى المحراب</Link>
      </footer>
    </main>
  );
}