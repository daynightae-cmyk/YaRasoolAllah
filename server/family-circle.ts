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
 * Persistence: a JSON file under `data/` (outside git; override with
 * FAMILY_CIRCLE_FILE) — the same pattern as the identity store in dev/CI.
 */
import type { Express, Request, Response, NextFunction } from "express";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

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
  /** The juz/surah focus chosen by the parent (plain labels, no invented counts). */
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

interface CircleStore {
  circles: FamilyCircle[];
  submissions: RecitationSubmission[];
}

type AuthedRequest = Request & { user?: { userId: number; username: string } };

function storePath(): string {
  return process.env.FAMILY_CIRCLE_FILE?.trim() || path.resolve(process.cwd(), "data", "family-circle.json");
}

function readStore(): CircleStore {
  try {
    const raw = fs.readFileSync(storePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<CircleStore>;
    return {
      circles: Array.isArray(parsed.circles) ? parsed.circles : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
    };
  } catch {
    return { circles: [], submissions: [] };
  }
}

function writeStore(store: CircleStore): void {
  try {
    const file = storePath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(store, null, 2), "utf8");
  } catch {
    /* storage unavailable: the in-memory store still serves this process */
  }
}

let memory: CircleStore | null = null;

function load(): CircleStore {
  if (!memory) memory = readStore();
  return memory;
}

function save(store: CircleStore): void {
  memory = store;
  writeStore(store);
}

function resetStoreForTests(): void {
  memory = null;
}

function makeInviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(4);
  let code = "";
  for (let i = 0; i < 4; i += 1) code += alphabet[bytes[i] % alphabet.length];
  return `KNX-${code}`;
}

function roleOf(circle: FamilyCircle, userId: number): "parent" | "child" | "teacher" | null {
  if (circle.parentId === userId) return "parent";
  if (circle.childId === userId && circle.childStatus === "approved") return "child";
  if (circle.teacherId === userId && circle.teacherStatus === "approved") return "teacher";
  return null;
}

