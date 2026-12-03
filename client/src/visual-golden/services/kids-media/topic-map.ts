import type { KidsVideoTopic } from "./types";

/**
 * Maps a governed discovery record onto one of the ten governed kids-TV topics.
 *
 * The topic is derived from the record's own metadata (subcategory, Arabic
 * title/series, original title) — it is never invented. The rule order is
 * deliberate: a Seerah or named-prophets record wins over a generic "Quran
 * Stories" label, because that label is a channel's brand for its prophet
 * episodes, not a recitation lesson. Anything that genuinely has no specific
 * subject lands in "family" (مختارات الأسرة) rather than being forced into a
 * topic that would mislabel it.
 */

const SEERAH_SUBS = new Set([
  "سيرة النبي ﷺ",
  "السيرة النبوية",
  "السيرة النبوية للأطفال",
]);
const SEERAH_TEXT = [
  "سيرة",
  "مولد النبي",
  "رسول الله",
  "صلى الله عليه",
  "ﷺ",
  "صلى الله",
  "النبي محمد",
  "Who is Muhammad",
  "What Did Muhammad",
  "Prophet Muhammad",
  "be like Muhammad",
  "Be Just Like Muhammad",
];

const PROPHCHAR_SUBS = new Set(["كن مثل رسول الله ﷺ"]);
const PROPHCHAR_TEXT = ["كن مثل", "Like Muhammad"];

const HADITH_SUBS = new Set(["أحاديث قصيرة", "قصص من الحديث"]);
const HADITH_TEXT = ["حديث", "Hadith", "حكاية من أحاديث"];

const SAAHAB_TEXT = [
  "صحابة",
  "Sahaba",
  "الخلفاء",
  "أبو بكر",
  "عمر بن الخطاب",
  "عثمان بن",
  "علي بن أبي طالب",
  "كعب بن",
  "خبيب",
];

const PROPHETS_SUBS = new Set([
  "سيرة النبي ﷺ",
  "قصص الأنبياء للأطفال",
  "قصص الأنبياء",
  "قصص القرآن للأطفال",
  "قصة القرآن",
  "قصص القرآن",
]);
const PROPHETS_TEXT = [
  "أنبياء",
  "نوح",
  "إبراهيم",
  "لوط",
  "إسحاق",
  "يعقوب",
  "يوسف",
  "موسى",
  "هارون",
  "عيسى",
  "يوشع",
  "آدم",
  "لقمان",
  "هود",
  "شعيب",
  "يحيى",
  "سليمان",
  "داود",
  "نبي ",
  "Prophet",
  "prophet",
  "Quran Stories",
];

const QURAN_SUBS = new Set([
  "تفسير القرآن للأطفال",
  "تعلم القرآن مع زكريا",
  "تحفيظ القرآن",
  "القرآن الكريم للأطفال",
  "تفسير القرآن",
  "أسماء الله الحسنى",
]);
const QURAN_TEXT = [
  "قرآن",
  "سورة",
  "مصحف",
  "تلاوة",
  "جزء عم",
  "حروف الهجاء",
  "تحفيظ",
  "أحكام",
  "Ayah Al Kursi",
  "Basmala",
  "Bismillah",
  "Quran",
  "quran",
  "الحروف الهجائية",
  "Learn the Quran",
];

const ADHKAR_SUBS = new Set([
  "تعليم الصلاة",
  "تعليم الوضوء",
  "تعليم الصلاة والوضوء",
  "الأذكار والدعاء",
  "الأذكار",
  "تعلم الدعاء مع زكريا",
  "Prayer, duas, and Islamic stories",
  "prayer_and_worship",
]);
const ADHKAR_TEXT = [
  "أذكار",
  "دعاء",
  "Du'a",
  "Dua ",
  "prayer",
  "Prayer",
  "5 Pillars",
  "pillars",
  "أركان",
  "سجود",
  "ركوع",
  "الوضوء",
  "wudu",
  "Astaghfir",
];

const ARABIC_SUBS = new Set([
  "تعلم العربية مع زكريا",
  "الحروف واللغة العربية",
  "لغة عربية",
  "تعلم القراءة مع زكريا",
  "التعلم مع زكريا",
]);
const ARABIC_TEXT = ["عربية", "Arabic", "arabic", "تعلم القراءة", "القراءة"];

const MANNERS_SUBS = new Set([
  "الأخلاق والآداب",
  "المسلم الطيب",
  "القيم والسلوك",
  "ألعاب وألغاز",
  "الأنشطة التعليمية",
  "character_and_prophetic_values",
]);
const MANNERS_TEXT = [
  "أخلاق",
  "آداب",
  "الصدق",
  "الأمانة",
  "طيب",
  "moral",
  "Manners",
  "manners",
  "Forgiveness",
  "forgiveness",
  "Sharing",
  "sharing",
  "polite",
  "honest",
  "Respect",
  "respect",
  "Helping",
  "helping",
];

export function mapKidsVideoTopic(input: {
  subcategory?: string | null;
  titleAr?: string | null;
  series?: string | null;
  titleOriginal?: string | null;
}): KidsVideoTopic {
  const sub = input.subcategory ?? "";
  const all = `${input.titleAr ?? ""} ${input.series ?? ""} ${input.titleOriginal ?? ""}`;
  const has = (list: readonly string[]) => list.some((key) => all.includes(key));

  if (SEERAH_SUBS.has(sub) || has(SEERAH_TEXT)) return "seerah";
  if (PROPHCHAR_SUBS.has(sub) || has(PROPHCHAR_TEXT)) return "prophetic-character";
  if (HADITH_SUBS.has(sub) || has(HADITH_TEXT)) return "hadith-stories";
  if (has(SAAHAB_TEXT)) return "sahaba";
  if (PROPHETS_SUBS.has(sub) || has(PROPHETS_TEXT)) return "prophets";
  if (QURAN_SUBS.has(sub) || has(QURAN_TEXT)) return "quran";
  if (ADHKAR_SUBS.has(sub) || has(ADHKAR_TEXT)) return "adhkar";
  if (ARABIC_SUBS.has(sub) || has(ARABIC_TEXT)) return "arabic";
  if (MANNERS_SUBS.has(sub) || has(MANNERS_TEXT)) return "manners";
  return "family";
}
