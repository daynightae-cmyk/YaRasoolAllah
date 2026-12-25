/**
 * B08 «حلقة العائلة والمعلّم» — PostgreSQL repository (production backend).
 *
 * Backed by the 0020 migration tables:
 *   mh_family_circles (owner_user_id, name, invite_code, focus, family_note, paused)
 *   mh_circle_members (circle_id, user_id, role child|teacher, status pending|approved|rejected)
 *   mh_circle_submissions (id, circle_id, child_user_id, surah, ayah_from, ayah_to, note, status, teacher_note)
 *
 * Fail-closed: any query error propagates to the route (5xx), never falling
 * back to the JSON file. Authorisation stays in server/family-circle.ts — every
 * read is already filtered by the authenticated user id.
 */
import type { PoolClient } from "pg";
import { getDbPool } from "./db.js";
import type {
  CircleSnapshot,
  CreateCircleInput,
  FamilyCircle,
  FamilyCircleStore,
  RecitationSubmission,
} from "./family-circle.js";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeInviteCode(): string {
  let code = "KNX-";
  for (let i = 0; i < 4; i += 1) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

interface CircleRow {
  id: number;
  owner_user_id: number;
  owner_name: string | null;
  name: string | null;
  invite_code: string | null;
  focus: string[] | null;
  family_note: string | null;
  paused: boolean | null;
  created_at: Date;
}

interface MemberRow {
  circle_id: number;
  user_id: number;
  role: "child" | "teacher";
  display_name: string;
  status: "pending" | "approved" | "rejected";
}

interface SubmissionRow {
  id: string;
  circle_id: number;
  child_user_id: number;
  surah: number;
  ayah_from: number;
  ayah_to: number;
  note: string;
  status: "pending" | "reviewed";
  teacher_note: string | null;
  created_at: Date;
  reviewed_at: Date | null;
}

const CIRCLE_SELECT = `
  SELECT c.id, c.owner_user_id, u.username AS owner_name, c.name, c.invite_code, c.focus,
         c.family_note, c.paused, c.created_at
  FROM mh_family_circles c
  LEFT JOIN users u ON u.id = c.owner_user_id
`;

const DEFAULT_CIRCLE_NAME = "حلقة عائلية";

function toCircle(row: CircleRow, members: MemberRow[]): FamilyCircle {
  const child = members.find((m) => m.role === "child") ?? null;
  const teacher = members.find((m) => m.role === "teacher") ?? null;
  // Parity with the JSON backend: the parent may name the child when creating
  // the circle (stored in mh_family_circles.name) before a child account joins.
  const namedChild = row.name && row.name !== DEFAULT_CIRCLE_NAME ? row.name : null;
  return {
    id: `circle-${row.id}`,
    inviteCode: row.invite_code ?? "",
    parentId: row.owner_user_id,
    parentName: row.owner_name ?? `user${row.owner_user_id}`,
    childId: child ? child.user_id : null,
    childName: child ? child.display_name : namedChild,
    childStatus: child ? child.status : "none",
    teacherId: teacher ? teacher.user_id : null,
    teacherName: teacher ? teacher.display_name : null,
    teacherStatus: teacher ? teacher.status : "none",
    focus: Array.isArray(row.focus) ? row.focus : [],
    familyNote: row.family_note ?? "",
    paused: Boolean(row.paused),
    createdAt: row.created_at.getTime(),
  };
}

function toSubmission(row: SubmissionRow): RecitationSubmission {
  return {
    id: row.id,
    circleId: `circle-${row.circle_id}`,
    childId: row.child_user_id,
    surah: row.surah,
    ayahFrom: row.ayah_from,
    ayahTo: row.ayah_to,
    note: row.note,
    status: row.status,
    teacherNote: row.teacher_note,
    createdAt: row.created_at.getTime(),
    reviewedAt: row.reviewed_at ? row.reviewed_at.getTime() : null,
  };
}

function parseCircleId(id: string): number | null {
  const match = /^circle-(\d+)$/.exec(id);
  return match ? Number(match[1]) : null;
}

export class PgFamilyCircleStore implements FamilyCircleStore {
  private async query<T extends Record<string, unknown>>(text: string, values: unknown[] = []): Promise<T[]> {
    const pool = getDbPool();
    const result = await pool.query<T>(text, values);
    return result.rows;
  }

  private async withTransaction<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await getDbPool().connect();
    try {
      await client.query("BEGIN");
      const value = await run(client);
      await client.query("COMMIT");
      return value;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  private async membersFor(circleId: number): Promise<MemberRow[]> {
    return this.query<MemberRow & Record<string, unknown>>(
      `SELECT circle_id, user_id, role, display_name, status FROM mh_circle_members WHERE circle_id = $1`,
      [circleId],
    );
  }

  private async circleById(circleId: number): Promise<CircleSnapshot | null> {
    const rows = await this.query<CircleRow & Record<string, unknown>>(`${CIRCLE_SELECT} WHERE c.id = $1`, [circleId]);
    const row = rows[0];
    if (!row) return null;
    const members = await this.membersFor(circleId);
    const circle = toCircle(row, members);
    return { circle, submissions: await this.submissionsFor(circleId) };
  }

  private async submissionsFor(circleId: number): Promise<RecitationSubmission[]> {
    const rows = await this.query<SubmissionRow & Record<string, unknown>>(
      `SELECT id, circle_id, child_user_id, surah, ayah_from, ayah_to, note, status, teacher_note, created_at, reviewed_at
       FROM mh_circle_submissions WHERE circle_id = $1 ORDER BY created_at DESC, id DESC`,
      [circleId],
    );
    return rows.map(toSubmission);
  }

  async findForUser(userId: number): Promise<CircleSnapshot | null> {
    const parentRows = await this.query<{ id: number } & Record<string, unknown>>(
      `SELECT id FROM mh_family_circles WHERE owner_user_id = $1 LIMIT 1`,
      [userId],
    );
    if (parentRows[0]) return this.circleById(parentRows[0].id);
    const memberRows = await this.query<{ circle_id: number } & Record<string, unknown>>(
      `SELECT circle_id FROM mh_circle_members WHERE user_id = $1 ORDER BY circle_id LIMIT 1`,
      [userId],
    );
    if (memberRows[0]) return this.circleById(memberRows[0].circle_id);
    return null;
  }

  async findParentCircle(parentId: number): Promise<CircleSnapshot | null> {
    const rows = await this.query<{ id: number } & Record<string, unknown>>(
      `SELECT id FROM mh_family_circles WHERE owner_user_id = $1 LIMIT 1`,
      [parentId],
    );
    return rows[0] ? this.circleById(rows[0].id) : null;
  }

  async findByInvite(code: string): Promise<FamilyCircle | null> {
    const rows = await this.query<CircleRow & Record<string, unknown>>(
      `${CIRCLE_SELECT} WHERE c.invite_code = $1 LIMIT 1`,
      [code],
    );
    const row = rows[0];
    if (!row) return null;
    return toCircle(row, await this.membersFor(row.id));
  }

  async createCircle(input: CreateCircleInput): Promise<CircleSnapshot> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const inviteCode = makeInviteCode();
      try {
        const rows = await this.query<{ id: number } & Record<string, unknown>>(
          `INSERT INTO mh_family_circles (owner_user_id, name, invite_code, focus, family_note, paused)
           VALUES ($1, $2, $3, $4, $5, false) RETURNING id`,
          [input.parentId, input.childName ?? DEFAULT_CIRCLE_NAME, inviteCode, input.focus, input.familyNote],
        );
        const snapshot = await this.circleById(rows[0].id);
        if (snapshot) return snapshot;
      } catch (error: unknown) {
        // Unique invite-code collision → retry; anything else propagates.
        const code = (error as { code?: string }).code;
        if (code !== "23505" || attempt === 4) throw error;
      }
    }
    throw new Error("could not allocate an invite code");
  }

  async join(circleId: string, userId: number, role: "child" | "teacher", displayName: string): Promise<boolean> {
    const id = parseCircleId(circleId);
    if (id === null) return false;
    return this.withTransaction(async (client) => {
      const existing = await client.query<MemberRow>(
        `SELECT circle_id, user_id, role, display_name, status FROM mh_circle_members WHERE circle_id = $1 AND role = $2 FOR UPDATE`,
        [id, role],
      );
      const current = existing.rows[0];
      if (current && current.user_id !== userId) return false;
      if (current) {
        await client.query(
          `UPDATE mh_circle_members SET display_name = $1, status = 'pending', decided_at = NULL WHERE circle_id = $2 AND role = $3`,
          [displayName, id, role],
        );
      } else {
        await client.query(
          `INSERT INTO mh_circle_members (circle_id, user_id, role, display_name, status) VALUES ($1, $2, $3, $4, 'pending')`,
          [id, userId, role, displayName],
        );
      }
      return true;
    });
  }

  async setConsent(circleId: string, target: "child" | "teacher", approve: boolean): Promise<void> {
    const id = parseCircleId(circleId);
    if (id === null) return;
    await this.query(
      `UPDATE mh_circle_members SET status = $1, decided_at = now() WHERE circle_id = $2 AND role = $3`,
      [approve ? "approved" : "rejected", id, target],
    );
  }

  async updateSettings(circleId: string, patch: { focus?: string[]; familyNote?: string; paused?: boolean }): Promise<void> {
    const id = parseCircleId(circleId);
    if (id === null) return;
    const sets: string[] = [];
    const values: unknown[] = [];
    const add = (column: string, value: unknown) => {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    };
    if (patch.focus) add("focus", patch.focus);
    if (typeof patch.familyNote === "string") add("family_note", patch.familyNote);
    if (typeof patch.paused === "boolean") add("paused", patch.paused);
    if (sets.length === 0) return;
    values.push(id);
    await this.query(`UPDATE mh_family_circles SET ${sets.join(", ")} WHERE id = $${values.length}`, values);
  }

  async addSubmission(submission: RecitationSubmission): Promise<void> {
    const id = parseCircleId(submission.circleId);
    if (id === null) throw new Error("invalid circle id");
    await this.query(
      `INSERT INTO mh_circle_submissions (id, circle_id, child_user_id, surah, ayah_from, ayah_to, note, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, to_timestamp($9 / 1000.0))`,
      [
        submission.id,
        id,
        submission.childId,
        submission.surah,
        submission.ayahFrom,
        submission.ayahTo,
        submission.note,
        submission.status,
        submission.createdAt,
      ],
    );
  }

  async reviewSubmission(circleId: string, submissionId: string, teacherNote: string): Promise<RecitationSubmission | null> {
    const id = parseCircleId(circleId);
    if (id === null) return null;
    const rows = await this.query<SubmissionRow & Record<string, unknown>>(
      `UPDATE mh_circle_submissions
       SET status = 'reviewed', teacher_note = $1, reviewed_at = now()
       WHERE id = $2 AND circle_id = $3
       RETURNING id, circle_id, child_user_id, surah, ayah_from, ayah_to, note, status, teacher_note, created_at, reviewed_at`,
      [teacherNote, submissionId, id],
    );
    return rows[0] ? toSubmission(rows[0]) : null;
  }

  async listSubmissions(circleId: string): Promise<RecitationSubmission[]> {
    const id = parseCircleId(circleId);
    if (id === null) return [];
    return this.submissionsFor(id);
  }

  reset(): void {
    /* PostgreSQL history is never truncated by a test helper */
  }
}