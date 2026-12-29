/**
 * Mihrab hifz — child profiles, memorization items/reviews and game
 * sessions, server-backed (0019 tables, platform-native since the schema
 * was authored against public.users from the start).
 *
 * Persistence mirrors family-circle/kids-core: `PgMihrabHifzStore`
 * fail-closed in PostgreSQL mode, `JsonMihrabHifzStore` for dev/CI
 * (`data/mihrab-hifz.json`, override MIHRAB_HIFZ_FILE; null = memory-only
 * for tests).
 *
 * Reviews are the integrity point: POSTing a review appends it
 * (idempotent by client_id) and applies the server-side SRS transition
 * (`server/mihrab-srs.ts`) — ease/interval/due/stage are computed by the
 * server from the recorded quality, never taken from the client. The
 * client hifz page's local ledger remains its display model; this backend
 * is the durable child-scoped record the ledger bridges into (marks →
 * items, sessions → reviews) and future teacher/SRS surfaces read from.
 *
 * Scope note: 0019 also carries governed-content tables (registry,
 * recitations, adhkar, service content, ruqyah evidence) and an earlier
 * family-circle design superseded by the shipped 0020 system. Content
 * governance routes are a separate slice; nothing here duplicates 0020.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Express, NextFunction, Request, Response } from "express";
import { z } from "zod";
import { getPersistenceMode } from "./env.js";
import { nextHifzSchedule } from "./mihrab-srs.js";

/* ------------------------------------------------------------------ */
/* Row types                                                           */
/* ------------------------------------------------------------------ */

export interface MhChildRow {
  id: number;
  ownerUserId: number;
  nickname: string;
  ageBand: string;
  createdAt: string;
}

export interface MhHifzItemRow {
  id: number;
  childId: number;
  surah: number;
  ayahFrom: number;
  ayahTo: number;
  stage: string;
  ease: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  strength: number;
  lastReviewedAt: string | null;
  dueAt: string;
  teacherVerifiedAt: string | null;
  createdAt: string;
}

export interface MhHifzReviewRow {
  id: number;
  clientId: string;
  itemId: number;
  childId: number;
  mode: string;
  quality: number;
  createdAt: string;
}

export interface ReviewAppendResult {
  review: MhHifzReviewRow | null;
  item: MhHifzItemRow | null;
  created: boolean;
  status: "ok" | "child_not_found" | "item_not_found" | "client_id_conflict";
}

export interface MhGameSessionRow {
  id: number;
  childId: number;
  game: string;
  surah: number;
  state: Record<string, unknown>;
  startedAt: string;
  completedAt: string | null;
}

export interface GameSessionAppendResult {
  session: MhGameSessionRow | null;
  childFound: boolean;
}

export interface MihrabHifzStore {
  createChild(
    parentId: number,
    input: { nickname: string; ageBand: string },
  ): Promise<{ child: MhChildRow | null; conflict: boolean }>;
  listChildren(parentId: number): Promise<MhChildRow[]>;
  getChild(parentId: number, id: number): Promise<MhChildRow | null>;
  updateChild(
    parentId: number,
    id: number,
    patch: { nickname?: string; ageBand?: string },
  ): Promise<{ child: MhChildRow | null; conflict: boolean }>;
  deleteChild(parentId: number, id: number): Promise<boolean>;
  upsertItem(
    parentId: number,
    childId: number,
    input: { surah: number; ayahFrom: number; ayahTo: number },
  ): Promise<{ item: MhHifzItemRow | null; created: boolean }>;
  listItems(
    parentId: number,
    childId: number,
    opts: { dueOnly: boolean; limit: number },
  ): Promise<MhHifzItemRow[] | null>;
  getItem(parentId: number, childId: number, itemId: number): Promise<MhHifzItemRow | null>;
  patchItemStage(
    parentId: number,
    childId: number,
    itemId: number,
    stage: string,
  ): Promise<MhHifzItemRow | null>;
  appendReview(
    parentId: number,
    childId: number,
    itemId: number,
    input: { clientId: string; mode: string; quality: number },
  ): Promise<ReviewAppendResult>;
  listReviews(
    parentId: number,
    childId: number,
    opts: { itemId?: number; limit: number },
  ): Promise<MhHifzReviewRow[] | null>;
  createGameSession(
    parentId: number,
    childId: number,
    input: { game: string; surah: number; state: Record<string, unknown> },
  ): Promise<GameSessionAppendResult>;
  getGameSession(parentId: number, childId: number, sessionId: number): Promise<MhGameSessionRow | null>;
  updateGameSession(
    parentId: number,
    childId: number,
    sessionId: number,
    patch: { state?: Record<string, unknown>; completed?: boolean },
  ): Promise<MhGameSessionRow | null>;
  listGameSessions(
    parentId: number,
    childId: number,
    opts: { game?: string; limit: number },
  ): Promise<MhGameSessionRow[] | null>;
}

