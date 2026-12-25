/**
 * B08 «حلقة العائلة والمعلّم» — server-side family circle.
 *
 * Roles and rules (enforced on the server, never trusting the client):
 *  - A parent creates the circle and receives an invite code.
 *  - A teacher or child joins with the code → status `pending` until the
 *    parent consents. A teacher NEVER sees a child's data before consent.
 *  - The child (approved) submits a recitation (surah / ayah range / note).
 *  - The approved teacher reviews submissions with a note.
 *  - The parent can approve/reject links, pause the circle and export the
 *    report (JSON or CSV).
 *
 * Persistence: two backends behind one store contract —
 *  - `PgFamilyCircleStore` (`server/pg-family-circle.ts`) in PostgreSQL mode:
 *    the 0020 migration tables (mh_family_circles / mh_circle_members /
 *    mh_circle_submissions), fail-closed (a DB error surfaces as 5xx);
 *  - `JsonFamilyCircleStore` (this file) for dev/CI: a JSON file under `data/`
 *    (outside git; override with FAMILY_CIRCLE_FILE).
 */
import type { Express, Request, Response, NextFunction } from "express";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getPersistenceMode } from "./env.js";

export interface FamilyCircle {
  id: string;
  inviteCode: string;
  parentId: number;
  parentName: string;
  childId: number | null;
  childName: string | null;
  childStatus: "none" | "pending" | "approved" | "rejected";
  teacherId: number | null;
  teacherName: string | null;
  teacherStatus: "none" | "pending" | "approved" | "rejected";
  /** The focus list chosen by the parent (plain labels, no invented counts). */
  focus: string[];
  familyNote: string;
  paused: boolean;
  createdAt: number;
}

export interface RecitationSubmission {
  id: string;
  circleId: string;
  childId: number;
  surah: number;
  ayahFrom: number;
  ayahTo: number;
  note: string;
  status: "pending" | "reviewed";
  teacherNote: string | null;
  createdAt: number;
  reviewedAt: number | null;
}

export interface CircleSnapshot {
  circle: FamilyCircle;
  submissions: RecitationSubmission[];
}

export interface CreateCircleInput {
  parentId: number;
  parentName: string;
  childName: string | null;
  focus: string[];
  familyNote: string;
}

export interface FamilyCircleStore {
  /** The circle the user belongs to (parent or any member, any status). */
  findForUser(userId: number): Promise<CircleSnapshot | null>;
  findParentCircle(parentId: number): Promise<CircleSnapshot | null>;
  findByInvite(code: string): Promise<FamilyCircle | null>;
  createCircle(input: CreateCircleInput): Promise<CircleSnapshot>;
  /** Link a teacher/child to the circle; returns false when the slot is taken by someone else. */
  join(circleId: string, userId: number, role: "child" | "teacher", displayName: string): Promise<boolean>;
  setConsent(circleId: string, target: "child" | "teacher", approve: boolean): Promise<void>;
  updateSettings(circleId: string, patch: { focus?: string[]; familyNote?: string; paused?: boolean }): Promise<void>;
  addSubmission(submission: RecitationSubmission): Promise<void>;
  reviewSubmission(circleId: string, submissionId: string, teacherNote: string): Promise<RecitationSubmission | null>;
  listSubmissions(circleId: string): Promise<RecitationSubmission[]>;
  /** Test/maintenance helper. */
  reset(): void;
}

type AuthedRequest = Request & { user?: { userId: number; username: string } };

function makeInviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(4);
  let code = "";
  for (let i = 0; i < 4; i += 1) code += alphabet[bytes[i] % alphabet.length];
  return `KNX-${code}`;
}

/* ------------------------------------------------------------------ */
/* JSON backend (dev/CI)                                               */
/* ------------------------------------------------------------------ */

interface JsonShape {
  circles: FamilyCircle[];
  submissions: RecitationSubmission[];
}

function jsonStorePath(): string {
  return process.env.FAMILY_CIRCLE_FILE?.trim() || path.resolve(process.cwd(), "data", "family-circle.json");
}

export class JsonFamilyCircleStore implements FamilyCircleStore {
  private data: JsonShape | null = null;

