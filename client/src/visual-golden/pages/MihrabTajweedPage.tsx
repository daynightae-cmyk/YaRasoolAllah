/**
 * B05 «معمل التجويد» — /mihrab/hifz/tajweed
 *
 * Owner reference «واجهة معمل التجويد الفاخرة.png»:
 *  - hero: mosque skyline + «معمل التجويد» + «تعلّم الأحكام بالأذن والعين»;
 *  - «الآية التدريبية»: the verbatim verse (Tanzil Uthmani-min) with the
 *    rule layer drawn over it — colors only, the text never changes — plus
 *    the legend with live counts and the «إخفاء الألوان» toggle;
 *  - «استمع وتدرّب»: the governed recitation stream (MP3Quran, never
 *    autoplay), speed control, A–B loop markers, repeat;
 *  - «مخارج الحروف»: abstract geometric zones (no human figure);
 *  - «أنصت وقارن»: local-only recording (consent first, never uploaded,
 *    cleared on leave);
 *  - «أي حكم تسمع؟»: a real quiz computed from the verse's own marks;
 *  - the footer disclosure: the lab is a simplified aid and never replaces a
 *    teacher.
 *
 * Honesty: the text comes verbatim from the governed corpus via
 * getQuranVerse; the marks are computed by shared/tajweed.ts (deterministic
 * orthography reader); the rule definitions are the standard Hafs rules and
 * the reference work is named on the page. No red, no emoji, no autoplay.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { getQuranVerse } from "@/services/quranService";
import {
  getQuranRecitations,
  pickReciter,
  reciterKey,
  type QuranReciterStream,
} from "@/visual-golden/services/quran-recitation";
import {
  analyzeTajweed,
  splitTajweedRuns,
  tajweedSummary,
  TAJWEED_RULES,
  TAJWEED_RULE_BY_ID,
  type TajweedRuleId,
  type TajweedSegment,
} from "@shared/tajweed";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-tajweed.module.css";

interface PracticeStore {
  attempts: number;
  correct: number;
}

const PRACTICE_KEY = "yra-mihrab-tajweed-v1";

function loadPractice(): PracticeStore {
  try {
    const raw = localStorage.getItem(PRACTICE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PracticeStore>;
      return {
        attempts: Number.isFinite(parsed.attempts) ? Number(parsed.attempts) : 0,
        correct: Number.isFinite(parsed.correct) ? Number(parsed.correct) : 0,
      };
    }
  } catch {
    /* storage unavailable */
  }
  return { attempts: 0, correct: 0 };
}

function savePractice(store: PracticeStore): void {
  try {
    localStorage.setItem(PRACTICE_KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable */
  }
}

/** Abstract geometric zones of the articulation places — no human figure. */
const ZONES = [
  { id: "khayshum", nameAr: "الخيشوم", noteAr: "مخرج الغنّة (النون والميم المشددتان)", color: "#8fe3b0" },
  { id: "jawf", nameAr: "الجوف", noteAr: "مخرج حروف المدّ", color: "#7fd7e8" },
  { id: "halq", nameAr: "الحلق", noteAr: "ستة حروف: ء ه ع ح غ خ", color: "#ffd27a" },
  { id: "lisan", nameAr: "اللسان", noteAr: "أكبر المخارج وأكثرها حروفًا", color: "#b9a6ff" },
  { id: "shafatan", nameAr: "الشفتان", noteAr: "الفاء والباء والميم والواو", color: "#ffb08a" },
] as const;

const DAY_LETTERS = ["ق", "ط", "ب", "ج", "د", "ن", "م", "ر", "ل"] as const;

type RecitersState =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; items: QuranReciterStream[] };