/* ------------------------------------------------------------------ */
/* JSON file store (dev/CI)                                            */
/* ------------------------------------------------------------------ */

interface JsonState {
  children: MhChildRow[];
  items: MhHifzItemRow[];
  reviews: MhHifzReviewRow[];
  gameSessions: MhGameSessionRow[];
  counters: { child: number; item: number; review: number; session: number };
}

function emptyJsonState(): JsonState {
  return {
    children: [],
    items: [],
    reviews: [],
    gameSessions: [],
    counters: { child: 0, item: 0, review: 0, session: 0 },
  };
}

export class JsonMihrabHifzStore implements MihrabHifzStore {
  private state: JsonState | null = null;

  constructor(private readonly filePath: string | null = join(process.cwd(), "data", "mihrab-hifz.json")) {}

  private load(): JsonState {
    if (this.state) return this.state;
    if (!this.filePath) {
      this.state = emptyJsonState();
      return this.state;
    }
    try {
      const parsed = JSON.parse(readFileSync(this.filePath, "utf8")) as Partial<JsonState>;
      this.state = {
        ...emptyJsonState(),
        ...parsed,
        counters: { ...emptyJsonState().counters, ...(parsed.counters ?? {}) },
      };
    } catch {
      this.state = emptyJsonState();
    }
    return this.state;
  }

