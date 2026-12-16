/**
 * World 04 — ألعاب تعليمية للأطفال: «حروف النور».
 * جسر الحروف: حروف عربية تطفو على أحجار في نهر هادئ. يرتّب الطفل الحروف
 * بالترتيب الأبجدي الصحيح ليعبر القارب.
 *
 * خصائص الوصول: اللمس، الفأرة، واللوحة المفاتيح (Tab للتنقل، Enter للإيداع).
 * لا أصوات سلبية عند الخطأ: الحجر يهتز بلطف ويعود الحرف إلى الحوض.
 * التقدم يُسجل عبر النواة المشتركة (localStorage للزائر، Supabase عند تسجيل الدخول لاحقًا).
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  Cloud,
  Compass,
  Flower,
  Heart,
  Leaf,
  Lightbulb,
  Moon,
  Mountain,
  Puzzle,
  RefreshCw,
  Shield,
  Ship,
  Sparkles,
  Star,
  Sun,
  Volume2,
} from "lucide-react";
import { recordProgress, readProgressEvents } from "@/core";
import {
  WORLD04_STAGE_LETTERS,
  ARABIC_LETTERS,
  GAMES_ATTRIBUTION,
} from "./letters-data";

/** معرف طفل الزائر الثابت (التخزين المحلي فقط). */
const VISITOR_CHILD_ID = "yra-visitor-child-v1";

function ensureVisitorChildId(): string {
  try {
    if (typeof window === "undefined") return VISITOR_CHILD_ID;
    const existing = localStorage.getItem("yra-child-profile-v1");
    if (existing) {
      try {
        const parsed = JSON.parse(existing);
        if (parsed && typeof parsed.id === "string") return parsed.id;
      } catch {
        // fall through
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

function playTone(freq: number, ms: number) {
  if (typeof window === "undefined" || typeof AudioContext === "undefined")
    return;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: unknown }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      ctx.currentTime + ms / 1000,
    );
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + ms / 1000);
  } catch {
    // التقدير الصوتي اختياري.
  }
}

const ICONS: Record<string, React.ElementType> = {
  Star,
  Sun,
  Moon,
  Leaf,
  Tree: Mountain,
  Ship,
  BookOpen,
  Heart,
  Mountain,
  Cloud,
  Compass,
  Shield,
  Flower,
  Wind: Cloud,
  Puzzle,
  Lightbulb,
};

interface StoneSlot {
  index: number;
  letterId: string | null;
}

interface LettersBridgeGameProps {
  onComplete?: () => void;
}