/** The view a given user is allowed to see (teacher gets nothing before consent). */
function viewFor(circle: FamilyCircle, userId: number, store: CircleStore) {
  const role = roleOf(circle, userId);
  if (!role) return null;
  const submissions = store.submissions
    .filter((item) => item.circleId === circle.id)
    .filter((item) => (role === "child" ? item.childId === userId : true))
    .sort((a, b) => b.createdAt - a.createdAt);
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

function findCircleForUser(store: CircleStore, userId: number): FamilyCircle | null {
  return (
    store.circles.find((circle) => roleOf(circle, userId) !== null) ??
    store.circles.find((circle) => circle.parentId === userId) ??
    store.circles.find((circle) => circle.childId === userId || circle.teacherId === userId) ??
    null
  );
}

export function registerFamilyCircleRoutes(app: Express, authenticateToken: (req: Request, res: Response, next: NextFunction) => void): void {
  const authed = (handler: (req: AuthedRequest, res: Response) => void) => [
    authenticateToken,
    (req: Request, res: Response) => handler(req as AuthedRequest, res),
  ];

  // GET current user's circle (role-scoped view)
  app.get("/api/mihrab/circle", ...authed((req, res) => {
    const userId = req.user!.userId;
    const store = load();
    const circle = findCircleForUser(store, userId);
    if (!circle) return res.json({ view: null });
    // A pending teacher/child sees only their own link status, never the data.
    const view = viewFor(circle, userId, store);
    if (view) return res.json({ view });
    const pending =
      circle.teacherId === userId
        ? { role: "teacher", status: circle.teacherStatus }
        : circle.childId === userId
          ? { role: "child", status: circle.childStatus }
          : null;
    return res.json({ view: null, pending });
  }));

  // POST create a circle (parent)
  app.post("/api/mihrab/circle", ...authed((req, res) => {
    const userId = req.user!.userId;
    const username = req.user!.username;
    const body = (req.body ?? {}) as { childName?: string; focus?: string[]; familyNote?: string };
    const store = load();
    const existing = store.circles.find((circle) => circle.parentId === userId);
    if (existing) return res.status(409).json({ message: "لديك حلقة قائمة بالفعل." });
    const circle: FamilyCircle = {
      id: `circle-${randomBytes(6).toString("hex")}`,
      inviteCode: makeInviteCode(),
      parentId: userId,
      parentName: username,
      childId: null,
      childName: typeof body.childName === "string" ? body.childName.trim().slice(0, 60) || null : null,
      childStatus: "none",
      teacherId: null,
      teacherName: null,
      teacherStatus: "none",
      focus: Array.isArray(body.focus) ? body.focus.filter((v): v is string => typeof v === "string").slice(0, 8) : [],
      familyNote: typeof body.familyNote === "string" ? body.familyNote.trim().slice(0, 200) : "",
      paused: false,
      createdAt: Date.now(),
    };
    store.circles.push(circle);
    save(store);
    return res.status(201).json({ view: viewFor(circle, userId, store) });
  }));

  // POST join with invite code (teacher or child) → pending parent consent
  app.post("/api/mihrab/circle/join", ...authed((req, res) => {
    const userId = req.user!.userId;
    const username = req.user!.username;
    const body = (req.body ?? {}) as { code?: string; role?: string; displayName?: string };
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    const role = body.role === "teacher" || body.role === "child" ? body.role : null;
    if (!code || !role) return res.status(400).json({ message: "رمز الدعوة والدور مطلوبان." });
    const store = load();
    const circle = store.circles.find((item) => item.inviteCode === code);
    if (!circle) return res.status(404).json({ message: "رمز الدعوة غير صحيح." });
    if (circle.parentId === userId) return res.status(409).json({ message: "أنت ولي الأمر في هذه الحلقة." });
    const name = (typeof body.displayName === "string" && body.displayName.trim()) || username;
    if (role === "teacher") {
      if (circle.teacherId !== null && circle.teacherId !== userId) {
        return res.status(409).json({ message: "الحلقة مرتبطة بمعلم آخر." });
      }
      circle.teacherId = userId;
      circle.teacherName = name.slice(0, 60);
      circle.teacherStatus = "pending";
    } else {
      if (circle.childId !== null && circle.childId !== userId) {
        return res.status(409).json({ message: "الحلقة مرتبطة بطفل آخر." });
      }
      circle.childId = userId;
      circle.childName = name.slice(0, 60);
      circle.childStatus = "pending";
    }
    save(store);
    return res.json({ pending: { role, status: "pending" } });
  }));

  // POST consent (parent only) → approve/reject a pending link
  app.post("/api/mihrab/circle/consent", ...authed((req, res) => {
    const userId = req.user!.userId;
    const body = (req.body ?? {}) as { target?: string; approve?: boolean };
    const target = body.target === "teacher" || body.target === "child" ? body.target : null;
    if (!target) return res.status(400).json({ message: "الهدف مطلوب (teacher أو child)." });
    const store = load();
    const circle = store.circles.find((item) => item.parentId === userId);
    if (!circle) return res.status(403).json({ message: "الموافقة من ولي الأمر فقط." });
    if (target === "teacher") {
      if (circle.teacherId === null) return res.status(409).json({ message: "لا يوجد معلم مرتبط بعد." });
      circle.teacherStatus = body.approve ? "approved" : "rejected";
    } else {
      if (circle.childId === null) return res.status(409).json({ message: "لا يوجد طفل مرتبط بعد." });
      circle.childStatus = body.approve ? "approved" : "rejected";
    }
    save(store);
    return res.json({ view: viewFor(circle, userId, store) });
  }));

  // POST update circle settings (parent): focus, family note, pause
  app.post("/api/mihrab/circle/settings", ...authed((req, res) => {
    const userId = req.user!.userId;
    const body = (req.body ?? {}) as { focus?: string[]; familyNote?: string; paused?: boolean };
    const store = load();
    const circle = store.circles.find((item) => item.parentId === userId);
    if (!circle) return res.status(403).json({ message: "إعدادات الحلقة لولي الأمر فقط." });
    if (Array.isArray(body.focus)) circle.focus = body.focus.filter((v): v is string => typeof v === "string").slice(0, 8);
    if (typeof body.familyNote === "string") circle.familyNote = body.familyNote.trim().slice(0, 200);
    if (typeof body.paused === "boolean") circle.paused = body.paused;
    save(store);
    return res.json({ view: viewFor(circle, userId, store) });
  }));

  // POST submission (approved child only)
  app.post("/api/mihrab/circle/submissions", ...authed((req, res) => {
    const userId = req.user!.userId;
    const body = (req.body ?? {}) as { surah?: number; ayahFrom?: number; ayahTo?: number; note?: string };
    const surah = Number(body.surah);
    const ayahFrom = Number(body.ayahFrom);
    const ayahTo = Number(body.ayahTo);
    if (!Number.isInteger(surah) || surah < 1 || surah > 114 || !Number.isInteger(ayahFrom) || ayahFrom < 1 || !Number.isInteger(ayahTo) || ayahTo < ayahFrom) {
      return res.status(400).json({ message: "نطاق السورة والآيات غير صالح." });
    }
    const store = load();
    const circle = store.circles.find((item) => item.childId === userId && item.childStatus === "approved");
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
    store.submissions.push(submission);
    save(store);
    return res.status(201).json({ submission });
  }));

  // POST review (approved teacher only)
  app.post("/api/mihrab/circle/review", ...authed((req, res) => {
    const userId = req.user!.userId;
    const body = (req.body ?? {}) as { submissionId?: string; teacherNote?: string };
    const store = load();
    const circle = store.circles.find((item) => item.teacherId === userId && item.teacherStatus === "approved");
    if (!circle) return res.status(403).json({ message: "المراجعة للمعلم بعد موافقة ولي الأمر." });
    const submission = store.submissions.find((item) => item.id === body.submissionId && item.circleId === circle.id);
    if (!submission) return res.status(404).json({ message: "التسميع غير موجود." });
    submission.status = "reviewed";
    submission.teacherNote = typeof body.teacherNote === "string" ? body.teacherNote.trim().slice(0, 200) : null;
    submission.reviewedAt = Date.now();
    save(store);
    return res.json({ submission });
  }));

  // GET report (parent or approved teacher), JSON or CSV
  app.get("/api/mihrab/circle/report", ...authed((req, res) => {
    const userId = req.user!.userId;
    const store = load();
    const circle = store.circles.find(
      (item) => item.parentId === userId || (item.teacherId === userId && item.teacherStatus === "approved"),
    );
    if (!circle) return res.status(403).json({ message: "التقرير لولي الأمر أو المعلم المعتمد فقط." });
    const submissions = store.submissions
      .filter((item) => item.circleId === circle.id)
      .sort((a, b) => b.createdAt - a.createdAt);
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

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export { resetStoreForTests };