  private save(): void {
    if (!this.filePath || !this.state) return;
    mkdirSync(dirname(this.filePath), { recursive: true });
    writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), "utf8");
  }

  reset(): void {
    this.state = emptyJsonState();
    this.save();
  }

  private ownChild(parentId: number, childId: number): MhChildRow | null {
    return this.load().children.find((c) => c.id === childId && c.ownerUserId === parentId) ?? null;
  }

  async createChild(
    parentId: number,
    input: { nickname: string; ageBand: string },
  ): Promise<{ child: MhChildRow | null; conflict: boolean }> {
    const state = this.load();
    if (state.children.some((c) => c.ownerUserId === parentId && c.nickname === input.nickname)) {
      return { child: null, conflict: true };
    }
    state.counters.child += 1;
    const child: MhChildRow = {
      id: state.counters.child,
      ownerUserId: parentId,
      nickname: input.nickname,
      ageBand: input.ageBand,
      createdAt: new Date().toISOString(),
    };
    state.children.push(child);
    this.save();
    return { child, conflict: false };
  }

  async listChildren(parentId: number): Promise<MhChildRow[]> {
    return this.load()
      .children.filter((c) => c.ownerUserId === parentId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id);
  }

  async getChild(parentId: number, id: number): Promise<MhChildRow | null> {
    return this.load().children.find((c) => c.id === id && c.ownerUserId === parentId) ?? null;
  }

  async updateChild(
    parentId: number,
    id: number,
    patch: { nickname?: string; ageBand?: string },
  ): Promise<{ child: MhChildRow | null; conflict: boolean }> {
    const state = this.load();
    const child = state.children.find((c) => c.id === id && c.ownerUserId === parentId);
    if (!child) return { child: null, conflict: false };
    if (
      patch.nickname !== undefined &&
      patch.nickname !== child.nickname &&
      state.children.some(
        (c) => c.ownerUserId === parentId && c.id !== id && c.nickname === patch.nickname,
      )
    ) {
      return { child: null, conflict: true };
    }
    if (patch.nickname !== undefined) child.nickname = patch.nickname;
    if (patch.ageBand !== undefined) child.ageBand = patch.ageBand;
    this.save();
    return { child, conflict: false };
  }

  async deleteChild(parentId: number, id: number): Promise<boolean> {
    const state = this.load();
    const before = state.children.length;
    state.children = state.children.filter((c) => !(c.id === id && c.ownerUserId === parentId));
    if (state.children.length === before) return false;
    state.items = state.items.filter((i) => i.childId !== id);
    state.reviews = state.reviews.filter((r) => r.childId !== id);
    state.gameSessions = state.gameSessions.filter((s) => s.childId !== id);
    this.save();
    return true;
  }

  async upsertItem(
    parentId: number,
    childId: number,
    input: { surah: number; ayahFrom: number; ayahTo: number },
  ): Promise<{ item: MhHifzItemRow | null; created: boolean }> {
    const state = this.load();
    if (!this.ownChild(parentId, childId)) return { item: null, created: false };
    const existing = state.items.find(
      (i) =>
        i.childId === childId &&
        i.surah === input.surah &&
        i.ayahFrom === input.ayahFrom &&
        i.ayahTo === input.ayahTo,
    );
    if (existing) return { item: existing, created: false };
    state.counters.item += 1;
    const now = new Date();
    const item: MhHifzItemRow = {
      id: state.counters.item,
      childId,
      surah: input.surah,
      ayahFrom: input.ayahFrom,
      ayahTo: input.ayahTo,
      stage: "learning",
      ease: 2.3,
      intervalDays: 0,
      repetitions: 0,
      lapses: 0,
      strength: 0,
      lastReviewedAt: null,
      dueAt: now.toISOString(),
      teacherVerifiedAt: null,
      createdAt: now.toISOString(),
    };
    state.items.push(item);
    this.save();
    return { item, created: true };
  }

  async listItems(
    parentId: number,
    childId: number,
    opts: { dueOnly: boolean; limit: number },
  ): Promise<MhHifzItemRow[] | null> {
    if (!this.ownChild(parentId, childId)) return null;
    const nowIso = new Date().toISOString();
    return this.load()
      .items.filter((i) => i.childId === childId && (!opts.dueOnly || i.dueAt <= nowIso))
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.id - b.id)
      .slice(0, opts.limit);
  }

  async getItem(parentId: number, childId: number, itemId: number): Promise<MhHifzItemRow | null> {
    if (!this.ownChild(parentId, childId)) return null;
    return this.load().items.find((i) => i.id === itemId && i.childId === childId) ?? null;
  }

  async patchItemStage(
    parentId: number,
    childId: number,
    itemId: number,
    stage: string,
  ): Promise<MhHifzItemRow | null> {
    const state = this.load();
    if (!this.ownChild(parentId, childId)) return null;
    const item = state.items.find((i) => i.id === itemId && i.childId === childId);
    if (!item) return null;
    item.stage = stage;
    this.save();
    return item;
  }

  async appendReview(
    parentId: number,
    childId: number,
    itemId: number,
    input: { clientId: string; mode: string; quality: number },
  ): Promise<ReviewAppendResult> {
    const state = this.load();
    if (!this.ownChild(parentId, childId)) {
      return { review: null, item: null, created: false, status: "child_not_found" };
    }
    const item = state.items.find((i) => i.id === itemId && i.childId === childId);
    if (!item) return { review: null, item: null, created: false, status: "item_not_found" };
    const existing = state.reviews.find((r) => r.clientId === input.clientId);
    if (existing) {
      if (existing.childId !== childId) {
        return { review: null, item: null, created: false, status: "client_id_conflict" };
      }
      return { review: existing, item, created: false, status: "ok" };
    }
    state.counters.review += 1;
    const now = new Date();
    const review: MhHifzReviewRow = {
      id: state.counters.review,
      clientId: input.clientId,
      itemId,
      childId,
      mode: input.mode,
      quality: input.quality,
      createdAt: now.toISOString(),
    };
    state.reviews.push(review);
    const next = nextHifzSchedule(
      {
        stage: item.stage,
        ease: item.ease,
        intervalDays: item.intervalDays,
        repetitions: item.repetitions,
        lapses: item.lapses,
        strength: item.strength,
      },
      input.quality,
      now,
    );
    item.stage = next.stage;
    item.ease = next.ease;
    item.intervalDays = next.intervalDays;
    item.repetitions = next.repetitions;
    item.lapses = next.lapses;
    item.strength = next.strength;
    item.lastReviewedAt = next.lastReviewedAt.toISOString();
    item.dueAt = next.dueAt.toISOString();
    this.save();
    return { review, item, created: true, status: "ok" };
  }

  async listReviews(
    parentId: number,
    childId: number,
    opts: { itemId?: number; limit: number },
  ): Promise<MhHifzReviewRow[] | null> {
    if (!this.ownChild(parentId, childId)) return null;
    return this.load()
      .reviews.filter((r) => r.childId === childId && (opts.itemId === undefined || r.itemId === opts.itemId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
      .slice(0, opts.limit);
  }

  async createGameSession(
    parentId: number,
    childId: number,
    input: { game: string; surah: number; state: Record<string, unknown> },
  ): Promise<GameSessionAppendResult> {
    const state = this.load();
    if (!this.ownChild(parentId, childId)) return { session: null, childFound: false };
    state.counters.session += 1;
    const session: MhGameSessionRow = {
      id: state.counters.session,
      childId,
      game: input.game,
      surah: input.surah,
      state: input.state,
      startedAt: new Date().toISOString(),
      completedAt: null,
    };
    state.gameSessions.push(session);
    this.save();
    return { session, childFound: true };
  }

  async getGameSession(
    parentId: number,
    childId: number,
    sessionId: number,
  ): Promise<MhGameSessionRow | null> {
    if (!this.ownChild(parentId, childId)) return null;
    return this.load().gameSessions.find((s) => s.id === sessionId && s.childId === childId) ?? null;
  }

  async updateGameSession(
    parentId: number,
    childId: number,
    sessionId: number,
    patch: { state?: Record<string, unknown>; completed?: boolean },
  ): Promise<MhGameSessionRow | null> {
    const state = this.load();
    if (!this.ownChild(parentId, childId)) return null;
    const session = state.gameSessions.find((s) => s.id === sessionId && s.childId === childId);
    if (!session) return null;
    if (patch.state !== undefined) session.state = patch.state;
    if (patch.completed === true && session.completedAt === null) {
      session.completedAt = new Date().toISOString();
    }
    this.save();
    return session;
  }

  async listGameSessions(
    parentId: number,
    childId: number,
    opts: { game?: string; limit: number },
  ): Promise<MhGameSessionRow[] | null> {
    if (!this.ownChild(parentId, childId)) return null;
    return this.load()
      .gameSessions.filter((s) => s.childId === childId && (!opts.game || s.game === opts.game))
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id - a.id)
      .slice(0, opts.limit);
  }
}

