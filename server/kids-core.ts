/**
 * Kids core — server-backed child profiles, progress, points and badges.
 *
 * This is the signed-in half of the design the client core store
 * (`client/src/core/local-store.ts`) was built for: the same logical API,
 * backed by the database when a parent is signed in, localStorage for
 * visitors. Tables: the platform-native 0022 repair of 0018
 * (child_profiles parented to public.users, append-only progress_events
 * and points_ledger, child_badges/favorites/recently_played transcripts,
 * daily missions reference rows).
 *
 * Persistence mirrors family-circle: `PgKidsCoreStore` in PostgreSQL mode
 * (fail-closed — a DB error surfaces as 5xx), `JsonKidsCoreStore` for
 * dev/CI (a JSON file under `data/`, override with KIDS_CORE_FILE;
 * `null` path = memory-only, used by tests).
 *
 * Trust model (per badges-engine.ts): the server is the authority for
 * points and badge grants. Recording a progress event appends the ledger
 * row and evaluates badge criteria server-side against the stored events;
 * a client can never award itself points or a badge the server did not
 * verify. Appends are idempotent (unique child/activity/kind and unique
 * ledger source), so retries converge instead of double-crediting.
 *
 * Every route requires a session and is scoped to profiles owned by the
 * authenticated parent; another parent's child id answers 404.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import type { Express, NextFunction, Request, Response } from "express";
import { z } from "zod";
import { getPersistenceMode } from "./env.js";
import {
  evaluateBadgeCriteria,
  findBadgeDefinition,
  KIDS_BADGE_CATALOG,
  type BadgeDefinition,
} from "../shared/kids-badges.js";

/* ------------------------------------------------------------------ */
/* Row types (camelCase DTOs shared by both stores)                    */
/* ------------------------------------------------------------------ */

export interface ChildProfileRow {
  id: string;
  parentId: number;
  nickname: string;
  ageBand: string;
  avatarKey: string | null;
  createdAt: string;
}

export interface ProgressEventRow {
  id: number;
  /** Client core id: `${world}:${activityKey}:${kind}`. */
  clientId: string;
  childId: string;
  world: string;
  activityKey: string;
  kind: string;
  score: number;
  meta: Record<string, unknown>;
  createdAt: string;
}

export interface PointsEntryRow {
  id: number;
  /** Client ledger id: `${sourceClientId}:ledger`, or `points:${id}`. */
  clientId: string;
  childId: string;
  delta: number;
  reason: string;
  sourceEventId: number | null;
  sourceClientId: string | null;
  createdAt: string;
}

export interface ProgressAppendResult {
  event: ProgressEventRow | null;
  created: boolean;
  childFound: boolean;
}

export interface PointsAppendResult {
  entry: PointsEntryRow | null;
  created: boolean;
  status: "ok" | "child_not_found" | "source_not_found";
}

export interface ChildBadgeRow {
  childId: string;
  badgeKey: string;
  earnedAt: string;
}

export interface FavoriteRow {
  childId: string;
  contentType: string;
  contentId: string;
  createdAt: string;
}

export interface RecentPlayedRow {
  childId: string;
  world: string;
  activityKey: string;
  lastPlayed: string;
}

export interface DailyMissionRow {
  id: string;
  day: string;
  world: string;
  activityKey: string;
  titleAr: string;
  rewardPoints: number;
}

