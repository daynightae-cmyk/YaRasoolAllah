/**
 * World 08 — المكافآت والجوائز للأطفال: «لوحة الإنجازات».
 *
 * لوحة تعرض النقاط المجمعة والشارات المكتسبة وإحصائيات التقدم لكل عالم.
 * كل رقم مقيس من أحداث التقدم الحقيقية المخزنة — لا شارات مزعومة.
 *
 * تُقرأ النقاط من points_ledger، والشارات من badges-engine (evaluateAllBadges).
 * التقدم يُحدَّث تلقائياً عبر حدث yra:core-progress-updated.
 */

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Award,
  BookOpen,
  Heart,
  Palette,
  Puzzle,
  Shield,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import {
  readProgressEvents,
  readPointsLedger,
  readEarnedBadges,
  evaluateAllBadges,
  ALL_WORLDS,
  type World,
} from "@/core";
import { REWARDS_BADGES, REWARDS_ATTRIBUTION } from "./rewards-data";

const WORLD_LABELS: Record<World, string> = {
  quran: "القرآن",
  prophets: "الأنبياء",
  seerah: "السيرة",
  games: "الألعاب",
  creative: "الإبداع",
  values: "القيم",
  sounds: "الصوت",
  rewards: "المكافآت",
};

const WORLD_ICONS: Record<World, React.ElementType> = {
  quran: BookOpen,
  prophets: Star,
  seerah: BookOpen,
  games: Puzzle,
  creative: Palette,
  values: Heart,
  sounds: Sparkles,
  rewards: Trophy,
};

export function RewardsBoard() {
  const [events, setEvents] = useState(readProgressEvents());
  const [ledger, setLedger] = useState(readPointsLedger());
  const [earnedKeys, setEarnedKeys] = useState(readEarnedBadges());

  useEffect(() => {
    const handler = () => {
      setEvents(readProgressEvents());
      setLedger(readPointsLedger());
      setEarnedKeys(readEarnedBadges());
    };
    window.addEventListener("yra:core-progress-updated", handler);
    return () => window.removeEventListener("yra:core-progress-updated", handler);
  }, []);

  const totalPoints = useMemo(
    () => ledger.reduce((sum, entry) => sum + entry.delta, 0),
    [ledger],
  );

  const perWorld = useMemo(() => {
    const counts: Record<World, number> = {
      quran: 0,
      prophets: 0,
      seerah: 0,
      games: 0,
      creative: 0,
      values: 0,
      sounds: 0,
      rewards: 0,
    };
    events.forEach((e) => {
      if (counts[e.world] !== undefined) counts[e.world] += 1;
    });
    return counts;
  }, [events]);

  const evaluated = useMemo(
    () => evaluateAllBadges(REWARDS_BADGES, events),
    [events],
  );

  const earnedBadges = evaluated.filter((b) => b.earned);
  const pendingBadges = evaluated.filter((b) => !b.earned);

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
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-yellow-400 to-amber-600 flex items-center justify-center shadow-lg">
              <Trophy className="w-5 h-5 text-[#0b1220]" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-yellow-100">
                لوحة الإنجازات
              </h1>
              <p className="text-xs text-slate-400">
                المكافآت والجوائز للأطفال • نقاط وشارات حقيقية
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{events.length} نشاط مكتمل</span>
          </div>
        </header>

        {/* Points card */}
        <div className="mb-8 p-6 rounded-2xl border border-yellow-500/30 bg-gradient-to-r from-yellow-500/10 to-amber-500/10 text-center">
          <div className="text-5xl font-bold text-yellow-300 mb-2">
            {totalPoints}
          </div>
          <div className="text-sm text-yellow-200">نقطة مجمعة من الأنشطة المكتملة</div>
        </div>

        {/* Per-world stats */}
        <div className="mb-8">
          <h2 className="text-lg font-bold text-yellow-100 mb-4 flex items-center gap-2">
            <Award className="w-5 h-5 text-yellow-400" />
            تقدمك في كل عالم
          </h2>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {ALL_WORLDS.map((world) => {
              const Icon = WORLD_ICONS[world];
              const count = perWorld[world];
              return (
                <div
                  key={world}
                  className="rounded-xl p-4 border border-white/10 bg-white/5 flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-lg bg-yellow-500/10 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-yellow-400" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-slate-300">
                      {WORLD_LABELS[world]}
                    </div>
                    <div className="text-lg font-bold text-yellow-300">
                      {count}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Earned badges */}
        <div className="mb-8">
          <h2 className="text-lg font-bold text-yellow-100 mb-4 flex items-center gap-2">
            <Star className="w-5 h-5 text-yellow-400" />
            الشارات المكتسبة ({earnedBadges.length})
          </h2>
          {earnedBadges.length === 0 ? (
            <div className="text-sm text-slate-400 italic">
              لا شارات مكتسبة بعد — أكمل الأنشطة لتكسب شاراتك الأولى!
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {earnedBadges.map((b) => {
                const badge = REWARDS_BADGES.find((rb) => rb.key === b.key);
                return (
                  <motion.div
                    key={b.key}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="rounded-xl p-4 border border-yellow-500/40 bg-yellow-500/10 flex items-center gap-3"
                  >
                    <div className="w-12 h-12 rounded-full bg-yellow-500/20 flex items-center justify-center">
                      <Trophy className="w-6 h-6 text-yellow-400" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-yellow-200">
                        {badge?.titleAr ?? b.key}
                      </div>
                      <div className="text-xs text-yellow-300/70">
                        {badge?.world === "any" ? "أي عالم" : WORLD_LABELS[badge?.world as World]}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pending badges */}
        {pendingBadges.length > 0 && (
          <div className="mb-8">
            <h2 className="text-lg font-bold text-slate-300 mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-slate-400" />
              شارات قادمة ({pendingBadges.length})
            </h2>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {pendingBadges.map((b) => {
                const badge = REWARDS_BADGES.find((rb) => rb.key === b.key);
                const target = (badge?.criteria as { count?: number })?.count ?? 1;
                return (
                  <div
                    key={b.key}
                    className="rounded-xl p-4 border border-white/10 bg-white/5 flex items-center gap-3 opacity-60"
                  >
                    <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                      <Shield className="w-6 h-6 text-slate-400" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-slate-300">
                        {badge?.titleAr ?? b.key}
                      </div>
                      <div className="text-xs text-slate-500">
                        {b.count} / {target} نشاط
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer attribution */}
        <footer className="mt-10 pt-6 border-t border-white/10 flex flex-col md:flex-row justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-col gap-1">
            <span>{REWARDS_ATTRIBUTION.noteAr}</span>
            <span className="text-slate-500 italic">
              {REWARDS_ATTRIBUTION.disclaimerAr}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-yellow-400" />
            <span>تقدمك محفوظ على هذا الجهاز ({totalPoints} نقطة)</span>
          </div>
        </footer>
      </div>
    </section>
  );
}
