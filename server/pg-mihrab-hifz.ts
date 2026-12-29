/**
 * Mihrab hifz — PostgreSQL repository (production backend).
 *
 * Backed by the 0019 tables: mh_child_profiles, mh_hifz_items,
 * mh_hifz_reviews, mh_game_sessions (0020's family-circle tables are a
 * separate, already-shipped system and are not touched here).
 *
 * Fail-closed: query errors propagate to the route (5xx). Every query is
 * filtered by the authenticated parent id through the child profile, so
 * another parent's child/items are invisible (404 at the route).
 *
 * Review appends run in one transaction: the client_id idempotency check,
 * the review insert, and the server-side SRS transition
 * (`server/mihrab-srs.ts`) commit or roll back together — a retried review
 * can never double-apply its schedule change.
 */
import type { PoolClient } from "pg";
import { getDbPool } from "./db.js";
import { nextHifzSchedule } from "./mihrab-srs.js";
import type {
  GameSessionAppendResult,
  MhChildRow,
  MhGameSessionRow,
  MhHifzItemRow,
  MhHifzReviewRow,
  MihrabHifzStore,
  ReviewAppendResult,
} from "./mihrab-hifz.js";

function iso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}

function num(value: unknown): number {
  return typeof value === "number" ? value : Number(value);
}

interface ChildDbRow {
  id: number;
  owner_user_id: number;
  nickname: string;
  age_band: string;
  created_at: unknown;
}

interface ItemDbRow {
  id: number;
  child_id: number;
  surah: number;
  ayah_from: number;
  ayah_to: number;
  stage: string;
  ease: unknown;
  interval_days: number;
  repetitions: number;
  lapses: number;
  strength: unknown;
  last_reviewed: unknown;
  due_at: unknown;
  teacher_verified_at: unknown;
  created_at: unknown;
}

interface ReviewDbRow {
  id: number;
  client_id: string;
  item_id: number;
  child_id: number;
  mode: string;
  quality: number;
  created_at: unknown;
}

interface SessionDbRow {
  id: number;
  child_id: number;
  game: string;
  surah: number;
  state: Record<string, unknown> | null;
  started_at: unknown;
  completed_at: unknown;
}

const toChild = (row: ChildDbRow): MhChildRow => ({
  id: row.id,
  ownerUserId: row.owner_user_id,
  nickname: row.nickname,
  ageBand: row.age_band,
  createdAt: iso(row.created_at) ?? "",
});

const toItem = (row: ItemDbRow): MhHifzItemRow => ({
  id: row.id,
  childId: row.child_id,
  surah: row.surah,
  ayahFrom: row.ayah_from,
  ayahTo: row.ayah_to,
  stage: row.stage,
  ease: num(row.ease),
  intervalDays: row.interval_days,
  repetitions: row.repetitions,
  lapses: row.lapses,
  strength: num(row.strength),
  lastReviewedAt: iso(row.last_reviewed),
  dueAt: iso(row.due_at) ?? "",
  teacherVerifiedAt: iso(row.teacher_verified_at),
  createdAt: iso(row.created_at) ?? "",
});

const toReview = (row: ReviewDbRow): MhHifzReviewRow => ({
  id: row.id,
  clientId: row.client_id,
  itemId: row.item_id,
  childId: row.child_id,
  mode: row.mode,
  quality: row.quality,
  createdAt: iso(row.created_at) ?? "",
});

const toSession = (row: SessionDbRow): MhGameSessionRow => ({
  id: row.id,
  childId: row.child_id,
  game: row.game,
  surah: row.surah,
  state: row.state ?? {},
  startedAt: iso(row.started_at) ?? "",
  completedAt: iso(row.completed_at),
});

const CHILD_SELECT = "id, owner_user_id, nickname, age_band, created_at";
const ITEM_SELECT =
  "id, child_id, surah, ayah_from, ayah_to, stage, ease, interval_days, repetitions, lapses, strength, last_reviewed, due_at, teacher_verified_at, created_at";
const REVIEW_SELECT = "id, client_id, item_id, child_id, mode, quality, created_at";
const SESSION_SELECT = "id, child_id, game, surah, state, started_at, completed_at";

