/**
 * World 05 — الإبداع والمرسم للأطفال: «مرسم النور».
 * صفحة عالم مستقلة بهويتها البصرية الخاصة (زهري، فجر، مرسم مجردة).
 * تعيد استخدام ColoringStudio الموجودة (reuse لا rebuild) كـ modal.
 * لا تجسيد لأي شخصية بشرية؛ فقط تلوين وأشكال مجردة.
 */
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Palette, Sparkles, Star } from "lucide-react";
import { Link } from "wouter";
import { ColoringStudio } from "@/visual-golden/components/unique/ColoringStudio";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";
import { ensureLocalChildId, recordProgress } from "@/core";

const CREATIVE_ATTRIBUTION = {
  provider: "مرسم النور",
  noteAr:
    "نشاط تلوين تفاعلي للأطفال — أشكال هندسية ومناظر طبيعية بلا تجسيد.",
  disclaimerAr:
    "هذا النشاط إبداعي للأطفال؛ الرسومات محفوظة محلياً على هذا الجهاز فقط.",
};

/** عدّاد جلسات محلي مستقل (الأحداث الأساسية idempotent ولا تصلح للعدّ). */
const CREATIVE_SESSIONS_KEY = "yra-kids-creative-sessions-v1";

function readSessionCount(): number {
  try {
    const raw = localStorage.getItem(CREATIVE_SESSIONS_KEY);
    const value = raw === null ? 0 : Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}

function writeSessionCount(value: number): void {
  try {
    localStorage.setItem(CREATIVE_SESSIONS_KEY, String(value));
  } catch {
    // العدّاد تجميلي؛ فشل التخزين لا يبطل الجلسة.
  }
}

export default function CreativeKidsPage() {
  const [coloringOpen, setColoringOpen] = useState(false);
  const [colorSessions, setColorSessions] = useState(0);

  useEffect(() => {
    setColorSessions(readSessionCount());
  }, []);

  const handleSessionComplete = useCallback(() => {
    // حدث واحد موثّق في النواة (idempotent) لشارة الإبداع والنقاط.
    recordProgress(ensureLocalChildId(), {
      world: "creative",
      activityKey: "creative.coloring.session",
      kind: "completed",
      score: 5,
      meta: { studio: "light-coloring" },
    });
    setColorSessions((count) => {
      const next = count + 1;
      writeSessionCount(next);
      return next;
    });
  }, []);

  return (
    <section className="min-h-screen bg-gradient-to-b from-[#0b1220] via-[#142130] to-[#0f1a28] text-white dir-rtl">
      <div className="max-w-5xl mx-auto p-6 md:p-10">
        {/* Top bar */}
        <div className="flex items-center gap-3 mb-8">
          <Link
            href="/kids"
            className="inline-flex items-center gap-2 text-slate-300 hover:text-white transition"
            aria-label="العودة إلى صفحة الأطفال"
          >
            <ArrowLeft className="w-5 h-5" />
            العودة إلى الأطفال
          </Link>
        </div>

        {/* Hero */}
        <div className="flex flex-col items-center gap-6 mb-10">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-pink-400 to-rose-600 flex items-center justify-center shadow-[0_0_30px_rgba(236,72,153,0.45)]">
            <Palette className="w-9 h-9 text-[#0b1220]" />
          </div>
          <div className="text-center">
            <h1 className="text-3xl md:text-5xl font-bold text-pink-100 tracking-tight leading-tight">
              مرسم النور
            </h1>
            <p className="text-slate-300 text-lg max-w-2xl">
              لوّن الأشكال الهندسية والمناظر الطبيعية بألوانك المفضلة.
              كل جلسة تلوين تُحفظ على هذا الجهاز.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Star className="w-4 h-4 text-pink-400" />
            <span>عالم الإبداع للأطفال • تفاعل باللمس واللوحة</span>
          </div>
        </div>

        {/* Section head */}
        <SectionHead title="مرسم النور" en="Light Coloring Studio" />

        {/* Studio launcher */}
        <div className="flex flex-col items-center gap-6 mb-8">
          <button
            type="button"
            onClick={() => setColoringOpen(true)}
            className="px-8 py-4 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-lg font-bold shadow-[0_0_30px_rgba(236,72,153,0.35)] hover:from-pink-400 hover:to-rose-500 transition-all duration-300 flex items-center gap-3"
            aria-label="افتح مرسم النور للتلوين"
          >
            <Palette className="w-6 h-6" />
            افتح المرسم
          </button>
          <div className="text-sm text-slate-400 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-pink-400" />
            <span>{colorSessions} جلسة تلوين مكتملة على هذا الجهاز</span>
          </div>
        </div>

        {/* The studio modal */}
        {coloringOpen ? (
          <ColoringStudio
            onClose={() => setColoringOpen(false)}
            onSessionComplete={handleSessionComplete}
          />
        ) : null}

        {/* Footer attribution */}
        <footer className="mt-10 pt-6 border-t border-white/10 flex flex-col md:flex-row justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-col gap-1">
            <span>{CREATIVE_ATTRIBUTION.noteAr}</span>
            <span className="text-slate-500 italic">
              {CREATIVE_ATTRIBUTION.disclaimerAr}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-pink-400" />
            <span>جلساتك محفوظة على هذا الجهاز ({colorSessions} جلسة)</span>
          </div>
        </footer>
      </div>
    </section>
  );
}
