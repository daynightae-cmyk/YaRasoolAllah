/**
 * World 06 — القيم والأخلاق للأطفال: «بستان القيم».
 * صفحة عالم مستقلة بهويتها البصرية الخاصة (زمرّدي، فجر، بستان مجردة).
 * تعيد استخدام KidsValuesGarden الموجودة (reuse لا rebuild) كـ modal.
 * لا تجسيد لأي شخصية بشرية؛ فقط قيم وأشكال مجردة.
 */
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Heart, Leaf, Sparkles, Star } from "lucide-react";
import { Link } from "wouter";
import { KidsValuesGarden } from "@/visual-golden/components/unique/KidsGames";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";
import {
  countKidsCompletedActivities,
  readKidsProgress,
} from "@/core/kids-progress";
import { ensureLocalChildId, readProgressEvents, recordProgress } from "@/core";

const VALUES_ATTRIBUTION = {
  provider: "بستان القيم",
  noteAr:
    "نشاط ذاكرة تفاعلي للأطفال — قيم وأخلاق إسلامية بلا تجسيد ولا صور مقدسة.",
  disclaimerAr:
    "هذا النشاط تعليمي للأطفال؛ التقدم محفوظ محلياً على هذا الجهاز فقط.",
};

/**
 * جسر التقدم: KidsValuesGarden تسجّل في سجل الأطفال القديم
 * (`yra-kids-progress-v1`، world: games). نورضة قيمة واحدة موثقة في النواة
 * (world: values) لتظهر في لوحة الإنجازات وتُحتسب لشارة بستان القيم.
 * idempotent: الحدث الأساسي لا يتكرر، والفشل يُبقي السجل القديم مرجعاً.
 */
function bridgeGardenProgress(): void {
  try {
    const legacy = readKidsProgress();
    if (!legacy.some((event) => event.activityKey === "values-garden")) return;
    if (
      readProgressEvents().some(
        (event) =>
          event.world === "values" &&
          event.activityKey === "values.garden.session",
      )
    ) {
      return;
    }
    recordProgress(ensureLocalChildId(), {
      world: "values",
      activityKey: "values.garden.session",
      kind: "completed",
      score: 5,
      meta: { source: "kids-progress.values-garden" },
    });
  } catch {
    // السجل القديم يظل المصدر إن تعذر الجسر.
  }
}

export default function ValuesKidsPage() {
  const [gardenOpen, setGardenOpen] = useState(false);
  const [completedActivities, setCompletedActivities] = useState(0);

  const refresh = useCallback(() => {
    setCompletedActivities(countKidsCompletedActivities());
    bridgeGardenProgress();
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener("yra:kids-progress-updated", refresh);
    return () => window.removeEventListener("yra:kids-progress-updated", refresh);
  }, [refresh]);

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
            <Heart className="w-9 h-9 text-[#0b1220]" />
          </div>
          <div className="text-center">
            <h1 className="text-3xl md:text-5xl font-bold text-emerald-100 tracking-tight leading-tight">
              بستان القيم
            </h1>
            <p className="text-slate-300 text-lg max-w-2xl">
              العب لعبة الذاكرة مع القيم الإسلامية: الصدق، الأمانة، الرحمة،
              العدل، الصبر، الشكر، الإحسان، التعاون. كل جولة تُحفظ على هذا الجهاز.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Star className="w-4 h-4 text-emerald-400" />
            <span>عالم القيم للأطفال • تفاعل باللمس واللوحة</span>
          </div>
        </div>

        {/* Section head */}
        <SectionHead title="بستان القيم" en="Values Garden" />

        {/* Garden launcher */}
        <div className="flex flex-col items-center gap-6 mb-8">
          <button
            type="button"
            onClick={() => setGardenOpen(true)}
            className="px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-700 text-white text-lg font-bold shadow-[0_0_30px_rgba(16,185,129,0.35)] hover:from-emerald-400 hover:to-emerald-600 transition-all duration-300 flex items-center gap-3"
            aria-label="افتح بستان القيم للعب الذاكرة"
          >
            <Leaf className="w-6 h-6" />
            افتح البستان
          </button>
          <div className="text-sm text-slate-400 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span>{completedActivities} نشاط مكتمل على هذا الجهاز</span>
          </div>
        </div>

        {/* The garden modal */}
        {gardenOpen ? <KidsValuesGarden onClose={() => setGardenOpen(false)} /> : null}

        {/* Footer attribution */}
        <footer className="mt-10 pt-6 border-t border-white/10 flex flex-col md:flex-row justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-col gap-1">
            <span>{VALUES_ATTRIBUTION.noteAr}</span>
            <span className="text-slate-500 italic">
              {VALUES_ATTRIBUTION.disclaimerAr}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-emerald-400" />
            <span>تقدمك محفوظ على هذا الجهاز ({completedActivities} نشاط)</span>
          </div>
        </footer>
      </div>
    </section>
  );
}
