/**
 * World 04 — ألعاب تعليمية للأطفال: «حروف النور».
 * صفحة عالم مستقلة بهويتها البصرية الخاصة (بنفسجي، فجر، جسر حروف مجردة).
 * لا تجسيد لأي شخصية بشرية؛ فقط نص، أيقونات طبيعة، ونهر.
 */
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Puzzle, Star } from "lucide-react";
import { Link } from "wouter";
import { LettersBridgeGame } from "@/visual-golden/components/games-kids/LettersBridgeGame";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";

export default function GamesKidsPage() {
  const [completed, setCompleted] = useState(0);

  useEffect(() => {
    // تُحدث عند كل إكمال عبر callback داخل اللعبة؛ تُحتفظ بعداد بسيط للعرض.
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
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center shadow-[0_0_30px_rgba(168,85,247,0.45)]">
            <Puzzle className="w-9 h-9 text-[#0b1220]" />
          </div>
          <div className="text-center">
            <h1 className="text-3xl md:text-5xl font-bold text-purple-100 tracking-tight leading-tight">
              حروف النور
            </h1>
            <p className="text-slate-300 text-lg max-w-2xl">
              اعبر جسر الحروف العربية بترتيبها الصحيح. كل حرف تضعه في مكانه
              يضيء حجرًا، وكل مرحلة تكملها تقربك من الشاطئ.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Star className="w-4 h-4 text-purple-400" />
            <span>عالم الألعاب التعليمية للأطفال • تفاعل باللمس واللوحة</span>
          </div>
        </div>

        {/* Section head */}
        <SectionHead title="جسر الحروف" en="Letters Bridge" />

        {/* The game */}
        <LettersBridgeGame onComplete={() => setCompleted((c) => c + 1)} />

        {/* Completion note */}
        {completed > 0 && (
          <div className="mt-8 p-6 rounded-2xl border border-purple-500/30 bg-purple-500/10 text-center">
            <div className="text-3xl mb-2">🕌</div>
            <h3 className="text-lg font-bold text-purple-200 mb-1">
              أكملت {completed} مرحلة من حروف النور
            </h3>
            <p className="text-sm text-purple-300">تقدمك محفوظ على هذا الجهاز.</p>
          </div>
        )}
      </div>
    </section>
  );
}