export interface KidsCoreStore {
  createProfile(
    parentId: number,
    input: { nickname: string; ageBand: string; avatarKey: string | null },
  ): Promise<ChildProfileRow>;
  listProfiles(parentId: number): Promise<ChildProfileRow[]>;
  getProfile(parentId: number, id: string): Promise<ChildProfileRow | null>;
  updateProfile(
    parentId: number,
    id: string,
    patch: { nickname?: string; ageBand?: string; avatarKey?: string | null },
  ): Promise<ChildProfileRow | null>;
  deleteProfile(parentId: number, id: string): Promise<boolean>;
  appendProgress(
    parentId: number,
    childId: string,
    input: { world: string; activityKey: string; kind: string; score: number; meta: Record<string, unknown> },
  ): Promise<ProgressAppendResult>;
  listProgress(
    parentId: number,
    childId: string,
    opts: { world?: string; limit: number },
  ): Promise<ProgressEventRow[] | null>;
  appendPoints(
    parentId: number,
    childId: string,
    input: { delta: number; reason: string; sourceEventId: number | null },
  ): Promise<PointsAppendResult>;
  listPoints(parentId: number, childId: string): Promise<PointsEntryRow[] | null>;
  listBadgeDefinitions(): Promise<BadgeDefinition[]>;
  awardBadge(
    parentId: number,
    childId: string,
    badgeKey: string,
  ): Promise<{ awarded: boolean; badge: ChildBadgeRow | null; childFound: boolean; definitionFound: boolean }>;
  listChildBadges(parentId: number, childId: string): Promise<ChildBadgeRow[] | null>;
  addFavorite(
    parentId: number,
    childId: string,
    input: { contentType: string; contentId: string },
  ): Promise<{ favorite: FavoriteRow | null; created: boolean }>;
  listFavorites(parentId: number, childId: string): Promise<FavoriteRow[] | null>;
  removeFavorite(parentId: number, childId: string, contentType: string, contentId: string): Promise<boolean>;
  touchRecent(
    parentId: number,
    childId: string,
    input: { world: string; activityKey: string },
  ): Promise<RecentPlayedRow | null>;
  listRecent(parentId: number, childId: string): Promise<RecentPlayedRow[] | null>;
  listMissions(day: string): Promise<DailyMissionRow[]>;
}

/* ------------------------------------------------------------------ */
/* JSON file store (dev/CI)                                            */
/* ------------------------------------------------------------------ */

interface JsonState {
  profiles: ChildProfileRow[];
  progress: ProgressEventRow[];
  points: PointsEntryRow[];
  childBadges: ChildBadgeRow[];
  favorites: FavoriteRow[];
  recent: RecentPlayedRow[];
  missions: DailyMissionRow[];
  counters: { progress: number; points: number };
}

function emptyJsonState(): JsonState {
  return {
    profiles: [],
    progress: [],
    points: [],
    childBadges: [],
    favorites: [],
    recent: [],
    missions: [],
    counters: { progress: 0, points: 0 },
  };
}

export class JsonKidsCoreStore implements KidsCoreStore {
  private state: JsonState | null = null;

  constructor(private readonly filePath: string | null = join(process.cwd(), "data", "kids-core.json")) {}

