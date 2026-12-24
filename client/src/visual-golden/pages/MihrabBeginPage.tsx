/**
 * B18 «بداية الطريق» — /mihrab/service/begin
 *
 * Owner reference «لوحة بداية الطريق الإسلامية التعليمية.png»:
 *  - hero: the golden sunset behind the grand mosque and the luminous path,
 *    «بداية الطريق» + «للمسلم الجديد وللأسرة المبتدئة» + the pill «رحلة
 *    تعليمية مبسطة .. خطوة بخطوة», and the «رحلتك في الإسلام» card with the
 *    real progress bar + current stage + «X / 7»;
 *  - the seven illuminated stations: معنى الشهادتين → الطهارة → الصلاة →
 *    الحروف العربية → أقصر السور → الأذكار → أخلاق المسلم;
 *  - the selected station panel with its lesson, a real «أتممت المرحلة»
 *    action and «المرحلة التالية» (saved in `yra-mihrab-begin-v1`);
 *  - the bottom row: «معجم المصطلحات الإسلامية» (search + chips),
 *    «ترجمات معتمدة» (real QuranEnc translations en/fr/ur via
 *    getQuranTranslation for سورة الإخلاص — Türkçe is disclosed as not
 *    offered by the source), «سؤال أسرة» (FAQ);
 *  - the footer «تعلم بثقة .. في بيئة آمنة ومحتوى موثوق».
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ARABIC_LETTERS,
  BEGINNER_FAQS,
  BEGINNER_GLOSSARY,
  BEGINNER_STATIONS,
  SHORT_SURAHS,
} from "@shared/beginner-path";
import { getQuranChapterVerses } from "@/services/quranService";
import {
  getQuranTranslation,
  type QuranTranslationLanguage,
  type QuranTranslationResponse,
} from "@/visual-golden/services/quran-translations";
import styles from "./mihrab-begin.module.css";

const KEY = "yra-mihrab-begin-v1";
const TOTAL = BEGINNER_STATIONS.length;

const TRANSLATION_LANGS: { id: QuranTranslationLanguage | "tr"; label: string }[] = [
  { id: "en", label: "English" },
  { id: "fr", label: "Français" },
  { id: "ur", label: "اردو" },
  { id: "tr", label: "Türkçe" },
];

interface BeginStore {
  completed: string[];
}

function loadStore(): BeginStore {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BeginStore>;
      const known = new Set(BEGINNER_STATIONS.map((station) => station.id));
      const completed = Array.isArray(parsed.completed)
        ? parsed.completed.filter((id): id is string => typeof id === "string" && known.has(id))
        : [];
      return { completed: [...new Set(completed)] };
    }
  } catch {
    /* storage unavailable */
  }
  return { completed: [] };
}

function saveStore(store: BeginStore): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable */
  }
}

function glyphFor(id: string) {
  if (id === "shahada") {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M12 3v18M7 8h10M7 16h10" strokeLinecap="round" />
        <circle cx="12" cy="12" r="9" />
      </svg>
    );
  }
  if (id === "taharah") {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === "salah") {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M4 21V11a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10M8 9V5a4 4 0 0 1 8 0v4M12 2v3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === "letters") {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M5 6h9a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h11" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === "short-surahs") {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" strokeLinejoin="round" />
        <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === "adhkar") {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <circle cx="12" cy="12" r="9" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M12 21c-4-3-7-6-7-10a7 7 0 0 1 14 0c0 4-3 7-7 10z" strokeLinejoin="round" />
      <path d="M12 8c-2 2-2 5 0 7 2-2 2-5 0-7z" />
    </svg>
  );
}

