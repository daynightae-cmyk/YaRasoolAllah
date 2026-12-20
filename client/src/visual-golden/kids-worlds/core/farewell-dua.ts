/**
 * Farewell supplication (R2).
 *
 * Text is read verbatim from the governed local Quran corpus (Tanzil
 * Uthmani-min v1.1) at the reference already vetted in the platform's
 * QuranDuas list: Al-Baqarah 2:201. No religious text is typed here.
 * If the corpus key is ever missing, the farewell simply shows its kind
 * closing sentence and no dua.
 */
import { QURAN_SOURCE, UTHMANI_VERSES } from "@/data/quranCorpus";

export const FAREWELL_DUA_REF = {
  surah: 2,
  ayah: 201,
  surahNameAr: "البقرة",
  referenceAr: "سورة البقرة · الآية 201",
  provider: QURAN_SOURCE.provider,
  textType: QURAN_SOURCE.textType,
} as const;

export interface FarewellDua {
  text: string;
  referenceAr: string;
  surah: number;
  ayah: number;
  provider: string;
}

export function getFarewellDua(): FarewellDua | null {
  const key = `${FAREWELL_DUA_REF.surah}:${FAREWELL_DUA_REF.ayah}`;
  const text = UTHMANI_VERSES[key];
  if (typeof text !== "string" || text.trim().length === 0) return null;
  return {
    text,
    referenceAr: FAREWELL_DUA_REF.referenceAr,
    surah: FAREWELL_DUA_REF.surah,
    ayah: FAREWELL_DUA_REF.ayah,
    provider: FAREWELL_DUA_REF.provider,
  };
}
