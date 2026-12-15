/**
 * World 02 — قصص الأنبياء للأطفال: «مسار الأنبياء».
 * صفحة عالم مستقلة بهويتها البصرية الخاصة (زمرّدي، فجر، مسار بطاقات مجردة).
 * لا تجسيد لأي شخصية بشرية؛ فقط نص، أيقونات طبيعة، ومسار.
 */
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Sparkles, Star } from "lucide-react";
import { Link } from "wouter";
import { ProphetsPathGame } from "@/visual-golden/components/prophets-kids/ProphetsPathGame";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";

export default function ProphetsKidsPage() {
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
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-[0_0_30px_rgba(16,185,129,0.45)]">
            <BookOpen className="w-9 h-9 text-[#0b1220]" />
          </div>
          <div className="text-center">
            <h1 className="text-3xl md:text-5xl font-bold text-emerald-100 tracking-tight leading-tight">
              مسار الأنبياء
            </h1>
            <p className="text-slate-300 text-lg max-w-2xl">
              افتح بطاقات الأنبياء واحدة واحدة، واقرأ قصصهم من القرآن الكريم،
              واستخرج العبرة لكل قصة. النص فقط، بلا تجسيد.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Star className="w-4 h-4 text-emerald-400" />
            <span>عالم قصص الأنبياء للأطفال • تفاعل باللمس واللوحة</span>
          </div>
        </div>

        {/* Section head */}
        <SectionHead title="مسار الأنبياء" en="Prophets Path" />

        {/* The game */}
        <ProphetsPathGame onComplete={() => setCompleted((c) => c + 1)} />

        {/* Completion note */}
        {completed > 0 && (
          <div className="mt-8 p-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-center">
            <div className="text-3xl mb-2">🕌</div>
            <h3 className="text-lg font-bold text-emerald-200 mb-1">
              أكملت {completed} قصة من مسار الأنبياء
            </h3>
            <p className="text-sm text-emerald-300">تقدمك محفوظ على هذا الجهاز.</p>
          </div>
        )}
      </div>
    </section>
  );
}