  private load(): JsonState {
    if (this.state) return this.state;
    if (!this.filePath) {
      this.state = emptyJsonState();
      return this.state;
    }
    try {
      const parsed = JSON.parse(readFileSync(this.filePath, "utf8")) as Partial<JsonState>;
      this.state = { ...emptyJsonState(), ...parsed, counters: { ...emptyJsonState().counters, ...(parsed.counters ?? {}) } };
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

  private ownProfile(parentId: number, childId: string): ChildProfileRow | null {
    return this.load().profiles.find((p) => p.id === childId && p.parentId === parentId) ?? null;
  }

  async createProfile(
    parentId: number,
    input: { nickname: string; ageBand: string; avatarKey: string | null },
  ): Promise<ChildProfileRow> {
    const state = this.load();
    const profile: ChildProfileRow = {
      id: randomUUID(),
      parentId,
      nickname: input.nickname,
      ageBand: input.ageBand,
      avatarKey: input.avatarKey,
      createdAt: new Date().toISOString(),
    };
    state.profiles.push(profile);
    this.save();
    return profile;
  }

  async listProfiles(parentId: number): Promise<ChildProfileRow[]> {
    return this.load()
      .profiles.filter((p) => p.parentId === parentId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  }

  async getProfile(parentId: number, id: string): Promise<ChildProfileRow | null> {
    return this.load().profiles.find((p) => p.id === id && p.parentId === parentId) ?? null;
  }

  async updateProfile(
    parentId: number,
    id: string,
    patch: { nickname?: string; ageBand?: string; avatarKey?: string | null },
  ): Promise<ChildProfileRow | null> {
    const state = this.load();
    const profile = state.profiles.find((p) => p.id === id && p.parentId === parentId);
    if (!profile) return null;
    if (patch.nickname !== undefined) profile.nickname = patch.nickname;
    if (patch.ageBand !== undefined) profile.ageBand = patch.ageBand;
    if (patch.avatarKey !== undefined) profile.avatarKey = patch.avatarKey;
    this.save();
    return profile;
  }

  async deleteProfile(parentId: number, id: string): Promise<boolean> {
    const state = this.load();
    const before = state.profiles.length;
    state.profiles = state.profiles.filter((p) => !(p.id === id && p.parentId === parentId));
    if (state.profiles.length === before) return false;
    state.progress = state.progress.filter((e) => e.childId !== id);
    state.points = state.points.filter((e) => e.childId !== id);
    state.childBadges = state.childBadges.filter((b) => b.childId !== id);
    state.favorites = state.favorites.filter((f) => f.childId !== id);
    state.recent = state.recent.filter((r) => r.childId !== id);
    this.save();
    return true;
  }

  async appendProgress(
    parentId: number,
    childId: string,
    input: { world: string; activityKey: string; kind: string; score: number; meta: Record<string, unknown> },
  ): Promise<ProgressAppendResult> {
    const state = this.load();
    if (!this.ownProfile(parentId, childId)) return { event: null, created: false, childFound: false };
    const clientId = `${input.world}:${input.activityKey}:${input.kind}`;
    const existing = state.progress.find(
      (e) => e.childId === childId && e.clientId === clientId,
    );
    if (existing) return { event: existing, created: false, childFound: true };
    state.counters.progress += 1;
    const event: ProgressEventRow = {
      id: state.counters.progress,
      clientId,
      childId,
      world: input.world,
      activityKey: input.activityKey,
      kind: input.kind,
      score: input.score,
      meta: input.meta,
      createdAt: new Date().toISOString(),
    };
    state.progress.push(event);
    this.save();
    return { event, created: true, childFound: true };
  }

  async listProgress(
    parentId: number,
    childId: string,
    opts: { world?: string; limit: number },
  ): Promise<ProgressEventRow[] | null> {
    if (!this.ownProfile(parentId, childId)) return null;
    return this.load()
      .progress.filter((e) => e.childId === childId && (!opts.world || e.world === opts.world))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
      .slice(0, opts.limit);
  }

  async appendPoints(
    parentId: number,
    childId: string,
    input: { delta: number; reason: string; sourceEventId: number | null },
  ): Promise<PointsAppendResult> {
    const state = this.load();
    if (!this.ownProfile(parentId, childId)) return { entry: null, created: false, status: "child_not_found" };
    let sourceClientId: string | null = null;
    if (input.sourceEventId !== null) {
      const source = state.progress.find((e) => e.id === input.sourceEventId && e.childId === childId);
      if (!source) return { entry: null, created: false, status: "source_not_found" };
      sourceClientId = source.clientId;
      const existing = state.points.find(
        (e) => e.childId === childId && e.sourceEventId === input.sourceEventId,
      );
      if (existing) return { entry: existing, created: false, status: "ok" };
    }
    state.counters.points += 1;
    const entry: PointsEntryRow = {
      id: state.counters.points,
      clientId: sourceClientId ? `${sourceClientId}:ledger` : `points:${state.counters.points}`,
      childId,
      delta: input.delta,
      reason: input.reason,
      sourceEventId: input.sourceEventId,
      sourceClientId,
      createdAt: new Date().toISOString(),
    };
    state.points.push(entry);
    this.save();
    return { entry, created: true, status: "ok" };
  }

  async listPoints(parentId: number, childId: string): Promise<PointsEntryRow[] | null> {
    if (!this.ownProfile(parentId, childId)) return null;
    return this.load()
      .points.filter((e) => e.childId === childId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id);
  }

  async listBadgeDefinitions(): Promise<BadgeDefinition[]> {
    return KIDS_BADGE_CATALOG.map((badge) => ({ ...badge, criteria: { ...badge.criteria } }));
  }

  async awardBadge(
    parentId: number,
    childId: string,
    badgeKey: string,
  ): Promise<{ awarded: boolean; badge: ChildBadgeRow | null; childFound: boolean; definitionFound: boolean }> {
    const state = this.load();
    if (!this.ownProfile(parentId, childId)) {
      return { awarded: false, badge: null, childFound: false, definitionFound: false };
    }
    if (!findBadgeDefinition(badgeKey)) {
      return { awarded: false, badge: null, childFound: true, definitionFound: false };
    }
    const existing = state.childBadges.find((b) => b.childId === childId && b.badgeKey === badgeKey);
    if (existing) return { awarded: false, badge: existing, childFound: true, definitionFound: true };
    const badge: ChildBadgeRow = { childId, badgeKey, earnedAt: new Date().toISOString() };
    state.childBadges.push(badge);
    this.save();
    return { awarded: true, badge, childFound: true, definitionFound: true };
  }

  async listChildBadges(parentId: number, childId: string): Promise<ChildBadgeRow[] | null> {
    if (!this.ownProfile(parentId, childId)) return null;
    return this.load()
      .childBadges.filter((b) => b.childId === childId)
      .sort((a, b) => a.earnedAt.localeCompare(b.earnedAt) || a.badgeKey.localeCompare(b.badgeKey));
  }

  async addFavorite(
    parentId: number,
    childId: string,
    input: { contentType: string; contentId: string },
  ): Promise<{ favorite: FavoriteRow | null; created: boolean }> {
    const state = this.load();
    if (!this.ownProfile(parentId, childId)) return { favorite: null, created: false };
    const existing = state.favorites.find(
      (f) => f.childId === childId && f.contentType === input.contentType && f.contentId === input.contentId,
    );
    if (existing) return { favorite: existing, created: false };
    const favorite: FavoriteRow = {
      childId,
      contentType: input.contentType,
      contentId: input.contentId,
      createdAt: new Date().toISOString(),
    };
    state.favorites.push(favorite);
    this.save();
    return { favorite, created: true };
  }

  async listFavorites(parentId: number, childId: string): Promise<FavoriteRow[] | null> {
    if (!this.ownProfile(parentId, childId)) return null;
    return this.load()
      .favorites.filter((f) => f.childId === childId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async removeFavorite(
    parentId: number,
    childId: string,
    contentType: string,
    contentId: string,
  ): Promise<boolean> {
    const state = this.load();
    if (!this.ownProfile(parentId, childId)) return false;
    const before = state.favorites.length;
    state.favorites = state.favorites.filter(
      (f) => !(f.childId === childId && f.contentType === contentType && f.contentId === contentId),
    );
    if (state.favorites.length === before) return false;
    this.save();
    return true;
  }

  async touchRecent(
    parentId: number,
    childId: string,
    input: { world: string; activityKey: string },
  ): Promise<RecentPlayedRow | null> {
    const state = this.load();
    if (!this.ownProfile(parentId, childId)) return null;
    const now = new Date().toISOString();
    const existing = state.recent.find(
      (r) => r.childId === childId && r.activityKey === input.activityKey,
    );
    if (existing) {
      existing.world = input.world;
      existing.lastPlayed = now;
      this.save();
      return existing;
    }
    const row: RecentPlayedRow = { childId, world: input.world, activityKey: input.activityKey, lastPlayed: now };
    state.recent.push(row);
    this.save();
    return row;
  }

  async listRecent(parentId: number, childId: string): Promise<RecentPlayedRow[] | null> {
    if (!this.ownProfile(parentId, childId)) return null;
    return this.load()
      .recent.filter((r) => r.childId === childId)
      .sort((a, b) => b.lastPlayed.localeCompare(a.lastPlayed))
      .slice(0, 50);
  }

  async listMissions(day: string): Promise<DailyMissionRow[]> {
    return this.load().missions.filter((m) => m.day === day);
  }
}

/* ------------------------------------------------------------------ */
/* Store selection (mirrors family-circle)                             */
/* ------------------------------------------------------------------ */

let jsonStore: JsonKidsCoreStore | null = null;

function jsonSingleton(): JsonKidsCoreStore {
  if (!jsonStore) jsonStore = new JsonKidsCoreStore();
  return jsonStore;
}

let injectedStore: KidsCoreStore | null = null;
let pgStorePromise: Promise<KidsCoreStore> | null = null;

async function resolveStore(): Promise<KidsCoreStore> {
  if (injectedStore) return injectedStore;
  if (getPersistenceMode() === "postgres") {
    if (!pgStorePromise) {
      pgStorePromise = import("./pg-kids-core.js").then((module) => new module.PgKidsCoreStore());
    }
    return pgStorePromise;
  }
  return jsonSingleton();
}

/** Test hook: point the routes at a custom store (or null to restore). */
export function setKidsCoreStore(store: KidsCoreStore | null): void {
  injectedStore = store;
}

export function resetKidsCoreStoreForTests(): void {
  injectedStore = null;
  pgStorePromise = null;
  jsonSingleton().reset();
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

type AuthedRequest = Request & { user: { userId: number; username: string } };

const WORLD_SCHEMA = z.enum(["quran", "prophets", "seerah", "games", "creative", "values", "sounds", "rewards"]);
const ACTIVITY_KEY_SCHEMA = z.string().trim().regex(/^[a-z0-9][a-z0-9._-]{0,119}$/);
const AGE_BAND_SCHEMA = z.enum(["4-6", "7-9", "10-12"]);

const profileCreateSchema = z.object({
  nickname: z.string().trim().min(2).max(40),
  ageBand: AGE_BAND_SCHEMA,
  avatarKey: z.string().trim().min(1).max(120).nullable().optional(),
});
const profilePatchSchema = z.object({
  nickname: z.string().trim().min(2).max(40).optional(),
  ageBand: AGE_BAND_SCHEMA.optional(),
  avatarKey: z.string().trim().min(1).max(120).nullable().optional(),
});
const progressCreateSchema = z.object({
  world: WORLD_SCHEMA,
  activityKey: ACTIVITY_KEY_SCHEMA,
  kind: z.enum(["completed", "reviewed", "perfect"]),
  score: z.number().int().min(0).max(1000).default(0),
  meta: z.unknown().optional(),
});
const pointsCreateSchema = z.object({
  delta: z.number().int().min(-1000).max(1000),
  reason: z.string().trim().min(1).max(200),
  sourceEventId: z.number().int().positive().nullable().optional(),
});
const favoriteCreateSchema = z.object({
  contentType: z.string().trim().min(1).max(80),
  contentId: z.string().trim().min(1).max(200),
});
const recentTouchSchema = z.object({
  world: WORLD_SCHEMA,
  activityKey: ACTIVITY_KEY_SCHEMA,
});

function plainMeta(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function profileView(profile: ChildProfileRow) {
  return {
    id: profile.id,
    // The client ChildProfile type carries the parent id as a string
    // (visitor ids are strings too); the server id is the integer account.
    parentUserId: String(profile.parentId),
    nickname: profile.nickname,
    ageBand: profile.ageBand,
    avatarKey: profile.avatarKey,
    createdAt: profile.createdAt,
  };
}

const wrap = (handler: (req: AuthedRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    handler(req as AuthedRequest, res).catch(next);
  };

function fail(res: Response, status: number, message: string): void {
  res.status(status).json({ message });
}

export function registerKidsCoreRoutes(
  app: Express,
  authenticateToken: (req: Request, res: Response, next: NextFunction) => void,
): void {
  const authed = (handler: (req: AuthedRequest, res: Response) => Promise<unknown>) => [
    authenticateToken,
    wrap(handler),
  ];

  app.post("/api/kids/profiles", ...authed(async (req, res) => {
    const parsed = profileCreateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid child profile");
    const store = await resolveStore();
    const profile = await store.createProfile(req.user.userId, {
      nickname: parsed.data.nickname,
      ageBand: parsed.data.ageBand,
      avatarKey: parsed.data.avatarKey ?? null,
    });
    return res.status(201).json({ profile: profileView(profile) });
  }));

  app.get("/api/kids/profiles", ...authed(async (req, res) => {
    const store = await resolveStore();
    const profiles = await store.listProfiles(req.user.userId);
    return res.json({ profiles: profiles.map(profileView) });
  }));

  app.get("/api/kids/profiles/:id", ...authed(async (req, res) => {
    const store = await resolveStore();
    const profile = await store.getProfile(req.user.userId, req.params.id);
    if (!profile) return fail(res, 404, "Child profile not found");
    return res.json({ profile: profileView(profile) });
  }));

  app.patch("/api/kids/profiles/:id", ...authed(async (req, res) => {
    const parsed = profilePatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid child profile patch");
    const store = await resolveStore();
    const profile = await store.updateProfile(req.user.userId, req.params.id, parsed.data);
    if (!profile) return fail(res, 404, "Child profile not found");
    return res.json({ profile: profileView(profile) });
  }));

  app.delete("/api/kids/profiles/:id", ...authed(async (req, res) => {
    const store = await resolveStore();
    const removed = await store.deleteProfile(req.user.userId, req.params.id);
    if (!removed) return fail(res, 404, "Child profile not found");
    return res.status(204).send();
  }));

  app.post("/api/kids/profiles/:id/progress", ...authed(async (req, res) => {
    const parsed = progressCreateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid progress event");
    const store = await resolveStore();
    const result = await store.appendProgress(req.user.userId, req.params.id, {
      world: parsed.data.world,
      activityKey: parsed.data.activityKey,
      kind: parsed.data.kind,
      score: parsed.data.score,
      meta: plainMeta(parsed.data.meta),
    });
    if (!result.childFound || !result.event) return fail(res, 404, "Child profile not found");

    let pointsAwarded = 0;
    const newBadges: string[] = [];
    if (result.created) {
      // Server-side grant: points and badges are consequences the SERVER
      // derives from the verified event, never client assertions.
      if (result.event.score > 0) {
        const points = await store.appendPoints(req.user.userId, req.params.id, {
          delta: result.event.score,
          reason: `${result.event.world}.${result.event.activityKey}`,
          sourceEventId: result.event.id,
        });
        if (points.created) pointsAwarded = result.event.score;
      }
      const [definitions, events, earned] = await Promise.all([
        store.listBadgeDefinitions(),
        store.listProgress(req.user.userId, req.params.id, { limit: 2000 }),
        store.listChildBadges(req.user.userId, req.params.id),
      ]);
      const earnedKeys = new Set((earned ?? []).map((b) => b.badgeKey));
      for (const definition of definitions) {
        if (earnedKeys.has(definition.key)) continue;
        if (evaluateBadgeCriteria(definition.criteria, events ?? []).earned) {
          const award = await store.awardBadge(req.user.userId, req.params.id, definition.key);
          if (award.awarded) newBadges.push(definition.key);
        }
      }
    }
    return res.status(result.created ? 201 : 200).json({
      event: result.event,
      created: result.created,
      pointsAwarded,
      newBadges,
    });
  }));

  app.get("/api/kids/profiles/:id/progress", ...authed(async (req, res) => {
    const store = await resolveStore();
    const limitRaw = Number(req.query.limit ?? 500);
    const limit = Number.isFinite(limitRaw) ? Math.min(2000, Math.max(1, Math.floor(limitRaw))) : 500;
    const world = typeof req.query.world === "string" ? req.query.world : undefined;
    const events = await store.listProgress(req.user.userId, req.params.id, { world, limit });
    if (events === null) return fail(res, 404, "Child profile not found");
    return res.json({ events });
  }));

  app.get("/api/kids/profiles/:id/points", ...authed(async (req, res) => {
    const store = await resolveStore();
    const entries = await store.listPoints(req.user.userId, req.params.id);
    if (entries === null) return fail(res, 404, "Child profile not found");
    const total = entries.reduce((sum, entry) => sum + entry.delta, 0);
    return res.json({ entries, total });
  }));

  app.post("/api/kids/profiles/:id/points", ...authed(async (req, res) => {
    const parsed = pointsCreateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid points entry");
    const store = await resolveStore();
    const result = await store.appendPoints(req.user.userId, req.params.id, {
      delta: parsed.data.delta,
      reason: parsed.data.reason,
      sourceEventId: parsed.data.sourceEventId ?? null,
    });
    if (result.status === "child_not_found") return fail(res, 404, "Child profile not found");
    if (result.status === "source_not_found") return fail(res, 400, "Source progress event not found for this child");
    return res.status(result.created ? 201 : 200).json({ entry: result.entry, created: result.created });
  }));

  app.get("/api/kids/badges", ...authed(async (req, res) => {
    const store = await resolveStore();
    const badges = await store.listBadgeDefinitions();
    return res.json({ badges });
  }));

  app.get("/api/kids/profiles/:id/badges", ...authed(async (req, res) => {
    const store = await resolveStore();
    const badges = await store.listChildBadges(req.user.userId, req.params.id);
    if (badges === null) return fail(res, 404, "Child profile not found");
    return res.json({ badges });
  }));

  // NOTE: there is deliberately no client-facing badge-award route. Grants
  // are made only by server-side evaluation after a verified progress
  // append (see the progress route) — a client can never award itself a
  // badge. The store's awardBadge is an internal operation.

  app.post("/api/kids/profiles/:id/favorites", ...authed(async (req, res) => {
    const parsed = favoriteCreateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid favorite");
    const store = await resolveStore();
    const result = await store.addFavorite(req.user.userId, req.params.id, parsed.data);
    if (!result.favorite) return fail(res, 404, "Child profile not found");
    return res.status(result.created ? 201 : 200).json({ favorite: result.favorite, created: result.created });
  }));

  app.get("/api/kids/profiles/:id/favorites", ...authed(async (req, res) => {
    const store = await resolveStore();
    const favorites = await store.listFavorites(req.user.userId, req.params.id);
    if (favorites === null) return fail(res, 404, "Child profile not found");
    return res.json({ favorites });
  }));

  app.delete("/api/kids/profiles/:id/favorites/:contentType/:contentId", ...authed(async (req, res) => {
    const store = await resolveStore();
    const removed = await store.removeFavorite(
      req.user.userId,
      req.params.id,
      req.params.contentType,
      req.params.contentId,
    );
    if (!removed) return fail(res, 404, "Favorite not found");
    return res.status(204).send();
  }));

  app.post("/api/kids/profiles/:id/recent", ...authed(async (req, res) => {
    const parsed = recentTouchSchema.safeParse(req.body ?? {});
    if (!parsed.success) return fail(res, 400, "Invalid recent activity");
    const store = await resolveStore();
    const entry = await store.touchRecent(req.user.userId, req.params.id, parsed.data);
    if (!entry) return fail(res, 404, "Child profile not found");
    return res.json({ entry });
  }));

  app.get("/api/kids/profiles/:id/recent", ...authed(async (req, res) => {
    const store = await resolveStore();
    const recent = await store.listRecent(req.user.userId, req.params.id);
    if (recent === null) return fail(res, 404, "Child profile not found");
    return res.json({ recent });
  }));

  app.get("/api/kids/missions", ...authed(async (req, res) => {
    const store = await resolveStore();
    const day = typeof req.query.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.day)
      ? req.query.day
      : new Date().toISOString().slice(0, 10);
    const missions = await store.listMissions(day);
    return res.json({ day, missions });
  }));
}
