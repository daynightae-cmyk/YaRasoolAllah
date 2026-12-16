/**
 * World 03 — سيرة النبي للأطفال: «رحلة السيرة».
 *
 * مسار من بطاقات فصول السيرة. عند فتح بطاقة تُكشف الوصف والأحداث الزمنية،
 * وتُسجّل عبر النواة المشتركة (localStorage للزائر، Supabase عند تسجيل الدخول لاحقًا).
 *
 * سياسة العرض: نص فقط، الخط العربي، الأماكن التاريخية، السرد الموثق بالمصادر.
 * لا صورة ولا صوت للنبي محمد ﷺ أو الصحابة —符合政策 العلامة التجارية.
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
  Compass,
  Heart,
  Leaf,
  MapPin,
  Moon,
  Mountain,
  ScrollText,
  ShieldCheck,
  Star,
} from "lucide-react";
import { recordProgress, readProgressEvents } from "@/core";
import {
  SEERAH_MILESTONES,
  fullChapter,
  SEERAH_ATTRIBUTION,
} from "./seerah-data";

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

/** أيقونة مجردة لكل فصل حسب الفهرس (لا شخصية). */
function iconForIndex(index: number): React.ElementType {
  const icons = [
    BookOpen,
    ScrollText,
    Moon,
    Mountain,
    Compass,
    MapPin,
    Leaf,
    ShieldCheck,
  ];
  return icons[index % icons.length];
}

interface SeerahJourneyGameProps {
  onComplete?: (openedCount: number) => void;
}

export function SeerahJourneyGame({ onComplete }: SeerahJourneyGameProps = {}) {
  const childId = ensureVisitorChildId();
  const [openedIds, setOpenedIds] = useState<string[]>([]);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);

  const events = readProgressEvents();
  const openedSet = new Set(
    events
      .filter((e) => e.world === "seerah")
      .map((e) => e.activityKey.replace(/^seerah\./, "")),
  );
  const mergedOpened = useMemo(() => {
    const s = new Set(openedIds);
    openedSet.forEach((id) => s.add(id));
    return Array.from(s);
  }, [openedIds, openedSet]);

  const isComplete = mergedOpened.length >= SEERAH_MILESTONES.length;

  const handleOpen = useCallback(
    (id: string) => {
      if (mergedOpened.includes(id)) return;
      setOpenedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      playTone(660, 160);
      recordProgress(childId, {
        world: "seerah",
        activityKey: `seerah.${id}`,
        kind: "completed",
        score: 5,
        meta: { chapterId: id },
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
        handleOpen(SEERAH_MILESTONES[focusIndex].id);
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusIndex((i) =>
          i === null ? 0 : (i + 1) % SEERAH_MILESTONES.length,
        );
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusIndex((i) =>
          i === null ? 0 : (i - 1 + SEERAH_MILESTONES.length) % SEERAH_MILESTONES.length,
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
  const percent = Math.round((count / SEERAH_MILESTONES.length) * 100);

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
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg">
              <BookOpen className="w-5 h-5 text-[#0b1220]" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-amber-100">
                رحلة السيرة
              </h1>
              <p className="text-xs text-slate-400">
                سيرة النبي للأطفال • فصول وأحداث زمنية
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{count} من {SEERAH_MILESTONES.length} فصل فُتح</span>
          </div>
        </header>

        <div className="mb-4 text-sm text-slate-400">
          افتح كل فصل لتتعلم محطة من السيرة وأحداثها الزمنية — النص فقط، بلا تجسيد.
        </div>

        {/* Progress bar */}
        <div className="w-full bg-white/5 rounded-full h-3 mb-6 overflow-hidden border border-white/10">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500 shadow-[0_0_12px_rgba(245,158,11,0.4)]"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* Milestones grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SEERAH_MILESTONES.map((m, i) => {
            const opened = mergedOpened.includes(m.id);
            const Icon = iconForIndex(i);
            return (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={
                  "rounded-2xl p-5 border transition-all duration-300 flex flex-col group cursor-pointer " +
                  (opened
                    ? "bg-amber-500/10 border-amber-400/50"
                    : "bg-white/5 border-white/10 hover:border-amber-400/40")
                }
                role="button"
                tabIndex={0}
                aria-label={`فصل ${m.titleAr} — ${opened ? "مفتوح" : "مغلق، اضغط لفتحه"}`}
                onClick={() => handleOpen(m.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleOpen(m.id);
                  }
                }}
                style={{
                  outline: focusIndex === i ? "2px solid #f59e0b" : "2px solid transparent",
                  outlineOffset: "2px",
                } as React.CSSProperties}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-[#0b1220] shadow-lg ${opened ? "bg-amber-400" : "bg-white/10"}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  {opened && (
                    <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded border border-amber-500/40">
                      مكتمل
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-amber-100 mb-1 group-hover:text-amber-300 transition">
                  {m.titleAr}
                </h3>
                <p className="text-xs text-slate-400 mb-3 line-clamp-2">
                  {m.categoryAr} • {m.timelineCount} حدث زمني
                </p>
                {!opened ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpen(m.id);
                    }}
                    className="w-full py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium hover:bg-amber-500/20 transition"
                  >
                    افتح الفصل
                  </button>
                ) : (
                  <div className="text-xs text-amber-200/90 leading-relaxed">
                    {m.descriptionAr}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

        <AnimatePresence>
          {mergedOpened.map((id) => {
            const milestone = SEERAH_MILESTONES.find((m) => m.id === id);
            const chapter = fullChapter(id);
            if (!milestone) return null;
            const timeline = chapter?.timelineEvents ?? [];
            return (
              <motion.div
                key={id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-6 p-6 rounded-2xl border border-amber-500/30 bg-amber-500/5 animate-in fade-in slide-in-from-top-2 duration-500"
              >
                <div className="flex items-center gap-3 mb-3">
                  <BookOpen className="w-5 h-5 text-amber-400" />
                  <h3 className="text-lg font-bold text-amber-200">
                    {milestone.titleAr}
                  </h3>
                </div>
                <p className="text-slate-300 text-sm leading-relaxed mb-3">
                  {chapter?.description ?? milestone.descriptionAr}
                </p>
                {timeline.length > 0 && (
                  <div className="pt-3 border-t border-amber-500/20">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                      أحداث زمنية:
                    </span>
                    <ul className="mt-2 space-y-1 text-sm text-amber-200">
                      {timeline.slice(0, 3).map((ev) => (
                        <li key={ev.id} className="flex items-start gap-2">
                          <MapPin className="w-4 h-4 mt-0.5 text-amber-400 flex-shrink-0" />
                          <span>
                            <strong>{ev.title}</strong> — {ev.date}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Completion */}
        {isComplete && count > 0 && (
          <div className="mt-8 p-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-center animate-in fade-in duration-500">
            <div className="text-4xl mb-2">🌟</div>
            <h2 className="text-xl font-bold text-amber-200 mb-1">
              اكتملت رحلة السيرة للأطفال!
            </h2>
            <p className="text-sm text-amber-300 mb-4">
              حفظ تقدمك على هذا الجهاز.
            </p>
          </div>
        )}

        {/* Footer attribution */}
        <footer className="mt-10 pt-6 border-t border-white/10 flex flex-col md:flex-row justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-col gap-1">
            <span>{SEERAH_ATTRIBUTION.noteAr}</span>
            <span className="text-slate-500 italic">
              {SEERAH_ATTRIBUTION.disclaimerAr}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-400" />
            <span>تقدمك محفوظ على هذا الجهاز ({count} فصل)</span>
          </div>
        </footer>
      </div>
    </section>
  );
}