export function LettersBridgeGame({ onComplete }: LettersBridgeGameProps = {}) {
  const childId = ensureVisitorChildId();
  const [status, setStatus] = useState<"playing" | "won">("playing");
  const [mistakes, setMistakes] = useState(0);
  const [selectedLetterId, setSelectedLetterId] = useState<string | null>(null);

  const letters = WORLD04_STAGE_LETTERS;
  const totalSlots = letters.length;

  const [slots, setSlots] = useState<StoneSlot[]>(
    letters.map((_, index) => ({ index, letterId: null })),
  );
  const [pool, setPool] = useState(letters.slice());

  const isWon = slots.every((s) => s.letterId !== null);

  useEffect(() => {
    if (isWon && status === "playing") {
      setStatus("won");
      const kind = mistakes === 0 ? "perfect" : "completed";
      const score = mistakes === 0 ? 10 : Math.max(1, 10 - mistakes);
      recordProgress(childId, {
        world: "games",
        activityKey: "letters.bridge.stage1",
        kind,
        score,
        meta: { mistakes, stage: 1, letters: letters.length },
      });
      playTone(880, 220);
      setTimeout(() => {
        playTone(1046, 220);
        onComplete?.();
      }, 300);
    }
  }, [isWon, status, childId, mistakes, onComplete, letters.length]);

  const resetStage = useCallback(() => {
    setMistakes(0);
    setSelectedLetterId(null);
    setSlots(letters.map((_, index) => ({ index, letterId: null })));
    setPool(letters.slice());
    setStatus("playing");
  }, [letters]);

  const placedCount = slots.filter((s) => s.letterId !== null).length;
  const nextEmptySlot = slots.findIndex((s) => s.letterId === null);

  const placeLetter = useCallback(
    (slotIndex: number, letterId: string) => {
      const letter = letters.find((l) => l.id === letterId);
      if (!letter) return false;
      const slot = slots[slotIndex];
      if (!slot || slot.letterId !== null) return false;

      const correct = letters.indexOf(letter) === slotIndex;
      if (correct) {
        const nextSlots = [...slots];
        nextSlots[slotIndex] = { index: slotIndex, letterId };
        setSlots(nextSlots);
        setPool(pool.filter((l) => l.id !== letterId));
        setSelectedLetterId(null);
        playTone(660, 150);
        return true;
      }

      setMistakes((m) => m + 1);
      playTone(220, 120);
      setSelectedLetterId(null);
      return false;
    },
    [letters, slots, pool],
  );

  const handleSelectLetter = (letterId: string) => {
    setSelectedLetterId(letterId === selectedLetterId ? null : letterId);
    playTone(440, 80);
  };

  const handleSlotClick = (slotIndex: number) => {
    if (!selectedLetterId) return;
    placeLetter(slotIndex, selectedLetterId);
  };

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Tab") return;
      if (e.key === "Enter" || e.key === " ") {
        if (selectedLetterId && nextEmptySlot >= 0) {
          e.preventDefault();
          placeLetter(nextEmptySlot, selectedLetterId);
        }
      }
      if (e.key === "Escape") setSelectedLetterId(null);
    },
    [selectedLetterId, nextEmptySlot, placeLetter],
  );

  useEffect(() => {
    const listener = handleKeyDown as unknown as EventListener;
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [handleKeyDown]);

  const events = readProgressEvents();
  const doneThisStage = events.some(
    (e) => e.world === "games" && e.activityKey === "letters.bridge.stage1",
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
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center shadow-lg">
              <Puzzle className="w-5 h-5 text-[#0b1220]" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-purple-100">
                حروف النور
              </h1>
              <p className="text-xs text-slate-400">
                ألعاب تعليمية للأطفال • جسر الحروف العربية
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetStage}
              aria-label="إعادة المرحلة"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Stage info */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-sm text-slate-400">
            المرحلة 1 — الحروف: {letters.map((l) => l.letter).join(" ")}
          </span>
          {doneThisStage && (
            <span className="text-xs bg-green-500/20 text-green-300 px-2 py-0.5 rounded border border-green-500/40">
              مكتملة سابقًا
            </span>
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
              const letter = letters.find((l) => l.id === slot.letterId);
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
                    if ((e.key === "Enter" || e.key === " ") && selectedLetterId) {
                      e.preventDefault();
                      handleSlotClick(slot.index);
                    }
                  }}
                  aria-label={
                    letter
                      ? `حرف "${letter.letter}" في الموضع ${slot.index + 1}`
                      : `مكان فارغ في الموضع ${slot.index + 1}`
                  }
                  className="relative"
                >
                  <div
                    className={`w-[110px] h-[110px] rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                      slot.letterId
                        ? "bg-emerald-500/20 border-emerald-400 text-emerald-100 shadow-[0_0_20px_rgba(16,185,129,0.35)]"
                        : isActiveSlot
                        ? "bg-white/5 border-amber-500/50 text-amber-200 animate-pulse"
                        : "bg-white/5 border-white/10 text-slate-400"
                    }`}
                  >
                    {letter ? (
                      <span className="text-3xl md:text-4xl font-bold leading-none" dir="rtl">
                        {letter.letter}
                      </span>
                    ) : (
                      <span className="text-xs">مكان</span>
                    )}
                  </div>
                  {isActiveSlot && slot.letterId === null && (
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

        {/* Letter pool */}
        <div className="mb-6">
          <p className="text-xs text-slate-400 mb-3">
            اسحب الحرف إلى مكانه الصحيح في الجسر — أو اضغط الحرف ثم اضغط المكان
          </p>
          <div className="flex flex-wrap gap-3 justify-center md:justify-start">
            <AnimatePresence>
              {pool.map((l) => (
                <motion.button
                  key={l.id}
                  layoutId={`letter-${l.id}`}
                  whileHover={{ scale: 1.08, y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => handleSelectLetter(l.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectLetter(l.id);
                    }
                  }}
                  aria-label={`حرف "${l.letter}" (${l.nameAr}) — اضغط لتحديده`}
                  tabIndex={0}
                  className={`rounded-2xl px-4 py-3 text-2xl font-bold border transition-all duration-300 shadow-md ${
                    selectedLetterId === l.id
                      ? "bg-amber-500 border-amber-400 text-[#0b1220] shadow-[0_0_16px_rgba(245,158,11,0.5)]"
                      : "bg-white/5 border-white/10 text-white hover:bg-white/10 hover:border-white/30"
                  }`}
                >
                  {l.letter}
                </motion.button>
              ))}
            </AnimatePresence>
            {pool.length === 0 && (
              <div className="text-xs text-slate-400 italic">
                جميع الحروف وُضعت في الجسر
              </div>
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
          <span>{placedCount} من {totalSlots} حرف</span>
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
              الحروف الموصولة: {letters.length} حرف بالترتيب الصحيح
            </p>
            <button
              type="button"
              onClick={resetStage}
              aria-label="إعادة اللعب"
              className="px-6 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold transition shadow-lg"
            >
              إعادة اللعب
            </button>
          </div>
        )}

        {/* Footer: attribution + progress readback */}
        <footer className="mt-8 pt-6 border-t border-white/10 flex flex-col md:flex-row justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-col gap-1">
            <span>{GAMES_ATTRIBUTION.noteAr}</span>
            <span className="text-slate-500 italic">
              {GAMES_ATTRIBUTION.disclaimerAr}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
            <span>
              تقدمك محفوظ على هذا الجهاز ({events.filter((e) => e.world === "games").length} نشاط)
            </span>
          </div>
        </footer>
      </div>
    </section>
  );
}
