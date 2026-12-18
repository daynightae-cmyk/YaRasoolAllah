/**
 * World 04 — «أكمل الكلمة» (Complete the Word).
 *
 * A real memorize-then-build game: the word shines for a few seconds, then
 * disappears letter by letter — the child rebuilds it from letter tiles.
 * Correct tiles build a combo; a wrong tile only shakes and resets the combo,
 * never a buzzer, never a loss screen. A hint lamp may fill one blank but caps
 * the star rating, so the gentle path is still a real path.
 *
 * Vocabulary comes only from the governed example-word set in letters-data.
 * Accessibility: touch, mouse and 1–6 number keys, Backspace to undo, H for a
 * hint, Enter to start; aria-live status; reduced motion respected. Progress is
 * recorded through the shared core, exactly as the other kids worlds do.
 * No human figure, no recitation, no invented speech, no religious quotation.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Award,
  BookOpen,
  ChevronLeft,
  Cloud,
  Compass,
  Flower,
  Heart,
  Lightbulb,
  Leaf,
  Moon,
  Mountain,
  RefreshCw,
  Ship,
  Sparkles,
  Star,
  Sun,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { recordProgress, readProgressEvents } from "@/core";
import {
  ARABIC_LETTERS,
  GAME_WORDS,
  GAMES_ATTRIBUTION,
  WORD_LEVELS,
  type ArabicLetter,
  type GameWord,
} from "./letters-data";

const CHILD_ID = "yra-visitor-child-v1";

/** Letters that are never chosen as a blank (hamza forms and ta marbuta). */
const BLANK_BLOCKED = new Set(["أ", "إ", "آ", "ء", "ؤ", "ئ", "ة"]);

const ICONS: Record<ArabicLetter["iconKey"], LucideIcon> = {
  Star,
  Sun,
  Moon,
  Leaf,
  Tree: Leaf,
  Ship,
  BookOpen,
  Heart,
  Mountain,
  Cloud,
  Compass,
  Shield: Star,
  Flower,
  Wind: Cloud,
  Puzzle: Star,
  Lightbulb,
};

type Phase = "idle" | "showing" | "building" | "wordDone" | "won";

interface RoundPlan {
  word: string;
  chars: string[];
  /** Logical indices of the hidden letters, ascending. */
  blanks: number[];
  /** The letters the child must place, in blank order. */
  missing: string[];
  /** Shuffled tile letters (missing letters + distractors). */
  tiles: string[];
  iconKey: ArabicLetter["iconKey"];
}

function eligibleBlanks(chars: string[], hidden: number): number[] {
  const eligible = chars
    .map((char, index) => ({ char, index }))
    .filter(({ char }) => !BLANK_BLOCKED.has(char))
    .map(({ index }) => index);
  // Keep the first letter visible as an anchor: hide the last eligible ones.
  const take = Math.min(hidden, eligible.length);
  return eligible.slice(eligible.length - take).sort((a, b) => a - b);
}

function seededRng(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value * 1103515245 + 12345) & 0x7fffffff;
    return value / 0x7fffffff;
  };
}

