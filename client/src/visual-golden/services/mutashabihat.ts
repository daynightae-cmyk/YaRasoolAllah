import { apiUrl } from "@/lib/api-origin";
import type { SimilarResponse, SimilarVerseHit } from "@shared/quran-mutashabihat";

/**
 * Client for the /api/content/quran/similar endpoint (B04 أطلس المتشابهات).
 * Every similarity is computed server-side from the verbatim Tanzil corpus;
 * this module never invents a hit and relays the server's disclosed method.
 */
export type { SimilarResponse, SimilarVerseHit };

export async function getSimilarVerses(
  surah: number,
  ayah: number,
  signal?: AbortSignal,
): Promise<SimilarResponse> {
  const response = await fetch(
    apiUrl(`/api/content/quran/similar?surah=${surah}&ayah=${ayah}`),
    { signal, headers: { Accept: "application/json" } },
  );
  if (!response.ok) {
    throw new Error(`تعذّر حساب المتشابهات (HTTP ${response.status})`);
  }
  return (await response.json()) as SimilarResponse;
}

/** Build a wouter href for the comparison of two verses. */
export function compareHref(surah: number, ayah: number, otherSurah: number, otherAyah: number): string {
  return `/mihrab/hifz/atlas?surah=${surah}&ayah=${ayah}&with=${otherSurah}:${otherAyah}`;
}
