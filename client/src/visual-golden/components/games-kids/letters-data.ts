/**
 * World 04 — ألعاب تعليمية للأطفال: «حروف النور».
 *
 * بيانات الحروف العربية الـ 28 مع كلمة مثال لكل حرف (كلمات قرآنية/يومية
 * بسيطة، بلا تجسيد ولا صور). تُستخدم في لعبة جسر الحروف: يرتّب الطفل الحروف
 * بالترتيب الصحيح ليعبر النهر.
 *
 * إسناد: الحروف العربية الأساسية (مصدر لغوي عام) + كلمات مألوفة من القرآن الكريم
 * والحياة اليومية للأطفال. لا اقتباس آية حرفية هنا.
 */

export type ArabicLetter = {
  id: string;
  letter: string;
  nameAr: string;
  exampleWordAr: string;
  /** abstract icon key from lucide-react (no human figure). */
  iconKey: "Star" | "Sun" | "Moon" | "Leaf" | "Tree" | "Ship" | "BookOpen" | "Heart" | "Mountain" | "Cloud" | "Compass" | "Shield" | "Flower" | "Wind" | "Puzzle" | "Lightbulb";
  color: string;
};

export const ARABIC_LETTERS: ArabicLetter[] = [
  { id: "alif", letter: "ا", nameAr: "ألف", exampleWordAr: "أسد", iconKey: "Star", color: "from-amber-300 to-orange-500" },
  { id: "ba", letter: "ب", nameAr: "باء", exampleWordAr: "باب", iconKey: "Sun", color: "from-amber-200 to-amber-500" },
  { id: "ta", letter: "ت", nameAr: "تاء", exampleWordAr: "تمر", iconKey: "Leaf", color: "from-green-300 to-green-500" },
  { id: "tha", letter: "ث", nameAr: "ثاء", exampleWordAr: "ثوب", iconKey: "Tree", color: "from-emerald-300 to-emerald-500" },
  { id: "jeem", letter: "ج", nameAr: "جيم", exampleWordAr: "جبل", iconKey: "Mountain", color: "from-slate-400 to-slate-600" },
  { id: "ha", letter: "ح", nameAr: "حاء", exampleWordAr: "حوت", iconKey: "Ship", color: "from-blue-300 to-blue-500" },
  { id: "kha", letter: "خ", nameAr: "خاء", exampleWordAr: "خبز", iconKey: "BookOpen", color: "from-amber-400 to-orange-600" },
  { id: "dal", letter: "د", nameAr: "دال", exampleWordAr: "دار", iconKey: "Heart", color: "from-rose-300 to-rose-500" },
  { id: "dhal", letter: "ذ", nameAr: "ذال", exampleWordAr: "ذكر", iconKey: "Star", color: "from-yellow-300 to-amber-500" },
  { id: "ra", letter: "ر", nameAr: "راء", exampleWordAr: "رجل", iconKey: "Mountain", color: "from-emerald-400 to-teal-500" },
  { id: "zay", letter: "ز", nameAr: "زاي", exampleWordAr: "زهر", iconKey: "Flower", color: "from-pink-300 to-rose-500" },
  { id: "seen", letter: "س", nameAr: "سين", exampleWordAr: "سحاب", iconKey: "Cloud", color: "from-slate-300 to-slate-500" },
  { id: "sheen", letter: "ش", nameAr: "شين", exampleWordAr: "شمس", iconKey: "Sun", color: "from-amber-300 to-orange-500" },
  { id: "sad", letter: "ص", nameAr: "صاد", exampleWordAr: "صلاة", iconKey: "BookOpen", color: "from-amber-400 to-amber-600" },
  { id: "dad", letter: "ض", nameAr: "ضاد", exampleWordAr: "ضيف", iconKey: "Heart", color: "from-rose-400 to-rose-600" },
  { id: "tta", letter: "ط", nameAr: "طاء", exampleWordAr: "طفل", iconKey: "Star", color: "from-amber-200 to-amber-400" },
  { id: "dha", letter: "ظ", nameAr: "ظاء", exampleWordAr: "ظرف", iconKey: "Cloud", color: "from-slate-400 to-slate-600" },
  { id: "ain", letter: "ع", nameAr: "عين", exampleWordAr: "عسل", iconKey: "Flower", color: "from-amber-300 to-amber-500" },
  { id: "ghain", letter: "غ", nameAr: "غين", exampleWordAr: "غيم", iconKey: "Cloud", color: "from-slate-300 to-slate-500" },
  { id: "fa", letter: "ف", nameAr: "فاء", exampleWordAr: "فجر", iconKey: "Sun", color: "from-amber-200 to-orange-400" },
  { id: "qaf", letter: "ق", nameAr: "قاف", exampleWordAr: "قلب", iconKey: "Heart", color: "from-rose-300 to-rose-500" },
  { id: "kaf", letter: "ك", nameAr: "كاف", exampleWordAr: "كتاب", iconKey: "BookOpen", color: "from-amber-400 to-orange-500" },
  { id: "lam", letter: "ل", nameAr: "لام", exampleWordAr: "ليل", iconKey: "Moon", color: "from-indigo-300 to-indigo-500" },
  { id: "meem", letter: "م", nameAr: "ميم", exampleWordAr: "ماء", iconKey: "Cloud", color: "from-blue-300 to-blue-500" },
  { id: "noon", letter: "ن", nameAr: "نون", exampleWordAr: "نور", iconKey: "Lightbulb", color: "from-yellow-300 to-amber-500" },
  { id: "ha2", letter: "ه", nameAr: "هاء", exampleWordAr: "هدي", iconKey: "Star", color: "from-amber-300 to-orange-500" },
  { id: "waw", letter: "و", nameAr: "واو", exampleWordAr: "ورد", iconKey: "Flower", color: "from-pink-300 to-rose-500" },
  { id: "ya", letter: "ي", nameAr: "ياء", exampleWordAr: "يد", iconKey: "Compass", color: "from-purple-300 to-purple-500" },
];

