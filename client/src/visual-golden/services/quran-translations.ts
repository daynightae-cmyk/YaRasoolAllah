import { apiUrl } from "@/lib/api-origin";
import { fetchProviderJson } from "@/visual-golden/services/provider-fetch";

export type QuranTranslationLanguage = "en" | "fr" | "ur" | "tr";

export interface QuranTranslationAyah {
  ayah: number;
  text: string;
}

export interface QuranTranslationResponse {
  source: string;
  edition: string;
  translator: string;
  language: QuranTranslationLanguage;
  direction: "ltr" | "rtl";
  attribution: string;
  rightsUrl: string | null;
  ayahs: QuranTranslationAyah[];
}

export async function getQuranTranslation(
  surah: number,
  language: QuranTranslationLanguage,
  signal?: AbortSignal,
): Promise<QuranTranslationResponse> {
  const params = new URLSearchParams({
    surah: String(surah),
    language,
  });
  return fetchProviderJson<QuranTranslationResponse>(
    apiUrl(`/api/content/quran/translations?${params.toString()}`),
    signal,
  );
}
