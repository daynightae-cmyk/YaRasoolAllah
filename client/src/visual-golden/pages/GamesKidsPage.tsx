/**
 * World 04 — ألعاب تعليمية للأطفال: «حروف النور».
 * صفحة عالم مستقلة بهويتها البصرية الخاصة (بنفسجي، فجر، جسر حروف مجردة).
 * تضم لعبتين حقيقيتين: جسر الحروف (ترتيب) وسوق الحروف ( selecting under a
 * gentle timer with combo chains). لا تجسيد لأي شخصية بشرية.
 */
import { useState, type KeyboardEvent } from "react";
import { ArrowLeft, Gamepad2, Puzzle, ShoppingBag, Sparkles, Star } from "lucide-react";
import { Link } from "wouter";
import { LettersBridgeGame } from "@/visual-golden/components/games-kids/LettersBridgeGame";
import { LetterMarketGame } from "@/visual-golden/components/games-kids/LetterMarketGame";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";

type Mode = "bridge" | "market";

export default function GamesKidsPage() {
  const [mode, setMode] = useState<Mode>("bridge");
  const [completed, setCompleted] = useState(0);

  const handleTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    let next: Mode | null = null;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") next = mode === "bridge" ? "market" : "bridge";
    if (event.key === "Home") next = "bridge";
    if (event.key === "End") next = "market";
    if (!next) return;
    event.preventDefault();
    setMode(next);
    document.getElementById(`game-tab-${next}`)?.focus();
  };

  return (
    <section className="min-h-[100dvh] bg-gradient-to-b from-[#0b1220] via-[#142130] to-[#0f1a28] text-white dir-rtl">
      <div className="max-w-6xl mx-auto p-6 md:p-10">
        <div className="flex items-center gap-3 mb-8">
          <Link
            href="/kids"
            className="inline-flex items-center gap-2 text-slate-300 transition hover:text-white"
            aria-label="العودة إلى صفحة الأطفال"
          >
            <ArrowLeft className="w-5 h-5" />
            العودة إلى الأطفال
          </Link>
        </div>

        <div className="flex flex-col items-center gap-6 mb-10">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center shadow-[0_0_30px_rgba(168,85,247,0.45)]">
            <Gamepad2 className="w-9 h-9 text-[#0b1220]" />
          </div>
          <div className="text-center">
            <h1 className="text-3xl md:text-5xl font-bold text-purple-100 tracking-tight leading-tight">
              حروف النور
            </h1>
            <p className="text-slate-300 text-lg max-w-2xl">
              لعبتان حقيقيتان: رتّب الحروف على الجسر، ثم افتح سوق الحروف واختر
              الطلب الصحيح قبل أن ينطفئ المصباح. كل مرحلة تكملها تضيء نجمة جديدة.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Star className="w-4 h-4 text-purple-400" />
            <span>عالم الألعاب التعليمية للأطفال • تفاعل باللمس واللوحة</span>
          </div>
        </div>

        <div
          className="mb-8 grid gap-3 sm:grid-cols-2"
          role="tablist"
          aria-label="اختر اللعبة"
          onKeyDown={handleTabKey}
        >
          <button
            id="game-tab-bridge"
            type="button"
            role="tab"
            aria-selected={mode === "bridge"}
            aria-controls="game-panel"
            tabIndex={mode === "bridge" ? 0 : -1}
            onClick={() => setMode("bridge")}
            className={`flex items-center gap-3 rounded-2xl border p-4 text-right transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-300 ${
              mode === "bridge"
                ? "border-purple-400/60 bg-purple-500/15 shadow-[0_0_24px_rgba(168,85,247,0.18)]"
                : "border-white/10 bg-white/5 hover:border-white/30"
            }`}
          >
            <Puzzle className="w-6 h-6 shrink-0 text-purple-300" />
            <span>
              <span className="block font-bold text-purple-100">جسر الحروف</span>
              <span className="block text-xs text-slate-400">ترتيب أبجدي هادئ على النهر</span>
            </span>
          </button>
          <button
            id="game-tab-market"
            type="button"
            role="tab"
            aria-selected={mode === "market"}
            aria-controls="game-panel"
            tabIndex={mode === "market" ? 0 : -1}
            onClick={() => setMode("market")}
            className={`flex items-center gap-3 rounded-2xl border p-4 text-right transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${
              mode === "market"
                ? "border-amber-400/60 bg-amber-500/15 shadow-[0_0_24px_rgba(245,158,11,0.18)]"
                : "border-white/10 bg-white/5 hover:border-white/30"
            }`}
          >
            <ShoppingBag className="w-6 h-6 shrink-0 text-amber-300" />
            <span>
              <span className="block font-bold text-amber-100">سوق الحروف</span>
              <span className="block text-xs text-slate-400">طلبات، تتابع نقاط، وثلاثة مستويات</span>
            </span>
          </button>
        </div>

        <SectionHead
          title={mode === "bridge" ? "جسر الحروف" : "سوق الحروف"}
          en={mode === "bridge" ? "Letters Bridge" : "Letter Market"}
        />

        <div role="tabpanel">
          {mode === "bridge" ? (
            <LettersBridgeGame onComplete={() => setCompleted((value) => value + 1)} />
          ) : (
            <LetterMarketGame
              onComplete={() => setCompleted((value) => value + 1)}
            />
          )}
        </div>

        {completed > 0 && (
          <div className="mt-8 p-6 rounded-2xl border border-purple-500/30 bg-purple-500/10 text-center">
            <Sparkles className="w-8 h-8 mx-auto mb-2 text-purple-300" />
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
