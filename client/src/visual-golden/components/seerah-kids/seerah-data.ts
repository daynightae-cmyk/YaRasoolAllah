/**
 * World 03 — سيرة النبي للأطفال: «رحلة السيرة».
 *
 * بيانات مشتقة من `seerahChapters` في `client/src/data/seerahData.ts`
 * (إعادة استخدام مباشرة، لا تكرار). نُرشّح أول N فصول مرتبة حسب `order`
 * ونُبسّط الحقول للعرض على الأطفال.
 *
 * سياسة العرض: نص فقط، الخط العربي، الأماكن التاريخية، السرد الموثق بالمصادر.
 * لا تجسيد للنبي محمد ﷺ ولا لأي صحابي —符合政策 العلامة التجارية.
 *
 * إسناد: فصول السيرة النبوية كما وردت في `seerahChapters` (مصادر محكومة في المستودع).
 */

import {
  seerahChapters,
  getChapterById,
  type SeerahChapter,
} from "@/data/seerahData";

export type SeerahMilestone = {
  id: string;
  titleAr: string;
  descriptionAr: string;
  categoryAr: string;
  order: number;
  timelineCount: number;
};

/** عدد الفصول المعروضة للأطفال في العالم 03. */
export const SEERAH_KIDS_LIMIT = 8;

function toMilestone(ch: SeerahChapter): SeerahMilestone {
  return {
    id: ch.id,
    titleAr: ch.title,
    descriptionAr: ch.description,
    categoryAr: ch.category,
    order: ch.order,
    timelineCount: ch.timelineEvents?.length ?? 0,
  };
}

/** أول N فصول مرتبة حسب `order` للأطفال. */
export const SEERAH_MILESTONES: SeerahMilestone[] = seerahChapters
  .slice()
  .sort((a, b) => a.order - b.order)
  .slice(0, SEERAH_KIDS_LIMIT)
  .map(toMilestone);

export function milestoneById(id: string): SeerahMilestone | undefined {
  return SEERAH_MILESTONES.find((m) => m.id === id);
}

/** الفصل الأصلي الكامل (للعرض التفصيلي داخل المسرح). */
export function fullChapter(id: string): SeerahChapter | undefined {
  return getChapterById(id);
}

export const SEERAH_ATTRIBUTION = {
  provider: "سيرة النبي صلى الله عليه وسلم",
  noteAr:
    "فصول السيرة النبوية كما وردت في الفهرس المحكوم للمنصة — ملخص تربوي للأطفال.",
  disclaimerAr:
    "النص فصل مُعرَّض للأطفال بلا تجسيد ولا تصوير لشخص النبي ﷺ أو الصحابة؛ للمراجعة من جهة أهل الاختصاص قبل النشر للعامة.",
};
