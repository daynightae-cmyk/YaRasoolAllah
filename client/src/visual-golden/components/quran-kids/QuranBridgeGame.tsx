/**
 * World 01 — القرآن للأطفال: «رحلة النور والحروف».
 * جسر الآيات: كلمات الآية تطفو على أحجار في نهر هادئ. يسحب الطفل الكلمات
 * (أو يضغط ثم ينقر على حجر) بالترتيب الصحيح ليعبر القارب.
 *
 * خصائص الوصول: اللمس، الفأرة، واللوحة المفاتيح (Tab للتنقل، Enter للإيداع).
 * لا أصوات سلبية عند الخطأ: الحجر يهتز بلطف ويعود الكلمة إلى الحوض.
 * التقدم يُسجل عبر النواة المشتركة (localStorage للزائر، Supabase عند تسجيل الدخول لاحقًا).
 * التلاوة تُبث مباشرة من MP3Quran.net بصوت الشيخ فارس عبّاد دون إعادة استضافة.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Compass,
  Music,
  Pause,
  Play,
  RefreshCw,
  Star,
  Sparkles,
  Volume2,
} from "lucide-react";
import {
  recordProgress,
  readProgressEvents,
} from "@/core";
import { countKidsCompletedActivities } from "@/core/kids-progress";
import {
  findFaresAbbadReciter,
  getQuranRecitations,
  type QuranReciterStream,
} from "@/visual-golden/services/quran-recitation";
import { isPlaybackAbortError } from "@/visual-golden/services/audio";
import {
  WORLD01_SURAH,
  WORLD01_AYAHS,
  WORLD01_RECITATION,
  stageWords,
  verifyAyahText,
  WORLD01_ATTRIBUTION,
} from "./bridge-data";

/** معرف طفل الزائر الثابت (التخزين المحلي فقط). لا يُستخدم لحساب حقيقي. */
const VISITOR_CHILD_ID = "yra-visitor-child-v1";

type RecitationState =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; reciter: QuranReciterStream; rightsUrl: string };

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function ensureVisitorChildId(): string {
  try {
    if (typeof window === "undefined") return VISITOR_CHILD_ID;
    const existing = localStorage.getItem("yra-child-profile-v1");
    if (existing) {
      try {
        const parsed = JSON.parse(existing);
        if (parsed && typeof parsed.id === "string") return parsed.id;
      } catch {
        // fall through to default
      }
    }
    localStorage.setItem(
      "yra-child-profile-v1",
      JSON.stringify({
        id: VISITOR_CHILD_ID,
        parentUserId: VISITOR_CHILD_ID,
        nickname: "الطفل",
        ageBand: "7-9",
        avatarKey: null,
        createdAt: new Date().toISOString(),
      }),
    );
    return VISITOR_CHILD_ID;
  } catch {
    return VISITOR_CHILD_ID;
  }
}

/** نغمة نقر محلية آمنة (لا ملف صوتي خارجي، لا ترخيص مطلوب). */
function playTone(freq: number, ms: number) {
  if (typeof window === "undefined" || typeof AudioContext === "undefined")
    return;
  try {
    const Ctx =
      window.AudioContext || (window as unknown as { webkitAudioContext: unknown }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ms / 1000);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + ms / 1000);
  } catch {
    // الصوت التقديري اختياري؛ عدم توفره لا يوقف اللعبة.
  }
}

interface StoneSlot {
  index: number;
  wordId: string | null;
}

interface QuranBridgeGameProps {
  onComplete?: () => void;
}

