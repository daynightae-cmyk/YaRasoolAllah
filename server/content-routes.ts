/**
 * Content API — the read/write endpoints for the Islamic content store.
 *
 * Registered in two places:
 * - the main API app (server/routes.ts) for the self-hosted server, and
 * - the public content app (server/create-public-content-app.ts) that the
 *   Vercel serverless functions use, so the same URLs work in production.
 *
 * The POST review endpoint stays behind the auth middleware, which only the
 * authenticated app provides.
 */

import type { Express, Request, Response } from "express";
import { storage } from "./storage.js";
import { insertContentReviewSchema } from "../shared/schema.js";
import { findSimilarVerses, diffVerses, type QuranCorpus } from "../shared/quran-mutashabihat.js";

export function registerContentRoutes(app: Express, options?: { requireAuth?: (req: Request, res: Response, next: () => void) => void }): void {
  const authenticateToken =
    options?.requireAuth ??
    ((_req: Request, _res: Response, _next: () => void) => {
      // Fail-closed: a route registry without explicit auth must never
      // accidentally allow unauthenticated content writes.
      _res.status(401).json({ message: "authentication required", requestId: _req.requestId });
    });

  /* ---- Quran ---- */
  const listSurahs = async (req: Request, res: Response) => {
    try {
      const surahs = await storage.getAllSurahs();
      res.json(surahs);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to load surahs";
      res.status(500).json({ message, requestId: req.requestId });
    }
  };

  const listAyahs = async (req: Request, res: Response) => {
    try {
      const surahNumber = parseInt(req.params.number, 10);
      if (!surahNumber) {
        res.status(400).json({ message: "Invalid surah number", requestId: req.requestId });
        return;
      }
      const ayahs = await storage.getAyahsBySurah(surahNumber);
      res.json(ayahs);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to load ayahs";
      res.status(500).json({ message, requestId: req.requestId });
    }
  };

  // `/quran/surahs` is the namespaced, client-facing Quran route. The older
  // flat URLs stay mounted because published deep links, the production probe
  // and third-party readers already depend on them.
  app.get("/api/content/surahs", listSurahs);
  app.get("/api/content/quran/surahs", listSurahs);
  app.get("/api/content/surahs/:number/ayahs", listAyahs);
  app.get("/api/content/quran/surahs/:number/ayahs", listAyahs);

  /* ---- Hadith ---- */
  app.get("/api/content/hadith/collections", async (req, res) => {
    try {
      const collections = await storage.getAllHadithCollections();
      res.json(collections);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to load hadith collections";
      res.status(500).json({ message, requestId: req.requestId });
    }
  });

  app.get("/api/content/hadith/:collectionId/records", async (req, res) => {
    try {
      const records = await storage.getHadithRecordsByCollection(req.params.collectionId);
      res.json(records);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to load hadith records";
      res.status(500).json({ message, requestId: req.requestId });
    }
  });

  app.get("/api/content/hadith/search", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q || q.length < 2) {
        res.json([]);
        return;
      }
      const results = await storage.searchHadith(q);
      res.json(results);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Hadith search failed";
      res.status(500).json({ message, requestId: req.requestId });
    }
  });

  /* ---- Knowledge ---- */
  app.get("/api/content/knowledge", async (req, res) => {
    try {
      const entries = await storage.getAllKnowledgeEntries();
      res.json(entries);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to load knowledge entries";
      res.status(500).json({ message, requestId: req.requestId });
    }
  });

  app.get("/api/content/knowledge/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      const entry = await storage.getKnowledgeEntryById(id);
      if (!entry) {
        res.status(404).json({ message: "Knowledge entry not found", requestId: req.requestId });
        return;
      }
      res.json(entry);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to load knowledge entry";
      res.status(500).json({ message, requestId: req.requestId });
    }
  });

  app.get("/api/content/knowledge/category/:category", async (req, res) => {
    try {
      const entries = await storage.getKnowledgeEntriesByCategory(req.params.category);
      res.json(entries);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to load knowledge by category";
      res.status(500).json({ message, requestId: req.requestId });
    }
  });

  /* ---- Quran mutashabihāt (B04) — computed from the seeded corpus ----
     Similarity is trigram Jaccard over the verbatim Tanzil text already in
     the quran_ayahs table; nothing is generated and no religious ruling is
     attached to a pair. The method (n-gram size + threshold) is disclosed in
     every response so the UI can state how a pair was matched. */
  app.get("/api/content/quran/similar", async (req, res) => {
    try {
      const surah = Number.parseInt(req.query.surah as string, 10);
      const ayah = Number.parseInt(req.query.ayah as string, 10);
      if (!Number.isInteger(surah) || !Number.isInteger(ayah) || surah < 1 || ayah < 1) {
        res.status(400).json({ message: "surah and ayah are required positive integers", requestId: req.requestId });
        return;
      }
      const ayahs = await storage.getAllQuranAyahs();
      const corpus: QuranCorpus = {};
      for (const row of ayahs) {
        corpus[`${row.surahNumber}:${row.ayahNumber}`] = row.textAr;
      }
      const result = findSimilarVerses(surah, ayah, corpus);
      res.json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to compute similar verses";
      res.status(500).json({ message, requestId: req.requestId });
    }
  });

  /* ---- Mihrab audio library (B11) — approved sources only ---- */
  // Public read per docs/specs/audio-library.md §4: only sources with
  // `terms_allow` / `written_permission` ever appear. Revocation (permission
  // flip or stream_allowed=false at the source) hides content on the next
  // read — there is no "تحت المراجعة" placeholder state anywhere.
  app.get("/api/content/audio/library", async (req, res) => {
    try {
      const library = await storage.getApprovedAudioLibrary();
      res.json(library);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to load audio library";
      res.status(500).json({ message, requestId: req.requestId });
    }
  });

  /* ---- Reviews ---- */
  app.get("/api/content/reviews", async (req, res) => {
    try {
      const type = req.query.type as string;
      const id = req.query.id as string;
      if (!type || !id) {
        res.status(400).json({ message: "type and id required", requestId: req.requestId });
        return;
      }
      const reviews = await storage.getContentReviews(type, id);
      res.json(reviews);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to load reviews";
      res.status(500).json({ message, requestId: req.requestId });
    }
  });

  app.post("/api/content/reviews", authenticateToken, async (req: Request, res: Response) => {
    try {
      const authedReq = req as Request & { user?: { userId: number; username: string } };
      const reviewerId = authedReq.user?.userId ?? null;
      const reviewData = insertContentReviewSchema.parse({
        ...req.body,
        reviewerId,
      });
      const review = await storage.createContentReview(reviewData);
      res.status(201).json(review);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to create review";
      res.status(400).json({ message, requestId: req.requestId });
    }
  });
}
