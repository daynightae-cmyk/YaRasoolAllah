import { apiUrl } from "@/lib/api-origin";
import { fetchProviderJson } from "@/visual-golden/services/provider-fetch";

export interface QuranTafsirAyah {
  ayah: number;
  text: string;
  footnotes: string | null;
}

export interface QuranTafsirResponse {
  source: "QuranEnc.com";
  edition: "arabic_moyassar";
  title: string;
  version: string | null;
  lastUpdate: string | null;
  attribution: string;
  rightsUrl: string | null;
  ayahs: QuranTafsirAyah[];
}

export async function getQuranTafsir(
  surah: number,
  signal?: AbortSignal,
): Promise<QuranTafsirResponse> {
  const params = new URLSearchParams({ surah: String(surah) });
  return fetchProviderJson<QuranTafsirResponse>(
    apiUrl(`/api/content/quran/tafsir?${params.toString()}`),
    signal,
  );
}