export function QuranBridgeGame({ onComplete }: QuranBridgeGameProps = {}) {
  const childId = ensureVisitorChildId();
  const [surah, setSurah] = useState(WORLD01_SURAH);
  const [ayahIndex, setAyahIndex] = useState(0);
  const [status, setStatus] = useState<"playing" | "won">("playing");
  const [mistakes, setMistakes] = useState(0);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [recitation, setRecitation] = useState<RecitationState>({ state: "loading" });
  const [recitationAttempt, setRecitationAttempt] = useState(0);
  const [recitationPlaying, setRecitationPlaying] = useState(false);
  const [recitationError, setRecitationError] = useState<string | null>(null);
  const [recitationTime, setRecitationTime] = useState(0);
  const [recitationDuration, setRecitationDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const ayah = WORLD01_AYAHS[ayahIndex];
  const words = useMemo(() => stageWords(surah, ayah.number), [surah, ayah.number]);
  const totalSlots = words.length;

  const [slots, setSlots] = useState<StoneSlot[]>(
    words.map((_, index) => ({ index, wordId: null })),
  );
  const [pool, setPool] = useState(words.slice());

  const selectedWord = useMemo(
    () => words.find((w) => w.id === selectedWordId),
    [words, selectedWordId],
  );

  const isWon = slots.every((s) => s.wordId !== null);

  /** نغمة النقر تُحترم فقط عندما يكون مفتاح الأصوات مفعّلاً. */
  const playCue = useCallback(
    (freq: number, ms: number) => {
      if (soundOn) playTone(freq, ms);
    },
    [soundOn],
  );

  // Fares Abbad recitation: governed MP3Quran stream fetched from the prod API.
  useEffect(() => {
    const controller = new AbortController();
    setRecitation({ state: "loading" });
    setRecitationError(null);
    setRecitationPlaying(false);
    setRecitationTime(0);
    setRecitationDuration(0);
    getQuranRecitations(WORLD01_SURAH, controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        const reciter = findFaresAbbadReciter(payload.reciters);
        if (!reciter) {
          setRecitation({
            state: "error",
            message: "تلاوة الشيخ فارس عبّاد غير متاحة من MP3Quran لهذه السورة الآن.",
          });
          return;
        }
        setRecitation({ state: "ready", reciter, rightsUrl: payload.rightsUrl });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isPlaybackAbortError(error)) return;
        setRecitation({
          state: "error",
          message: "تعذر جلب تلاوة الشيخ فارس عبّاد من MP3Quran الآن.",
        });
      });
    return () => controller.abort();
  }, [recitationAttempt]);

  const toggleRecitation = async () => {
    const audio = audioRef.current;
    if (!audio || recitation.state !== "ready") return;
    if (recitationPlaying) {
      audio.pause();
      return;
    }
    try {
      setRecitationError(null);
      await audio.play();
    } catch (error) {
      if (isPlaybackAbortError(error)) return;
      setRecitationPlaying(false);
      setRecitationError("تعذر تشغيل البث من MP3Quran الآن. يمكنك متابعة اللعب بالنص.");
    }
  };

  const handleRecitationError = () => {
    setRecitationPlaying(false);
    setRecitationError("تعذر تشغيل البث من MP3Quran الآن. يمكنك متابعة اللعب بالنص.");
  };

  useEffect(() => {
    if (isWon && status === "playing") {
      setStatus("won");
      const kind = mistakes === 0 ? "perfect" : "completed";
      const score = mistakes === 0 ? 10 : Math.max(1, 10 - mistakes);
      recordProgress(
        childId,
        {
          world: "quran",
          activityKey: `bridge.${surah}.${ayah.number}`,
          kind,
          score,
          meta: { mistakes, ayah: `${surah}:${ayah.number}` },
        },
      );
      playCue(880, 220);
      setTimeout(() => {
        playCue(1046, 220);
        onComplete?.();
      }, 300);
    }
  }, [isWon, status, childId, surah, ayah.number, mistakes, onComplete, playCue]);

  /**
   * Resets the board for a specific ayah index in one batch, using that
   * ayah's own word list. The previous implementation reused the current
   * `words` while bumping the index, leaving stale slots/pool for the next
   * ayah (different word counts).
   */
  const resetForAyah = useCallback(
    (index: number) => {
      const target = WORLD01_AYAHS[index];
      const nextWords = stageWords(surah, target.number);
      setAyahIndex(index);
      setStatus("playing");
      setMistakes(0);
      setSelectedWordId(null);
      setSlots(nextWords.map((_, i) => ({ index: i, wordId: null })));
      setPool(nextWords.slice());
    },
    [surah],
  );

  const nextAyah = useCallback(() => {
    if (ayahIndex + 1 >= WORLD01_AYAHS.length) return;
    resetForAyah(ayahIndex + 1);
  }, [ayahIndex, resetForAyah]);

  const resetAyah = useCallback(() => resetForAyah(ayahIndex), [ayahIndex, resetForAyah]);

  const placedCount = slots.filter((s) => s.wordId !== null).length;

  //word to place next: first empty slot index
  const nextEmptySlot = slots.findIndex((s) => s.wordId === null);

  /** tries to place selectedWord into slot index */
  const placeWord = useCallback(
    (slotIndex: number, wordId: string) => {
      const word = words.find((w) => w.id === wordId);
      if (!word) return false;
      const slot = slots[slotIndex];
      if (!slot || slot.wordId !== null) return false;

      const correct = word.index === slotIndex;
      if (correct) {
        const nextSlots = [...slots];
        nextSlots[slotIndex] = { index: slotIndex, wordId };
        setSlots(nextSlots);
        setPool(pool.filter((w) => w.id !== wordId));
        setSelectedWordId(null);
        playCue(660, 150);
        return true;
      }

      // خطأ لطيف: الاهتزاز فقط، لا صوت سلبي، الكلمة تعود للحوض.
      setMistakes((m) => m + 1);
      playCue(220, 120);
      setSelectedWordId(null);
      return false;
    },
    [words, slots, pool, playCue],
  );

  const handleSelectWord = (wordId: string) => {
    setSelectedWordId(wordId === selectedWordId ? null : wordId);
    playCue(440, 80);
  };

  const handleSlotClick = (slotIndex: number) => {
    if (!selectedWordId) return;
    placeWord(slotIndex, selectedWordId);
  };

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Tab") return; // leave default focus order
      if (e.key === "Enter" || e.key === " ") {
        if (selectedWordId && nextEmptySlot >= 0) {
          e.preventDefault();
          placeWord(nextEmptySlot, selectedWordId);
        }
      }
      if (e.key === "Escape") setSelectedWordId(null);
    },
    [selectedWordId, nextEmptySlot, placeWord],
  );

  useEffect(() => {
    const listener = handleKeyDown as unknown as EventListener;
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [handleKeyDown]);

  const wordDrag = useMemo(
    () =>
      words.map((w) => ({
        id: w.id,
        text: w.text,
        active: selectedWordId === w.id,
      })),
    [words, selectedWordId],
  );

  const eventsSoFar = readProgressEvents();
  const doneThisAyah = eventsSoFar.some(
    (e) =>
      e.world === "quran" &&
      e.activityKey === `bridge.${surah}.${ayah.number}`,
  );

  return (
    <section
      className="w-full min-h-screen bg-gradient-to-b from-[#0b1220] via-[#142130] to-[#0f1a28] text-white p-4 md:p-8"
      dir="rtl"
      lang="ar"
    >
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg">
              <Compass className="w-5 h-5 text-[#0b1220]" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-amber-100">
                رحلة النور والحروف
              </h1>
              <p className="text-xs text-slate-400">القرآن للأطفال • جسر الآيات</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              aria-label={soundOn ? "كتم أصوات النقر" : "تشغيل أصوات النقر"}
              aria-pressed={soundOn}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition"
            >
              {soundOn ? <Volume2 className="w-5 h-5" /> : <Music className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={resetAyah}
              aria-label="إعادة الآية"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Ayah info */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-sm text-slate-400">
            سورة {surah} — الآية {ayah.number}
          </span>
          {doneThisAyah && (
            <span className="text-xs bg-green-500/20 text-green-300 px-2 py-0.5 rounded border border-green-500/40">
              مكتملة سابقًا
            </span>
          )}
        </div>

        {/* Recitation: real governed MP3Quran stream — Sheikh Fares Abbad */}
        <div
          data-testid="fares-abbad-recitation"
          className="mb-5 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-amber-100">
              <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>تلاوة سورة الفاتحة بصوت الشيخ فارس عبّاد</span>
            </div>
            {recitation.state === "loading" && (
              <span role="status" className="text-xs text-slate-300">
                جارٍ جلب التلاوة من MP3Quran…
              </span>
            )}
            {recitation.state === "error" && (
              <div className="flex items-center gap-2 text-xs text-rose-200">
                <span role="alert">{recitation.message}</span>
                <button
                  type="button"
                  onClick={() => setRecitationAttempt((n) => n + 1)}
                  className="px-3 py-1 rounded-lg border border-rose-300/40 hover:bg-rose-300/10 transition"
                >
                  إعادة المحاولة
                </button>
              </div>
            )}
            {recitation.state === "ready" && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  data-testid="fares-abbad-play"
                  onClick={() => void toggleRecitation()}
                  aria-label={
                    recitationPlaying
                      ? "إيقاف تلاوة الشيخ فارس عبّاد مؤقتًا"
                      : "تشغيل تلاوة الشيخ فارس عبّاد"
                  }
                  aria-pressed={recitationPlaying}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0b1220] text-sm font-bold transition"
                >
                  {recitationPlaying ? (
                    <Pause className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Play className="w-4 h-4" aria-hidden="true" />
                  )}
                  {recitationPlaying ? "إيقاف مؤقت" : "استمع بصوت فارس عبّاد"}
                </button>
                {(recitationPlaying || recitationTime > 0) && (
                  <span className="text-xs text-slate-300 tabular-nums" dir="ltr">
                    {formatClock(recitationTime)} / {formatClock(recitationDuration)}
                  </span>
                )}
              </div>
            )}
          </div>
          {recitation.state === "ready" && (
            <p className="mt-2 text-[11px] text-slate-400">
              بث مباشر من {recitation.reciter.attribution} — {recitation.reciter.name} ·{" "}
              {recitation.reciter.reading} (سورة كاملة؛ لا توقيتات كلمة-بكلمة)
            </p>
          )}
          {recitationError && (
            <p role="alert" className="mt-2 text-xs text-rose-200">
              {recitationError}
            </p>
          )}
          {recitation.state === "ready" && (
            <audio
              ref={audioRef}
              data-testid="fares-abbad-audio"
              src={recitation.reciter.streamUrl}
              preload="metadata"
              onPlay={() => {
                setRecitationError(null);
                setRecitationPlaying(true);
              }}
              onPause={() => setRecitationPlaying(false)}
              onEnded={() => {
                setRecitationPlaying(false);
                setRecitationTime(0);
              }}
              onTimeUpdate={(e) => setRecitationTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) =>
                setRecitationDuration(
                  Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0,
                )
              }
              onError={handleRecitationError}
            />
          )}
        </div>

        {/* River scene */}
        <div className="relative h-[340px] md:h-[420px] rounded-2xl overflow-hidden border border-white/10 bg-[#0b1d2d]/60 backdrop-blur-sm mb-6">
          {/* decorative stars */}
          <div className="absolute inset-0 -z-10 opacity-40 pointer-events-none">
            {[...Array(24)].map((_, i) => (
              <div
                key={i}
                className="absolute bg-white rounded-full blur-sm animate-pulse"
                style={{
                  left: Math.random() * 100,
                  top: Math.random() * 100,
                  width: 2 + Math.random() * 3,
                  height: 2 + Math.random() * 3,
                  animationDelay: `${Math.random() * 3}s`,
                }}
              />
            ))}
          </div>

          {/* River */}
          <div className="absolute bottom-0 left-0 right-0 h-[38%] bg-gradient-to-t from-[#3b82f6] to-[#1d4ed8]/40">
            <div className="absolute inset-0 overflow-hidden">
              <div
                className="absolute -top-[60%] left-0 right-0 h-[120%] border-t-4 border-white/20"
                style={{ animation: "riverFlow 12s linear infinite" }}
              />
              <div
                className="absolute -top-[70%] left-0 right-0 h-[120%] border-t-2 border-white/10"
                style={{ animation: "riverFlow 8s linear infinite reverse", opacity: 0.6 }}
              />
            </div>
          </div>

          {/* Stepping stones row */}
          <div
            className="absolute bottom-[36%] left-0 right-0 flex items-center justify-center gap-4 px-4"
            style={{ zIndex: 10 }}
          >
            {slots.map((slot) => {
              const word = words.find((w) => w.id === slot.wordId);
              const isActiveSlot = slot.index === nextEmptySlot;
              return (
                <motion.div
                  key={slot.index}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleSlotClick(slot.index)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && selectedWordId) {
                      e.preventDefault();
                      handleSlotClick(slot.index);
                    }
                  }}
                  aria-label={
                    word
                      ? `كلمة "${word.text}" في الموضع ${slot.index + 1}`
                      : `مكان فارغ في الموضع ${slot.index + 1}`
                  }
                  className="relative"
                >
                  <div
                    className={`w-[110px] h-[110px] rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                      slot.wordId
                        ? "bg-emerald-500/20 border-emerald-400 text-emerald-100 shadow-[0_0_20px_rgba(16,185,129,0.35)]"
                        : isActiveSlot
                        ? "bg-white/5 border-amber-500/50 text-amber-200 animate-pulse"
                        : "bg-white/5 border-white/10 text-slate-400"
                    }`}
                  >
                    {word ? (
                      <span className="text-xl md:text-2xl font-semibold leading-none" dir="rtl">
                        {word.text}
                      </span>
                    ) : (
                      <span className="text-xs">مكان</span>
                    )}
                  </div>
                  {isActiveSlot && slot.wordId === null && (
                    <div className="absolute -top-4 -right-4 w-6 h-6 rounded-full bg-amber-500 border-2 border-white text-[10px] flex items-center justify-center shadow-lg">
                      ★
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>

          {/* Boat */}
          <motion.div
            className="absolute left-0 bottom-[52%] w-20 h-10 flex items-center justify-center pointer-events-none"
            style={{
              left: isWon ? "calc(100% - 60px)" : "0",
              transition: "left 1.2s cubic-bezier(0.4, 0, 0.2, 1)",
              zIndex: 20,
            }}
          >
            <div className="w-full h-full flex items-center justify-center gap-1 text-amber-400 drop-shadow-lg">
              <span className="text-[20px]" aria-hidden="true">⛵</span>
              <Sparkles className="w-4 h-4 animate-pulse" />
            </div>
          </motion.div>
        </div>

        {/* Word pool */}
        <div className="mb-6">
          <p className="text-xs text-slate-400 mb-3">
            اسحب الكلمة إلى مكانها الصحيح في الجسر — أو اضغط الكلمة ثم اضغط المكان
          </p>
          <div className="flex flex-wrap gap-3 justify-center md:justify-start">
            <AnimatePresence>
              {wordDrag.map((w) => (
                <motion.button
                  key={w.id}
                  layoutId={`word-${w.id}`}
                  whileHover={{ scale: 1.08, y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => handleSelectWord(w.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectWord(w.id);
                    }
                  }}
                  aria-label={`كلمة "${w.text}" — اضغط لتحديدها`}
                  tabIndex={0}
                  className={`rounded-2xl px-4 py-3 text-lg font-semibold border transition-all duration-300 shadow-md ${
                    w.active
                      ? "bg-amber-500 border-amber-400 text-[#0b1220] shadow-[0_0_16px_rgba(245,158,11,0.5)]"
                      : "bg-white/5 border-white/10 text-white hover:bg-white/10 hover:border-white/30"
                  }`}>
                  {w.text}
                </motion.button>
              ))}
            </AnimatePresence>
            {pool.length === 0 && (
              <div className="text-xs text-slate-400 italic">جميع الكلمات وُضعت في الجسر</div>
            )}
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full bg-white/5 rounded-full h-3 mb-2 overflow-hidden border border-white/10">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500 shadow-[0_0_12px_rgba(245,158,11,0.4)]"
            style={{ width: `${(placedCount / totalSlots) * 100}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-slate-400">
          <span>{placedCount} من {totalSlots} كلمة</span>
          <span>أخطاء لطيفة: {mistakes}</span>
        </div>

        {/* Result */}
        {status === "won" && (
          <div className="mt-6 p-6 rounded-2xl border border-green-500/30 bg-green-500/10 text-center animate-in fade-in slide-in-from-top-2 duration-500">
            <div className="text-4xl mb-2">🌟</div>
            <h2 className="text-xl font-bold text-green-200 mb-1">
              عبرت القارب بسلام!
            </h2>
            <p className="text-sm text-green-300 mb-3">
              الآيات الموصولة: {ayah.number} من {WORLD01_AYAHS.length}
            </p>
            {ayahIndex + 1 < WORLD01_AYAHS.length ? (
              <button
                type="button"
                onClick={nextAyah}
                aria-label="الآية التالية"
                className="px-6 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold transition shadow-lg"
              >
                الآية التالية ⟶
              </button>
            ) : (
              <button
                type="button"
                onClick={() => resetForAyah(0)}
                aria-label="إعادة السورة من الآية الأولى"
                className="px-6 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold transition shadow-lg"
              >
                أعد رحلة السورة من البداية
              </button>
            )}
          </div>
        )}

        {/* Footer: attribution + progress readback */}
        <footer className="mt-8 pt-6 border-t border-white/10 flex flex-col md:flex-row justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-col gap-1">
            <div>
              {WORLD01_ATTRIBUTION.attributionAr} —{" "}
              {WORLD01_ATTRIBUTION.textType} v{WORLD01_ATTRIBUTION.version}
            </div>
            <div>
              الصوت: {WORLD01_RECITATION.provider} — تلاوة الشيخ{" "}
              {WORLD01_RECITATION.reciterNameAr} (بث مباشر، لا إعادة استضافة)
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
            <span>
              تقدمك محفوظ على هذا الجهاز ({countKidsCompletedActivities()} نشاط)
            </span>
          </div>
        </footer>
      </div>
    </section>
  );
}