export default function MihrabBeginPage() {
  const [store, setStore] = useState<BeginStore>(() => loadStore());
  const [activeId, setActiveId] = useState<string>(() => {
    const done = new Set(loadStore().completed);
    return (BEGINNER_STATIONS.find((station) => !done.has(station.id)) ?? BEGINNER_STATIONS[0]).id;
  });
  const [glossaryQuery, setGlossaryQuery] = useState("");
  const [glossaryAll, setGlossaryAll] = useState(false);
  const [lang, setLang] = useState<(typeof TRANSLATION_LANGS)[number]["id"]>("en");
  const [translation, setTranslation] = useState<QuranTranslationResponse | null>(null);
  const [translationState, setTranslationState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [translationNote, setTranslationNote] = useState("");
  const [showAllFaq, setShowAllFaq] = useState(false);
  const [shortSurah, setShortSurah] = useState<number>(112);
  const [surahText, setSurahText] = useState("");

  const doneSet = useMemo(() => new Set(store.completed), [store.completed]);
  const activeStation = BEGINNER_STATIONS.find((station) => station.id === activeId) ?? BEGINNER_STATIONS[0];
  const percent = Math.round((store.completed.length / TOTAL) * 100);
  const currentStation = BEGINNER_STATIONS.find((station) => !doneSet.has(station.id)) ?? BEGINNER_STATIONS[TOTAL - 1];

  const patch = useCallback((partial: Partial<BeginStore>) => {
    setStore((previous) => {
      const next = { ...previous, ...partial };
      saveStore(next);
      return next;
    });
  }, []);

  const completeStation = useCallback((id: string) => {
    setStore((previous) => {
      if (previous.completed.includes(id)) return previous;
      const next = { ...previous, completed: [...previous.completed, id] };
      saveStore(next);
      return next;
    });
  }, []);

  const goNext = useCallback(() => {
    const index = BEGINNER_STATIONS.findIndex((station) => station.id === activeId);
    completeStation(activeId);
    const nextStation = BEGINNER_STATIONS[Math.min(index + 1, TOTAL - 1)];
    setActiveId(nextStation.id);
  }, [activeId, completeStation]);

  const resetPath = useCallback(() => {
    patch({ completed: [] });
    setActiveId(BEGINNER_STATIONS[0].id);
  }, [patch]);

  /* ---- the selected short surah's corpus text ---- */
  useEffect(() => {
    let cancelled = false;
    setSurahText("");
    getQuranChapterVerses(shortSurah)
      .then((verses) => {
        if (!cancelled) setSurahText(verses.map((verse) => verse.arabic).join(" "));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [shortSurah]);

  /* ---- translations (real QuranEnc editions) ---- */
  const loadTranslation = useCallback(() => {
    if (lang === "tr") {
      setTranslation(null);
      setTranslationNote("ترجمة التركية غير متاحة في المصدر المعتمد حاليًا — المتاح: English / Français / اردو.");
      setTranslationState("error");
      return;
    }
    setTranslationState("loading");
    setTranslationNote("");
    getQuranTranslation(112, lang)
      .then((payload) => {
        setTranslation(payload);
        setTranslationState("ready");
      })
      .catch((err: unknown) => {
        setTranslation(null);
        setTranslationNote(err instanceof Error ? err.message : "تعذّر جلب الترجمة المعتمدة.");
        setTranslationState("error");
      });
  }, [lang]);

  useEffect(() => {
    setTranslation(null);
    setTranslationState("idle");
    setTranslationNote("");
  }, [lang]);

  const glossaryResults = useMemo(() => {
    const q = glossaryQuery.trim();
    const list = q ? BEGINNER_GLOSSARY.filter((item) => item.term.includes(q) || item.definition.includes(q)) : BEGINNER_GLOSSARY;
    return glossaryAll ? list : list.slice(0, 6);
  }, [glossaryQuery, glossaryAll]);

  const faqs = showAllFaq ? BEGINNER_FAQS : BEGINNER_FAQS.slice(0, 3);

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-begin" dir="rtl" lang="ar">
      {/* ---- Hero ---- */}
      <header className={styles.hero}>
        <svg className={styles.heroArt} viewBox="0 0 1200 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b18Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f0a445" />
              <stop offset="0.45" stopColor="#b3622a" />
              <stop offset="1" stopColor="#0a3a2b" />
            </linearGradient>
            <linearGradient id="b18Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe9b5" />
              <stop offset="1" stopColor="#e0902a" />
            </linearGradient>
            <linearGradient id="b18Path" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ffd685" stopOpacity="0.9" />
              <stop offset="1" stopColor="#ffe9b5" stopOpacity="0.2" />
            </linearGradient>
          </defs>
          <rect width="1200" height="260" fill="url(#b18Sky)" />
          <circle cx="330" cy="170" r="46" fill="#ffe9b5" opacity="0.85" />
          {/* mosque silhouette */}
          <g fill="#123a2c">
            <rect x="120" y="186" width="420" height="60" />
            <path d="M250 186q70 -110 140 0z" fill="#17503c" />
            <rect x="308" y="50" width="24" height="46" />
            <path d="M304 52q16 -26 32 0z" fill="#ffd685" />
            <rect x="150" y="90" width="14" height="96" />
            <path d="M145 92l12 -22 12 22z" fill="#ffd685" />
            <rect x="440" y="80" width="14" height="106" />
            <path d="M435 82l12 -22 12 22z" fill="#ffd685" />
            {[180, 220, 260, 300, 340, 380, 420].map((x) => (
              <path key={x} d={`M${x - 16} 186q16 -34 32 0z`} fill="#1b5a44" />
            ))}
          </g>
          {/* the luminous path */}
          <path d="M540 260 Q640 210 700 180 Q780 140 900 150 Q1030 160 1130 190" fill="none" stroke="url(#b18Path)" strokeWidth="16" strokeLinecap="round" />
          {/* lanterns along the path */}
          {[620, 760, 900, 1040].map((x, i) => (
            <g key={x}>
              <rect x={x - 8} y={168 + (i % 2) * 6} width="16" height="24" rx="4" fill="#ffd685" opacity="0.9" />
            </g>
          ))}
        </svg>

        <div className={styles.heroText}>
          <h1>بداية الطريق</h1>
          <p>للمسلم الجديد وللأسرة المبتدئة</p>
          <span className={styles.heroPill}>رحلة تعليمية مبسطة ... خطوة بخطوة</span>
        </div>

        {/* Journey card */}
        <aside className={styles.journeyCard} aria-labelledby="begin-journey-title">
          <h2 id="begin-journey-title">رحلتك في الإسلام</h2>
          <div className={styles.journeyProgress} role="img" aria-label={`تقدم الرحلة ${percent}٪`}>
            <span style={{ inlineSize: `${percent}%` }} />
          </div>
          <p className={styles.journeyMeta}>المرحلة الحالية:</p>
          <p className={styles.journeyStage} data-begin-current>{currentStation.title}</p>
          <div className={styles.journeyCount}>
            <span className={styles.journeyStar} aria-hidden="true">★</span>
            <b data-begin-counter>{Math.min(store.completed.length + 1, TOTAL)} / {TOTAL}</b>
          </div>
        </aside>
      </header>

      {/* ---- Stations path ---- */}
      <section className={styles.path} aria-label="محطات بداية الطريق">
        {BEGINNER_STATIONS.map((station) => {
          const done = doneSet.has(station.id);
          const isActive = station.id === activeId;
          return (
            <button
              key={station.id}
              type="button"
              className={`${styles.station} ${isActive ? styles.stationActive : ""} ${done ? styles.stationDone : ""}`}
              onClick={() => setActiveId(station.id)}
              aria-pressed={isActive}
              data-begin-station={station.id}
            >
              <span className={styles.stationGlyph} aria-hidden="true">{glyphFor(station.id)}</span>
              <span className={styles.stationName}>{station.title}</span>
              {done ? <span className={styles.stationCheck} aria-hidden="true">✓</span> : null}
            </button>
          );
        })}
      </section>

      {/* ---- Station panel ---- */}
      <section className={styles.stationPanel} aria-labelledby="begin-station-title">
        <div className={styles.stationHead}>
          <span className={styles.stationOrder}>المحطة {activeStation.order} من {TOTAL}</span>
          <h2 id="begin-station-title" className={styles.stationTitle}>{activeStation.title}</h2>
          <p className={styles.stationSub}>{activeStation.subtitle}</p>
        </div>
        <ul className={styles.stationBullets}>
          {activeStation.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>

        {activeStation.id === "letters" ? (
          <ul className={styles.lettersGrid} aria-label="الحروف العربية">
            {ARABIC_LETTERS.map((letter) => (
              <li key={letter}>{letter}</li>
            ))}
          </ul>
        ) : null}

        {activeStation.id === "short-surahs" ? (
          <div className={styles.surahBox}>
            <div className={styles.surahChips}>
              {SHORT_SURAHS.map((surah) => (
                <button
                  key={surah.number}
                  type="button"
                  className={shortSurah === surah.number ? styles.surahChipActive : styles.surahChip}
                  onClick={() => setShortSurah(surah.number)}
                  aria-pressed={shortSurah === surah.number}
                  data-begin-surah={surah.number}
                >
                  {surah.name}
                </button>
              ))}
            </div>
            <p className={styles.surahText} lang="ar" dir="rtl">
              {surahText || "جارٍ قراءة السورة من المصحف الموثق…"}
            </p>
          </div>
        ) : null}

        <div className={styles.stationActions}>
          <button
            type="button"
            className={doneSet.has(activeStation.id) ? styles.doneBtn : styles.goldBtn}
            onClick={() => completeStation(activeStation.id)}
            aria-pressed={doneSet.has(activeStation.id)}
            data-begin-complete
          >
            {doneSet.has(activeStation.id) ? "✓ أتقنت المحطة" : "أتممت المرحلة"}
          </button>
          <button type="button" className={styles.ghostBtn} onClick={goNext} data-begin-next>
            المرحلة التالية ›
          </button>
          {activeStation.link ? (
            <Link href={activeStation.link.href} className={styles.ghostBtn}>{activeStation.link.label}</Link>
          ) : null}
          <button type="button" className={styles.ghostBtn} onClick={resetPath}>إعادة الرحلة</button>
        </div>
      </section>

      {/* ---- Bottom row: glossary | translations | FAQ ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.bottomCard} aria-labelledby="begin-glossary-title">
          <h2 id="begin-glossary-title" className={styles.panelTitle}>معجم المصطلحات الإسلامية</h2>
          <label className={styles.searchField}>
            <span className={styles.srOnly}>ابحث عن مصطلح</span>
            <input
              type="search"
              placeholder="ابحث عن مصطلح..."
              value={glossaryQuery}
              onChange={(event) => { setGlossaryQuery(event.target.value); }}
              data-begin-glossary-search
            />
          </label>
          <ul className={styles.glossaryList}>
            {glossaryResults.length === 0 ? (
              <li className={styles.emptyNote}>لا مصطلحات مطابقة — جرّب كلمة أخرى.</li>
            ) : (
              glossaryResults.map((item) => (
                <li key={item.term}>
                  <details>
                    <summary>{item.term}</summary>
                    <p>{item.definition}</p>
                  </details>
                </li>
              ))
            )}
          </ul>
          <button type="button" className={styles.ghostBtn} onClick={() => setGlossaryAll((v) => !v)} aria-expanded={glossaryAll}>
            {glossaryAll ? "عرض أقل" : "عرض المزيد"}
          </button>
        </section>

        <section className={styles.bottomCard} aria-labelledby="begin-translate-title">
          <h2 id="begin-translate-title" className={styles.panelTitle}>ترجمات معتمدة</h2>
          <p className={styles.note}>تساعدك الترجمات على فهم المعنى بشكل أفضل.</p>
          <div className={styles.langRow}>
            {TRANSLATION_LANGS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={lang === item.id ? styles.langActive : styles.langBtn}
                onClick={() => setLang(item.id)}
                aria-pressed={lang === item.id}
                data-begin-lang={item.id}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button type="button" className={styles.goldBtn} onClick={loadTranslation} disabled={translationState === "loading"} data-begin-translate>
            {translationState === "loading" ? "جارٍ الجلب…" : "عرض الترجمة"}
          </button>
          {translationState === "ready" && translation ? (
            <div className={styles.translationBox} lang={translation.language} dir={translation.direction}>
              <p className={styles.translationText}>
                {translation.ayahs.map((ayah) => ayah.text).join(" ")}
              </p>
              <p className={styles.translationMeta}>
                {translation.attribution} — سورة الإخلاص
              </p>
            </div>
          ) : null}
          {translationNote ? <p className={styles.note} role="status">{translationNote}</p> : null}
        </section>

        <section className={styles.bottomCard} aria-labelledby="begin-faq-title">
          <h2 id="begin-faq-title" className={styles.panelTitle}>سؤال أسرة</h2>
          <p className={styles.note}>أجوبة موثوقة على الأسئلة الشائعة.</p>
          <ul className={styles.faqList}>
            {faqs.map((faq) => (
              <li key={faq.question}>
                <details>
                  <summary>{faq.question}</summary>
                  <p>{faq.answer}</p>
                </details>
              </li>
            ))}
          </ul>
          <button type="button" className={styles.ghostBtn} onClick={() => setShowAllFaq((v) => !v)} aria-expanded={showAllFaq}>
            {showAllFaq ? "عرض أقل" : "المزيد من الأسئلة"}
          </button>
        </section>
      </div>

      <footer className={styles.footnote}>
        <p>تعلم بثقة .. في بيئة آمنة ومحتوى موثوق</p>
        <Link href="/mihrab">العودة إلى المحراب</Link>
      </footer>
    </main>
  );
}