/** أول مرحلة: الحروف الأبجدية الأولى (أ ب ت ث ج ح خ). */
export const WORLD04_STAGE_LETTERS: ArabicLetter[] = ARABIC_LETTERS.slice(0, 7);

export function letterById(id: string): ArabicLetter | undefined {
  return ARABIC_LETTERS.find((l) => l.id === id);
}

export const GAMES_ATTRIBUTION = {
  provider: "الحروف العربية",
  noteAr:
    "الحروف العربية الأساسية مع كلمات مألوفة من القرآن الكريم والحياة اليومية للأطفال.",
  disclaimerAr:
    "هذا النشاط تعليمي للأطفال ولا يدّعي نقل آية كريمة حرفية؛ للمراجعة من جهة أهل الاختصاص قبل النشر للعامة.",
};

/**
 * World 04 — «أكمل الكلمة» (Complete the Word).
 *
 * المفردات منتقاة حرفيًا من مجموعة الكلمات المثيلة في ARABIC_LETTERS
 * (exampleWordAr) — لا نص مختلق ولا اقتباس ديني ولا تجسيد. الأيقونات
 * زخرفية مجردة من نفس اتحاد الأيقونات المسموح.
 */
export type GameWord = {
  word: string;
  /** abstract icon key from lucide-react (no human figure). */
  iconKey: ArabicLetter["iconKey"];
  level: 1 | 2 | 3;
  /** Optional override of the level's hidden-letter count (4-letter words). */
  hidden?: number;
};

export const GAME_WORDS: GameWord[] = [
  // المستوى 1 — حرف واحد مخفي، أربع بطاقات.
  { word: "شمس", iconKey: "Sun", level: 1 },
  { word: "نور", iconKey: "Lightbulb", level: 1 },
  { word: "ليل", iconKey: "Moon", level: 1 },
  { word: "تمر", iconKey: "Leaf", level: 1 },
  { word: "يد", iconKey: "Compass", level: 1 },
  // المستوى 2 — حرفان مخفيان، خمس بطاقات.
  { word: "باب", iconKey: "Star", level: 2 },
  { word: "دار", iconKey: "Star", level: 2 },
  { word: "فجر", iconKey: "Sun", level: 2 },
  { word: "ورد", iconKey: "Flower", level: 2 },
  { word: "زهر", iconKey: "Flower", level: 2 },
  { word: "غيم", iconKey: "Cloud", level: 2 },
  // المستوى 3 — حرفان مخفيان (ثلاثة لكلمات سحاب/كتاب)، ست بطاقات.
  { word: "جبل", iconKey: "Mountain", level: 3 },
  { word: "قلب", iconKey: "Heart", level: 3 },
  { word: "عسل", iconKey: "Leaf", level: 3 },
  { word: "حوت", iconKey: "Ship", level: 3 },
  { word: "ضيف", iconKey: "Star", level: 3 },
  { word: "سحاب", iconKey: "Cloud", level: 3, hidden: 3 },
  { word: "كتاب", iconKey: "BookOpen", level: 3, hidden: 3 },
];

/** Per-level rules: hidden letters, tile count, and the memorize window. */
export const WORD_LEVELS = [
  { id: 1, label: "بداية النور", hidden: 1, tiles: 4, showMs: 3200 },
  { id: 2, label: "نور الكلمات", hidden: 2, tiles: 5, showMs: 2800 },
  { id: 3, label: "قافلة النور", hidden: 2, tiles: 6, showMs: 2400 },
] as const;
