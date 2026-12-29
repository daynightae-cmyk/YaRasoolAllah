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
import { KIDS_BADGE_CATALOG } from "@shared/kids-badges";

/**
 * The catalog lives in `shared/kids-badges.ts` — the single source the
 * server kids-core routes also evaluate against, so client and server can
 * never disagree about what a badge requires.
 */
export const REWARDS_BADGES: Badge[] = KIDS_BADGE_CATALOG;

export const REWARDS_ATTRIBUTION = {
  provider: "لوحة الإنجازات",
  noteAr:
    "شارات ومكافآت داخلية تُمنح فقط عند تحقق معاييرها من أحداث التقدم الحقيقية.",
  disclaimerAr:
    "لا شارات مزعومة ولا نقاط وهمية؛ كل شارة مرتبطة بمعيار موثق من النواة المشتركة.",
};