export default function MihrabTajweedPage() {
  const surahs = useMemo(() => QURAN_CHAPTERS, []);
  const [surah, setSurah] = useState(1);
  const [ayah, setAyah] = useState(1);
  const [text, setText] = useState("");
  const [textState, setTextState] = useState<"loading" | "ready" | "error">("loading");
  const [hideColors, setHideColors] = useState(false);
  const [activeRule, setActiveRule] = useState<TajweedRuleId | null>(null);
  const [reciters, setReciters] = useState<RecitersState>({ state: "loading" });
  const [reciterKeyValue, setReciterKeyValue] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [aMark, setAMark] = useState<number | null>(null);
  const [bMark, setBMark] = useState<number | null>(null);
  const [loopOn, setLoopOn] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [quiz, setQuiz] = useState<{ segment: TajweedSegment; word: string; options: TajweedRuleId[] } | null>(null);
  const [quizChoice, setQuizChoice] = useState<TajweedRuleId | null>(null);
  const [quizResult, setQuizResult] = useState<"idle" | "right" | "wrong">("idle");
  const [practice, setPractice] = useState<PracticeStore>(() => loadPractice());
  const [recording, setRecording] = useState(false);
  const [recordUrl, setRecordUrl] = useState<string | null>(null);
  const [recordError, setRecordError] = useState("");
  const [letter, setLetter] = useState<string>(DAY_LETTERS[0]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordUrlRef = useRef<string | null>(null);

  const chapter = surahs.find((item) => item.number === surah) ?? surahs[0];

  /* ---- the verbatim verse ---- */
  useEffect(() => {
    let cancelled = false;
    setTextState("loading");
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
        if (cancelled) return;
        setTextState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [surah, ayah]);

  const segments = useMemo(() => analyzeTajweed(text), [text]);
  const summary = useMemo(() => tajweedSummary(segments), [segments]);
  const runs = useMemo(() => splitTajweedRuns(text, segments), [text, segments]);

  /* ---- reciters ---- */
  useEffect(() => {
    const controller = new AbortController();
    setReciters({ state: "loading" });
    getQuranRecitations(surah, controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setReciters({ state: "ready", items: payload.reciters });
        const chosen = pickReciter(payload.reciters, reciterKeyValue);
        if (chosen) setReciterKeyValue(reciterKey(chosen));
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setReciters({
          state: "error",
          message: error instanceof Error ? error.message : "تعذّر جلب قائمة القراء من المصدر.",
        });
      });
    return () => controller.abort();
  }, [surah, reciterKeyValue]);

  const reciterList = reciters.state === "ready" ? reciters.items : [];
  const selectedReciter = reciterList.find((item) => reciterKey(item) === reciterKeyValue) ?? reciterList[0] ?? null;
  const streamUrl = selectedReciter?.streamUrl ?? "";

  /* ---- audio wiring ---- */
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
    // Preserve pitch when slowing the recitation (keeps the voice natural).
    try {
      audio.preservesPitch = true;
    } catch {
      /* older engines ignore it */
    }
  }, [speed, streamUrl]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => {
      setCurrentTime(audio.currentTime);
      if (loopOn && aMark !== null && bMark !== null && bMark > aMark && audio.currentTime >= bMark) {
        audio.currentTime = aMark;
      }
    };
    const onMeta = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onEnded = () => setPlaying(false);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnded);
    };
  }, [loopOn, aMark, bMark]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !streamUrl) return;
    if (audio.paused) {
      void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      audio.pause();
      setPlaying(false);
    }
  }, [streamUrl]);

  const markA = useCallback(() => {
    const audio = audioRef.current;
    if (audio) setAMark(audio.currentTime);
  }, []);

  const markB = useCallback(() => {
    const audio = audioRef.current;
    if (audio) setBMark(audio.currentTime);
  }, []);

  const restartLoop = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (aMark !== null) audio.currentTime = aMark;
    setLoopOn(true);
    void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }, [aMark]);

  /* ---- quiz built from the verse's own marks ---- */
  const makeQuiz = useCallback(() => {
    if (segments.length === 0) {
      setQuiz(null);
      return;
    }
    const pick = segments[Math.floor(Math.random() * segments.length)];
    const others = TAJWEED_RULES.map((rule) => rule.id).filter((id) => id !== pick.rule);
    const shuffled = others.sort(() => Math.random() - 0.5).slice(0, 2);
    const options = [pick.rule, ...shuffled].sort(() => Math.random() - 0.5);
    setQuiz({ segment: pick, word: text.slice(pick.start, pick.end), options });
    setQuizChoice(null);
    setQuizResult("idle");
  }, [segments, text]);

  useEffect(() => {
    setQuiz(null);
    setQuizChoice(null);
    setQuizResult("idle");
  }, [text]);

  const checkQuiz = useCallback(() => {
    if (!quiz || !quizChoice) return;
    const right = quizChoice === quiz.segment.rule;
    setQuizResult(right ? "right" : "wrong");
    setPractice((previous) => {
      const next = { attempts: previous.attempts + 1, correct: previous.correct + (right ? 1 : 0) };
      savePractice(next);
      return next;
    });
  }, [quiz, quizChoice]);

  /* ---- local-only recording (consent first, never uploaded) ---- */
  const startRecording = useCallback(async () => {
    setRecordError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecordError("التسجيل غير متاح في هذا المتصفح.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (recordUrlRef.current) URL.revokeObjectURL(recordUrlRef.current);
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        const url = URL.createObjectURL(blob);
        recordUrlRef.current = url;
        setRecordUrl(url);
      };
      recorder.start();
      setRecording(true);
      window.setTimeout(() => {
        if (recorder.state !== "inactive") {
          recorder.stop();
          setRecording(false);
        }
      }, 15000);
    } catch {
      setRecordError("لم يُسمح بالميكروفون — التسجيل المحلي اختياري.");
    }
  }, []);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    setRecording(false);
  }, []);

  // Clear the local recording on leave (never stored).
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (recordUrlRef.current) URL.revokeObjectURL(recordUrlRef.current);
    };
  }, []);

  const speakLetter = useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(letter);
    utterance.lang = "ar-SA";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [letter]);

  const stepAyah = useCallback(
    (delta: number) => {
      const next = Math.max(1, Math.min(chapter.ayahCount, ayah + delta));
      setAyah(next);
    },
    [ayah, chapter.ayahCount],
  );

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-tajweed" dir="rtl" lang="ar">
      {/* ---- Hero ---- */}
      <header className={styles.hero}>
        <svg className={styles.heroArt} viewBox="0 0 1200 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b05Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#03201a" />
              <stop offset="1" stopColor="#073326" />
            </linearGradient>
            <linearGradient id="b05Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe1a6" />
              <stop offset="1" stopColor="#e0902a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="220" fill="url(#b05Sky)" />
          {/* skyline: domes and minarets, abstract geometry */}
          <g fill="#0d3b2c">
            <rect x="0" y="170" width="1200" height="50" />
            {[80, 190, 300, 430, 560, 700, 840, 980, 1100].map((x, i) => (
              <g key={x}>
                <rect x={x - 22} y={130 - (i % 2) * 18} width="44" height="60" />
                <path d={`M${x - 30} ${130 - (i % 2) * 18}q30 -44 60 0z`} fill="url(#b05Gold)" opacity="0.55" />
              </g>
            ))}
            {[150, 520, 900].map((x) => (
              <g key={x}>
                <rect x={x - 6} y="46" width="12" height="124" />
                <path d={`M${x - 10} 48 L${x} 26 L${x + 10} 48 Z`} fill="url(#b05Gold)" opacity="0.7" />
              </g>
            ))}
          </g>
          {/* right arch with open book */}
          <g transform="translate(980 30)">
            <path d="M0 190V70Q0 0 90 0Q180 0 180 70V190" fill="none" stroke="url(#b05Gold)" strokeWidth="4" />
            <path d="M40 150 L90 120 L140 150 L90 180 Z" fill="url(#b05Gold)" opacity="0.85" />
            <path d="M90 120V180" stroke="#7a5a22" strokeWidth="2" />
          </g>
        </svg>
        <MihrabPlate name="tajweed-lab-hero" position="50% 52%" />
        <div className={styles.heroText}>
          <h1>معمل التجويد</h1>
          <p>تعلّم الأحكام بالأذن والعين</p>
        </div>
      </header>

      {/* ---- Row 1: the training verse + listen & train ---- */}
      <div className={styles.topRow}>
        <section className={styles.versePanel} aria-labelledby="tajweed-verse-title">
          <h2 id="tajweed-verse-title" className={styles.panelTitle}>الآية التدريبية</h2>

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
            <button type="button" className={styles.ghostBtn} onClick={() => stepAyah(-1)} aria-label="الآية السابقة">‹ السابقة</button>
            <button type="button" className={styles.ghostBtn} onClick={() => stepAyah(1)} aria-label="الآية التالية">التالية ›</button>
          </div>

          <div className={styles.verseBox}>
            {textState === "loading" ? (
              <p className={styles.verseStatus} role="status">جارٍ قراءة الآية من المصحف الموثق…</p>
            ) : textState === "error" ? (
              <p className={styles.verseStatus} role="alert">تعذّر قراءة الآية من المصحف المحلي — لا يُعرض نص بديل.</p>
            ) : (
              <p className={styles.verseText} dir="rtl" lang="ar" data-tajweed-verse>
                {runs.map((run, index) =>
                  run.rule && !hideColors ? (
                    <span
                      key={index}
                      className={`${styles.wordRule} ${activeRule && activeRule !== run.rule ? styles.wordDim : ""}`}
                      style={{ ["--rule" as string]: TAJWEED_RULE_BY_ID[run.rule].color }}
                      data-rule={run.rule}
                    >
                      {run.text}
                    </span>
                  ) : (
                    <span key={index} className={styles.wordPlain}>{run.text}</span>
                  ),
                )}
              </p>
            )}
          </div>

          <div className={styles.legendRow}>
            <ul className={styles.legend} aria-label="مفتاح الألوان">
              {TAJWEED_RULES.map((rule) => (
                <li key={rule.id}>
                  <button
                    type="button"
                    className={`${styles.legendBtn} ${activeRule === rule.id ? styles.legendActive : ""}`}
                    style={{ ["--rule" as string]: rule.color }}
                    onClick={() => setActiveRule(activeRule === rule.id ? null : rule.id)}
                    aria-pressed={activeRule === rule.id}
                    data-tajweed-rule={rule.id}
                  >
                    <span className={styles.legendDot} aria-hidden="true" />
                    <span>{rule.nameAr}</span>
                    <b>{summary[rule.id]}</b>
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              role="switch"
              aria-checked={hideColors}
              className={`${styles.toggle} ${hideColors ? styles.toggleOn : ""}`}
              onClick={() => setHideColors((value) => !value)}
              data-tajweed-toggle
            >
              <span className={styles.toggleTrack} aria-hidden="true"><i /></span>
              <span>إخفاء الألوان</span>
            </button>
          </div>

          {activeRule ? (
            <p className={styles.ruleNote} role="status">
              <strong>{TAJWEED_RULE_BY_ID[activeRule].nameAr}:</strong> {TAJWEED_RULE_BY_ID[activeRule].shortAr}
            </p>
          ) : null}
        </section>

        <section className={styles.listenPanel} aria-labelledby="tajweed-listen-title">
          <h2 id="tajweed-listen-title" className={styles.panelTitle}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="M3 18v-6a9 9 0 0 1 18 0v6" strokeLinecap="round" />
              <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
            </svg>
            استمع وتدرّب
          </h2>

          <audio ref={audioRef} src={streamUrl || undefined} preload="none" />

          <div className={styles.playerRow}>
            <button
              type="button"
              className={styles.playBtn}
              onClick={togglePlay}
              disabled={!streamUrl}
              aria-label={playing ? "إيقاف مؤقت" : "تشغيل"}
              data-tajweed-play
            >
              {playing ? "⏸" : "▶"}
            </button>
            <div className={styles.wave} aria-hidden="true">
              {Array.from({ length: 36 }, (_, index) => (
                <span key={index} style={{ ["--i" as string]: index }} className={playing ? styles.waveOn : styles.waveOff} />
              ))}
            </div>
          </div>

          <div className={styles.playerMeta}>
            <label className={styles.pickerField}>
              السرعة
              <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
                <option value={0.75}>0.75×</option>
                <option value={1}>1.0×</option>
                <option value={1.25}>1.25×</option>
                <option value={1.5}>1.5×</option>
              </select>
            </label>
            <label className={styles.pickerField}>
              القارئ
              <select
                value={reciterKeyValue ?? ""}
                onChange={(event) => setReciterKeyValue(event.target.value)}
                disabled={reciterList.length === 0}
              >
                {reciterList.length === 0 ? <option value="">—</option> : null}
                {reciterList.map((item) => (
                  <option key={reciterKey(item)} value={reciterKey(item)}>{item.name}</option>
                ))}
              </select>
            </label>
            <span className={styles.time} aria-live="off">
              {formatTime(currentTime)} / {duration > 0 ? formatTime(duration) : "—"}
            </span>
          </div>

          <div className={styles.abRow}>
            <button type="button" className={styles.abBtn} onClick={markA} data-tajweed-a>
              بداية المقطع (A) {aMark !== null ? `— ${formatTime(aMark)}` : ""}
            </button>
            <button type="button" className={styles.abBtn} onClick={markB} data-tajweed-b>
              نهاية المقطع (B) {bMark !== null ? `— ${formatTime(bMark)}` : ""}
            </button>
            <button
              type="button"
              className={styles.repeatBtn}
              onClick={restartLoop}
              disabled={aMark === null || bMark === null || bMark <= aMark}
              aria-label="إعادة المقطع"
            >
              ↻ إعادة
            </button>
          </div>
          {loopOn && aMark !== null && bMark !== null && bMark > aMark ? (
            <p className={styles.abNote} role="status">تكرار المقطع من {formatTime(aMark)} إلى {formatTime(bMark)}.</p>
          ) : null}
          {reciters.state === "error" ? (
            <p className={styles.abNote} role="alert">{reciters.message}</p>
          ) : null}
          <p className={styles.sourceNote}>
            {selectedReciter
              ? `المصدر: ${selectedReciter.attribution} — ${selectedReciter.name} (${selectedReciter.reading}). لا تشغيل تلقائي.`
              : "جارٍ جلب المصدر الصوتي المرخّص…"}
          </p>
        </section>
      </div>

      {/* ---- Row 2: zones, listen & compare, quiz ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.zonesPanel} aria-labelledby="tajweed-zones-title">
          <h2 id="tajweed-zones-title" className={styles.panelTitle}>مخارج الحروف (بشكل مبسط)</h2>
          <div className={styles.zonesBody}>
            <svg className={styles.zonesArt} viewBox="0 0 200 180" aria-hidden="true">
              <circle cx="100" cy="90" r="78" fill="none" stroke="rgba(232,197,71,0.35)" strokeWidth="2" />
              <circle cx="100" cy="90" r="52" fill="none" stroke="rgba(232,197,71,0.25)" strokeWidth="1.5" />
              {ZONES.map((zone, index) => {
                const angle = (-90 + index * 72) * (Math.PI / 180);
                const x = 100 + Math.cos(angle) * 78;
                const y = 90 + Math.sin(angle) * 78;
                return (
                  <g key={zone.id}>
                    <line x1="100" y1="90" x2={x} y2={y} stroke={zone.color} strokeWidth="2" opacity="0.7" />
                    <circle cx={x} cy={y} r="9" fill={zone.color} />
                    <circle cx="100" cy="90" r="5" fill="#ffd685" />
                  </g>
                );
              })}
            </svg>
            <ul className={styles.zoneList}>
              {ZONES.map((zone) => (
                <li key={zone.id} style={{ ["--rule" as string]: zone.color }}>
                  <span className={styles.zoneDot} aria-hidden="true" />
                  <strong>{zone.nameAr}</strong>
                  <small>{zone.noteAr}</small>
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.letterBox}>
            <span className={styles.letterLabel}>حرف اليوم</span>
            <span className={styles.letterChar} aria-label={`حرف ${letter}`}>{letter}</span>
            <div className={styles.letterControls}>
              <button type="button" className={styles.ghostBtn} onClick={speakLetter} aria-label="نطق الحرف">
                ▶ صوت الحرف
              </button>
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => setLetter(DAY_LETTERS[(DAY_LETTERS.indexOf(letter as (typeof DAY_LETTERS)[number]) + 1) % DAY_LETTERS.length])}
              >
                التالي
              </button>
            </div>
          </div>
        </section>

        <section className={styles.comparePanel} aria-labelledby="tajweed-compare-title">
          <h2 id="tajweed-compare-title" className={styles.panelTitle}>أنصت وقارن</h2>
          <div className={styles.compareRow}>
            <span className={styles.compareLabel}>القارئ</span>
            <div className={styles.wave} aria-hidden="true">
              {Array.from({ length: 30 }, (_, index) => (
                <span key={index} className={playing ? styles.waveOn : styles.waveOff} />
              ))}
            </div>
          </div>
          <div className={styles.compareRow}>
            <span className={styles.compareLabel}>تسجيلك المحلي</span>
            {recordUrl ? (
              <audio controls src={recordUrl} className={styles.recordAudio} />
            ) : (
              <div className={styles.wave} aria-hidden="true">
                {Array.from({ length: 30 }, (_, index) => (
                  <span key={index} className={recording ? styles.waveRec : styles.waveOff} />
                ))}
              </div>
            )}
          </div>
          <div className={styles.compareActions}>
            {recording ? (
              <button type="button" className={styles.goldBtn} onClick={stopRecording} data-tajweed-record-stop>إيقاف التسجيل</button>
            ) : (
              <button type="button" className={styles.goldBtn} onClick={startRecording} data-tajweed-record>
                {recordUrl ? "سجّل من جديد" : "ابدأ التسجيل المحلي"}
              </button>
            )}
          </div>
          {recordError ? <p className={styles.abNote} role="alert">{recordError}</p> : null}
          <p className={styles.sourceNote}>
            التسجيل يبقى على جهازك فقط ويُمسح عند مغادرة الصفحة — لا يُرفع إلى أي خادم.
          </p>
        </section>

        <section className={styles.quizPanel} aria-labelledby="tajweed-quiz-title">
          <h2 id="tajweed-quiz-title" className={styles.panelTitle}>أي حكم تسمع؟</h2>
          {segments.length === 0 ? (
            <p className={styles.sourceNote}>لا توجد مواضع أحكام محسوبة لهذه الآية.</p>
          ) : quiz ? (
            <>
              <p className={styles.quizWord} lang="ar" dir="rtl">«{quiz.word}»</p>
              <ul className={styles.quizOptions}>
                {quiz.options.map((option) => (
                  <li key={option}>
                    <button
                      type="button"
                      className={`${styles.quizOption} ${quizChoice === option ? styles.quizChosen : ""}`}
                      onClick={() => { setQuizChoice(option); setQuizResult("idle"); }}
                      aria-pressed={quizChoice === option}
                      data-tajweed-option={option}
                    >
                      <span className={styles.quizRadio} aria-hidden="true" />
                      {TAJWEED_RULE_BY_ID[option].nameAr}
                    </button>
                  </li>
                ))}
              </ul>
              <div className={styles.quizActions}>
                <button type="button" className={styles.goldBtn} onClick={checkQuiz} disabled={!quizChoice} data-tajweed-check>
                  تحقق من إجابتك
                </button>
                <button type="button" className={styles.ghostBtn} onClick={makeQuiz}>سؤال آخر</button>
              </div>
              {quizResult !== "idle" ? (
                <p className={quizResult === "right" ? styles.quizRight : styles.quizWrong} role="status">
                  {quizResult === "right"
                    ? "إجابة صحيحة — أحسنت."
                    : `ليست الإجابة — الحكم هنا: ${TAJWEED_RULE_BY_ID[quiz.segment.rule].nameAr}. ${TAJWEED_RULE_BY_ID[quiz.segment.rule].shortAr}`}
                </p>
              ) : null}
            </>
          ) : (
            <button type="button" className={styles.goldBtn} onClick={makeQuiz} data-tajweed-quiz-start>
              ابدأ السؤال
            </button>
          )}
          <p className={styles.sourceNote}>
            محاولاتك: {practice.attempts} — الصحيحة: {practice.correct}
          </p>
        </section>
      </div>

      <footer className={styles.footnote}>
        <p>
          المعمل للتعلّم المبسّط ولا يغني عن المعلم. التلوين محسوب برمجيًا من رسم المصحف العثماني وفق قواعد حفص المتواترة؛
          مرجع علم الأحكام: «التحديد في الإتقان والتجويد» لأبي عمرو الداني (نسخة OpenITI).
        </p>
        <Link href="/mihrab/hifz">العودة إلى محراب الحفظ</Link>
      </footer>
    </main>
  );
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}