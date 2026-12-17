/**
 * World 04 — «سوق الحروف» (Letter Market).
 *
 * A real, fast-but-gentle matching game: the visitor runs a small book stall,
 * reads an order for one Arabic letter, and picks the matching tile from four
 * candidates before the lantern timer runs out. Correct picks build a combo;
 * a wrong pick only resets the combo — never a buzzer, never a loss screen.
 *
 * Accessibility: touch, mouse and 1–4 number keys; aria-live status; reduced
 * motion respected. Progress is recorded through the shared core, exactly as
 * the other kids worlds do. No human figure, no recitation, no invented speech.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Award,
  Check,
  ChevronLeft,
  Flame,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Star,
  Timer,
} from "lucide-react";
import { recordProgress, readProgressEvents } from "@/core";
import { ARABIC_LETTERS, GAMES_ATTRIBUTION } from "./letters-data";

const CHILD_ID = "yra-visitor-child-v1";

/** Each level: order count, seconds on the lantern, and candidate spread. */
const LEVELS = [
  { id: 1, label: "السوق الصغير", orders: 5, seconds: 26, choices: 4 },
  { id: 2, label: "سوق النخيل", orders: 7, seconds: 24, choices: 4 },
  { id: 3, label: "سوق الفجر", orders: 9, seconds: 22, choices: 5 },
] as const;

type Phase = "idle" | "playing" | "won";

interface Order {
  targetIndex: number;
  candidates: number[];
}

interface RoundResult {
  correct: number;
  score: number;
  bestCombo: number;
  wrongPicks: number;
}

function seededOrders(levelIndex: number, count: number, choices: number): Order[] {
  // Deterministic per level: a replay practises the same orders, which is
  // what young learners need. A different level uses a different window.
  let seed = (levelIndex + 3) * 7919;
  const next = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const orders: Order[] = [];
  for (let i = 0; i < count; i++) {
    const target = Math.floor(next() * ARABIC_LETTERS.length) % ARABIC_LETTERS.length;
    const pool = new Set<number>([target]);
    while (pool.size < choices) {
      const candidate = Math.floor(next() * ARABIC_LETTERS.length) % ARABIC_LETTERS.length;
      pool.add(candidate);
    }
    const candidates = [...pool];
    for (let j = candidates.length - 1; j > 0; j--) {
      const k = Math.floor(next() * (j + 1));
      [candidates[j], candidates[k]] = [candidates[k], candidates[j]];
    }
    orders.push({ targetIndex: target, candidates });
  }
  return orders;
}

function ensureChildId(): string {
  try {
    if (typeof window === "undefined") return CHILD_ID;
    const existing = window.localStorage.getItem("yra-child-profile-v1");
    if (existing) {
      const parsed = JSON.parse(existing) as { id?: unknown };
      if (typeof parsed.id === "string") return parsed.id;
    }
  } catch {
    // Private mode: the visitor id stays local to this session only.
  }
  return CHILD_ID;
}

export interface LetterMarketGameProps {
  onComplete?: (level: number, stars: number) => void;
}

