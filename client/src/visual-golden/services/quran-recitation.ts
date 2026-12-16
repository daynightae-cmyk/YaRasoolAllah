import { apiUrl } from "@/lib/api-origin";
import { fetchProviderJson } from "@/visual-golden/services/provider-fetch";

export interface QuranReciterStream {
  id: number;
  name: string;
  reading: string;
  moshafId: number;
  surahTotal: number;
  streamUrl: string;
  attribution: "MP3Quran.net";
}

export interface QuranRecitationPayload {
  source: string;
  availability: string;
  rightsUrl: string;
  reciters: QuranReciterStream[];
}

/** Reciter id/moshaf id that MP3Quran assigns to Sheikh Fares Abbad (Hafs). */
export const DEFAULT_RECITER_ID = 81;
export const DEFAULT_RECITER_MOSHAF_ID = 81;
export const DEFAULT_RECITER_KEY = `${DEFAULT_RECITER_ID}:${DEFAULT_RECITER_MOSHAF_ID}`;
export const DEFAULT_RECITER_NAME_AR = "فارس عباد";

interface ReciterIdentity {
  id: number;
  moshafId: number;
}

export function reciterKey(item: ReciterIdentity): string {
  return `${item.id}:${item.moshafId}`;
}

export function isAllowedProviderStream(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:"
      && (url.hostname === "mp3quran.net" || url.hostname.endsWith(".mp3quran.net"));
  } catch {
    return false;
  }
}

/**
 * Fares Abbad entry from a governed MP3Quran response, or null when the
 * provider does not list him. The product never substitutes a different
 * reciter under his name.
 */
export function findFaresAbbadReciter<T extends ReciterIdentity>(
  items: readonly T[],
): T | null {
  return items.find(
    (item) =>
      item.id === DEFAULT_RECITER_ID && item.moshafId === DEFAULT_RECITER_MOSHAF_ID,
  )
    ?? items.find((item) => item.id === DEFAULT_RECITER_ID)
    ?? null;
}

/**
 * Pick the stream to load: a visitor's saved reciter wins only when that exact
 * id:moshafId is present, otherwise Sheikh Fares Abbad is preferred, and the
 * first provider row is the final fallback.
 */
export function pickReciter<T extends ReciterIdentity>(
  items: readonly T[],
  preferredKey: string | null | undefined,
): T | null {
  if (items.length === 0) return null;
  if (preferredKey) {
    const saved = items.find((item) => reciterKey(item) === preferredKey);
    if (saved) return saved;
  }
  return findFaresAbbadReciter(items) ?? items[0] ?? null;
}

export async function getQuranRecitations(
  surah: number,
  signal?: AbortSignal,
): Promise<QuranRecitationPayload> {
  const data = await fetchProviderJson<QuranRecitationPayload>(
    apiUrl(`/api/content/audio/reciters?sura=${surah}`),
    signal,
  );
  return {
    ...data,
    reciters: data.reciters.filter((item) => isAllowedProviderStream(item.streamUrl)),
  };
}
