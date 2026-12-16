/**
 * World 08 — المكافآت والجوائز للأطفال: «لوحة الإنجازات».
 * صفحة عالم مستقلة بهويتها البصرية الخاصة (ذهبي، فجر، لوحة مجردة).
 * لا تجسيد لأي شخصية بشرية؛ فقط نقاط وشارات حقيقية من التقدم.
 */
import { ArrowLeft, Sparkles, Star, Trophy } from "lucide-react";
import { Link } from "wouter";
import { RewardsBoard } from "@/visual-golden/components/rewards-kids/RewardsBoard";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";

export default function RewardsKidsPage() {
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
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-yellow-400 to-amber-600 flex items-center justify-center shadow-[0_0_30px_rgba(245,158,11,0.45)]">
            <Trophy className="w-9 h-9 text-[#0b1220]" />
          </div>
          <div className="text-center">
            <h1 className="text-3xl md:text-5xl font-bold text-yellow-100 tracking-tight leading-tight">
              لوحة الإنجازات
            </h1>
            <p className="text-slate-300 text-lg max-w-2xl">
              شاهد نقاطك المجمعة وشاراتك المكتسبة وتقدمك في كل عالم.
              كل رقم مقيس من أنشطتك الحقيقية — لا شارات مزعومة.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Star className="w-4 h-4 text-yellow-400" />
            <span>عالم المكافآت للأطفال • نقاط وشارات حقيقية</span>
          </div>
        </div>

        {/* Section head */}
        <SectionHead title="لوحة الإنجازات" en="Achievements Board" />

        {/* The board */}
        <RewardsBoard />
      </div>
    </section>
  );
}