export class PgMihrabHifzStore implements MihrabHifzStore {
  private async withClient<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await getDbPool().connect();
    try {
      return await run(client);
    } finally {
      client.release();
    }
  }

  private async ownChild(client: PoolClient, parentId: number, childId: number): Promise<boolean> {
    const { rows } = await client.query<{ ok: number }>(
      "SELECT 1 AS ok FROM mh_child_profiles WHERE id = $1 AND owner_user_id = $2",
      [childId, parentId],
    );
    return rows.length > 0;
  }

  async createChild(
    parentId: number,
    input: { nickname: string; ageBand: string },
  ): Promise<{ child: MhChildRow | null; conflict: boolean }> {
    return this.withClient(async (client) => {
      const inserted = await client.query<ChildDbRow>(
        `INSERT INTO mh_child_profiles (owner_user_id, nickname, age_band)
         VALUES ($1, $2, $3)
         ON CONFLICT (owner_user_id, nickname) DO NOTHING
         RETURNING ${CHILD_SELECT}`,
        [parentId, input.nickname, input.ageBand],
      );
      if (inserted.rows[0]) return { child: toChild(inserted.rows[0]), conflict: false };
      return { child: null, conflict: true };
    });
  }

  async listChildren(parentId: number): Promise<MhChildRow[]> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<ChildDbRow>(
        `SELECT ${CHILD_SELECT} FROM mh_child_profiles WHERE owner_user_id = $1 ORDER BY created_at ASC, id ASC`,
        [parentId],
      );
      return rows.map(toChild);
    });
  }

  async getChild(parentId: number, id: number): Promise<MhChildRow | null> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<ChildDbRow>(
        `SELECT ${CHILD_SELECT} FROM mh_child_profiles WHERE id = $1 AND owner_user_id = $2`,
        [id, parentId],
      );
      return rows[0] ? toChild(rows[0]) : null;
    });
  }

  async updateChild(
    parentId: number,
    id: number,
    patch: { nickname?: string; ageBand?: string },
  ): Promise<{ child: MhChildRow | null; conflict: boolean }> {
    return this.withClient(async (client) => {
      const existing = await client.query<ChildDbRow>(
        `SELECT ${CHILD_SELECT} FROM mh_child_profiles WHERE id = $1 AND owner_user_id = $2`,
        [id, parentId],
      );
      if (!existing.rows[0]) return { child: null, conflict: false };
      const updated = await client.query<ChildDbRow>(
        `UPDATE mh_child_profiles
            SET nickname = COALESCE($3, nickname), age_band = COALESCE($4, age_band)
          WHERE id = $1 AND owner_user_id = $2
          RETURNING ${CHILD_SELECT}`,
        [id, parentId, patch.nickname ?? null, patch.ageBand ?? null],
      );
      if (!updated.rows[0]) return { child: null, conflict: true };
      return { child: toChild(updated.rows[0]), conflict: false };
    });
  }

  async deleteChild(parentId: number, id: number): Promise<boolean> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<{ id: number }>(
        "DELETE FROM mh_child_profiles WHERE id = $1 AND owner_user_id = $2 RETURNING id",
        [id, parentId],
      );
      return rows.length > 0;
    });
  }

  async upsertItem(
    parentId: number,
    childId: number,
    input: { surah: number; ayahFrom: number; ayahTo: number },
  ): Promise<{ item: MhHifzItemRow | null; created: boolean }> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) return { item: null, created: false };
      const inserted = await client.query<ItemDbRow>(
        `INSERT INTO mh_hifz_items (child_id, surah, ayah_from, ayah_to)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (child_id, surah, ayah_from, ayah_to) DO NOTHING
         RETURNING ${ITEM_SELECT}`,
        [childId, input.surah, input.ayahFrom, input.ayahTo],
      );
      if (inserted.rows[0]) return { item: toItem(inserted.rows[0]), created: true };
      const existing = await client.query<ItemDbRow>(
        `SELECT ${ITEM_SELECT} FROM mh_hifz_items
          WHERE child_id = $1 AND surah = $2 AND ayah_from = $3 AND ayah_to = $4`,
        [childId, input.surah, input.ayahFrom, input.ayahTo],
      );
      return { item: existing.rows[0] ? toItem(existing.rows[0]) : null, created: false };
    });
  }

  async listItems(
    parentId: number,
    childId: number,
    opts: { dueOnly: boolean; limit: number },
  ): Promise<MhHifzItemRow[] | null> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) return null;
      const { rows } = await client.query<ItemDbRow>(
        `SELECT hi.id, hi.child_id, hi.surah, hi.ayah_from, hi.ayah_to, hi.stage, hi.ease,
                hi.interval_days, hi.repetitions, hi.lapses, hi.strength, hi.last_reviewed,
                hi.due_at, hi.teacher_verified_at, hi.created_at
           FROM mh_hifz_items hi
           JOIN mh_child_profiles cp ON cp.id = hi.child_id
          WHERE hi.child_id = $1 AND cp.owner_user_id = $2
            AND ($3 OR hi.due_at <= now())
          ORDER BY hi.due_at ASC, hi.id ASC
          LIMIT $4`,
        [childId, parentId, !opts.dueOnly, opts.limit],
      );
      return rows.map(toItem);
    });
  }

  async getItem(parentId: number, childId: number, itemId: number): Promise<MhHifzItemRow | null> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<ItemDbRow>(
        `SELECT hi.id, hi.child_id, hi.surah, hi.ayah_from, hi.ayah_to, hi.stage, hi.ease,
                hi.interval_days, hi.repetitions, hi.lapses, hi.strength, hi.last_reviewed,
                hi.due_at, hi.teacher_verified_at, hi.created_at
           FROM mh_hifz_items hi
           JOIN mh_child_profiles cp ON cp.id = hi.child_id
          WHERE hi.id = $1 AND hi.child_id = $2 AND cp.owner_user_id = $3`,
        [itemId, childId, parentId],
      );
      return rows[0] ? toItem(rows[0]) : null;
    });
  }

  async patchItemStage(
    parentId: number,
    childId: number,
    itemId: number,
    stage: string,
  ): Promise<MhHifzItemRow | null> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<ItemDbRow>(
        `UPDATE mh_hifz_items hi
            SET stage = $4
           FROM mh_child_profiles cp
          WHERE hi.id = $1 AND hi.child_id = $2 AND cp.id = hi.child_id AND cp.owner_user_id = $3
          RETURNING hi.id, hi.child_id, hi.surah, hi.ayah_from, hi.ayah_to, hi.stage, hi.ease,
                    hi.interval_days, hi.repetitions, hi.lapses, hi.strength, hi.last_reviewed,
                    hi.due_at, hi.teacher_verified_at, hi.created_at`,
        [itemId, childId, parentId, stage],
      );
      return rows[0] ? toItem(rows[0]) : null;
    });
  }

  async appendReview(
    parentId: number,
    childId: number,
    itemId: number,
    input: { clientId: string; mode: string; quality: number },
  ): Promise<ReviewAppendResult> {
    return this.withClient(async (client) => {
      await client.query("BEGIN");
      try {
        if (!(await this.ownChild(client, parentId, childId))) {
          await client.query("ROLLBACK");
          return { review: null, item: null, created: false, status: "child_not_found" };
        }
        const itemRows = await client.query<ItemDbRow>(
          `SELECT ${ITEM_SELECT} FROM mh_hifz_items WHERE id = $1 AND child_id = $2 FOR UPDATE`,
          [itemId, childId],
        );
        if (!itemRows.rows[0]) {
          await client.query("ROLLBACK");
          return { review: null, item: null, created: false, status: "item_not_found" };
        }
        const existing = await client.query<ReviewDbRow>(
          `SELECT ${REVIEW_SELECT} FROM mh_hifz_reviews WHERE client_id = $1`,
          [input.clientId],
        );
        if (existing.rows[0]) {
          const clash = existing.rows[0].child_id !== childId;
          await client.query("ROLLBACK");
          if (clash) return { review: null, item: null, created: false, status: "client_id_conflict" };
          return {
            review: toReview(existing.rows[0]),
            item: toItem(itemRows.rows[0]),
            created: false,
            status: "ok",
          };
        }
        const inserted = await client.query<ReviewDbRow>(
          `INSERT INTO mh_hifz_reviews (client_id, item_id, child_id, mode, quality)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING ${REVIEW_SELECT}`,
          [input.clientId, itemId, childId, input.mode, input.quality],
        );
        const current = toItem(itemRows.rows[0]);
        const next = nextHifzSchedule(
          {
            stage: current.stage,
            ease: current.ease,
            intervalDays: current.intervalDays,
            repetitions: current.repetitions,
            lapses: current.lapses,
            strength: current.strength,
          },
          input.quality,
        );
        const updated = await client.query<ItemDbRow>(
          `UPDATE mh_hifz_items
              SET stage = $2, ease = $3, interval_days = $4, repetitions = $5,
                  lapses = $6, strength = $7, last_reviewed = $8, due_at = $9
            WHERE id = $1
            RETURNING ${ITEM_SELECT}`,
          [
            itemId,
            next.stage,
            next.ease,
            next.intervalDays,
            next.repetitions,
            next.lapses,
            next.strength,
            next.lastReviewedAt.toISOString(),
            next.dueAt.toISOString(),
          ],
        );
        await client.query("COMMIT");
        return {
          review: toReview(inserted.rows[0]),
          item: toItem(updated.rows[0]),
          created: true,
          status: "ok",
        };
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      }
    });
  }

  async listReviews(
    parentId: number,
    childId: number,
    opts: { itemId?: number; limit: number },
  ): Promise<MhHifzReviewRow[] | null> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) return null;
      const { rows } = await client.query<ReviewDbRow>(
        `SELECT hr.id, hr.client_id, hr.item_id, hr.child_id, hr.mode, hr.quality, hr.created_at
           FROM mh_hifz_reviews hr
           JOIN mh_child_profiles cp ON cp.id = hr.child_id
          WHERE hr.child_id = $1 AND cp.owner_user_id = $2
            AND ($3::integer IS NULL OR hr.item_id = $3)
          ORDER BY hr.created_at DESC, hr.id DESC
          LIMIT $4`,
        [childId, parentId, opts.itemId ?? null, opts.limit],
      );
      return rows.map(toReview);
    });
  }

  async createGameSession(
    parentId: number,
    childId: number,
    input: { game: string; surah: number; state: Record<string, unknown> },
  ): Promise<GameSessionAppendResult> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) {
        return { session: null, childFound: false };
      }
      const { rows } = await client.query<SessionDbRow>(
        `INSERT INTO mh_game_sessions (child_id, game, surah, state)
         VALUES ($1, $2, $3, $4::jsonb)
         RETURNING ${SESSION_SELECT}`,
        [childId, input.game, input.surah, JSON.stringify(input.state)],
      );
      return { session: toSession(rows[0]), childFound: true };
    });
  }

  async getGameSession(
    parentId: number,
    childId: number,
    sessionId: number,
  ): Promise<MhGameSessionRow | null> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<SessionDbRow>(
        `SELECT gs.id, gs.child_id, gs.game, gs.surah, gs.state, gs.started_at, gs.completed_at
           FROM mh_game_sessions gs
           JOIN mh_child_profiles cp ON cp.id = gs.child_id
          WHERE gs.id = $1 AND gs.child_id = $2 AND cp.owner_user_id = $3`,
        [sessionId, childId, parentId],
      );
      return rows[0] ? toSession(rows[0]) : null;
    });
  }

  async updateGameSession(
    parentId: number,
    childId: number,
    sessionId: number,
    patch: { state?: Record<string, unknown>; completed?: boolean },
  ): Promise<MhGameSessionRow | null> {
    return this.withClient(async (client) => {
      const { rows } = await client.query<SessionDbRow>(
        `UPDATE mh_game_sessions gs
            SET state = CASE WHEN $4 THEN $5::jsonb ELSE gs.state END,
                completed_at = CASE WHEN $6 THEN COALESCE(gs.completed_at, now()) ELSE gs.completed_at END
           FROM mh_child_profiles cp
          WHERE gs.id = $1 AND gs.child_id = $2 AND cp.id = gs.child_id AND cp.owner_user_id = $3
          RETURNING gs.id, gs.child_id, gs.game, gs.surah, gs.state, gs.started_at, gs.completed_at`,
        [
          sessionId,
          childId,
          parentId,
          patch.state !== undefined,
          JSON.stringify(patch.state ?? {}),
          patch.completed === true,
        ],
      );
      return rows[0] ? toSession(rows[0]) : null;
    });
  }

  async listGameSessions(
    parentId: number,
    childId: number,
    opts: { game?: string; limit: number },
  ): Promise<MhGameSessionRow[] | null> {
    return this.withClient(async (client) => {
      if (!(await this.ownChild(client, parentId, childId))) return null;
      const { rows } = await client.query<SessionDbRow>(
        `SELECT gs.id, gs.child_id, gs.game, gs.surah, gs.state, gs.started_at, gs.completed_at
           FROM mh_game_sessions gs
           JOIN mh_child_profiles cp ON cp.id = gs.child_id
          WHERE gs.child_id = $1 AND cp.owner_user_id = $2
            AND ($3::text IS NULL OR gs.game = $3)
          ORDER BY gs.started_at DESC, gs.id DESC
          LIMIT $4`,
        [childId, parentId, opts.game ?? null, opts.limit],
      );
      return rows.map(toSession);
    });
  }
}
