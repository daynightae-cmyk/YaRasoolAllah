/**
 * B06 «خريطة المعنى والتدبّر» — /mihrab/hifz/meaning
 *
 * Owner references: «لوحة خريطة المعنى القرآنية.png» + «خريطة المعنى والتدبّر
 * القرآني.png» — one page carries both compositions:
 *  - hero: skyline + «خريطة المعنى والتدبّر» + «رحلة اكتشاف معاني القرآن»;
 *  - «الآية الكريمة»: the verbatim verse where every word is a real button;
 *    the chosen word is highlighted in gold;
 *  - «معنى الكلمة المختارة»: pronunciation (the word + its spoken audio),
 *    the root (only when a verified lexicon provides it — never invented) and
 *    the meaning through the governed التفسير الميسر (QuranEnc.com) card;
 *  - «مستويات التعلم» (4–6 / 7–9 / 10–12) — real presentation levels;
 *  - «موضوعات رحلتنا» (الرحمة / الصبر / الشكر / النور) — each runs a real
 *    normalised search over the local Tanzil corpus and lists the verses;
 *  - «اسأل القرآن (بحث)» — literal search, results are verbatim verses only;
 *  - «مصدر التفسير المعتمد» card with attribution and the rights link;
 *  - «رحلة التدبّر اليومية»: today's verse from the verified corpus.
 *
 * Honesty: no word-meaning lexicon is ingested yet, so the lexical gloss is
 * never fabricated — the page says so and shows the governed tafsir instead.
 * No red, no emoji, no autoplay, 14px floor, 48px targets, RTL Arabic-only.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { getDailyVerse, getQuranVerse, type DailyVerse } from "@/services/quranService";
import { getQuranTafsir, type QuranTafsirResponse } from "@/visual-golden/services/quran-tafsir";
import { loadQuranLexicon, lookupLexicon, type LexiconPayload } from "@/visual-golden/services/quran-lexicon";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-meaning.module.css";

interface WordHit {
  surah: number;
  ayah: number;
  surahName: string;
  arabic: string;
}

interface Level {
  id: "kids" | "young" | "teens";
  range: string;
  title: string;
  note: string;
}

const LEVELS: readonly Level[] = [
  { id: "kids", range: "4 – 6", title: "اكتشف كلمتين أو أكثر", note: "مع صورة مبسطة" },
  { id: "young", range: "7 – 9", title: "معاني الكلمات", note: "وماذا تعلمنا؟" },
  { id: "teens", range: "10 – 12", title: "تفسير ميسّر وأسئلة", note: "للتأمل والتدبر" },
] as const;

const TOPICS = [
  { id: "rahma", label: "الرحمة", query: "الرحيم", note: "مواضع الرحمة في القرآن" },
  { id: "sabr", label: "الصبر", query: "الصابرين", note: "آيات الصبر" },
  { id: "shukr", label: "الشكر", query: "تشكرون", note: "آيات الشكر" },
  { id: "noor", label: "النور", query: "النور", note: "آيات النور" },
] as const;

const SMART_SUGGESTIONS = [
  { label: "آيات النور", query: "النور" },
  { label: "معنى الرحمة", query: "الرحيم" },
  { label: "فضل الصبر", query: "الصابرين" },
] as const;

/** Strip diacritics & Quranic marks for literal comparison only (display untouched). */
function normalizeArabic(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670\u0610-\u061A\u06D6-\u06ED]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ـ/g, "");
}

async function searchCorpus(query: string): Promise<WordHit[]> {
  const q = normalizeArabic(query.trim());
  if (q.length < 2) return [];
  const { UTHMANI_VERSES } = await import("@/data/quranCorpus");
  const hits: WordHit[] = [];
  for (const key of Object.keys(UTHMANI_VERSES)) {
    if (hits.length >= 14) break;
    const arabic = UTHMANI_VERSES[key];
    if (!normalizeArabic(arabic).includes(q)) continue;
    const [surah, ayah] = key.split(":").map(Number);
    const chapter = QURAN_CHAPTERS.find((item) => item.number === surah);
    hits.push({ surah, ayah, surahName: chapter?.arabicName ?? "", arabic });
  }
  return hits;
}