  private load(): JsonShape {
    if (!this.data) {
      try {
        const raw = fs.readFileSync(jsonStorePath(), "utf8");
        const parsed = JSON.parse(raw) as Partial<JsonShape>;
        this.data = {
          circles: Array.isArray(parsed.circles) ? parsed.circles : [],
          submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
        };
      } catch {
        this.data = { circles: [], submissions: [] };
      }
    }
    return this.data;
  }

  private save(): void {
    try {
      const file = jsonStorePath();
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(this.data, null, 2), "utf8");
    } catch {
      /* storage unavailable: the in-memory state still serves this process */
    }
  }

  reset(): void {
    this.data = null;
  }

  private snapshot(circle: FamilyCircle): CircleSnapshot {
    return {
      circle,
      submissions: this.load()
        .submissions.filter((item) => item.circleId === circle.id)
        .sort((a, b) => b.createdAt - a.createdAt),
    };
  }

  async findForUser(userId: number): Promise<CircleSnapshot | null> {
    const circle =
      this.load().circles.find((item) => item.parentId === userId) ??
      this.load().circles.find((item) => item.childId === userId || item.teacherId === userId) ??
      null;
    return circle ? this.snapshot(circle) : null;
  }

  async findParentCircle(parentId: number): Promise<CircleSnapshot | null> {
    const circle = this.load().circles.find((item) => item.parentId === parentId) ?? null;
    return circle ? this.snapshot(circle) : null;
  }

  async findByInvite(code: string): Promise<FamilyCircle | null> {
    return this.load().circles.find((item) => item.inviteCode === code) ?? null;
  }

  async createCircle(input: CreateCircleInput): Promise<CircleSnapshot> {
    const store = this.load();
    let inviteCode = makeInviteCode();
    while (store.circles.some((item) => item.inviteCode === inviteCode)) inviteCode = makeInviteCode();
    const circle: FamilyCircle = {
      id: `circle-${randomBytes(6).toString("hex")}`,
      inviteCode,
      parentId: input.parentId,
      parentName: input.parentName,
      childId: null,
      childName: input.childName,
      childStatus: "none",
      teacherId: null,
      teacherName: null,
      teacherStatus: "none",
      focus: input.focus,
      familyNote: input.familyNote,
      paused: false,
      createdAt: Date.now(),
    };
    store.circles.push(circle);
    this.save();
    return this.snapshot(circle);
  }

  async join(circleId: string, userId: number, role: "child" | "teacher", displayName: string): Promise<boolean> {
    const circle = this.load().circles.find((item) => item.id === circleId);
    if (!circle) return false;
    if (role === "teacher") {
      if (circle.teacherId !== null && circle.teacherId !== userId) return false;
      circle.teacherId = userId;
      circle.teacherName = displayName;
      circle.teacherStatus = "pending";
    } else {
      if (circle.childId !== null && circle.childId !== userId) return false;
      circle.childId = userId;
      circle.childName = displayName;
      circle.childStatus = "pending";
    }
    this.save();
    return true;
  }

  async setConsent(circleId: string, target: "child" | "teacher", approve: boolean): Promise<void> {
    const circle = this.load().circles.find((item) => item.id === circleId);
    if (!circle) return;
    if (target === "teacher") circle.teacherStatus = approve ? "approved" : "rejected";
    else circle.childStatus = approve ? "approved" : "rejected";
    this.save();
  }

  async updateSettings(circleId: string, patch: { focus?: string[]; familyNote?: string; paused?: boolean }): Promise<void> {
    const circle = this.load().circles.find((item) => item.id === circleId);
    if (!circle) return;
    if (patch.focus) circle.focus = patch.focus;
    if (typeof patch.familyNote === "string") circle.familyNote = patch.familyNote;
    if (typeof patch.paused === "boolean") circle.paused = patch.paused;
    this.save();
  }

  async addSubmission(submission: RecitationSubmission): Promise<void> {
    this.load().submissions.push(submission);
    this.save();
  }

  async reviewSubmission(circleId: string, submissionId: string, teacherNote: string): Promise<RecitationSubmission | null> {
    const submission = this.load().submissions.find((item) => item.id === submissionId && item.circleId === circleId);
    if (!submission) return null;
    submission.status = "reviewed";
    submission.teacherNote = teacherNote;
    submission.reviewedAt = Date.now();
    this.save();
    return submission;
  }

  async listSubmissions(circleId: string): Promise<RecitationSubmission[]> {
    return this.load().submissions.filter((item) => item.circleId === circleId).sort((a, b) => b.createdAt - a.createdAt);
  }
}

