/**
 * Governed content status.
 *
 * One read-only endpoint that answers the question the HTML shell cannot:
 * is the live content store actually seeded and which corpora are complete?
 * It aggregates only values the server can prove from storage and the
 * provider policy registry - no uptime, no fabricated progress, no implied
 * availability for a corpus that is still blocked.
 */
import type { Express } from "express";
import { getHadithCorpusStatus } from "./hadith.js";
import { resolvePersistenceMode } from "./env.js";
import { storage } from "./storage.js";

const TANZIL_SURAH_COUNT = 114;
const TANZIL_AYAH_COUNT = 6236;

export interface PublicContentStatus {
  scope: "governed_public_content";
  /** Honest storage mode: "postgres" when a database URL is configured, else
   * "memory" (bundled governed content). Never hidden. */
  persistence: "postgres" | "memory";
  quran: {
    source: "tanzil";
    surahCount: number;
    ayahCount: number;
    complete: boolean;
  };
  hadith: Awaited<ReturnType<typeof getHadithCorpusStatus>>;
  audio: {
    provider: "MP3Quran.net";
    availability: "provider_streaming_cleared";
    rightsUrl: string;
  };
  generatedAt: string;
}

export async function buildPublicContentStatus(): Promise<PublicContentStatus> {
  const [surahs, ayahCount] = await Promise.all([
    storage.getAllSurahs(),
    storage.countQuranAyahs(),
  ]);

  return {
    scope: "governed_public_content",
    persistence: resolvePersistenceMode(),
    quran: {
      source: "tanzil",
      surahCount: surahs.length,
      ayahCount,
      complete: surahs.length === TANZIL_SURAH_COUNT && ayahCount === TANZIL_AYAH_COUNT,
    },
    hadith: await getHadithCorpusStatus(),
    audio: {
      provider: "MP3Quran.net",
      availability: "provider_streaming_cleared",
      rightsUrl: "https://www.mp3quran.net/ar/privacy",
    },
    generatedAt: new Date().toISOString(),
  };
}

export function registerContentStatusRoutes(app: Express): void {
  app.get("/api/content/status", async (req, res) => {
    try {
      res.json(await buildPublicContentStatus());
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to load content status";
      res.status(500).json({ message, requestId: req.requestId });
    }
  });
}