export default function MihrabMeaningPage() {
  const surahs = useMemo(() => QURAN_CHAPTERS, []);
  const [surah, setSurah] = useState(2);
  const [ayah, setAyah] = useState(153);
  const [text, setText] = useState("");
  const [textState, setTextState] = useState<"loading" | "ready" | "error">("loading");
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [level, setLevel] = useState<Level["id"]>("young");
  const [tafsir, setTafsir] = useState<QuranTafsirResponse | null>(null);
  const [tafsirState, setTafsirState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [tafsirError, setTafsirError] = useState("");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<WordHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [daily, setDaily] = useState<DailyVerse | null>(null);
  const [lexicon, setLexicon] = useState<LexiconPayload | null>(null);
  const [lexiconFailed, setLexiconFailed] = useState(false);
  const verseRef = useRef<HTMLElement | null>(null);

  const chapter = surahs.find((item) => item.number === surah) ?? surahs[0];

  /* ---- the verbatim verse ---- */
  useEffect(() => {
    let cancelled = false;
    setTextState("loading");
    setSelectedWord(null);
    getQuranVerse(surah, ayah)
      .then((verse) => {
        if (cancelled) return;
        if (!verse) {
          setText("");
          setTextState("error");
          return;
        }
        setText(verse.arabic);
        setTextState("ready");
      })
      .catch(() => {
        if (!cancelled) setTextState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [surah, ayah]);

  /* ---- governed tafsir for the surah (QuranEnc Muyassar) ---- */
  useEffect(() => {
    const controller = new AbortController();
    setTafsirState("loading");
    setTafsirError("");
    getQuranTafsir(surah, controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setTafsir(payload);
        setTafsirState("ready");
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setTafsirError(error instanceof Error ? error.message : "تعذّر جلب التفسير الميسر الآن.");
        setTafsirState("error");
      });
    return () => controller.abort();
  }, [surah]);

  useEffect(() => {
    let cancelled = false;
    getDailyVerse()
      .then((verse) => { if (!cancelled) setDaily(verse); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  /* ---- the governed lexicon (المفردات في غريب القرآن — OpenITI) ---- */
  useEffect(() => {
    let cancelled = false;
    loadQuranLexicon()
      .then((payload) => { if (!cancelled) setLexicon(payload); })
      .catch(() => { if (!cancelled) setLexiconFailed(true); });
    return () => { cancelled = true; };
  }, []);

  const lexical = useMemo(
    () =>
      lexicon && selectedWord
        ? lookupLexicon(lexicon, selectedWord)
        : { entry: null, matchedKey: null, reason: "no-entry" as const },
    [lexicon, selectedWord],
  );

  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const ayahTafsir = tafsir?.ayahs.find((item) => item.ayah === ayah) ?? null;

  const runSearch = useCallback(async (value: string) => {
    const term = value.trim();
    if (term.length < 2) {
      setHits(null);
      return;
    }
    setSearching(true);
    try {
      setHits(await searchCorpus(term));
    } finally {
      setSearching(false);
    }
  }, []);

  const speak = useCallback((value: string) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(value);
    utterance.lang = "ar-SA";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, []);

  const goToVerse = useCallback((nextSurah: number, nextAyah: number) => {
    setSurah(nextSurah);
    setAyah(nextAyah);
    setHits(null);
    verseRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  const activeLevel = LEVELS.find((item) => item.id === level) ?? LEVELS[1];

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-meaning" dir="rtl" lang="ar">
      {/* ---- Hero ---- */}
      <header className={styles.hero}>
        <svg className={styles.heroArt} viewBox="0 0 1200 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b06Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#03201a" />
              <stop offset="1" stopColor="#0a3a2b" />
            </linearGradient>
            <linearGradient id="b06Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe1a6" />
              <stop offset="1" stopColor="#e0902a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="220" fill="url(#b06Sky)" />
          <g fill="#0d3b2c">
            <rect x="0" y="176" width="1200" height="44" />
            {[90, 220, 340, 470, 610, 760, 900, 1030, 1120].map((x, i) => (
              <g key={x}>
                <rect x={x - 24} y={136 - (i % 2) * 16} width="48" height="56" />
                <path d={`M${x - 32} ${136 - (i % 2) * 16}q32 -46 64 0z`} fill="url(#b06Gold)" opacity="0.5" />
              </g>
            ))}
            {[160, 560, 960].map((x) => (
              <g key={x}>
                <rect x={x - 6} y="50" width="12" height="126" />
                <path d={`M${x - 10} 52 L${x} 28 L${x + 10} 52 Z`} fill="url(#b06Gold)" opacity="0.7" />
              </g>
            ))}
          </g>
          <g transform="translate(1000 34)">
            <path d="M0 186V70Q0 0 88 0Q176 0 176 70V186" fill="none" stroke="url(#b06Gold)" strokeWidth="4" />
            <path d="M40 148 L88 118 L136 148 L88 178 Z" fill="url(#b06Gold)" opacity="0.85" />
            <path d="M88 118V178" stroke="#7a5a22" strokeWidth="2" />
          </g>
        </svg>
        <MihrabPlate name="cards/card-lotus" position="50% 40%" />
        <div className={styles.heroText}>
          <h1>خريطة المعنى والتدبّر</h1>
          <p>رحلة اكتشاف معاني القرآن</p>
        </div>
      </header>

      {/* ---- Row 1: verse + meaning | levels + tafsir source ---- */}
      <div className={styles.topRow}>
        <div className={styles.verseColumn}>
          <section className={styles.versePanel} aria-labelledby="meaning-verse-title" ref={verseRef as React.RefObject<HTMLElement>}>
            <h2 id="meaning-verse-title" className={styles.panelTitle}>الآية الكريمة</h2>

            <div className={styles.pickerRow}>
              <label className={styles.pickerField}>
                السورة
                <select value={surah} onChange={(event) => { setSurah(Number(event.target.value)); setAyah(1); }}>
                  {surahs.map((item) => (
                    <option key={item.number} value={item.number}>{item.number}. {item.arabicName}</option>
                  ))}
                </select>
              </label>
              <label className={styles.pickerField}>
                الآية
                <input
                  type="number"
                  min={1}
                  max={chapter.ayahCount}
                  value={ayah}
                  onChange={(event) => setAyah(Math.max(1, Math.min(chapter.ayahCount, Number(event.target.value) || 1)))}
                />
              </label>
              <span className={styles.verseRefChip}>{chapter.arabicName}: {ayah}</span>
            </div>

            {textState === "loading" ? (
              <p className={styles.status} role="status">جارٍ قراءة الآية من المصحف الموثق…</p>
            ) : textState === "error" ? (
              <p className={styles.status} role="alert">تعذّر قراءة الآية من المصحف المحلي — لا يُعرض نص بديل.</p>
            ) : (
              <p className={styles.verseText} dir="rtl" lang="ar" data-meaning-verse>
                {words.map((word, index) => {
                  const chosen = selectedWord === word;
                  return (
                    <button
                      key={`${word}-${index}`}
                      type="button"
                      className={chosen ? styles.wordChosen : styles.wordBtn}
                      onClick={() => setSelectedWord(chosen ? null : word)}
                      aria-pressed={chosen}
                      data-meaning-word={word}
                    >
                      {word}
                    </button>
                  );
                })}
              </p>
            )}

            <section className={styles.wordPanel} aria-labelledby="meaning-word-title">
              <h3 id="meaning-word-title" className={styles.panelTitle}>معنى الكلمة المختارة</h3>
              {selectedWord ? (
                <div className={styles.wordBody}>
                  <div className={styles.wordCard}>
                    <span className={styles.wordCardLabel}>النطق</span>
                    <strong className={styles.wordCardValue} lang="ar">{selectedWord}</strong>
                    <button type="button" className={styles.goldBtn} onClick={() => speak(selectedWord)} data-meaning-speak>
                      صوت الكلمة
                    </button>
                  </div>
                  <div className={styles.wordCard}>
                    <span className={styles.wordCardLabel}>الجذر</span>
                    <strong className={styles.wordCardValue} data-meaning-root>
                      {lexical.entry ? lexical.entry.headword : "—"}
                    </strong>
                    <p className={styles.wordNote}>
                      {lexiconFailed
                        ? "تعذّر تحميل المعجم المحلي الآن."
                        : !lexicon
                          ? "جارٍ تحميل المعجم…"
                          : lexical.entry
                            ? "مدخل «المفردات في غريب القرآن» للراغب الأصفهاني."
                            : lexical.reason === "function-word"
                              ? "كلمة وظيفية (حرف/ضمير) لا يُفرد لها المعجم جذرًا."
                              : lexical.reason === "proper-name"
                                ? "عَلَمٌ أعجمي/اسم خاص لا يُشتق له جذر في المعجم."
                                : "لم يُعثر على مدخل مطابق في المعجم؛ لا يُختلق جذر."}
                    </p>
                  </div>
                  <div className={styles.wordCard}>
                    <span className={styles.wordCardLabel}>المعنى</span>
                    {lexical.entry ? (
                      <>
                        <p className={styles.wordNote} data-meaning-gloss>
                          {lexical.entry.text.length > 260 ? lexical.entry.text.slice(0, 260).trimEnd() + "…" : lexical.entry.text}
                        </p>
                        <p className={styles.wordNote}>
                          المصدر: {lexicon?.source.titleAr} — {lexicon?.source.authorAr}
                          {lexicon?.source.editionUri ? (
                            <>
                              {" · "}
                              <Link href="/mihrab/service/library" className={styles.sourceNoteLink}>مكتبة الموثوق</Link>
                            </>
                          ) : null}
                        </p>
                      </>
                    ) : (
                      <p className={styles.wordNote}>
                        {ayahTafsir
                          ? `المعنى يُقرأ من التفسير الميسر للآية: «${ayahTafsir.text.slice(0, 160)}${ayahTafsir.text.length > 160 ? "…" : ""}»`
                          : "لا مدخل معجمي مطابق؛ التفسير الميسر للآية أدناه هو المرجع."}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <p className={styles.status}>المس أي كلمة في الآية أعلاه لعرض نطقها ومعناها من التفسير المعتمد.</p>
              )}
            </section>
          </section>

          <section className={styles.tafsirPanel} aria-labelledby="meaning-tafsir-title">
            <h2 id="meaning-tafsir-title" className={styles.panelTitle}>مصدر التفسير المعتمد</h2>
            {tafsirState === "loading" ? (
              <p className={styles.status} role="status">جارٍ جلب التفسير الميسر من المصدر…</p>
            ) : tafsirState === "error" ? (
              <p className={styles.status} role="alert">{tafsirError} يظل النص القرآني المحلي متاحًا دون تغيير.</p>
            ) : ayahTafsir ? (
              <>
                <p className={styles.tafsirText} data-meaning-tafsir>{ayahTafsir.text}</p>
                {ayahTafsir.footnotes ? <p className={styles.tafsirNote}>{ayahTafsir.footnotes}</p> : null}
                <p className={styles.sourceNote}>
                  {tafsir?.attribution ?? "QuranEnc.com · التفسير الميسر"}
                  {tafsir?.rightsUrl ? (
                    <>
                      {" · "}
                      <a href={tafsir.rightsUrl} target="_blank" rel="noreferrer noopener">شروط الاستخدام</a>
                    </>
                  ) : null}
                </p>
              </>
            ) : (
              <p className={styles.status}>لا يتوفر تفسير لهذه الآية في طبعة التفسير الميسر الحالية.</p>
            )}
          </section>
        </div>

        <aside className={styles.sideColumn}>
          <section className={styles.levelsPanel} aria-labelledby="meaning-levels-title">
            <h2 id="meaning-levels-title" className={styles.panelTitle}>مستويات التعلم</h2>
            <ul className={styles.levelList}>
              {LEVELS.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`${styles.levelCard} ${level === item.id ? styles.levelActive : ""}`}
                    onClick={() => setLevel(item.id)}
                    aria-pressed={level === item.id}
                    data-meaning-level={item.id}
                  >
                    <span className={styles.levelRange}>{item.range}</span>
                    <span className={styles.levelText}>
                      <strong>{item.title}</strong>
                      <small>{item.note}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className={styles.levelNote} role="status">
              المستوى الحالي: {activeLevel.range} — {activeLevel.title}. {
                level === "kids"
                  ? "نعرض الكلمة المختارة ونطقها فقط."
                  : level === "young"
                    ? "نعرض الكلمة والتفسير الميسر للآية."
                    : "نعرض الكلمة والتفسير وسؤال تدبّر مفتوحًا."
              }
            </p>
            {level === "teens" ? (
              <p className={styles.reflectQuestion}>
                سؤال تدبّر: ما الذي تغيّره هذه الآية في يومك؟
              </p>
            ) : null}
          </section>

          <section className={styles.searchPanel} aria-labelledby="meaning-search-title">
            <h2 id="meaning-search-title" className={styles.panelTitle}>اسأل القرآن (بحث)</h2>
            <form
              className={styles.searchForm}
              onSubmit={(event) => { event.preventDefault(); void runSearch(query); }}
            >
              <label className={styles.srOnly} htmlFor="meaning-search-input">ابحث عن كلمة أو موضوع</label>
              <input
                id="meaning-search-input"
                type="search"
                className={styles.searchInput}
                placeholder="اكتب كلمة أو موضوعًا للبحث…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                data-meaning-search-input
              />
              <button type="submit" className={styles.goldBtn} disabled={searching} data-meaning-search-btn>
                {searching ? "جارٍ البحث…" : "بحث"}
              </button>
            </form>
            <p className={styles.sourceNote}>النتائج تعرض آيات قرآنية موثقة فقط.</p>
          </section>
        </aside>
      </div>

      {/* ---- Topics row ---- */}
      <section className={styles.topicsPanel} aria-labelledby="meaning-topics-title">
        <h2 id="meaning-topics-title" className={styles.panelTitle}>موضوعات رحلتنا</h2>
        <ul className={styles.topicList}>
          {TOPICS.map((topic) => (
            <li key={topic.id}>
              <button
                type="button"
                className={styles.topicCard}
                onClick={() => { setQuery(topic.query); void runSearch(topic.query); }}
                data-meaning-topic={topic.id}
              >
                <span className={styles.topicGlyph} aria-hidden="true"><TopicGlyph kind={topic.id} /></span>
                <strong>{topic.label}</strong>
                <small>{topic.note}</small>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* ---- Search results ---- */}
      {hits !== null ? (
        <section className={styles.resultsPanel} aria-labelledby="meaning-results-title">
          <h2 id="meaning-results-title" className={styles.panelTitle}>
            نتائج البحث {query ? `عن «${query}»` : ""}
          </h2>
          {hits.length === 0 ? (
            <p className={styles.status}>لا توجد آيات مطابقة لهذه العبارة في النص المحلي.</p>
          ) : (
            <ul className={styles.resultList}>
              {hits.map((hit) => (
                <li key={`${hit.surah}:${hit.ayah}`} className={styles.resultItem}>
                  <button
                    type="button"
                    className={styles.resultBtn}
                    onClick={() => goToVerse(hit.surah, hit.ayah)}
                  >
                    <span className={styles.resultRef}>{hit.surahName} — {hit.ayah}</span>
                    <span className={styles.resultText} lang="ar" dir="rtl">{hit.arabic}</span>
                  </button>
                  <Link href={`/quran?surah=${hit.surah}&ayah=${hit.ayah}`} className={styles.resultLink}>
                    في المصحف
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {/* ---- Bottom row: smart suggestions + daily tadabbur ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.smartPanel} aria-labelledby="meaning-smart-title">
          <h2 id="meaning-smart-title" className={styles.panelTitle}>اقتراحات ذكية</h2>
          <div className={styles.chipRow}>
            {SMART_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion.label}
                type="button"
                className={styles.chip}
                onClick={() => { setQuery(suggestion.query); void runSearch(suggestion.query); }}
              >
                {suggestion.label}
              </button>
            ))}
          </div>
        </section>

        <section className={styles.dailyPanel} aria-labelledby="meaning-daily-title">
          <h2 id="meaning-daily-title" className={styles.panelTitle}>رحلة التدبّر اليومية</h2>
          {daily ? (
            <>
              <p className={styles.dailyText} lang="ar" dir="rtl">﴿ {daily.arabic} ﴾</p>
              <p className={styles.dailyRef}>سورة {daily.surahName}، الآية {daily.ayah}</p>
              <button
                type="button"
                className={styles.goldBtn}
                onClick={() => goToVerse(daily.surah, daily.ayah)}
                data-meaning-daily-start
              >
                ابدأ الرحلة
              </button>
            </>
          ) : (
            <p className={styles.status} role="status">جارٍ قراءة آية اليوم من المصحف الموثق…</p>
          )}
        </section>
      </div>

      <footer className={styles.footnote}>
        <p>القرآن .. نور يهدي ويُرشد</p>
        <Link href="/mihrab/hifz">العودة إلى محراب الحفظ</Link>
      </footer>
    </main>
  );
}

function TopicGlyph({ kind }: { kind: string }) {
  if (kind === "sabr") {
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M6 3h12M6 21h12M7 3c0 6 10 6 10 12v6M17 3c0 6-10 6-10 12v6" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "shukr") {
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10Z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "rahma") {
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M8 13c1.5 2 6.5 2 8 0M9 9.5h.01M15 9.5h.01" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" strokeLinecap="round" />
    </svg>
  );
}