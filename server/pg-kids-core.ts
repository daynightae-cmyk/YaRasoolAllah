/**
 * Kids core — PostgreSQL repository (production backend).
 *
 * Backed by the 0022 migration tables (the platform-native repair of 0018):
 *   child_profiles  (uuid PK, parent_id -> public.users)
 *   progress_events (UNIQUE child/world/activity/kind — retry-safe appends)
 *   points_ledger   (partial-unique source_event_id — no double credit)
 *   badges / child_badges, favorites, recently_played, daily_missions
 *
 * Fail-closed: any query error propagates to the route (5xx), never falling
 * back to the JSON file. Authorisation lives in the routes + every query
 * here is filtered by the authenticated parent id (JOIN against
 * child_profiles), so a child id belonging to another parent is invisible.
 */
import type { PoolClient } from "pg";
import { getDbPool } from "./db.js";
import { KIDS_BADGE_CATALOG } from "../shared/kids-badges.js";
import type {
  ChildBadgeRow,
  ChildProfileRow,
  DailyMissionRow,
  FavoriteRow,
  KidsCoreStore,
  PointsAppendResult,
  PointsEntryRow,
  ProgressAppendResult,
  ProgressEventRow,
  RecentPlayedRow,
} from "./kids-core.js";

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}

function dayOf(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

interface ProfileDbRow {
  id: string;
  parent_id: number;
  nickname: string;
  age_band: string;
  avatar_key: string | null;
  created_at: unknown;
}

interface ProgressDbRow {
  id: number;
  child_id: string;
  world: string;
  activity_key: string;
  kind: string;
  score: number;
  meta: Record<string, unknown> | null;
  created_at: unknown;
}

interface PointsDbRow {
  id: number;
  child_id: string;
  delta: number;
  reason: string;
  source_event_id: number | null;
  created_at: unknown;
}

function toProfile(row: ProfileDbRow): ChildProfileRow {
  return {
    id: row.id,
    parentId: row.parent_id,
    nickname: row.nickname,
    ageBand: row.age_band,
    avatarKey: row.avatar_key,
    createdAt: iso(row.created_at),
  };
}

function toEvent(row: ProgressDbRow): ProgressEventRow {
  return {
    id: row.id,
    clientId: `${row.world}:${row.activity_key}:${row.kind}`,
    childId: row.child_id,
    world: row.world,
    activityKey: row.activity_key,
    kind: row.kind,
    score: row.score,
    meta: row.meta ?? {},
    createdAt: iso(row.created_at),
  };
}

function toPoints(row: PointsDbRow, sourceClientId: string | null): PointsEntryRow {
  return {
    id: row.id,
    clientId: sourceClientId ? `${sourceClientId}:ledger` : `points:${row.id}`,
    childId: row.child_id,
    delta: row.delta,
    reason: row.reason,
    sourceEventId: row.source_event_id,
    sourceClientId,
    createdAt: iso(row.created_at),
  };
}

export class PgKidsCoreStore implements KidsCoreStore {
  private catalogReady: Promise<void> | null = null;

  private async withClient<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await getDbPool().connect();
    try {
      return await run(client);
    } finally {
      client.release();
    }
  }

  private async ownChild(client: PoolClient, parentId: number, childId: string): Promise<boolean> {
    const { rows } = await client.query<{ ok: number }>(
      "SELECT 1 AS ok FROM child_profiles WHERE id = $1 AND parent_id = $2",
      [childId, parentId],
    );
    return rows.length > 0;
  }

  /** Mirror the shared badge catalog into the badges table (idempotent). */
  private async ensureBadgeCatalog(client: PoolClient): Promise<void> {
    for (const badge of KIDS_BADGE_CATALOG) {
      await client.query(
        `INSERT INTO badges (key, world, title_ar, criteria, icon)
         VALUES ($1, $2, $3, $4::jsonb, $5)
         ON CONFLICT (key) DO UPDATE
           SET world = EXCLUDED.world, title_ar = EXCLUDED.title_ar,
               criteria = EXCLUDED.criteria, icon = EXCLUDED.icon`,
        [badge.key, badge.world, badge.titleAr, JSON.stringify(badge.criteria), badge.icon],
      );
    }
  }

  private catalog(client: PoolClient): Promise<void> {
    if (!this.catalogReady) {
      this.catalogReady = this.ensureBadgeCatalog(client).catch((error: unknown) => {
        this.catalogReady = null;
        throw error;
      });
    }
    return this.catalogReady;
  }

  async createProfile(
    parentId: number,
    input: { nickname: string; ageBand: string; avatarKey: string | null },
  ): Promise<ChildProfileRow> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<ProfileDbRow>(
        `INSERT INTO child_profiles (parent_id, nickname, age_band, avatar_key)
         VALUES ($1, $2, $3, $4)
         RETURNING id, parent_id, nickname, age_band, avatar_key, created_at`,
        [parentId, input.nickname, input.ageBand, input.avatarKey],
      );
      return toProfile(rows[0]);
    });
  }

  async listProfiles(parentId: number): Promise<ChildProfileRow[]> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<ProfileDbRow>(
        `SELECT id, parent_id, nickname, age_band, avatar_key, created_at
           FROM child_profiles WHERE parent_id = $1 ORDER BY created_at ASC, id ASC`,
        [parentId],
      );
      return rows.map(toProfile);
    });
  }

  async getProfile(parentId: number, id: string): Promise<ChildProfileRow | null> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<ProfileDbRow>(
        `SELECT id, parent_id, nickname, age_band, avatar_key, created_at
           FROM child_profiles WHERE id = $1 AND parent_id = $2`,
        [id, parentId],
      );
      return rows[0] ? toProfile(rows[0]) : null;
    });
  }

  async updateProfile(
    parentId: number,
    id: string,
    patch: { nickname?: string; ageBand?: string; avatarKey?: string | null },
  ): Promise<ChildProfileRow | null> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<ProfileDbRow>(
        `UPDATE child_profiles
            SET nickname = COALESCE($3, nickname),
                age_band = COALESCE($4, age_band),
                avatar_key = CASE WHEN $5 THEN $6 ELSE avatar_key END
          WHERE id = $1 AND parent_id = $2
          RETURNING id, parent_id, nickname, age_band, avatar_key, created_at`,
        [
          id,
          parentId,
          patch.nickname ?? null,
          patch.ageBand ?? null,
          patch.avatarKey !== undefined,
          patch.avatarKey ?? null,
        ],
      );
      return rows[0] ? toProfile(rows[0]) : null;
    });
  }

  async deleteProfile(parentId: number, id: string): Promise<boolean> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<{ id: string }>(
        "DELETE FROM child_profiles WHERE id = $1 AND parent_id = $2 RETURNING id",
        [id, parentId],
      );
      return rows.length > 0;
    });
  }

  async appendProgress(
    parentId: number,
    childId: string,
    input: { world: string; activityKey: string; kind: string; score: number; meta: Record<string, unknown> },
  ): Promise<ProgressAppendResult> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) {
        return { event: null, created: false, childFound: false };
      }
      const inserted = await client.query<ProgressDbRow>(
        `INSERT INTO progress_events (child_id, world, activity_key, kind, score, meta)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)
         ON CONFLICT (child_id, world, activity_key, kind) DO NOTHING
         RETURNING id, child_id, world, activity_key, kind, score, meta, created_at`,
        [childId, input.world, input.activityKey, input.kind, input.score, JSON.stringify(input.meta)],
      );
      if (inserted.rows[0]) {
        return { event: toEvent(inserted.rows[0]), created: true, childFound: true };
      }
      const existing = await client.query<ProgressDbRow>(
        `SELECT id, child_id, world, activity_key, kind, score, meta, created_at
           FROM progress_events
          WHERE child_id = $1 AND world = $2 AND activity_key = $3 AND kind = $4`,
        [childId, input.world, input.activityKey, input.kind],
      );
      return { event: existing.rows[0] ? toEvent(existing.rows[0]) : null, created: false, childFound: true };
    });
  }

  async listProgress(
    parentId: number,
    childId: string,
    opts: { world?: string; limit: number },
  ): Promise<ProgressEventRow[] | null> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) return null;
      const { rows } = await client.query<ProgressDbRow>(
        `SELECT pe.id, pe.child_id, pe.world, pe.activity_key, pe.kind, pe.score, pe.meta, pe.created_at
           FROM progress_events pe
           JOIN child_profiles cp ON cp.id = pe.child_id
          WHERE pe.child_id = $1 AND cp.parent_id = $2
            AND ($3::text IS NULL OR pe.world = $3)
          ORDER BY pe.created_at DESC, pe.id DESC
          LIMIT $4`,
        [childId, parentId, opts.world ?? null, opts.limit],
      );
      return rows.map(toEvent);
    });
  }

  async appendPoints(
    parentId: number,
    childId: string,
    input: { delta: number; reason: string; sourceEventId: number | null },
  ): Promise<PointsAppendResult> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) {
        return { entry: null, created: false, status: "child_not_found" };
      }
      let sourceClientId: string | null = null;
      if (input.sourceEventId !== null) {
        const source = await client.query<ProgressDbRow>(
          "SELECT id, child_id, world, activity_key, kind, score, meta, created_at FROM progress_events WHERE id = $1 AND child_id = $2",
          [input.sourceEventId, childId],
        );
        if (!source.rows[0]) return { entry: null, created: false, status: "source_not_found" };
        sourceClientId = toEvent(source.rows[0]).clientId;
      }
      const inserted = await client.query<PointsDbRow>(
        `INSERT INTO points_ledger (child_id, delta, reason, source_event_id)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (source_event_id) WHERE source_event_id IS NOT NULL DO NOTHING
         RETURNING id, child_id, delta, reason, source_event_id, created_at`,
        [childId, input.delta, input.reason, input.sourceEventId],
      );
      if (inserted.rows[0]) {
        return { entry: toPoints(inserted.rows[0], sourceClientId), created: true, status: "ok" };
      }
      if (input.sourceEventId !== null) {
        const existing = await client.query<PointsDbRow>(
          "SELECT id, child_id, delta, reason, source_event_id, created_at FROM points_ledger WHERE child_id = $1 AND source_event_id = $2",
          [childId, input.sourceEventId],
        );
        if (existing.rows[0]) {
          return { entry: toPoints(existing.rows[0], sourceClientId), created: false, status: "ok" };
        }
      }
      return { entry: null, created: false, status: "source_not_found" };
    });
  }

  async listPoints(parentId: number, childId: string): Promise<PointsEntryRow[] | null> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) return null;
      const { rows } = await client.query<PointsDbRow & { source_world: string | null; source_activity_key: string | null; source_kind: string | null }>(
        `SELECT pl.id, pl.child_id, pl.delta, pl.reason, pl.source_event_id, pl.created_at,
                pe.world AS source_world, pe.activity_key AS source_activity_key, pe.kind AS source_kind
           FROM points_ledger pl
           JOIN child_profiles cp ON cp.id = pl.child_id
           LEFT JOIN progress_events pe ON pe.id = pl.source_event_id
          WHERE pl.child_id = $1 AND cp.parent_id = $2
          ORDER BY pl.created_at ASC, pl.id ASC`,
        [childId, parentId],
      );
      return rows.map((row) =>
        toPoints(
          row,
          row.source_world ? `${row.source_world}:${row.source_activity_key}:${row.source_kind}` : null,
        ),
      );
    });
  }

  async listBadgeDefinitions() {
    return this.withClient(async (client) => {
      await this.catalog(client);
      const { rows } = await client.query<{ key: string; world: string; title_ar: string; criteria: Record<string, unknown>; icon: string }>(
        "SELECT key, world, title_ar, criteria, icon FROM badges ORDER BY key ASC",
      );
      return rows.map((row) => ({
        key: row.key,
        world: row.world as never,
        titleAr: row.title_ar,
        criteria: row.criteria as never,
        icon: row.icon,
      }));
    });
  }

  async awardBadge(
    parentId: number,
    childId: string,
    badgeKey: string,
  ): Promise<{ awarded: boolean; badge: ChildBadgeRow | null; childFound: boolean; definitionFound: boolean }> {
    return this.withClient(async (client) => {
      await this.catalog(client);
      if (!(await this.ownChild(client, parentId, childId))) {
        return { awarded: false, badge: null, childFound: false, definitionFound: false };
      }
      const def = await client.query<{ key: string }>("SELECT key FROM badges WHERE key = $1", [badgeKey]);
      if (!def.rows[0]) {
        return { awarded: false, badge: null, childFound: true, definitionFound: false };
      }
      const inserted = await client.query<{ child_id: string; badge_key: string; earned_at: unknown }>(
        `INSERT INTO child_badges (child_id, badge_key) VALUES ($1, $2)
         ON CONFLICT (child_id, badge_key) DO NOTHING
         RETURNING child_id, badge_key, earned_at`,
        [childId, badgeKey],
      );
      if (inserted.rows[0]) {
        const row = inserted.rows[0];
        return {
          awarded: true,
          badge: { childId: row.child_id, badgeKey: row.badge_key, earnedAt: iso(row.earned_at) },
          childFound: true,
          definitionFound: true,
        };
      }
      const existing = await client.query<{ child_id: string; badge_key: string; earned_at: unknown }>(
        "SELECT child_id, badge_key, earned_at FROM child_badges WHERE child_id = $1 AND badge_key = $2",
        [childId, badgeKey],
      );
      const row = existing.rows[0];
      return {
        awarded: false,
        badge: row ? { childId: row.child_id, badgeKey: row.badge_key, earnedAt: iso(row.earned_at) } : null,
        childFound: true,
        definitionFound: true,
      };
    });
  }

  async listChildBadges(parentId: number, childId: string): Promise<ChildBadgeRow[] | null> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) return null;
      const { rows } = await client.query<{ child_id: string; badge_key: string; earned_at: unknown }>(
        `SELECT cb.child_id, cb.badge_key, cb.earned_at
           FROM child_badges cb
           JOIN child_profiles cp ON cp.id = cb.child_id
          WHERE cb.child_id = $1 AND cp.parent_id = $2
          ORDER BY cb.earned_at ASC, cb.badge_key ASC`,
        [childId, parentId],
      );
      return rows.map((row) => ({ childId: row.child_id, badgeKey: row.badge_key, earnedAt: iso(row.earned_at) }));
    });
  }

  async addFavorite(
    parentId: number,
    childId: string,
    input: { contentType: string; contentId: string },
  ): Promise<{ favorite: FavoriteRow | null; created: boolean }> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) return { favorite: null, created: false };
      const inserted = await client.query<{ child_id: string; content_type: string; content_id: string; created_at: unknown }>(
        `INSERT INTO favorites (child_id, content_type, content_id) VALUES ($1, $2, $3)
         ON CONFLICT (child_id, content_type, content_id) DO NOTHING
         RETURNING child_id, content_type, content_id, created_at`,
        [childId, input.contentType, input.contentId],
      );
      if (inserted.rows[0]) {
        const row = inserted.rows[0];
        return {
          favorite: { childId: row.child_id, contentType: row.content_type, contentId: row.content_id, createdAt: iso(row.created_at) },
          created: true,
        };
      }
      const existing = await client.query<{ child_id: string; content_type: string; content_id: string; created_at: unknown }>(
        "SELECT child_id, content_type, content_id, created_at FROM favorites WHERE child_id = $1 AND content_type = $2 AND content_id = $3",
        [childId, input.contentType, input.contentId],
      );
      const row = existing.rows[0];
      return {
        favorite: row
          ? { childId: row.child_id, contentType: row.content_type, contentId: row.content_id, createdAt: iso(row.created_at) }
          : null,
        created: false,
      };
    });
  }

  async listFavorites(parentId: number, childId: string): Promise<FavoriteRow[] | null> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) return null;
      const { rows } = await client.query<{ child_id: string; content_type: string; content_id: string; created_at: unknown }>(
        `SELECT f.child_id, f.content_type, f.content_id, f.created_at
           FROM favorites f
           JOIN child_profiles cp ON cp.id = f.child_id
          WHERE f.child_id = $1 AND cp.parent_id = $2
          ORDER BY f.created_at DESC`,
        [childId, parentId],
      );
      return rows.map((row) => ({
        childId: row.child_id,
        contentType: row.content_type,
        contentId: row.content_id,
        createdAt: iso(row.created_at),
      }));
    });
  }

  async removeFavorite(
    parentId: number,
    childId: string,
    contentType: string,
    contentId: string,
  ): Promise<boolean> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<{ child_id: string }>(
        `DELETE FROM favorites
          WHERE child_id = $1 AND content_type = $2 AND content_id = $3
            AND child_id IN (SELECT id FROM child_profiles WHERE parent_id = $4)
          RETURNING child_id`,
        [childId, contentType, contentId, parentId],
      );
      return rows.length > 0;
    });
  }

  async touchRecent(
    parentId: number,
    childId: string,
    input: { world: string; activityKey: string },
  ): Promise<RecentPlayedRow | null> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) return null;
      const { rows } = await client.query<{ child_id: string; world: string; activity_key: string; last_played: unknown }>(
        `INSERT INTO recently_played (child_id, world, activity_key, last_played)
         VALUES ($1, $2, $3, now())
         ON CONFLICT (child_id, activity_key)
         DO UPDATE SET world = EXCLUDED.world, last_played = now()
         RETURNING child_id, world, activity_key, last_played`,
        [childId, input.world, input.activityKey],
      );
      const row = rows[0];
      return row
        ? { childId: row.child_id, world: row.world, activityKey: row.activity_key, lastPlayed: iso(row.last_played) }
        : null;
    });
  }

  async listRecent(parentId: number, childId: string): Promise<RecentPlayedRow[] | null> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) return null;
      const { rows } = await client.query<{ child_id: string; world: string; activity_key: string; last_played: unknown }>(
        `SELECT rp.child_id, rp.world, rp.activity_key, rp.last_played
           FROM recently_played rp
           JOIN child_profiles cp ON cp.id = rp.child_id
          WHERE rp.child_id = $1 AND cp.parent_id = $2
          ORDER BY rp.last_played DESC
          LIMIT 50`,
        [childId, parentId],
      );
      return rows.map((row) => ({
        childId: row.child_id,
        world: row.world,
        activityKey: row.activity_key,
        lastPlayed: iso(row.last_played),
      }));
    });
  }

  async listMissions(day: string): Promise<DailyMissionRow[]> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<{ id: string; day: unknown; world: string; activity_key: string; title_ar: string; reward_points: number }>(
        "SELECT id, day, world, activity_key, title_ar, reward_points FROM daily_missions WHERE day = $1::date ORDER BY world ASC, activity_key ASC",
        [day],
      );
      return rows.map((row) => ({
        id: row.id,
        day: dayOf(row.day),
        world: row.world,
        activityKey: row.activity_key,
        titleAr: row.title_ar,
        rewardPoints: row.reward_points,
      }));
    });
  }
}
