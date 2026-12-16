/**
 * World 07 — الصوت والدعاء للأطفال: «حديقة الأذكار».
 *
 * بطاقات أذكار من AZKAR_DATA (إعادة استخدام مباشرة، لا تكرار).
 * عند فتح بطاقة تُكشف الذكر والفضل والمرجع، وتُسجّل عبر النواة المشتركة.
 *
 * سياسة العرض: نص فقط، الخط العربي، أذكار موثقة بالمراجع.
 * لا تلاوة صوتية خارجية (لا تلاوة مرخصة بعد — Class A في pending-integrations.md).
 * النغمة المحلية اختيارية عبر Web Audio API فقط.
 *
 * إمكانية الوصول: اللمس، الفأرة، واللوحة المفاتيح (Tab للتنقل، Enter للإفتاح).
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
  Heart,
  Leaf,
  Moon,
  Mountain,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
} from "lucide-react";
import { recordProgress, readProgressEvents } from "@/core";
import { AZKAR_DATA, type AzkarItem } from "@/data/azkarData";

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

/** أول 8 أذكار للعرض على الأطفال. */
export const SOUNDS_AZKAR_LIMIT = 8;
export const SOUNDS_AZKAR: AzkarItem[] = AZKAR_DATA.slice(0, SOUNDS_AZKAR_LIMIT);

function iconForIndex(index: number): React.ElementType {
  const icons = [Sun, Moon, Cloud, Leaf, Heart, BookOpen, ShieldCheck, Mountain];
  return icons[index % icons.length];
}

interface AzkarGardenGameProps {
  onComplete?: (openedCount: number) => void;
}

