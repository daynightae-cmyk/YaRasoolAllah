/**
 * World 02 — قصص الأنبياء للأطفال: «مسار الأنبياء».
 *
 * مسار من بطاقات الأنبياء. عند opening بطاقة تُكشف القصة والعبرة،
 * وتُسجّلvia النواة المشتركة (localStorage للزائر، Supabase عند تسجيل الدخول لاحقًا).
 *
 * سياسة العرض: نص فقط، أيقونات مجردة من الطبيعة/الأشياء. لا صورة ولا صوت
 * لأي نبي أو صحابي —符合政策 العلامة التجارية (لا تجسيد للنبي محمد ﷺ).
 *
 * إمكانية الوصول: اللمس، الفأرة، واللوحة المفاتيح (Tab للتنقل، Enter للإفتاح).
 * لا أصوات سلبية عند الخطأ.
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
  Mountain,
  Ship,
  Star,
  Sun,
  Leaf,
  Wind,
} from "lucide-react";
import { recordProgress, readProgressEvents } from "@/core";
import {
  PROPHET_STORIES,
  storyById,
  PROPHETS_ATTRIBUTION,
} from "./prophets-data";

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
  Mountain,
  Ship,
  Leaf,
  Star,
  Sun,
  Moon: Cloud,
  Cloud,
  Wind,
  Compass,
  BookOpen,
  Shield: BookOpen,
  PalmTree: Leaf,
};

interface ProphetsPathGameProps {
  onComplete?: (openedCount: number) => void;
}

export function ProphetsPathGame({ onComplete }: ProphetsPathGameProps = {}) {
  const childId = ensureVisitorChildId();
  const [openedIds, setOpenedIds] = useState<string[]>([]);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);

  const events = readProgressEvents();
  const openedSet = new Set(
    events
      .filter((e) => e.world === "prophets")
      .map((e) => e.activityKey.replace(/^prophets\./, "")),
  );
  const mergedOpened = useMemo(() => {
    const s = new Set(openedIds);
    openedSet.forEach((id) => s.add(id));
    return Array.from(s);
  }, [openedIds, openedSet]);

  const isComplete = mergedOpened.length >= PROPHET_STORIES.length;

  const handleOpen = useCallback(
    (id: string) => {
      if (mergedOpened.includes(id)) return;
      setOpenedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      playTone(660, 160);
      recordProgress(childId, {
        world: "prophets",
        activityKey: `prophets.${id}`,
        kind: "completed",
        score: 5,
        meta: { storyId: id },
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
        handleOpen(PROPHET_STORIES[focusIndex].id);
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusIndex((i) =>
          i === null ? 0 : (i + 1) % PROPHET_STORIES.length,
        );
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusIndex((i) =>
          i === null ? 0 : (i - 1 + PROPHET_STORIES.length) % PROPHET_STORIES.length,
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

  const storyCount = mergedOpened.length;
  const percent = Math.round((storyCount / PROPHET_STORIES.length) * 100);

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
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-lg">
              <Star className="w-5 h-5 text-[#0b1220]" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-emerald-100">
                مسار الأنبياء
              </h1>
              <p className="text-xs text-slate-400">
                قصص الأنبياء للأطفال • عبر من القرآن الكريم
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{storyCount} من {PROPHET_STORIES.length} قصة פתחתها</span>
          </div>
        </header>

        <div className="mb-4 text-sm text-slate-400">
          افتح كل بطاقة لتعلم قصة النبي وعبرتها — النص فقط، بلا تجسيد.
        </div>

        {/* Progress bar */}
        <div className="w-full bg-white/5 rounded-full h-3 mb-6 overflow-hidden border border-white/10">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all duration-500 shadow-[0_0_12px_rgba(16,185,129,0.4)]"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* Stories path */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PROPHET_STORIES.map((story, i) => {
            const opened = mergedOpened.includes(story.id);
            const Icon = ICONS[story.iconKey] || Leaf;
            return (
              <motion.div
                key={story.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={
                  "rounded-2xl p-5 border transition-all duration-300 flex flex-col group cursor-pointer " +
                  (opened
                    ? "bg-emerald-500/10 border-emerald-400/50"
                    : "bg-white/5 border-white/10 hover:border-emerald-400/40")
                }
                role="button"
                tabIndex={0}
                aria-label={`قصة ${story.nameAr} — ${opened ? "مفتوحة" : "مغلقة، اضغط لفتحها"}`}
                onClick={() => handleOpen(story.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleOpen(story.id);
                  }
                }}
                style={{
                  outline: focusIndex === i ? "2px solid #10b981" : "2px solid transparent",
                  outlineOffset: "2px",
                } as React.CSSProperties}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-[#0b1220] shadow-lg ${opened ? "bg-emerald-400" : "bg-white/10"}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  {opened && (
                    <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/40">
                      مكتملة
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-emerald-100 mb-1 group-hover:text-emerald-300 transition">
                  {story.nameAr}
                </h3>
                <p className="text-xs text-slate-400 mb-3 line-clamp-2">
                  {story.eraAr}
                </p>
                {!opened ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpen(story.id);
                    }}
                    className="w-full py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium hover:bg-emerald-500/20 transition"
                  >
                    افتح القصة
                  </button>
                ) : (
                  <div className="text-xs text-emerald-200/90 leading-relaxed">
                    {story.lessonAr}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

        <AnimatePresence>
          {mergedOpened.map((id) => {
            const story = storyById(id);
            if (!story) return null;
            return (
              <motion.div
                key={id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-6 p-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 animate-in fade-in slide-in-from-top-2 duration-500"
              >
                <div className="flex items-center gap-3 mb-3">
                  <BookOpen className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-lg font-bold text-emerald-200">
                    {story.nameAr}
                  </h3>
                </div>
                <p className="text-slate-300 text-sm leading-relaxed mb-3">
                  {story.summaryAr}
                </p>
                <div className="pt-3 border-t border-emerald-500/20">
                  <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                    عبرة الطفل:
                  </span>
                  <p className="text-emerald-200 text-sm mt-1">
                    {story.lessonAr}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Completion */}
        {isComplete && storyCount > 0 && (
          <div className="mt-8 p-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-center animate-in fade-in duration-500">
            <div className="text-4xl mb-2">🌟</div>
            <h2 className="text-xl font-bold text-emerald-200 mb-1">
              اكتملت جميع قصص المسار!
            </h2>
            <p className="text-sm text-emerald-300 mb-4">
              حفظ تقدمك على هذا الجهاز.
            </p>
          </div>
        )}

        {/* Footer attribution */}
        <footer className="mt-10 pt-6 border-t border-white/10 flex flex-col md:flex-row justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-col gap-1">
            <span>{PROPHETS_ATTRIBUTION.noteAr}</span>
            <span className="text-slate-500 italic">
              {PROPHETS_ATTRIBUTION.disclaimerAr}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-emerald-400" />
            <span>تقدمك محفوظ على هذا الجهاز ({storyCount} قصة)</span>
          </div>
        </footer>
      </div>
    </section>
  );
}
