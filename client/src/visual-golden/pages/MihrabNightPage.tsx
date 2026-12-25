/**
 * B16 «مصباح الليل — نوم وسكينة» — /mihrab/fortress/night
 *
 * Owner reference «مصباح الليل_ نوم وسكينة.png»:
 *  - the arch with the crescent, the mosque skyline and the lantern; the
 *    title «مصباح الليل» + «نوم وسكينة»; the big ring timer with «بدء
 *    المؤقت» and the waveform;
 *  - «روتين النوم الهادئ»: «تلاوة قرآنية هادئة — من سورة الملك» (the governed
 *    MP3Quran stream, user-started, never autoplay) and «أذكار النوم — بصوت
 *    مريح» (Quranic verses from the corpus via speechSynthesis), plus
 *    «خيارات إضافية»;
 *  - «خيارات المؤقت» (15 / 30 / 45 / 60 دقيقة), «إطفاء الشاشة تدريجيًا بعد
 *    انتهاء المؤقت» toggle, «مستوى الصوت» slider;
 *  - the footer «راحة قلبك .. في طاعة ربك».
 *
 * Honesty: when the timer reaches zero the audio really stops (pause +
 * volume fade to zero in the last 15 seconds) and the screen dim overlay
 * follows the remaining time; session history is stored locally only.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { getQuranVerse } from "@/services/quranService";
import {
  getQuranRecitations,
  pickReciter,
  reciterKey,
  type QuranReciterStream,
} from "@/visual-golden/services/quran-recitation";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-night.module.css";

const KEY = "yra-mihrab-night-v1";
const DURATIONS = [15, 30, 45, 60] as const;
const FADE_SECONDS = 15;

interface NightSession {
  at: number;
  minutes: number;
  content: string;
}

interface NightStore {
  duration: number;
  volume: number;
  fadeScreen: boolean;
  history: NightSession[];
}

const SLEEP_VERSES = [
  { id: "kursi", label: "آية الكرسي", surah: 2, ayah: 255, surahNameAr: "البقرة" },
  { id: "ikhlas", label: "سورة الإخلاص", surah: 112, ayah: 1, surahNameAr: "الإخلاص" },
  { id: "falaq", label: "سورة الفلق", surah: 113, ayah: 1, surahNameAr: "الفلق" },
  { id: "nas", label: "سورة الناس", surah: 114, ayah: 1, surahNameAr: "الناس" },
] as const;

function defaultStore(): NightStore {
  return { duration: 30, volume: 0.7, fadeScreen: true, history: [] };
}

function loadStore(): NightStore {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NightStore>;
      return {
        duration: typeof parsed.duration === "number" && (DURATIONS as readonly number[]).includes(parsed.duration) ? parsed.duration : 30,
        volume: typeof parsed.volume === "number" && parsed.volume >= 0 && parsed.volume <= 1 ? parsed.volume : 0.7,
        fadeScreen: parsed.fadeScreen !== false,
        history: Array.isArray(parsed.history)
          ? parsed.history.filter((item): item is NightSession => Boolean(item) && typeof item.at === "number").slice(0, 20)
          : [],
      };
    }
  } catch {
    /* storage unavailable */
  }
  return defaultStore();
}

function saveStore(store: NightStore): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable */
  }
}