/** Deterministic round plans per level — a replay practises the same words. */
function buildPlans(levelId: number): RoundPlan[] {
  const level = WORD_LEVELS.find((item) => item.id === levelId) ?? WORD_LEVELS[0];
  const words = GAME_WORDS.filter((entry: GameWord) => entry.level === levelId);
  return words.map((entry, wordIndex) => {
    const chars = [...entry.word];
    const hidden = entry.hidden ?? level.hidden;
    const blanks = eligibleBlanks(chars, hidden);
    const missing = blanks.map((index) => chars[index]);
    const next = seededRng((levelId + 5) * 7919 + wordIndex * 104729);
    // Distractors: governed letters that do not appear in the word.
    const distractors: string[] = [];
    let guard = 0;
    while (distractors.length < Math.max(0, level.tiles - missing.length) && guard < 200) {
      guard += 1;
      const candidate = ARABIC_LETTERS[Math.floor(next() * ARABIC_LETTERS.length) % ARABIC_LETTERS.length].letter;
      if (!chars.includes(candidate) && !distractors.includes(candidate)) distractors.push(candidate);
    }
    const tiles = [...missing, ...distractors];
    for (let j = tiles.length - 1; j > 0; j--) {
      const k = Math.floor(next() * (j + 1));
      [tiles[j], tiles[k]] = [tiles[k], tiles[j]];
    }
    return { word: entry.word, chars, blanks, missing, tiles, iconKey: entry.iconKey };
  });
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

export interface WordBuilderGameProps {
  onComplete?: (level: number, stars: number) => void;
}

export function WordBuilderGame({ onComplete }: WordBuilderGameProps = {}) {
  const reducedMotion = useReducedMotion();
  const [levelIndex, setLevelIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [wordIndex, setWordIndex] = useState(0);
  const [placed, setPlaced] = useState<Array<string | null>>([]);
  const [tileUsed, setTileUsed] = useState<boolean[]>([]);
  const [filledBy, setFilledBy] = useState<Array<number | null>>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [wrongTile, setWrongTile] = useState<number | null>(null);
  const [lastWordOk, setLastWordOk] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const completionRecorded = useRef(false);
  const advanceTimer = useRef<number | null>(null);

  const level = WORD_LEVELS[levelIndex];
  const plans = useMemo(() => buildPlans(level.id), [level.id]);
  const plan = plans[wordIndex] ?? plans[0];
  const totalWords = plans.length;

  const announce = useCallback((message: string) => {
    setAnnouncement(message);
  }, []);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimer.current !== null) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
  }, []);

  useEffect(() => clearAdvanceTimer, [clearAdvanceTimer]);

  // Memorize window: the full word shines, then the build phase opens.
  useEffect(() => {
    if (phase !== "showing") return;
    const id = window.setTimeout(() => setPhase("building"), reducedMotion ? Math.min(level.showMs, 1600) : level.showMs);
    return () => window.clearTimeout(id);
  }, [phase, level.showMs, reducedMotion]);

  const stars = mistakes === 0 && hintsUsed === 0 ? 3 : mistakes <= 2 && hintsUsed <= 1 ? 2 : 1;

  const finish = useCallback(
    (finalScore: number, finalCombo: number) => {
      if (completionRecorded.current) return;
      completionRecorded.current = true;
      const earnedStars = mistakes === 0 && hintsUsed === 0
        ? 3
        : mistakes <= 2 && hintsUsed <= 1
          ? 2
          : 1;
      setPhase("won");
      recordProgress(ensureChildId(), {
        world: "games",
        activityKey: `letters.words.level${level.id}`,
        kind: earnedStars === 3 ? "perfect" : "completed",
        score: Math.max(1, earnedStars * 5 + Math.floor(finalScore / 10)),
        meta: {
          level: level.id,
          words: totalWords,
          mistakes,
          hints: hintsUsed,
          bestCombo: finalCombo,
          stars: earnedStars,
        },
      });
      announce(`أكملت الكلمة بـ ${earnedStars} نجوم`);
      onComplete?.(level.id, earnedStars);
    },
    [announce, hintsUsed, level.id, mistakes, onComplete, totalWords],
  );

  const startLevel = useCallback(
    (index: number) => {
      clearAdvanceTimer();
      completionRecorded.current = false;
      setLevelIndex(index);
      setWordIndex(0);
      setScore(0);
      setCombo(0);
      setBestCombo(0);
      setMistakes(0);
      setHintsUsed(0);
      setWrongTile(null);
      setLastWordOk(true);
      const first = buildPlans(WORD_LEVELS[index].id)[0];
      setPlaced(Array(first.blanks.length).fill(null));
      setTileUsed(Array(first.tiles.length).fill(false));
      setFilledBy(Array(first.blanks.length).fill(null));
      setPhase("showing");
      announce(`بدأ ${WORD_LEVELS[index].label} — احفظ الكلمة جيدًا`);
    },
    [announce, clearAdvanceTimer],
  );

  const advanceWord = useCallback(
    (nextScore: number, nextCombo: number) => {
      clearAdvanceTimer();
      setPhase("wordDone");
      const delay = reducedMotion ? 700 : 1100;
      advanceTimer.current = window.setTimeout(() => {
        advanceTimer.current = null;
        const next = wordIndex + 1;
        if (next >= plans.length) {
          finish(nextScore, nextCombo);
          return;
        }
        const nextPlan = plans[next];
        setWordIndex(next);
        setPlaced(Array(nextPlan.blanks.length).fill(null));
        setTileUsed(Array(nextPlan.tiles.length).fill(false));
        setFilledBy(Array(nextPlan.blanks.length).fill(null));
        setPhase("showing");
      }, delay);
    },
    [clearAdvanceTimer, finish, plans, reducedMotion, wordIndex],
  );

  const placeTile = useCallback(
    (tileIndex: number) => {
      if (phase !== "building" || tileUsed[tileIndex]) return;
      const blankOrder = placed.map((value, index) => (value === null ? index : -1)).filter((index) => index >= 0);
      const slot = blankOrder[0];
      if (slot === undefined) return;
      const expected = plan.missing[slot];
      const letter = plan.tiles[tileIndex];
      if (letter === expected) {
        const nextPlaced = [...placed];
        nextPlaced[slot] = letter;
        const nextUsed = [...tileUsed];
        nextUsed[tileIndex] = true;
        const nextFilledBy = [...filledBy];
        nextFilledBy[slot] = tileIndex;
        setPlaced(nextPlaced);
        setTileUsed(nextUsed);
        setFilledBy(nextFilledBy);
        setLastWordOk(true);
        const nextScore = score + 5;
        setScore(nextScore);
        const done = nextPlaced.every((value) => value !== null);
        if (done) {
          const nextCombo = combo + 1;
          const nextBest = Math.max(bestCombo, nextCombo);
          setCombo(nextCombo);
          setBestCombo(nextBest);
          announce(`أحسنت — ${plan.word}، تتابع ${nextCombo}`);
          advanceWord(nextScore + 10, nextCombo);
        } else {
          announce(`صحيح — ${letter}`);
        }
      } else {
        setWrongTile(tileIndex);
        setMistakes((value) => value + 1);
        setCombo(0);
        setLastWordOk(false);
        announce(`حاول مرة أخرى — راقب ترتيب الحروف`);
        window.setTimeout(() => setWrongTile(null), 450);
      }
    },
    [advanceWord, announce, bestCombo, combo, filledBy, phase, plan, placed, score, tileUsed],
  );

  const undo = useCallback(() => {
    if (phase !== "building") return;
    const lastSlot = placed.reduce<number>((acc, value, index) => (value !== null ? index : acc), -1);
    if (lastSlot < 0) return;
    const tileIndex = filledBy[lastSlot];
    const nextPlaced = [...placed];
    nextPlaced[lastSlot] = null;
    setPlaced(nextPlaced);
    if (tileIndex !== null) {
      const nextUsed = [...tileUsed];
      nextUsed[tileIndex] = false;
      setTileUsed(nextUsed);
      const nextFilledBy = [...filledBy];
      nextFilledBy[lastSlot] = null;
      setFilledBy(nextFilledBy);
    }
    announce("تم التراجع عن آخر حرف");
  }, [announce, filledBy, phase, placed, tileUsed]);

  const useHint = useCallback(() => {
    if (phase !== "building") return;
    const slot = placed.findIndex((value) => value === null);
    if (slot < 0) return;
    const expected = plan.missing[slot];
    const tileIndex = plan.tiles.findIndex((letter, index) => letter === expected && !tileUsed[index]);
    if (tileIndex < 0) return;
    const nextPlaced = [...placed];
    nextPlaced[slot] = expected;
    setPlaced(nextPlaced);
    const nextUsed = [...tileUsed];
    nextUsed[tileIndex] = true;
    setTileUsed(nextUsed);
    const nextFilledBy = [...filledBy];
    nextFilledBy[slot] = tileIndex;
    setFilledBy(nextFilledBy);
    setHintsUsed((value) => value + 1);
    setLastWordOk(false);
    const done = nextPlaced.every((value) => value !== null);
    if (done) {
      announce(`مصباح النور أكمل ${plan.word}`);
      advanceWord(score + 10, combo);
    } else {
      announce(`المصباح أضاء الحرف ${expected}`);
    }
  }, [advanceWord, announce, combo, filledBy, phase, plan, placed, score, tileUsed]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (phase === "idle" || phase === "won") {
        if (event.key === "Enter") startLevel(phase === "won" ? (levelIndex + 1) % WORD_LEVELS.length : 0);
        return;
      }
      if (phase !== "building") return;
      const number = Number(event.key);
      if (number >= 1 && number <= plan.tiles.length) {
        event.preventDefault();
        placeTile(number - 1);
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        undo();
        return;
      }
      if (event.key.toLowerCase() === "h") {
        event.preventDefault();
        useHint();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [levelIndex, phase, plan.tiles.length, placeTile, startLevel, undo, useHint]);

  const events = readProgressEvents();
  const completedLevels = new Set(
    events
      .filter((event) => event.world === "games" && event.activityKey.startsWith("letters.words.level"))
      .map((event) => event.activityKey),
  );
  const Icon = ICONS[plan.iconKey] ?? Star;
  const motionProps = reducedMotion ? {} : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 } };
  const nextSlot = placed.findIndex((value) => value === null);

  return (
    <section
      className="relative overflow-hidden rounded-3xl border border-sky-300/20 bg-[radial-gradient(circle_at_top,#122c3f_0%,#131a2c_55%,#0d1420_100%)] p-5 md:p-8 text-white"
      dir="rtl"
      lang="ar"
      aria-label="لعبة أكمل الكلمة"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-[repeating-linear-gradient(90deg,rgba(56,189,248,0.18)_0_28px,rgba(255,255,255,0.05)_28px_56px)] opacity-70" />
      <div className="relative flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-sky-300 to-cyan-600 text-[#06131c] shadow-[0_0_24px_rgba(56,189,248,0.4)]">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-sky-100">أكمل الكلمة</h2>
            <p className="text-xs text-sky-200/70">احفظ الكلمة ثمّ ابنِها من البطاقات قبل أن تخفت</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-sky-200">
            <Sparkles className="h-4 w-4" /> {wordIndex + 1} من {totalWords}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-cyan-200">
            <Star className="h-4 w-4" /> تتابع {combo}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-slate-200">
            <Star className="h-4 w-4 text-sky-300" /> {score}
          </span>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>

      <div className="mt-6 grid gap-5 md:grid-cols-[1fr_1.4fr]">
        <div className="rounded-2xl border border-sky-200/15 bg-black/25 p-5">
          <p className="text-xs text-slate-400 mb-2">
            {phase === "showing" ? "احفظ الكلمة جيدًا" : phase === "wordDone" ? "أحسنت — الكلمة اكتملت" : "ابنِ الكلمة"}
          </p>
          <div className="text-center py-4">
            <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl border border-sky-300/40 bg-sky-300/10 text-sky-100">
              <Icon className="h-7 w-7" />
            </div>
            <AnimatePresence mode="wait">
              {phase === "showing" && (
                <motion.div key={`show-${level.id}-${wordIndex}`} {...motionProps}>
                  <div className="mx-auto grid h-28 w-full max-w-[260px] place-items-center rounded-3xl border-2 border-sky-300/50 bg-sky-300/10 text-5xl font-bold text-sky-50 shadow-[0_0_40px_rgba(56,189,248,0.25)]">
                    {plan.word}
                  </div>
                  <div className="mx-auto mt-3 h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-sky-300 to-cyan-500"
                      style={
                        reducedMotion
                          ? { width: "100%" }
                          : { width: "100%", animation: `yra-word-show ${level.showMs}ms linear forwards` }
                      }
                    />
                  </div>
                </motion.div>
              )}
              {(phase === "building" || phase === "wordDone") && (
                <motion.div key={`build-${level.id}-${wordIndex}`} {...motionProps}>
                  <div className="mx-auto flex w-full max-w-[320px] items-center justify-center gap-2" dir="rtl">
                    {plan.chars.map((char, index) => {
                      const blankAt = plan.blanks.indexOf(index);
                      if (blankAt < 0) {
                        return (
                          <span
                            key={index}
                            className="grid h-16 w-12 place-items-center rounded-xl border border-white/10 bg-white/5 text-3xl font-bold text-slate-200"
                          >
                            {char}
                          </span>
                        );
                      }
                      const value = placed[blankAt];
                      const isNext = phase === "building" && blankAt === nextSlot;
                      return (
                        <span
                          key={index}
                          aria-label={value ? `الحرف ${value}` : "خانة فارغة"}
                          className={`grid h-16 w-12 place-items-center rounded-xl border-2 text-3xl font-bold transition ${
                            value
                              ? "border-emerald-300/60 bg-emerald-300/10 text-emerald-100"
                              : isNext
                                ? "border-sky-300/80 bg-sky-300/10 text-transparent shadow-[0_0_18px_rgba(56,189,248,0.35)]"
                                : "border-dashed border-sky-300/40 bg-white/5 text-transparent"
                          }`}
                        >
                          {value ?? char}
                        </span>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-xs text-slate-400">
                    {phase === "wordDone" ? plan.word : `${placed.filter((v) => v !== null).length} من ${plan.blanks.length} حروف`}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-l from-sky-300 to-cyan-500 transition-all duration-500"
              style={{ width: `${(wordIndex / totalWords) * 100}%` }}
            />
          </div>
          <p className="mt-2 text-center text-xs text-slate-400">
            {wordIndex + 1} من {totalWords} كلمة • {level.label} • أخطاء {mistakes}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="text-xs text-slate-400 mb-3">
            اختر البطاقة بالترتيب — أو اضغط 1 إلى {plan.tiles.length} • تراجع: Backspace • تلميح: H
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {plan.tiles.map((letter, tileIndex) => {
              const used = tileUsed[tileIndex];
              const isWrong = wrongTile === tileIndex;
              return (
                <motion.button
                  key={`${level.id}-${wordIndex}-${tileIndex}`}
                  type="button"
                  {...motionProps}
                  whileTap={reducedMotion || used ? undefined : { scale: 0.95 }}
                  animate={isWrong && !reducedMotion ? { x: [0, -6, 6, -4, 4, 0] } : undefined}
                  onClick={() => placeTile(tileIndex)}
                  disabled={phase !== "building" || used}
                  aria-label={`البطاقة ${tileIndex + 1}: حرف ${letter}${used ? " (مستخدمة)" : ""}`}
                  className={`group relative min-h-[84px] rounded-2xl border px-2 py-4 text-3xl font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 disabled:cursor-default ${
                    used
                      ? "border-emerald-300/30 bg-emerald-300/5 text-emerald-200/40"
                      : isWrong
                        ? "border-rose-400/50 bg-rose-400/10 text-rose-200"
                        : "border-white/15 bg-white/5 text-white hover:border-sky-300/60 hover:bg-sky-300/10"
                  }`}
                >
                  {letter}
                  <span className="absolute bottom-1 left-2 grid h-5 w-5 place-items-center rounded-full bg-black/40 text-[10px] text-slate-300">
                    {tileIndex + 1}
                  </span>
                </motion.button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={undo}
              disabled={phase !== "building"}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-slate-200 transition hover:border-white/30 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
            >
              <Undo2 className="h-4 w-4" /> تراجع
            </button>
            <button
              type="button"
              onClick={useHint}
              disabled={phase !== "building"}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-300/30 bg-amber-300/10 px-4 py-2 text-xs text-amber-100 transition hover:border-amber-300/60 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <Lightbulb className="h-4 w-4" /> مصباح النور (يخفض النجمة)
            </button>
            {WORD_LEVELS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => startLevel(index)}
                className={`rounded-xl border px-3 py-2 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 ${
                  index === levelIndex && phase !== "idle"
                    ? "border-sky-400/60 bg-sky-400/15 text-sky-100"
                    : "border-white/10 bg-white/5 text-slate-300 hover:border-white/30"
                }`}
                aria-label={`ابدأ ${item.label}`}
              >
                {item.label}
                {completedLevels.has(`letters.words.level${item.id}`) && (
                  <Star className="ms-1 inline h-3 w-3 text-sky-300" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {phase === "idle" && (
        <div className="mt-5 flex flex-col items-center gap-3 rounded-2xl border border-sky-300/20 bg-sky-300/5 p-6 text-center">
          <Sparkles className="h-7 w-7 text-sky-300" />
          <p className="text-sm text-sky-100">
            ثلاثة مستويات: تشاهد الكلمة تلمع ثم تبنيها من البطاقات. كل مستوى أصعب من الذي قبله.
          </p>
          <button
            type="button"
            onClick={() => startLevel(0)}
            className="rounded-xl bg-gradient-to-l from-sky-400 to-cyan-500 px-6 py-2.5 font-semibold text-[#04141d] shadow-lg transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-200"
          >
            ابدأ اللعب
          </button>
        </div>
      )}

      {phase === "won" && (
        <div className="mt-5 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-6 text-center">
          <div className="mb-2 flex items-center justify-center gap-1 text-sky-300" aria-label={`${stars} نجوم`}>
            {[0, 1, 2].map((index) => (
              <Star key={index} className={`h-7 w-7 ${index < stars ? "fill-sky-300 text-sky-300" : "opacity-25"}`} />
            ))}
          </div>
          <h3 className="text-lg font-bold text-emerald-100">اكتملت القافلة</h3>
          <p className="mt-1 text-xs text-emerald-200/80">
            {totalWords} كلمات • أخطاء {mistakes} • تلميحات {hintsUsed} • أفضل تتابع {bestCombo} • النقاط {score}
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
              onClick={() => startLevel((levelIndex + 1) % WORD_LEVELS.length)}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-sky-400"
            >
              <ChevronLeft className="h-4 w-4" /> المستوى التالي
            </button>
          </div>
        </div>
      )}

      <footer className="mt-6 flex flex-col gap-1 border-t border-white/10 pt-4 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span>{GAMES_ATTRIBUTION.noteAr}</span>
        <span className="inline-flex items-center gap-1">
          <Award className="h-3.5 w-3.5 text-sky-400/80" />
          تقدّمك محفوظ على هذا الجهاز
        </span>
      </footer>

      {!reducedMotion && (
        <style>{`@keyframes yra-word-show { from { width: 100%; } to { width: 0%; } }`}</style>
      )}
    </section>
  );
}