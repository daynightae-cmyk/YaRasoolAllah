/**
 * World 01 — القرآن للأطفال: «رحلة النور والحروف».
 * جسر الآيات: كلمات الآية تطفو على أحجار في نهر هادئ؛ يسحب الطفل الكلمات
 * بالترتيب الصحيح ليعبر القارب.
 *
 * النصوص مقتطعة برمجيًا من UTHMANI_VERSES (Tanzil Uthmani-min v1.1) لضمان
 * المطابقة الآلية مع المصدر الموثوق. لا تعديل ولا تحريف للنص.
 *
 * ملاحظة sound: التلاوة تُبث مباشرة من خوادم MP3Quran.net (المزوّد الوحيد
 * المصنّف streaming_cleared) بصوت الشيخ فارس عبّاد، سورةً كاملة عبر
 * /api/content/audio/reciters دون إعادة استضافة أي بايت صوتي. لا توجد
 * توقيتات كلمة-بكلمة مرخصة بعد؛ timings أدناه للعرض البصري فقط. أصوات
 * النقر محلية عبر Web Audio API.
 */

import { UTHMANI_VERSES, QURAN_SOURCE } from "@/data/quranCorpus";

/** أول مرحلة: سورة الفاتحة (الآيات 1–7). */
export const WORLD01_SURAH = 1;

/** بيانات المشغّل الصوتي الموثقة لـ World 01 (البث من مزوّد MP3Quran). */
export const WORLD01_RECITATION = {
  provider: "MP3Quran.net",
  reciterId: 81,
  reciterMoshafId: 81,
  reciterNameAr: "فارس عباد",
  reading: "حفص عن عاصم - مرتل",
  attribution: "Audio stream: MP3Quran.net",
  rightsUrl: "https://www.mp3quran.net/ar/privacy",
} as const;

export const WORLD01_AYAHS: { surah: number; number: number }[] = [
  { surah: 1, number: 1 },
  { surah: 1, number: 2 },
  { surah: 1, number: 3 },
  { surah: 1, number: 4 },
  { surah: 1, number: 5 },
  { surah: 1, number: 6 },
  { surah: 1, number: 7 },
];

/**
 * تقسيم الآية إلى كلمات بواسطة المسافات، مع الحفاظ على النص كما هو من المصدر.
 * كل كلمة تحصل على معرّف ثابت deterministic: `surah.ayah.wordIndex`.
 */
export function ayahWords(surah: number, number: number) {
  const key = `${surah}:${number}`;
  const text = UTHMANI_VERSES[key];
  if (!text) return [];
  return text
    .split(/\s+/)
    .filter((w) => w.length > 0)
    .map((word, index) => ({
      id: `${surah}:${number}:${index}`,
      surah,
      number,
      index,
      text: word,
      // توقيتات تقريبية للتسليط البصري فقط (التلاوة المتاحة بث سورة كاملة،
      // لا توقيتات كلمة-بكلمة مرخصة بعد). لا تُستخدم لمزامنة صوتية.
      startMs: index * 700,
      endMs: (index + 1) * 700,
      audioUrl: null,
    }));
}

/** جميع كلمات المرحلة الحالية (الآية النشطة). */
export function stageWords(surah: number, number: number) {
  return ayahWords(surah, number);
}

/** التحقق من أن نص جملة كاملة يطابق المصدر حرفيًا (اختبار قبول World 01). */
export function verifyAyahText(
  surah: number,
  number: number,
  words: string[],
): { ok: boolean; source: string; joined: string } {
  const key = `${surah}:${number}`;
  const source = UTHMANI_VERSES[key] ?? "";
  const joined = words.join(" ");
  return { ok: joined === source, source, joined };
}

/** معلومات الإسناد للعرض في واجهة World 01. */
export const WORLD01_ATTRIBUTION = {
  provider: QURAN_SOURCE.provider,
  textType: QURAN_SOURCE.textType,
  version: QURAN_SOURCE.version,
  artifactSha256: QURAN_SOURCE.artifactSha256,
  attributionAr: QURAN_SOURCE.attributionAr,
  termsUrl: QURAN_SOURCE.termsUrl,
};
