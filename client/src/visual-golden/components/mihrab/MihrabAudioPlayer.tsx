import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { QuranChapter } from "@shared/quranChapters";
import {
  reciterKey,
  type QuranReciterStream,
} from "@/visual-golden/services/quran-recitation";
import styles from "./mihrab-audio.module.css";

/**
 * «مشغّل محراب» — the one shared recitation player for the audio wing (B11).
 *
 * Contract (docs/specs/audio-library.md §3 + addendum §3.4):
 *  - states `idle | loading | playing | paused | offline | error`; nothing
 *    plays until a visitor presses تشغيل — no autoplay, ever;
 *  - reciter + source attribution are always visible, with the rights link;
 *  - a broken link answers with an explicit `role="alert"` message and
 *    «إعادة المحاولة», never silence;
 *  - play/pause, next/prev, surah select, repeat, volume, A–B loop, speed
 *    (pitch-preserving) and a sleep timer that fades then pauses;
 *  - Media Session metadata + handlers so lock-screen controls work;
 *  - 48px tap targets, `prefers-reduced-motion` respected, amber errors.
 *
 * Sleep-timer note: the fade ramps `audio.volume` instead of a `GainNode`
 * because every stream here is cross-origin without CORS headers; routing a
 * tainted media element through WebAudio mutes it entirely. The audible
 * result (gradual fade to silence, then pause) is identical.
 */

export type MihrabPlayerState =
  | "idle"
  | "loading"
  | "playing"
  | "paused"
  | "offline"
  | "error";

