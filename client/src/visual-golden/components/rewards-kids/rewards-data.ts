/**
 * World 08 — المكافآت والجوائز للأطفال: «لوحة الإنجازات».
 *
 * تعريفات الشارات (badges) المشتقة من قواعد badges-engine في النواة المشتركة.
 * كل شارة لها معيار (criteria) يُقيَّم مقابل أحداث التقدم المخزنة.
 * لا شارات مزعومة: كل شارة تُمنح فقط عند تحقق معيارها من الأحداث الحقيقية.
 *
 * إسناد: شارات داخلية من قواعد النواة المشتركة (badges-engine).
 */

import type { Badge } from "@/core";

export const REWARDS_BADGES: Badge[] = [
  {
    key: "first-step",
    world: "any",
    titleAr: "أول خطوة",
    criteria: { kind: "completed", count: 1, world: "any" },
    icon: "Star",
  },
  {
    key: "quran-bridge",
    world: "quran",
    titleAr: "جسر النور",
    criteria: { kind: "completed", count: 3, world: "quran" },
    icon: "BookOpen",
  },
  {
    key: "prophets-path",
    world: "prophets",
    titleAr: "مسار الأنبياء",
    criteria: { kind: "completed", count: 3, world: "prophets" },
    icon: "Star",
  },
  {
    key: "seerah-journey",
    world: "seerah",
    titleAr: "رحلة السيرة",
    criteria: { kind: "completed", count: 3, world: "seerah" },
    icon: "BookOpen",
  },
  {
    key: "letters-bridge",
    world: "games",
    titleAr: "حروف النور",
    criteria: { kind: "completed", count: 1, world: "games" },
    icon: "Puzzle",
  },
  {
    key: "values-garden",
    world: "values",
    titleAr: "بستان القيم",
    criteria: { kind: "completed", count: 1, world: "values" },
    icon: "Heart",
  },
  {
    key: "azkar-garden",
    world: "sounds",
    titleAr: "حديقة الأذكار",
    criteria: { kind: "completed", count: 3, world: "sounds" },
    icon: "Sparkles",
  },
  {
    key: "creative-star",
    world: "creative",
    titleAr: "نجم الإبداع",
    criteria: { kind: "completed", count: 1, world: "creative" },
    icon: "Palette",
  },
  {
    key: "perfect-ayah",
    world: "quran",
    titleAr: "آية بلا أخطاء",
    criteria: { kind: "perfect", count: 1, world: "quran" },
    icon: "Shield",
  },
  {
    key: "ten-activities",
    world: "any",
    titleAr: "عشرة أنشطة",
    criteria: { kind: "completed", count: 10, world: "any" },
    icon: "Trophy",
  },
];

export const REWARDS_ATTRIBUTION = {
  provider: "لوحة الإنجازات",
  noteAr:
    "شارات ومكافآت داخلية تُمنح فقط عند تحقق معاييرها من أحداث التقدم الحقيقية.",
  disclaimerAr:
    "لا شارات مزعومة ولا نقاط وهمية؛ كل شارة مرتبطة بمعيار موثق من النواة المشتركة.",
};