/* ------------------------------------------------------------------ */
/* Store selection                                                     */
/* ------------------------------------------------------------------ */

let jsonStore: JsonFamilyCircleStore | null = null;

function jsonSingleton(): JsonFamilyCircleStore {
  if (!jsonStore) jsonStore = new JsonFamilyCircleStore();
  return jsonStore;
}

let injectedStore: FamilyCircleStore | null = null;
let pgStorePromise: Promise<FamilyCircleStore> | null = null;

async function resolveStore(): Promise<FamilyCircleStore> {
  if (injectedStore) return injectedStore;
  if (getPersistenceMode() === "postgres") {
    if (!pgStorePromise) {
      pgStorePromise = import("./pg-family-circle.js").then((module) => new module.PgFamilyCircleStore());
    }
    return pgStorePromise;
  }
  return jsonSingleton();
}

/** Test hook: point the routes at a custom store (or null to restore). */
export function setFamilyCircleStore(store: FamilyCircleStore | null): void {
  injectedStore = store;
}

export function resetStoreForTests(): void {
  injectedStore = null;
  pgStorePromise = null;
  jsonSingleton().reset();
}

/* ------------------------------------------------------------------ */
/* Role-scoped view                                                    */
/* ------------------------------------------------------------------ */

function roleOf(circle: FamilyCircle, userId: number): "parent" | "child" | "teacher" | null {
  if (circle.parentId === userId) return "parent";
  if (circle.childId === userId && circle.childStatus === "approved") return "child";
  if (circle.teacherId === userId && circle.teacherStatus === "approved") return "teacher";
  return null;
}

/** The view a given user is allowed to see (teacher gets nothing before consent). */
function viewFor(snapshot: CircleSnapshot, userId: number) {
  const { circle } = snapshot;
  const role = roleOf(circle, userId);
  if (!role) return null;
  const submissions = snapshot.submissions.filter((item) => (role === "child" ? item.childId === userId : true));
  return {
    role,
    circle: {
      id: circle.id,
      inviteCode: role === "parent" ? circle.inviteCode : undefined,
      parentName: circle.parentName,
      childName: circle.childName,
      childStatus: circle.childStatus,
      teacherName: circle.teacherName,
      teacherStatus: circle.teacherStatus,
      focus: circle.focus,
      familyNote: circle.familyNote,
      paused: circle.paused,
      createdAt: circle.createdAt,
    },
    submissions,
  };
}

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

