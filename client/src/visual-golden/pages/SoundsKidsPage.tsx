/**
 * World 07 — الصوت والدعاء للأطفال: «حديقة الأذكار».
 * صفحة عالم مستقلة بهويتها البصرية الخاصة (زمرّدي مائل للزرقة، فجر، حديقة مجردة).
 * لا تجسيد لأي شخصية بشرية؛ فقط نص وأذكار موثقة.
 */
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Sparkles, Star } from "lucide-react";
import { Link } from "wouter";
import { AzkarGardenGame } from "@/visual-golden/components/sounds-kids/AzkarGardenGame";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";
import { readProgressEvents } from "@/core";

export default function SoundsKidsPage() {
  const [completed, setCompleted] = useState(0);

  useEffect(() => {
    // العدد يأتي من السجل الموثّق لا من عدّاد جلسة، كي لا يبدو أن التقدم ضاع.
    setCompleted(readProgressEvents().filter((event) => event.world === "sounds").length);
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
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center shadow-[0_0_30px_rgba(20,184,166,0.45)]">
            <BookOpen className="w-9 h-9 text-[#0b1220]" />
          </div>
          <div className="text-center">
            <h1 className="text-3xl md:text-5xl font-bold text-teal-100 tracking-tight leading-tight">
              حديقة الأذكار
            </h1>
            <p className="text-slate-300 text-lg max-w-2xl">
              افتح بطاقات الأذكار واحدة واحدة، واقرأ الذكر وفضله ومرجعه
              من المصادر الموثقة. النص فقط، بلا تلاوة خارجية.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Star className="w-4 h-4 text-teal-400" />
            <span>عالم الصوت والدعاء للأطفال • تفاعل باللمس واللوحة</span>
          </div>
        </div>

        {/* Section head */}
        <SectionHead title="حديقة الأذكار" en="Azkar Garden" />

        {/* The game */}
        <AzkarGardenGame onComplete={(openedCount) => setCompleted(openedCount)} />

        {/* Completion note */}
        {completed > 0 && (
          <div className="mt-8 p-6 rounded-2xl border border-teal-500/30 bg-teal-500/10 text-center">
            <div className="text-3xl mb-2">🕌</div>
            <h3 className="text-lg font-bold text-teal-200 mb-1">
              أكملت {completed} ذكر من حديقة الأذكار
            </h3>
            <p className="text-sm text-teal-300">تقدمك محفوظ على هذا الجهاز.</p>
          </div>
        )}
      </div>
    </section>
  );
}
