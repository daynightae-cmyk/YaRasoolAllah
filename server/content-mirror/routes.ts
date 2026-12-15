/**
 * Content mirror API.
 *
 * Read-only governed endpoints over the mirrored corpora (migration 0009).
 * They report what the mirror actually holds, and when it cannot answer they
 * say why instead of serving an empty list. Nothing here reaches a provider:
 * these queries read this repository's own mirrored data.
 */

import type { Express, Request, Response } from "express";
import { z } from "zod";

import {
  readMirrorBook,
  readMirrorState,
  readMirrorWork,
  searchMirroredHadith,
  searchMirroredLibrary,
  searchMirroredQuran,
} from "./mirror-store.js";

const collectionIdSchema = z.enum(["bukhari", "muslim", "abu-dawud", "tirmidhi", "nasai", "ibn-majah", "malik"]);
const bookNumberSchema = z.coerce.number().int().min(0).max(200);
const limitSchema = z.coerce.number().int().min(1).max(25);
const offsetSchema = z.coerce.number().int().min(0).max(10_000);
const querySchema = z.string().trim().min(2).max(120);
const workIdSchema = z.string().trim().min(1).max(200);

function invalid(res: Response, message: string): void {
  res.status(400).json({ message });
}

function unavailable(res: Response, reason: string): void {
  res.status(503).json({ status: "mirror_unavailable", message: reason });
}

export function registerContentMirrorRoutes(app: Express): void {
  /** What the mirror holds, and its licence and pinned commit. */
  app.get("/api/content/mirror/status", async (_req, res: Response) => {
    const state = await readMirrorState();
    res.json(state);
  });

  /** Server-side Quran search over the stored Tanzil text (migration 0015). */
  app.get("/api/content/mirror/quran/search", async (req: Request, res: Response) => {
    const parsedQuery = querySchema.safeParse(req.query.q);
    if (!parsedQuery.success) {
      return invalid(res, "البحث يحتاج نصًا من حرفين إلى 120 حرفًا.");
    }

    const parsedLimit = limitSchema.safeParse(req.query.limit ?? 10);
    if (!parsedLimit.success) return invalid(res, "الحد الأقصى 25 نتيجة.");

    const result = await searchMirroredQuran(parsedQuery.data, { limit: parsedLimit.data });
    if ("unavailable" in result) return unavailable(res, result.unavailable);
    return res.json(result);
  });

  /** Server-side hadith search over the mirrored corpus. */
  app.get("/api/content/mirror/hadith/search", async (req: Request, res: Response) => {
    const parsedQuery = querySchema.safeParse(req.query.q);
    if (!parsedQuery.success) {
      return invalid(res, "البحث يحتاج نصًا من حرفين إلى 120 حرفًا.");
    }

    let collectionId: string | undefined;
    if (req.query.collection !== undefined) {
      const parsedCollection = collectionIdSchema.safeParse(req.query.collection);
      if (!parsedCollection.success) return invalid(res, "معرف المجموعة غير صالح.");
      collectionId = parsedCollection.data;
    }

    const parsedLimit = limitSchema.safeParse(req.query.limit ?? 10);
    if (!parsedLimit.success) return invalid(res, "الحد الأقصى 25 نتيجة.");

    const result = await searchMirroredHadith(parsedQuery.data, {
      collectionId,
      limit: parsedLimit.data,
    });
    if ("unavailable" in result) return unavailable(res, result.unavailable);
    return res.json(result);
  });

  /** One mirrored book with its records and the artifact it came from. */
  app.get(
    "/api/content/mirror/hadith/:collectionId/books/:bookNumber",
    async (req: Request, res: Response) => {
      const parsedCollection = collectionIdSchema.safeParse(req.params.collectionId);
      const parsedBook = bookNumberSchema.safeParse(req.params.bookNumber);
      if (!parsedCollection.success || !parsedBook.success) {
        return invalid(res, "المجموعة أو رقم الكتاب غير صالح.");
      }

      const parsedLimit = limitSchema.safeParse(req.query.limit ?? 25);
      const parsedOffset = offsetSchema.safeParse(req.query.offset ?? 0);
      if (!parsedLimit.success || !parsedOffset.success) {
        return invalid(res, "حد أو إزاحة غير صالحة.");
      }

      const result = await readMirrorBook(parsedCollection.data, parsedBook.data, {
        limit: parsedLimit.data,
        offset: parsedOffset.data,
      });
      if ("unavailable" in result) return unavailable(res, result.unavailable);
      if ("notFound" in result) return res.status(404).json({ status: "not_found", id: result.notFound });
      return res.json(result);
    },
  );

  /** Title search over the mirrored OpenITI catalog. */
  app.get("/api/content/mirror/library/search", async (req: Request, res: Response) => {
    const parsedQuery = querySchema.safeParse(req.query.q);
    if (!parsedQuery.success) {
      return invalid(res, "البحث يحتاج نصًا من حرفين إلى 120 حرفًا.");
    }

    const parsedLimit = limitSchema.safeParse(req.query.limit ?? 10);
    if (!parsedLimit.success) return invalid(res, "الحد الأقصى 25 نتيجة.");

    const result = await searchMirroredLibrary(parsedQuery.data, { limit: parsedLimit.data });
    if ("unavailable" in result) return unavailable(res, result.unavailable);
    return res.json(result);
  });

  /** One mirrored work plus its recorded editions. */
  app.get("/api/content/mirror/library/work/:workId", async (req: Request, res: Response) => {
    const parsedId = workIdSchema.safeParse(req.params.workId);
    if (!parsedId.success) return invalid(res, "معرف العمل غير صالح.");

    const result = await readMirrorWork(parsedId.data);
    if ("unavailable" in result) return unavailable(res, result.unavailable);
    if ("notFound" in result) return res.status(404).json({ status: "not_found", id: result.notFound });
    return res.json(result);
  });
}