const wrap = (handler: (req: AuthedRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    handler(req as AuthedRequest, res).catch(next);
  };

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

export function registerFamilyCircleRoutes(
  app: Express,
  authenticateToken: (req: Request, res: Response, next: NextFunction) => void,
): void {
  const authed = (handler: (req: AuthedRequest, res: Response) => Promise<unknown>) => [
    authenticateToken,
    wrap(handler),
  ];

  // GET current user's circle (role-scoped view)
  app.get("/api/mihrab/circle", ...authed(async (req, res) => {
    const userId = req.user!.userId;
    const store = await resolveStore();
    const snapshot = await store.findForUser(userId);
    if (!snapshot) return res.json({ view: null });
    const view = viewFor(snapshot, userId);
    if (view) return res.json({ view });
    const { circle } = snapshot;
    const pending =
      circle.teacherId === userId
        ? { role: "teacher", status: circle.teacherStatus }
        : circle.childId === userId
          ? { role: "child", status: circle.childStatus }
          : null;
    return res.json({ view: null, pending });
  }));

  // POST create a circle (parent)
  app.post("/api/mihrab/circle", ...authed(async (req, res) => {
    const userId = req.user!.userId;
    const username = req.user!.username;
    const body = (req.body ?? {}) as { childName?: string; focus?: string[]; familyNote?: string };
    const store = await resolveStore();
    const existing = await store.findParentCircle(userId);
    if (existing) return res.status(409).json({ message: "لديك حلقة قائمة بالفعل." });
    const snapshot = await store.createCircle({
      parentId: userId,
      parentName: username,
      childName: typeof body.childName === "string" ? body.childName.trim().slice(0, 60) || null : null,
      focus: Array.isArray(body.focus) ? body.focus.filter((v): v is string => typeof v === "string").slice(0, 8) : [],
      familyNote: typeof body.familyNote === "string" ? body.familyNote.trim().slice(0, 200) : "",
    });
    return res.status(201).json({ view: viewFor(snapshot, userId) });
  }));

  // POST join with invite code (teacher or child) → pending parent consent
  app.post("/api/mihrab/circle/join", ...authed(async (req, res) => {
    const userId = req.user!.userId;
    const username = req.user!.username;
    const body = (req.body ?? {}) as { code?: string; role?: string; displayName?: string };
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    const role = body.role === "teacher" || body.role === "child" ? body.role : null;
    if (!code || !role) return res.status(400).json({ message: "رمز الدعوة والدور مطلوبان." });
    const store = await resolveStore();
    const circle = await store.findByInvite(code);
    if (!circle) return res.status(404).json({ message: "رمز الدعوة غير صحيح." });
    if (circle.parentId === userId) return res.status(409).json({ message: "أنت ولي الأمر في هذه الحلقة." });
    const name = (typeof body.displayName === "string" && body.displayName.trim()) || username;
    const ok = await store.join(circle.id, userId, role, name.slice(0, 60));
    if (!ok) {
      return res.status(409).json({
        message: role === "teacher" ? "الحلقة مرتبطة بمعلم آخر." : "الحلقة مرتبطة بطفل آخر.",
      });
    }
    return res.json({ pending: { role, status: "pending" } });
  }));

  // POST consent (parent only) → approve/reject a pending link
  app.post("/api/mihrab/circle/consent", ...authed(async (req, res) => {
    const userId = req.user!.userId;
    const body = (req.body ?? {}) as { target?: string; approve?: boolean };
    const target = body.target === "teacher" || body.target === "child" ? body.target : null;
    if (!target) return res.status(400).json({ message: "الهدف مطلوب (teacher أو child)." });
    const store = await resolveStore();
    const snapshot = await store.findParentCircle(userId);
    if (!snapshot) return res.status(403).json({ message: "الموافقة من ولي الأمر فقط." });
    if (target === "teacher" && snapshot.circle.teacherId === null) {
      return res.status(409).json({ message: "لا يوجد معلم مرتبط بعد." });
    }
    if (target === "child" && snapshot.circle.childId === null) {
      return res.status(409).json({ message: "لا يوجد طفل مرتبط بعد." });
    }
    await store.setConsent(snapshot.circle.id, target, Boolean(body.approve));
    const fresh = await store.findParentCircle(userId);
    return res.json({ view: fresh ? viewFor(fresh, userId) : null });
  }));

  // POST update circle settings (parent): focus, family note, pause
  app.post("/api/mihrab/circle/settings", ...authed(async (req, res) => {
    const userId = req.user!.userId;
    const body = (req.body ?? {}) as { focus?: string[]; familyNote?: string; paused?: boolean };
    const store = await resolveStore();
    const snapshot = await store.findParentCircle(userId);
    if (!snapshot) return res.status(403).json({ message: "إعدادات الحلقة لولي الأمر فقط." });
    await store.updateSettings(snapshot.circle.id, {
      focus: Array.isArray(body.focus) ? body.focus.filter((v): v is string => typeof v === "string").slice(0, 8) : undefined,
      familyNote: typeof body.familyNote === "string" ? body.familyNote.trim().slice(0, 200) : undefined,
      paused: typeof body.paused === "boolean" ? body.paused : undefined,
    });
    const fresh = await store.findParentCircle(userId);
    return res.json({ view: fresh ? viewFor(fresh, userId) : null });
  }));

  // POST submission (approved child only)
  app.post("/api/mihrab/circle/submissions", ...authed(async (req, res) => {
    const userId = req.user!.userId;
    const body = (req.body ?? {}) as { surah?: number; ayahFrom?: number; ayahTo?: number; note?: string };
    const surah = Number(body.surah);
    const ayahFrom = Number(body.ayahFrom);
    const ayahTo = Number(body.ayahTo);
    if (!Number.isInteger(surah) || surah < 1 || surah > 114 || !Number.isInteger(ayahFrom) || ayahFrom < 1 || !Number.isInteger(ayahTo) || ayahTo < ayahFrom) {
      return res.status(400).json({ message: "نطاق السورة والآيات غير صالح." });
    }
    const store = await resolveStore();
    const snapshot = await store.findForUser(userId);
    const circle = snapshot && snapshot.circle.childId === userId && snapshot.circle.childStatus === "approved" ? snapshot.circle : null;
    if (!circle) return res.status(403).json({ message: "التسميع متاح للطفل بعد موافقة ولي الأمر." });
    const submission: RecitationSubmission = {
      id: `sub-${randomBytes(6).toString("hex")}`,
      circleId: circle.id,
      childId: userId,
      surah,
      ayahFrom,
      ayahTo,
      note: typeof body.note === "string" ? body.note.trim().slice(0, 200) : "",
      status: "pending",
      teacherNote: null,
      createdAt: Date.now(),
      reviewedAt: null,
    };
    await store.addSubmission(submission);
    return res.status(201).json({ submission });
  }));

  // POST review (approved teacher only)
  app.post("/api/mihrab/circle/review", ...authed(async (req, res) => {
    const userId = req.user!.userId;
    const body = (req.body ?? {}) as { submissionId?: string; teacherNote?: string };
    const store = await resolveStore();
    const snapshot = await store.findForUser(userId);
    const circle = snapshot && snapshot.circle.teacherId === userId && snapshot.circle.teacherStatus === "approved" ? snapshot.circle : null;
    if (!circle) return res.status(403).json({ message: "المراجعة للمعلم بعد موافقة ولي الأمر." });
    const teacherNote = typeof body.teacherNote === "string" ? body.teacherNote.trim().slice(0, 200) : "";
    const submission = await store.reviewSubmission(circle.id, String(body.submissionId ?? ""), teacherNote);
    if (!submission) return res.status(404).json({ message: "التسميع غير موجود." });
    return res.json({ submission });
  }));

  // GET report (parent or approved teacher), JSON or CSV
  app.get("/api/mihrab/circle/report", ...authed(async (req, res) => {
    const userId = req.user!.userId;
    const store = await resolveStore();
    const snapshot = await store.findForUser(userId);
    const circle = snapshot
      ? snapshot.circle.parentId === userId
        ? snapshot.circle
        : snapshot.circle.teacherId === userId && snapshot.circle.teacherStatus === "approved"
          ? snapshot.circle
          : null
      : null;
    if (!circle) return res.status(403).json({ message: "التقرير لولي الأمر أو المعلم المعتمد فقط." });
    const submissions = await store.listSubmissions(circle.id);
    if (req.query.format === "csv") {
      const rows = [
        "id,surah,ayahFrom,ayahTo,status,note,teacherNote,createdAt,reviewedAt",
        ...submissions.map((item) =>
          [
            item.id,
            item.surah,
            item.ayahFrom,
            item.ayahTo,
            item.status,
            csvCell(item.note),
            csvCell(item.teacherNote ?? ""),
            new Date(item.createdAt).toISOString(),
            item.reviewedAt ? new Date(item.reviewedAt).toISOString() : "",
          ].join(","),
        ),
      ];
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="circle-report-${circle.id}.csv"`);
      return res.send("\uFEFF" + rows.join("\n"));
    }
    return res.json({
      circle: {
        childName: circle.childName,
        teacherName: circle.teacherName,
        focus: circle.focus,
        familyNote: circle.familyNote,
        paused: circle.paused,
      },
      submissions,
      summary: {
        total: submissions.length,
        pending: submissions.filter((item) => item.status === "pending").length,
        reviewed: submissions.filter((item) => item.status === "reviewed").length,
      },
    });
  }));
}