interface MihrabAudioPlayerProps {
  surah: number;
  onSurahChange: (surah: number) => void;
  surahs: readonly QuranChapter[];
  reciters: readonly QuranReciterStream[];
  recitersLoading: boolean;
  selectedKey: string | null;
  onReciterChange: (key: string) => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;
const SLEEP_CHOICES = [15, 30, 60] as const;
const FADE_MS = 20_000;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

export function MihrabAudioPlayer({
  surah,
  onSurahChange,
  surahs,
  reciters,
  recitersLoading,
  selectedKey,
  onReciterChange,
}: MihrabAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const [state, setState] = useState<MihrabPlayerState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [speed, setSpeed] = useState<number>(1);
  const [repeat, setRepeat] = useState(false);
  const [aPoint, setAPoint] = useState<number | null>(null);
  const [bPoint, setBPoint] = useState<number | null>(null);
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [sleepRemainingMs, setSleepRemainingMs] = useState(0);
  const [online, setOnline] = useState(
    () => typeof navigator === "undefined" ? true : navigator.onLine,
  );
  /** Set by next/prev clicks so the new track resumes without autoplay. */
  const autoResumeRef = useRef(false);
  const sleepDeadlineRef = useRef(0);

  const selected = useMemo(
    () => reciters.find((item) => reciterKey(item) === selectedKey) ?? reciters[0] ?? null,
    [reciters, selectedKey],
  );
  const surahName = surahs.find((item) => item.number === surah)?.arabicName ?? "";
  const streamUrl = selected?.streamUrl ?? null;

  /* ---- connectivity truth (offline is never a guess) ---- */
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    if (!online && state === "playing") {
      audioRef.current?.pause();
      setState("offline");
      setErrorMessage("انقطع الاتصال — التلاوة بثّ من المصدر وتحتاج شبكة.");
    }
  }, [online, state]);

  /* ---- volume / speed are element properties, reapplied on track swap ---- */
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.volume = volume;
      audio.playbackRate = speed;
      // Preserve pitch so slower/faster recitation stays natural.
      audio.preservesPitch = true;
    }
  }, [volume, speed, streamUrl]);

  /* ---- A–B loop ---- */
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || aPoint === null || bPoint === null) return;
    const onTime = () => {
      if (audio.currentTime >= bPoint) audio.currentTime = aPoint;
    };
    audio.addEventListener("timeupdate", onTime);
    return () => audio.removeEventListener("timeupdate", onTime);
  }, [aPoint, bPoint, streamUrl]);

  /* ---- sleep timer: real deadline, fade over the last FADE_MS, then pause ---- */
  useEffect(() => {
    if (sleepMinutes === 0) {
      sleepDeadlineRef.current = 0;
      setSleepRemainingMs(0);
      return;
    }
    sleepDeadlineRef.current = Date.now() + sleepMinutes * 60_000;
    setSleepRemainingMs(sleepMinutes * 60_000);
    const tick = () => {
      const audio = audioRef.current;
      const remaining = sleepDeadlineRef.current - Date.now();
      if (remaining <= 0) {
        window.clearInterval(timer);
        if (audio) {
          audio.volume = volume;
          audio.pause();
        }
        setSleepMinutes(0);
        setState((prev) => (prev === "playing" ? "paused" : prev));
        return;
      }
      setSleepRemainingMs(remaining);
      if (audio && remaining < FADE_MS) {
        audio.volume = Math.max(0, volume * (remaining / FADE_MS));
      }
    };
    const timer = window.setInterval(tick, 1_000);
    return () => window.clearInterval(timer);
    // volume is intentionally read at setup: re-arming on every volume change
    // would restart the timer and never let it finish.
  }, [sleepMinutes]);

  /* ---- resume only when a user action (next/prev) requested the track ---- */
  useEffect(() => {
    if (!streamUrl || !autoResumeRef.current) return;
    autoResumeRef.current = false;
    const audio = audioRef.current;
    if (!audio) return;
    setState("loading");
    audio.play().catch(() => {
      setState("paused");
      setErrorMessage("تعذّر بدء التلاوة تلقائيًا — اضغط تشغيل.");
    });
  }, [streamUrl]);

  /* ---- element events → honest state machine ---- */
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onPlaying = () => {
      setState("playing");
      setErrorMessage(null);
    };
    const onWaiting = () => setState((prev) => (prev === "playing" ? "loading" : prev));
    const onPause = () => setState((prev) => (prev === "loading" ? prev : "paused"));
    const onTime = () => setCurrentTime(audio.currentTime);
    const onMeta = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onError = () => {
      if (!navigator.onLine) {
        setState("offline");
        setErrorMessage("لا يوجد اتصال بالشبكة — التلاوة بثّ من المصدر.");
      } else {
        setState("error");
        setErrorMessage("تعذّر تشغيل هذه التلاوة من المصدر.");
      }
    };
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("error", onError);
    };
  }, [streamUrl]);

  const attemptPlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !streamUrl) return;
    if (!navigator.onLine) {
      setState("offline");
      setErrorMessage("لا يوجد اتصال بالشبكة — التلاوة بثّ من المصدر.");
      return;
    }
    setState("loading");
    audio.play().then(() => {
      setErrorMessage(null);
    }).catch(() => {
      setState("error");
      setErrorMessage("تعذّر تشغيل هذه التلاوة من المصدر.");
    });
  }, [streamUrl]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (state === "playing") {
      audio.pause();
      setState("paused");
    } else {
      attemptPlay();
    }
  }, [state, attemptPlay]);

  const step = useCallback((direction: 1 | -1) => {
    const next = surah + direction;
    if (next < 1 || next > surahs.length) return;
    audioContextRef.current?.resume().catch(() => undefined);
    autoResumeRef.current = state === "playing" || state === "loading";
    setAPoint(null);
    setBPoint(null);
    onSurahChange(next);
  }, [surah, surahs.length, onSurahChange, state]);

  /* ---- Media Session ---- */
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const media = navigator.mediaSession;
    media.metadata = new MediaMetadata({
      title: surahName ? `سورة ${surahName}` : "تلاوة",
      artist: selected?.name ?? "",
      album: "محراب النور",
    });
    media.playbackState = state === "playing" ? "playing" : "paused";
    const audio = audioRef.current;
    if (!audio) return;
    media.setActionHandler("play", () => attemptPlay());
    media.setActionHandler("pause", () => audio.pause());
    media.setActionHandler("previoustrack", () => step(-1));
    media.setActionHandler("nexttrack", () => step(1));
    return () => {
      media.setActionHandler("play", null);
      media.setActionHandler("pause", null);
      media.setActionHandler("previoustrack", null);
      media.setActionHandler("nexttrack", null);
    };
  }, [surahName, selected?.name, state, attemptPlay, step]);

  const handleSurahSelect = (value: number) => {
    autoResumeRef.current = false;
    setAPoint(null);
    setBPoint(null);
    onSurahChange(value);
  };

  const markPoint = (point: "a" | "b") => {
    const audio = audioRef.current;
    if (!audio) return;
    if (point === "a") {
      setAPoint(audio.currentTime);
      setBPoint(null);
    } else if (aPoint !== null) {
      const next = audio.currentTime;
      setBPoint(next > aPoint ? next : aPoint);
      setAPoint(Math.min(aPoint, next));
    }
  };

  const statusText = (() => {
    if (!online) return "غير متصل";
    if (!selected) return recitersLoading ? "نبحث عن القراء…" : "لا توجد تلاوة متاحة لهذه السورة بعد";
    switch (state) {
      case "idle": return "جاهز — اضغط تشغيل";
      case "loading": return "نُجهّز التلاوة…";
      case "playing": return "يُتلى الآن";
      case "paused": return "متوقف مؤقتًا";
      case "offline": return "غير متصل";
      case "error": return "حدث خطأ";
    }
  })();

  const sleepLabel = sleepMinutes === 0
    ? "مؤقّت النوم"
    : `نوم ${formatTime(sleepRemainingMs / 1000)}`;

  return (
    <section
      className={styles.player}
      aria-label="مشغّل التلاوة"
      data-mihrab-player=""
    >
      <div className={styles.selectRow}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>السورة</span>
          <select
            className={styles.select}
            value={surah}
            onChange={(event) => handleSurahSelect(Number(event.target.value))}
          >
            {surahs.map((item) => (
              <option key={item.number} value={item.number}>
                {item.number}. {item.arabicName}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>القارئ</span>
          <select
            className={styles.select}
            value={selectedKey ?? ""}
            onChange={(event) => onReciterChange(event.target.value)}
            disabled={reciters.length === 0}
          >
            {reciters.map((item) => (
              <option key={reciterKey(item)} value={reciterKey(item)}>
                {item.name} — {item.reading}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Attribution is part of the contract: visible in every state. */}
      <p className={styles.attribution}>
        {selected
          ? `${selected.name} — المصدر: ${selected.attribution}`
          : "المصدر: MP3Quran.net"}
        <a
          className={styles.rightsLink}
          href="https://www.mp3quran.net/ar/privacy"
          target="_blank"
          rel="noreferrer"
        >
          شروط الاستخدام
        </a>
      </p>

      <p className={styles.status} aria-live="polite">
        {statusText}
        {surahName ? ` — سورة ${surahName}` : ""}
      </p>

      {(state === "offline" || state === "error") && (
        <p role="alert" className={styles.alert}>
          {errorMessage}
          <button type="button" className={styles.control} onClick={attemptPlay}>
            إعادة المحاولة
          </button>
        </p>
      )}

      <div className={styles.progressRow}>
        <span className={styles.time}>{formatTime(currentTime)}</span>
        <input
          className={styles.seek}
          type="range"
          min={0}
          max={duration || 0}
          step={1}
          value={Math.min(currentTime, duration || 0)}
          aria-label="موضع التلاوة"
          disabled={duration === 0}
          onChange={(event) => {
            const audio = audioRef.current;
            if (audio && duration > 0) {
              audio.currentTime = Number(event.target.value);
              setCurrentTime(Number(event.target.value));
            }
          }}
        />
        <span className={styles.time}>
          {duration > 0 ? formatTime(duration) : "—"}
        </span>
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          className={styles.control}
          onClick={() => step(-1)}
          disabled={surah <= 1}
          aria-label="السورة السابقة"
        >
          ▷ قبلة السابقة
        </button>
        <button
          type="button"
          className={`${styles.control} ${styles.primary}`}
          onClick={togglePlay}
          disabled={!selected || (!online && state !== "playing")}
          aria-label={state === "playing" ? "إيقاف مؤقت" : "تشغيل"}
        >
          {state === "playing" ? "⏸ إيقاف مؤقت" : "▶ تشغيل"}
        </button>
        <button
          type="button"
          className={styles.control}
          onClick={() => step(1)}
          disabled={surah >= surahs.length}
          aria-label="السورة التالية"
        >
          التالية ◁
        </button>
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          className={`${styles.control} ${repeat ? styles.active : ""}`}
          onClick={() => setRepeat((prev) => !prev)}
          aria-pressed={repeat}
        >
          {repeat ? "التكرار مُفعّل" : "تكرار السورة"}
        </button>
        <button
          type="button"
          className={`${styles.control} ${aPoint !== null ? styles.active : ""}`}
          onClick={() => markPoint("a")}
          aria-pressed={aPoint !== null}
        >
          علّم أ
        </button>
        <button
          type="button"
          className={`${styles.control} ${bPoint !== null ? styles.active : ""}`}
          onClick={() => markPoint("b")}
          disabled={aPoint === null}
          aria-pressed={bPoint !== null}
        >
          علّم ب
        </button>
        <button
          type="button"
          className={styles.control}
          onClick={() => { setAPoint(null); setBPoint(null); }}
          disabled={aPoint === null && bPoint === null}
        >
          مسح أ–ب
        </button>
      </div>

      <div className={styles.controls}>
        <label className={styles.miniField}>
          <span>السرعة</span>
          <select
            className={styles.miniSelect}
            value={speed}
            onChange={(event) => setSpeed(Number(event.target.value))}
          >
            {SPEEDS.map((value) => (
              <option key={value} value={value}>{value}×</option>
            ))}
          </select>
        </label>
        <label className={styles.miniField}>
          <span>الصوت</span>
          <input
            className={styles.volume}
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            aria-label="مستوى الصوت"
            onChange={(event) => setVolume(Number(event.target.value))}
          />
        </label>
        <label className={styles.miniField}>
          <span>{sleepLabel}</span>
          <select
            className={styles.miniSelect}
            value={sleepMinutes}
            onChange={(event) => setSleepMinutes(Number(event.target.value))}
          >
            <option value={0}>بدون</option>
            {SLEEP_CHOICES.map((minutes) => (
              <option key={minutes} value={minutes}>{minutes} دقيقة</option>
            ))}
          </select>
        </label>
      </div>

      <audio
        ref={audioRef}
        src={streamUrl ?? undefined}
        preload="none"
        loop={repeat}
        className={styles.hiddenAudio}
        data-mihrab-audio=""
      />
    </section>
  );
}