/* ------------------------------------------------------------------ */
/* Store selection (mirrors family-circle / kids-core)                 */
/* ------------------------------------------------------------------ */

let jsonStore: JsonMihrabHifzStore | null = null;

function jsonSingleton(): JsonMihrabHifzStore {
  if (!jsonStore) jsonStore = new JsonMihrabHifzStore();
  return jsonStore;
}

let injectedStore: MihrabHifzStore | null = null;
let pgStorePromise: Promise<MihrabHifzStore> | null = null;

async function resolveStore(): Promise<MihrabHifzStore> {
  if (injectedStore) return injectedStore;
  if (getPersistenceMode() === "postgres") {
    if (!pgStorePromise) {
      pgStorePromise = import("./pg-mihrab-hifz.js").then((module) => new module.PgMihrabHifzStore());
    }
    return pgStorePromise;
  }
  return jsonSingleton();
}

/** Test hook: point the routes at a custom store (or null to restore). */
export function setMihrabHifzStore(store: MihrabHifzStore | null): void {
  injectedStore = store;
}

export function resetMihrabHifzStoreForTests(): void {
  injectedStore = null;
  pgStorePromise = null;
  jsonSingleton().reset();
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

type AuthedRequest = Request & { user: { userId: number; username: string } };

const AGE_BAND_SCHEMA = z.enum(["4-6", "7-9", "10-12"]);
const STAGE_SCHEMA = z.enum(["learning", "sabqi", "manzil", "mastered"]);
const REVIEW_MODE_SCHEMA = z.enum(["listen", "fill", "order", "recite_self", "game"]);
const GAME_SCHEMA = z.enum(["lanterns", "fortress", "river", "stars"]);

const childCreateSchema = z.object({
  nickname: z.string().trim().min(1).max(60),
  ageBand: AGE_BAND_SCHEMA,
});
const childPatchSchema = z.object({
  nickname: z.string().trim().min(1).max(60).optional(),
  ageBand: AGE_BAND_SCHEMA.optional(),
});
const itemUpsertSchema = z.object({
  surah: z.number().int().min(1).max(114),
  ayahFrom: z.number().int().min(1).max(286),
  ayahTo: z.number().int().min(1).max(286),
}).refine((value) => value.ayahTo >= value.ayahFrom, { message: "ayahTo must be >= ayahFrom" });
const itemPatchSchema = z.object({ stage: STAGE_SCHEMA });
const reviewCreateSchema = z.object({
  clientId: z.string().trim().min(1).max(120),
  mode: REVIEW_MODE_SCHEMA,
  quality: z.number().int().min(0).max(5),
});
const gameSessionCreateSchema = z.object({
  game: GAME_SCHEMA,
  surah: z.number().int().min(1).max(114),
  state: z.unknown().optional(),
});
const gameSessionPatchSchema = z.object({
  state: z.unknown().optional(),
  completed: z.boolean().optional(),
});

function plainState(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function parseId(raw: string | undefined): number | null {
  if (!raw) return null;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

function parseLimit(raw: unknown, fallback: number, max: number): number {
  const value = Number(raw ?? fallback);
  return Number.isFinite(value) ? Math.min(max, Math.max(1, Math.floor(value))) : fallback;
}

const wrap = (handler: (req: AuthedRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    handler(req as AuthedRequest, res).catch(next);
  };

function fail(res: Response, status: number, message: string): void {
  res.status(status).json({ message });
}

export function registerMihrabHifzRoutes(
  app: Express,
  authenticateToken: (req: Request, res: Response, next: NextFunction) => void,
): void {
  const authed = (handler: (req: AuthedRequest, res: Response) => Promise<unknown>) => [
    authenticateToken,
    wrap(handler),
  ];

  app.post("/api/mihrab/children", ...authed(async (req, res) => {
    const parsed = childCreateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid child profile");
    const store = await resolveStore();
    const result = await store.createChild(req.user.userId, parsed.data);
    if (result.conflict || !result.child) return fail(res, 409, "A child with this nickname already exists");
    return res.status(201).json({ child: result.child });
  }));

  app.get("/api/mihrab/children", ...authed(async (req, res) => {
    const store = await resolveStore();
    return res.json({ children: await store.listChildren(req.user.userId) });
  }));

  app.get("/api/mihrab/children/:id", ...authed(async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) return fail(res, 404, "Child profile not found");
    const store = await resolveStore();
    const child = await store.getChild(req.user.userId, id);
    if (!child) return fail(res, 404, "Child profile not found");
    return res.json({ child });
  }));

  app.patch("/api/mihrab/children/:id", ...authed(async (req, res) => {
    const id = parseId(req.params.id);
    const parsed = childPatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid child profile patch");
    if (id === null) return fail(res, 404, "Child profile not found");
    const store = await resolveStore();
    const result = await store.updateChild(req.user.userId, id, parsed.data);
    if (result.conflict) return fail(res, 409, "A child with this nickname already exists");
    if (!result.child) return fail(res, 404, "Child profile not found");
    return res.json({ child: result.child });
  }));

  app.delete("/api/mihrab/children/:id", ...authed(async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) return fail(res, 404, "Child profile not found");
    const store = await resolveStore();
    if (!(await store.deleteChild(req.user.userId, id))) return fail(res, 404, "Child profile not found");
    return res.status(204).send();
  }));

  app.post("/api/mihrab/children/:id/hifz/items", ...authed(async (req, res) => {
    const childId = parseId(req.params.id);
    const parsed = itemUpsertSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid hifz item");
    if (childId === null) return fail(res, 404, "Child profile not found");
    const store = await resolveStore();
    const result = await store.upsertItem(req.user.userId, childId, parsed.data);
    if (!result.item) return fail(res, 404, "Child profile not found");
    return res.status(result.created ? 201 : 200).json({ item: result.item, created: result.created });
  }));

  app.get("/api/mihrab/children/:id/hifz/items", ...authed(async (req, res) => {
    const childId = parseId(req.params.id);
    if (childId === null) return fail(res, 404, "Child profile not found");
    const store = await resolveStore();
    const items = await store.listItems(req.user.userId, childId, {
      dueOnly: req.query.due === "1",
      limit: parseLimit(req.query.limit, 200, 1000),
    });
    if (items === null) return fail(res, 404, "Child profile not found");
    return res.json({ items });
  }));

  app.get("/api/mihrab/children/:id/hifz/items/:itemId", ...authed(async (req, res) => {
    const childId = parseId(req.params.id);
    const itemId = parseId(req.params.itemId);
    if (childId === null || itemId === null) return fail(res, 404, "Hifz item not found");
    const store = await resolveStore();
    const item = await store.getItem(req.user.userId, childId, itemId);
    if (!item) return fail(res, 404, "Hifz item not found");
    return res.json({ item });
  }));

  app.patch("/api/mihrab/children/:id/hifz/items/:itemId", ...authed(async (req, res) => {
    const childId = parseId(req.params.id);
    const itemId = parseId(req.params.itemId);
    const parsed = itemPatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid hifz item patch");
    if (childId === null || itemId === null) return fail(res, 404, "Hifz item not found");
    const store = await resolveStore();
    const item = await store.patchItemStage(req.user.userId, childId, itemId, parsed.data.stage);
    if (!item) return fail(res, 404, "Hifz item not found");
    return res.json({ item });
  }));

  app.post("/api/mihrab/children/:id/hifz/items/:itemId/reviews", ...authed(async (req, res) => {
    const childId = parseId(req.params.id);
    const itemId = parseId(req.params.itemId);
    const parsed = reviewCreateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid hifz review");
    if (childId === null || itemId === null) return fail(res, 404, "Hifz item not found");
    const store = await resolveStore();
    const result = await store.appendReview(req.user.userId, childId, itemId, parsed.data);
    if (result.status === "child_not_found") return fail(res, 404, "Child profile not found");
    if (result.status === "item_not_found") return fail(res, 404, "Hifz item not found");
    if (result.status === "client_id_conflict") return fail(res, 409, "Review client id already used by another child");
    return res.status(result.created ? 201 : 200).json({
      review: result.review,
      item: result.item,
      created: result.created,
    });
  }));

  app.get("/api/mihrab/children/:id/hifz/reviews", ...authed(async (req, res) => {
    const childId = parseId(req.params.id);
    if (childId === null) return fail(res, 404, "Child profile not found");
    const store = await resolveStore();
    const itemIdRaw = req.query.itemId === undefined ? undefined : Number(req.query.itemId);
    const reviews = await store.listReviews(req.user.userId, childId, {
      itemId: itemIdRaw !== undefined && Number.isInteger(itemIdRaw) ? itemIdRaw : undefined,
      limit: parseLimit(req.query.limit, 200, 1000),
    });
    if (reviews === null) return fail(res, 404, "Child profile not found");
    return res.json({ reviews });
  }));

  app.post("/api/mihrab/children/:id/game-sessions", ...authed(async (req, res) => {
    const childId = parseId(req.params.id);
    const parsed = gameSessionCreateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid game session");
    if (childId === null) return fail(res, 404, "Child profile not found");
    const store = await resolveStore();
    const result = await store.createGameSession(req.user.userId, childId, {
      game: parsed.data.game,
      surah: parsed.data.surah,
      state: plainState(parsed.data.state),
    });
    if (!result.session) return fail(res, 404, "Child profile not found");
    return res.status(201).json({ session: result.session });
  }));

  app.get("/api/mihrab/children/:id/game-sessions", ...authed(async (req, res) => {
    const childId = parseId(req.params.id);
    if (childId === null) return fail(res, 404, "Child profile not found");
    const store = await resolveStore();
    const sessions = await store.listGameSessions(req.user.userId, childId, {
      game: typeof req.query.game === "string" ? req.query.game : undefined,
      limit: parseLimit(req.query.limit, 100, 500),
    });
    if (sessions === null) return fail(res, 404, "Child profile not found");
    return res.json({ sessions });
  }));

  app.get("/api/mihrab/children/:id/game-sessions/:sessionId", ...authed(async (req, res) => {
    const childId = parseId(req.params.id);
    const sessionId = parseId(req.params.sessionId);
    if (childId === null || sessionId === null) return fail(res, 404, "Game session not found");
    const store = await resolveStore();
    const session = await store.getGameSession(req.user.userId, childId, sessionId);
    if (!session) return fail(res, 404, "Game session not found");
    return res.json({ session });
  }));

  app.patch("/api/mihrab/children/:id/game-sessions/:sessionId", ...authed(async (req, res) => {
    const childId = parseId(req.params.id);
    const sessionId = parseId(req.params.sessionId);
    const parsed = gameSessionPatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid game session patch");
    if (childId === null || sessionId === null) return fail(res, 404, "Game session not found");
    const store = await resolveStore();
    const session = await store.updateGameSession(req.user.userId, childId, sessionId, {
      state: parsed.data.state !== undefined ? plainState(parsed.data.state) : undefined,
      completed: parsed.data.completed,
    });
    if (!session) return fail(res, 404, "Game session not found");
    return res.json({ session });
  }));
}
