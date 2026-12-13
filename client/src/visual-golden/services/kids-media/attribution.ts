/**
 * Visible attribution copy for the children's theatre.
 *
 * Every playable video is an official publisher embed. The platform does not
 * claim ownership of the video, its artwork or its narration; the copyright
 * stays with the publisher, and the source link opens the exact original page.
 */
export const KIDS_SOURCE_COPYRIGHT =
  "© حقوق النشر محفوظة لأصحاب المحتوى والجهة الناشرة. يُعرض الفيديو من مصدره الأصلي.";

export const KIDS_ARABIC_FIRST_NOTE =
  "مكتبة عربية أولًا: كل حلقة منشورة من قناتها الأصلية، وتُعرض داخل المنصة من المصدر نفسه دون إعادة رفع.";

export type KidsLibraryLanguage = "ar" | "en" | "all";

export function kidsVideoLanguage(video: { language?: string }): "ar" | "en" {
  return video.language?.toLowerCase().startsWith("ar") ? "ar" : "en";
}