export function LetterMarketGame({ onComplete }: LetterMarketGameProps = {}) {
  const reducedMotion = useReducedMotion();
  const [levelIndex, setLevelIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [orderIndex, setOrderIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(LEVELS[0].seconds);
  const [lastPicked, setLastPicked] = useState<number | null>(null);
  const [wrongPicks, setWrongPicks] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const completionRecorded = useRef(false);

  const level = LEVELS[levelIndex];
  const orders = useMemo(
    () => seededOrders(levelIndex, level.orders, level.choices),
    [levelIndex, level.orders, level.choices],
  );
  const order = orders[orderIndex] ?? orders[0];
  const total = level.orders;

  const announce = useCallback((message: string) => {
    setAnnouncement(message);
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    const id = window.setInterval(() => {
      setSecondsLeft((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, levelIndex]);

  const finish = useCallback((finalResult?: RoundResult) => {
    if (completionRecorded.current) return;
    completionRecorded.current = true;
    const result = finalResult ?? { correct: correctCount, score, bestCombo, wrongPicks };
    const earnedStars = result.correct >= total ? 3 : result.correct >= Math.ceil(total * 0.7) ? 2 : 1;
    // The final correct pick calls finish in the same React event as its state
    // updates. Passing the result explicitly prevents that last order from
    // disappearing from the score, stars and saved progress.
    setCorrectCount(result.correct);
    setScore(result.score);
    setBestCombo(result.bestCombo);
    setWrongPicks(result.wrongPicks);
    setPhase("won");
    recordProgress(ensureChildId(), {
      world: "games",
      activityKey: `letters.market.level${level.id}`,
      kind: earnedStars === 3 ? "perfect" : "completed",
      score: Math.max(1, earnedStars * 5 + Math.floor(result.score / 10)),
      meta: {
        level: level.id,
        correct: result.correct,
        total,
        bestCombo: result.bestCombo,
        wrongPicks: result.wrongPicks,
        stars: earnedStars,
      },
    });
    announce(`أنهيت السوق بـ ${earnedStars} نجوم`);
    onComplete?.(level.id, earnedStars);
  }, [announce, bestCombo, correctCount, level.id, onComplete, score, total, wrongPicks]);

  useEffect(() => {
    if (phase === "playing" && secondsLeft === 0) finish();
  }, [finish, phase, secondsLeft]);

  const startLevel = useCallback(
    (index: number) => {
      completionRecorded.current = false;
      setLevelIndex(index);
      setPhase("playing");
      setOrderIndex(0);
      setScore(0);
      setCombo(0);
      setBestCombo(0);
      setCorrectCount(0);
      setWrongPicks(0);
      setLastPicked(null);
      setSecondsLeft(LEVELS[index].seconds);
      announce(`بدأ ${LEVELS[index].label}`);
    },
    [announce],
  );

  const pick = useCallback(
    (letterIndex: number) => {
      if (phase !== "playing") return;
      setLastPicked(letterIndex);
      if (letterIndex === order.targetIndex) {
        const nextCombo = combo + 1;
        const nextBestCombo = Math.max(bestCombo, nextCombo);
        const nextCorrect = correctCount + 1;
        const nextScore = score + 10 + Math.min(nextCombo - 1, 4) * 2;
        setCombo(nextCombo);
        setBestCombo(nextBestCombo);
        setCorrectCount(nextCorrect);
        setScore(nextScore);
        announce(`صحيح — ${ARABIC_LETTERS[letterIndex].letter}، تتابع ${nextCombo}`);
        if (orderIndex + 1 >= total) {
          finish({ correct: nextCorrect, score: nextScore, bestCombo: nextBestCombo, wrongPicks });
        } else {
          setOrderIndex((value) => value + 1);
        }
      } else {
        setCombo(0);
        setWrongPicks((value) => value + 1);
        announce(`حاول مرة أخرى — المطلوب ${ARABIC_LETTERS[order.targetIndex].letter}`);
      }
    },
    [announce, bestCombo, combo, correctCount, finish, order, orderIndex, phase, score, total, wrongPicks],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (phase === "idle" || phase === "won") {
        if (event.key === "Enter") startLevel(phase === "won" ? (levelIndex + 1) % LEVELS.length : 0);
        return;
      }
      const number = Number(event.key);
      if (number >= 1 && number <= order.candidates.length) {
        event.preventDefault();
        pick(order.candidates[number - 1]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [levelIndex, order.candidates, phase, pick, startLevel]);

  const events = readProgressEvents();
  const completedLevels = new Set(
    events
      .filter((event) => event.world === "games" && event.activityKey.startsWith("letters.market.level"))
      .map((event) => event.activityKey),
  );
  const stars = correctCount >= total ? 3 : correctCount >= Math.ceil(total * 0.7) ? 2 : 1;
  const targetLetter = ARABIC_LETTERS[order.targetIndex];
  const motionProps = reducedMotion ? {} : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 } };

  return (
    <section
      className="relative overflow-hidden rounded-3xl border border-amber-300/20 bg-[radial-gradient(circle_at_top,#3b2a1a_0%,#1a1726_55%,#0d1420_100%)] p-5 md:p-8 text-white"
      dir="rtl"
      lang="ar"
      aria-label="لعبة سوق الحروف"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-[repeating-linear-gradient(90deg,rgba(245,158,11,0.22)_0_28px,rgba(255,255,255,0.05)_28px_56px)] opacity-70" />
      <div className="relative flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-600 text-[#201407] shadow-[0_0_24px_rgba(245,158,11,0.4)]">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-amber-100">سوق الحروف</h2>
            <p className="text-xs text-amber-200/70">اقرأ الطلب، اختر الحرف، وابنِ تتابع النجوم</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-amber-200">
            <Timer className="h-4 w-4" /> {secondsLeft} ث
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-orange-400/30 bg-orange-400/10 px-3 py-1 text-orange-200">
            <Flame className="h-4 w-4" /> تتابع {combo}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-slate-200">
            <Star className="h-4 w-4 text-amber-300" /> {score}
          </span>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>

      <div className="mt-6 grid gap-5 md:grid-cols-[1fr_1.4fr]">
        <div className="rounded-2xl border border-amber-200/15 bg-black/25 p-5">
          <p className="text-xs text-slate-400 mb-2">طلب الزبون</p>
          <AnimatePresence mode="wait">
            <motion.div key={order.targetIndex} {...motionProps} className="text-center py-4">
              <div className="mx-auto grid h-28 w-28 place-items-center rounded-3xl border-2 border-amber-300/50 bg-amber-300/10 text-6xl font-bold text-amber-100 shadow-[0_0_40px_rgba(245,158,11,0.25)]">
                {targetLetter.letter}
              </div>
              <p className="mt-3 text-sm text-amber-200/80">{targetLetter.nameAr}</p>
            </motion.div>
          </AnimatePresence>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-l from-amber-300 to-orange-500 transition-all duration-500"
              style={{ width: `${(correctCount / total) * 100}%` }}
            />
          </div>
          <p className="mt-2 text-center text-xs text-slate-400">
            {correctCount} من {total} طلب • {level.label}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="text-xs text-slate-400 mb-3">
            اختر الحرف من البطاقات — أو اضغط 1 إلى {order.candidates.length}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {order.candidates.map((letterIndex, position) => {
              const letter = ARABIC_LETTERS[letterIndex];
              const isLast = lastPicked === letterIndex;
              return (
                <motion.button
                  key={`${orderIndex}-${letterIndex}`}
                  type="button"
                  {...motionProps}
                  whileTap={reducedMotion ? undefined : { scale: 0.95 }}
                  onClick={() => pick(letterIndex)}
                  disabled={phase !== "playing"}
                  aria-label={`الخيار ${position + 1}: حرف ${letter.letter}`}
                  className={`group relative min-h-[84px] rounded-2xl border px-3 py-4 text-3xl font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-default ${
                    isLast && letterIndex !== order.targetIndex
                      ? "border-rose-400/40 bg-rose-400/10 text-rose-200"
                      : "border-white/15 bg-white/5 text-white hover:border-amber-300/60 hover:bg-amber-300/10"
                  }`}
                >
                  {letter.letter}
                  <span className="absolute bottom-1 left-2 grid h-5 w-5 place-items-center rounded-full bg-black/40 text-[10px] text-slate-300">
                    {position + 1}
                  </span>
                  {isLast && letterIndex === order.targetIndex && (
                    <Check className="absolute left-2 top-2 h-4 w-4 text-emerald-300" />
                  )}
                </motion.button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {LEVELS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => startLevel(index)}
                className={`rounded-xl border px-3 py-2 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${
                  index === levelIndex && phase !== "idle"
                    ? "border-amber-400/60 bg-amber-400/15 text-amber-100"
                    : "border-white/10 bg-white/5 text-slate-300 hover:border-white/30"
                }`}
                aria-label={`ابدأ ${item.label}`}
              >
                {item.label}
                {completedLevels.has(`letters.market.level${item.id}`) && (
                  <Star className="ms-1 inline h-3 w-3 text-amber-300" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {phase === "idle" && (
        <div className="mt-5 flex flex-col items-center gap-3 rounded-2xl border border-amber-300/20 bg-amber-300/5 p-6 text-center">
          <Sparkles className="h-7 w-7 text-amber-300" />
          <p className="text-sm text-amber-100">
            ثلاثة مستويات، كل مستوى أطول من الذي قبله. اختر مستوى للبدء.
          </p>
          <button
            type="button"
            onClick={() => startLevel(0)}
            className="rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 px-6 py-2.5 font-semibold text-[#241604] shadow-lg transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
          >
            افتح السوق
          </button>
        </div>
      )}

      {phase === "won" && (
        <div className="mt-5 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-6 text-center">
          <div className="mb-2 flex items-center justify-center gap-1 text-amber-300" aria-label={`${stars} نجوم`}>
            {[0, 1, 2].map((index) => (
              <Star key={index} className={`h-7 w-7 ${index < stars ? "fill-amber-300" : "opacity-25"}`} />
            ))}
          </div>
          <h3 className="text-lg font-bold text-emerald-100">أغلقت السوق بنجاح</h3>
          <p className="mt-1 text-xs text-emerald-200/80">
            {correctCount} طلب صحيح • أفضل تتابع {bestCombo} • النقاط {score}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => startLevel(levelIndex)}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-2 text-sm text-white transition hover:bg-white/20"
            >
              <RefreshCw className="h-4 w-4" /> إعادة المستوى
            </button>
            <button
              type="button"
              onClick={() => startLevel((levelIndex + 1) % LEVELS.length)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-400"
            >
              <ChevronLeft className="h-4 w-4" /> المستوى التالي
            </button>
          </div>
        </div>
      )}

      <footer className="mt-6 flex flex-col gap-1 border-t border-white/10 pt-4 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span>{GAMES_ATTRIBUTION.noteAr}</span>
        <span className="inline-flex items-center gap-1">
          <Award className="h-3.5 w-3.5 text-amber-400/80" />
          تقدّمك محفوظ على هذا الجهاز
        </span>
      </footer>
    </section>
  );
}