function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function MihrabNightPage() {
  const [store, setStore] = useState<NightStore>(() => loadStore());
  const [remaining, setRemaining] = useState<number>(() => loadStore().duration * 60);
  const [running, setRunning] = useState(false);
  const [content, setContent] = useState<"tilawa" | "adhkar">("tilawa");
  const [playingAudio, setPlayingAudio] = useState(false);
  const [reciters, setReciters] = useState<QuranReciterStream[]>([]);
  const [reciterKeyValue, setReciterKeyValue] = useState<string | null>(null);
  const [verseTexts, setVerseTexts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [showMore, setShowMore] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  /* ---- verse texts from the corpus for the adhkar option ---- */
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      SLEEP_VERSES.map(async (verse) => {
        try {
          const result = await getQuranVerse(verse.surah, verse.ayah);
          return [verse.id, result?.arabic?.trim() || ""] as const;
        } catch {
          return [verse.id, ""] as const;
        }
      }),
    ).then((pairs) => {
      if (cancelled) return;
      const record: Record<string, string> = {};
      for (const [id, text] of pairs) record[id] = text;
      setVerseTexts(record);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---- reciters for سورة الملك (67) ---- */
  useEffect(() => {
    const controller = new AbortController();
    getQuranRecitations(67, controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setReciters(payload.reciters);
        const chosen = pickReciter(payload.reciters, reciterKeyValue);
        if (chosen) setReciterKeyValue(reciterKey(chosen));
      })
      .catch(() => {
        if (!controller.signal.aborted) setReciters([]);
      });
    return () => controller.abort();
  }, [reciterKeyValue]);

  const reciter = reciters.find((item) => reciterKey(item) === reciterKeyValue) ?? reciters[0] ?? null;
  const streamUrl = reciter?.streamUrl ?? "";

  const patch = useCallback((partial: Partial<NightStore>) => {
    setStore((previous) => {
      const next = { ...previous, ...partial };
      saveStore(next);
      return next;
    });
  }, []);

  const totalSeconds = store.duration * 60;
  const progress = totalSeconds > 0 ? Math.max(0, Math.min(1, remaining / totalSeconds)) : 0;

  /* ---- the timer tick: decrement, fade the volume, stop audio at zero ---- */
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setRemaining((previous) => {
        const next = previous - 1;
        if (next <= 0) {
          const audio = audioRef.current;
          if (audio) {
            audio.pause();
            audio.currentTime = 0;
          }
          setPlayingAudio(false);
          if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
          setRunning(false);
          setStore((current) => {
            const history = [
              { at: Date.now(), minutes: current.duration, content: content === "tilawa" ? "تلاوة سورة الملك" : "أذكار النوم" },
              ...current.history,
            ].slice(0, 20);
            const updated = { ...current, history };
            saveStore(updated);
            return updated;
          });
          setNotice("انتهت الجلسة — توقف الصوت وأُطفئت الشاشة تدريجيًا.");
          return 0;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, content]);

  /* ---- volume: base volume, fading to zero in the last 15 seconds ---- */
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const fade = running && remaining <= FADE_SECONDS ? Math.max(0, remaining / FADE_SECONDS) : 1;
    audio.volume = Math.max(0, Math.min(1, store.volume * fade));
  }, [store.volume, remaining, running, streamUrl]);

  const startTimer = useCallback(() => {
    if (remaining <= 0) setRemaining(store.duration * 60);
    setRunning(true);
    setNotice("");
  }, [remaining, store.duration]);

  const pauseTimer = useCallback(() => {
    setRunning(false);
    setNotice("أُوقف المؤقت مؤقتًا.");
  }, []);

  const resetTimer = useCallback(() => {
    setRunning(false);
    setRemaining(store.duration * 60);
  }, [store.duration]);

  const chooseDuration = useCallback((minutes: number) => {
    patch({ duration: minutes });
    setRemaining(minutes * 60);
    setRunning(false);
  }, [patch]);

  const stopAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    setPlayingAudio(false);
    setNotice("توقف الصوت.");
  }, []);

  const toggleTilawa = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !streamUrl) {
      setNotice("المصدر الصوتي غير متاح الآن.");
      return;
    }
    if (audio.paused) {
      audio.volume = store.volume;
      void audio.play().then(() => setPlayingAudio(true)).catch(() => setNotice("تعذّر تشغيل المصدر الصوتي."));
    } else {
      audio.pause();
      setPlayingAudio(false);
    }
  }, [streamUrl, store.volume]);

  const playAdhkar = useCallback(() => {
    const text = SLEEP_VERSES.map((verse) => verseTexts[verse.id] || "").filter(Boolean).join(" ");
    if (typeof window === "undefined" || !window.speechSynthesis || !text) {
      setNotice("الصوت غير متاح الآن.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ar-SA";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setNotice("يُقرأ الآن ورد النوم من المصحف الموثق.");
  }, [verseTexts]);

  // Stop everything when leaving the page.
  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, []);

  const dimOpacity = store.fadeScreen ? Math.min(0.72, (1 - progress) * 0.72) : 0;
  const lastSession = store.history[0] ?? null;

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-night" dir="rtl" lang="ar">
      <div className={styles.dimOverlay} style={{ opacity: dimOpacity }} aria-hidden="true" />

      {/* ---- Hero stage: arch + crescent + mosque + lantern ---- */}
      <section className={styles.stage} aria-labelledby="night-title">
        <svg className={styles.stageArt} viewBox="0 0 1200 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b16Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#031624" />
              <stop offset="1" stopColor="#062a22" />
            </linearGradient>
            <linearGradient id="b16Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe1a6" />
              <stop offset="1" stopColor="#e0902a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="420" fill="url(#b16Sky)" />
          {Array.from({ length: 60 }, (_, i) => (
            <circle key={i} cx={(i * 173) % 1190 + 5} cy={(i * 61) % 260 + 5} r={i % 5 === 0 ? 1.8 : 1} fill="#fff3d6" opacity={i % 3 === 0 ? 0.7 : 0.35} />
          ))}
          {/* arch frame */}
          <path d="M180 420V220Q180 50 440 50Q700 50 700 220V420" fill="none" stroke="url(#b16Gold)" strokeWidth="8" />
          <path d="M230 420V230Q230 100 440 100Q650 100 650 230V420" fill="none" stroke="#c9a35a" strokeWidth="2" opacity="0.55" />
          {/* crescent */}
          <path d="M380 120a60 60 0 1 0 42 104a48 48 0 1 1 -42 -104z" fill="url(#b16Gold)" />
          {/* mosque */}
          <g fill="#0d3b2c">
            <rect x="250" y="330" width="380" height="50" />
            <path d="M400 330q45 -70 90 0z" fill="#14543c" />
            <rect x="430" y="240" width="30" height="90" fill="#14543c" />
            <path d="M428 240q17 -28 34 0z" fill="#ffd685" />
            <rect x="282" y="270" width="10" height="60" />
            <path d="M278 272l9 -18 9 18z" fill="#ffd685" />
            <rect x="580" y="280" width="10" height="50" />
            <path d="M576 282l9 -16 9 16z" fill="#ffd685" />
          </g>
          {/* the lantern */}
          <g transform="translate(850 250)">
            <ellipse cx="0" cy="120" rx="60" ry="10" fill="#ffd685" opacity="0.35" />
            <path d="M-26 20h52c10 18 10 56 0 74h-52c-10-18 -10-56 0-74z" fill="#ffb84d" opacity="0.85" />
            <path d="M-18 0h36l-6 10h-24z" fill="url(#b16Gold)" />
            <path d="M-32 20h64" stroke="url(#b16Gold)" strokeWidth="4" />
            <path d="M-30 94h60l-8 12h-44z" fill="url(#b16Gold)" />
            <circle cx="0" cy="56" r="14" fill="#fff3d6" opacity="0.9" />
          </g>
        </svg>
        <MihrabPlate name="night-hero" position="50% 45%" />

        <div className={styles.stageHead}>
          <h1 id="night-title" className={styles.title}>مصباح الليل</h1>
          <p className={styles.subtitle}>نوم وسكينة</p>
        </div>

        {/* Big ring timer */}
        <div className={styles.timerWrap}>
          <div className={styles.timerRing} role="img" aria-label={`المؤقت المتبقي ${formatClock(remaining)}`}>
            <svg viewBox="0 0 220 220" aria-hidden="true">
              <circle cx="110" cy="110" r="98" className={styles.ringTrack} />
              <circle
                cx="110"
                cy="110"
                r="98"
                className={styles.ringBar}
                style={{ strokeDasharray: `${progress * 615.7} 615.7` }}
              />
            </svg>
            <div className={styles.timerBody}>
              <span className={styles.bedIcon} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path d="M3 18v-8a2 2 0 0 1 2-2h5v6h9a2 2 0 0 1 2 2v2M3 16h18M6 8V6h4v2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <strong className={styles.timerValue} data-night-clock>{formatClock(remaining)}</strong>
              <span className={styles.timerUnit}>دقيقة</span>
            </div>
          </div>
          <div className={styles.timerActions}>
            {running ? (
              <button type="button" className={styles.goldBtn} onClick={pauseTimer} data-night-pause>إيقاف مؤقت</button>
            ) : (
              <button type="button" className={styles.goldBtn} onClick={startTimer} data-night-start>
                ▶ بدء المؤقت
              </button>
            )}
            <button type="button" className={styles.ghostBtn} onClick={resetTimer} data-night-reset>تصفير</button>
          </div>
        </div>

        <div className={styles.wave} aria-hidden="true">
          {Array.from({ length: 48 }, (_, index) => (
            <span key={index} style={{ ["--i" as string]: index }} className={playingAudio ? styles.waveOn : styles.waveOff} />
          ))}
        </div>
      </section>

      {/* ---- Row: routine (right) ; timer options / dim / volume (bottom) ---- */}
      <div className={styles.bodyRow}>
        <section className={styles.routinePanel} aria-labelledby="night-routine-title">
          <h2 id="night-routine-title" className={styles.panelTitle}>روتين النوم الهادئ</h2>
          <ul className={styles.routineList}>
            <li className={styles.routineItem}>
              <button
                type="button"
                className={styles.routinePlay}
                onClick={() => { setContent("tilawa"); toggleTilawa(); }}
                aria-label={playingAudio && content === "tilawa" ? "إيقاف التلاوة" : "تشغيل التلاوة"}
                data-night-tilawa
              >
                {playingAudio && content === "tilawa" ? "⏸" : "▶"}
              </button>
              <span className={styles.routineText}>
                <strong>تلاوة قرآنية هادئة</strong>
                <small>من سورة الملك{reciter ? ` — ${reciter.name}` : ""}</small>
              </span>
              <span className={styles.routineCheck} aria-hidden="true">{content === "tilawa" ? "✓" : ""}</span>
            </li>
            <li className={styles.routineItem}>
              <button
                type="button"
                className={styles.routinePlay}
                onClick={() => { setContent("adhkar"); playAdhkar(); }}
                aria-label="قراءة أذكار النوم"
                data-night-adhkar
              >
                ▶
              </button>
              <span className={styles.routineText}>
                <strong>أذكار النوم</strong>
                <small>آيات من المصحف الموثق بصوت واضح</small>
              </span>
              <span className={styles.routineCheck} aria-hidden="true">{content === "adhkar" ? "✓" : ""}</span>
            </li>
          </ul>
          <button type="button" className={styles.moreBtn} onClick={() => setShowMore((v) => !v)} aria-expanded={showMore} data-night-more>
            {showMore ? "إخفاء الخيارات الإضافية" : "خيارات إضافية"}
          </button>
          {showMore ? (
            <div className={styles.extraBox}>
              <label className={styles.field}>
                القارئ
                <select
                  value={reciterKeyValue ?? ""}
                  onChange={(event) => setReciterKeyValue(event.target.value)}
                  disabled={reciters.length === 0}
                >
                  {reciters.length === 0 ? <option value="">—</option> : null}
                  {reciters.map((item) => (
                    <option key={reciterKey(item)} value={reciterKey(item)}>{item.name}</option>
                  ))}
                </select>
              </label>
              <button type="button" className={styles.ghostBtn} onClick={stopAudio} data-night-stop>إيقاف الصوت</button>
            </div>
          ) : null}
          <p className={styles.note} role="status">{notice || (lastSession ? `آخر جلسة: ${lastSession.minutes} دقيقة — ${lastSession.content}` : "لا جلسات محفوظة بعد.")}</p>
          <div className={styles.adhkarBox} aria-label="آيات النوم">
            <ul className={styles.adhkarList}>
              {SLEEP_VERSES.map((verse) => (
                <li key={verse.id}>
                  <details>
                    <summary>{verse.label} — سورة {verse.surahNameAr}</summary>
                    <p lang="ar" dir="rtl" className={styles.adhkarText}>
                      {verseTexts[verse.id] || "جارٍ قراءة النص من المصحف الموثق…"}
                    </p>
                  </details>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div className={styles.controlsCol}>
          <section className={styles.optionCard} aria-labelledby="night-duration-title">
            <h2 id="night-duration-title" className={styles.panelTitle}>خيارات المؤقت</h2>
            <div className={styles.durationRow}>
              {DURATIONS.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  className={store.duration === minutes ? styles.durationActive : styles.durationBtn}
                  onClick={() => chooseDuration(minutes)}
                  aria-pressed={store.duration === minutes}
                  data-night-duration={minutes}
                >
                  {minutes} د
                </button>
              ))}
            </div>
          </section>

          <section className={styles.optionCard} aria-labelledby="night-dim-title">
            <h2 id="night-dim-title" className={styles.panelTitle}>إطفاء الشاشة تدريجيًا</h2>
            <p className={styles.note}>بعد انتهاء المؤقت</p>
            <div className={styles.dimRow}>
              <button
                type="button"
                role="switch"
                aria-checked={store.fadeScreen}
                className={`${styles.switch} ${store.fadeScreen ? styles.switchOn : ""}`}
                onClick={() => patch({ fadeScreen: !store.fadeScreen })}
                data-night-dim
              >
                <span className={styles.switchTrack} aria-hidden="true"><i /></span>
                <span>{store.fadeScreen ? "مفعّل" : "متوقف"}</span>
              </button>
              <span className={styles.moonRow} aria-hidden="true">
                {Array.from({ length: 6 }, (_, i) => (
                  <i key={i} className={styles[`moon_${i}`]} />
                ))}
              </span>
            </div>
          </section>

          <section className={styles.optionCard} aria-labelledby="night-volume-title">
            <h2 id="night-volume-title" className={styles.panelTitle}>مستوى الصوت</h2>
            <label className={styles.volumeRow}>
              <span className={styles.srOnly}>مستوى الصوت</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(store.volume * 100)}
                onChange={(event) => patch({ volume: Number(event.target.value) / 100 })}
                data-night-volume
              />
              <b>{Math.round(store.volume * 100)}٪</b>
            </label>
            <p className={styles.note}>يخفت الصوت تلقائيًا في آخر 15 ثانية قبل انتهاء المؤقت.</p>
          </section>
        </div>
      </div>

      <audio ref={audioRef} src={streamUrl || undefined} preload="none" />

      <footer className={styles.footnote}>
        <p>راحة قلبك .. في طاعة ربك</p>
        <Link href="/mihrab/fortress/shield">العودة إلى درع النور</Link>
      </footer>
    </main>
  );
}