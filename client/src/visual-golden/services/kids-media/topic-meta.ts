import type { KidsVideoTopic } from "./types";

/**
 * One source of truth for the kids-library taxonomy: the Arabic labels and the
 * display order. The build-time derivation and the runtime module both import
 * this file, so the generated catalogue and the rendered rows can never drift
 * apart (they had two hand-copied maps before).
 */
export const KIDS_TOPIC_LABELS: Record<string, string> = {
  seerah: "السيرة النبوية ﷺ",
  "prophetic-character": "من أخلاق النبي ﷺ",
  "hadith-stories": "قصص من الحديث",
  sahaba: "أصحاب النبي ﷺ",
  prophets: "قصص الأنبياء",
  quran: "قصص القرآن",
  worship: "الصلاة والوضوء",
  adhkar: "أذكار وأدعية",
  manners: "آداب وسلوك",
  nasheed: "أناشيد إسلامية",
  arabic: "لغة عربية",
  family: "الأسرة والأهل",
};

export const KIDS_TOPIC_ORDER: KidsVideoTopic[] = [
  "seerah",
  "prophetic-character",
  "hadith-stories",
  "sahaba",
  "prophets",
  "quran",
  "worship",
  "adhkar",
  "manners",
  "nasheed",
  "arabic",
  "family",
];