export function AzkarGardenGame({ onComplete }: AzkarGardenGameProps = {}) {
  const childId = ensureVisitorChildId();
  const [openedIds, setOpenedIds] = useState<string[]>([]);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);

  const events = readProgressEvents();
  const openedSet = new Set(
    events
      .filter((e) => e.world === "sounds")
      .map((e) => e.activityKey.replace(/^sounds\.azkar\./, "")),
  );
  const mergedOpened = useMemo(() => {
    const s = new Set(openedIds);
    openedSet.forEach((id) => s.add(id));
    return Array.from(s);
  }, [openedIds, openedSet]);

  const isComplete = mergedOpened.length >= SOUNDS_AZKAR.length;

  const handleOpen = useCallback(
    (id: string) => {
      if (mergedOpened.includes(id)) return;
      setOpenedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      playTone(660, 160);
      recordProgress(childId, {
        world: "sounds",
        activityKey: `sounds.azkar.${id}`,
        kind: "completed",
        score: 5,
        meta: { azkarId: id },
      });
      onComplete?.(mergedOpened.length + 1);
    },
    [childId, mergedOpened, onComplete],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (focusIndex === null) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleOpen(SOUNDS_AZKAR[focusIndex].id);
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusIndex((i) =>
          i === null ? 0 : (i + 1) % SOUNDS_AZKAR.length,
        );
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusIndex((i) =>
          i === null ? 0 : (i - 1 + SOUNDS_AZKAR.length) % SOUNDS_AZKAR.length,
        );
      }
    },
    [focusIndex, handleOpen],
  );

  useEffect(() => {
    const listener = handleKeyDown as unknown as EventListener;
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [handleKeyDown]);

  const count = mergedOpened.length;
  const percent = Math.round((count / SOUNDS_AZKAR.length) * 100);

  return (
    <section
      className="w-full min-h-screen bg-gradient-to-b from-[#0b1220] via-[#142130] to-[#0f1a28] text-white p-4 md:p-8"
      dir="rtl"
      lang="ar"
    >
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center shadow-lg">
              <Sparkles className="w-5 h-5 text-[#0b1220]" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-teal-100">
                حديقة الأذكار
              </h1>
              <p className="text-xs text-slate-400">
                الصوت والدعاء للأطفال • أذكار موثقة بالمراجع
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{count} من {SOUNDS_AZKAR.length} ذكر فُتح</span>
          </div>
        </header>

        <div className="mb-4 text-sm text-slate-400">
          افتح كل بطاقة لتتعلم الذكر وفضله ومرجعه — النص فقط، بلا تلاوة خارجية.
        </div>

        {/* Progress bar */}
        <div className="w-full bg-white/5 rounded-full h-3 mb-6 overflow-hidden border border-white/10">
          <div
            className="h-full bg-gradient-to-r from-teal-400 to-teal-600 transition-all duration-500 shadow-[0_0_12px_rgba(20,184,166,0.4)]"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* Azkar grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SOUNDS_AZKAR.map((azkar, i) => {
            const opened = mergedOpened.includes(azkar.id);
            const Icon = iconForIndex(i);
            return (
              <motion.div
                key={azkar.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={
                  "rounded-2xl p-5 border transition-all duration-300 flex flex-col group cursor-pointer " +
                  (opened
                    ? "bg-teal-500/10 border-teal-400/50"
                    : "bg-white/5 border-white/10 hover:border-teal-400/40")
                }
                role="button"
                tabIndex={0}
                aria-label={`ذكر ${azkar.text} — ${opened ? "مفتوح" : "مغلق، اضغط لفتحه"}`}
                onClick={() => handleOpen(azkar.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleOpen(azkar.id);
                  }
                }}
                style={{
                  outline: focusIndex === i ? "2px solid #14b8a6" : "2px solid transparent",
                  outlineOffset: "2px",
                } as React.CSSProperties}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-[#0b1220] shadow-lg ${opened ? "bg-teal-400" : "bg-white/10"}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  {opened && (
                    <span className="text-xs bg-teal-500/20 text-teal-300 px-2 py-0.5 rounded border border-teal-500/40">
                      مكتمل
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-teal-100 mb-1 group-hover:text-teal-300 transition">
                  {azkar.text}
                </h3>
                <p className="text-xs text-slate-400 mb-3 line-clamp-2">
                  {azkar.category} • {azkar.count} مرة
                </p>
                {!opened ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpen(azkar.id);
                    }}
                    className="w-full py-2 rounded-lg bg-teal-500/10 border border-teal-500/30 text-teal-300 text-xs font-medium hover:bg-teal-500/20 transition"
                  >
                    افتح الذكر
                  </button>
                ) : (
                  <div className="text-xs text-teal-200/90 leading-relaxed">
                    {azkar.reward}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

        <AnimatePresence>
          {mergedOpened.map((id) => {
            const azkar = SOUNDS_AZKAR.find((a) => a.id === id);
            if (!azkar) return null;
            return (
              <motion.div
                key={id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-6 p-6 rounded-2xl border border-teal-500/30 bg-teal-500/5 animate-in fade-in slide-in-from-top-2 duration-500"
              >
                <div className="flex items-center gap-3 mb-3">
                  <BookOpen className="w-5 h-5 text-teal-400" />
                  <h3 className="text-lg font-bold text-teal-200">{azkar.text}</h3>
                </div>
                <p className="text-slate-300 text-xl leading-relaxed mb-3 text-center" dir="rtl">
                  {azkar.arabic}
                </p>
                <p className="text-slate-400 text-sm mb-3 text-center italic">
                  {azkar.transliteration}
                </p>
                <div className="pt-3 border-t border-teal-500/20">
                  <span className="text-xs font-bold text-teal-400 uppercase tracking-wider">
                    الفضل:
                  </span>
                  <p className="text-teal-200 text-sm mt-1">{azkar.reward}</p>
                  {azkar.reference && (
                    <p className="text-slate-500 text-xs mt-2 italic">
                      المرجع: {azkar.reference}
                    </p>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Completion */}
        {isComplete && count > 0 && (
          <div className="mt-8 p-6 rounded-2xl border border-teal-500/30 bg-teal-500/10 text-center animate-in fade-in duration-500">
            <div className="text-4xl mb-2">🌟</div>
            <h2 className="text-xl font-bold text-teal-200 mb-1">
              اكتملت حديقة الأذكار للأطفال!
            </h2>
            <p className="text-sm text-teal-300 mb-4">
              حفظ تقدمك على هذا الجهاز.
            </p>
          </div>
        )}

        {/* Footer attribution */}
        <footer className="mt-10 pt-6 border-t border-white/10 flex flex-col md:flex-row justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-col gap-1">
            <span>أذكار موثقة بالمراجع من الفهرس المحكوم للمنصة.</span>
            <span className="text-slate-500 italic">
              النص فقط، بلا تلاوة خارجية؛ التقدم محفوظ محلياً على هذا الجهاز.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-teal-400" />
            <span>تقدمك محفوظ على هذا الجهاز ({count} ذكر)</span>
          </div>
        </footer>
      </div>
    </section>
  );
}
