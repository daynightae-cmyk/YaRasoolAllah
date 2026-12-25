/**
 * B08 «حلقة العائلة والمعلّم» — /mihrab/hifz/circle
 *
 * Owner reference «لوحة حلقة العائلة والمعلّم.png»:
 *  - hero: «حلقة العائلة والمعلّم» + «التلقّي الحيّ» and the role orbit
 *    (المعلّم / الطفل / ولي الأمر) around the book;
 *  - «دعوة معلم جديد» panel with the real invite code + copy + consent status;
 *  - «لوحة المعلّم» panel: linked teacher status, submissions to review,
 *    the review note + «وثّق التسميع»;
 *  - «لوحة ولي الأمر» panel: real submission counts + consent controls;
 *  - «حلقة العائلة» panel: the parent's focus list, family note, pause;
 *  - «تقرير المعلّم» panel: real CSV download + print-to-PDF + encouragement
 *    phrases that fill the teacher note;
 *  - the footer disclosure: the app helps the family/teacher and never
 *    replaces oral transmission (التلقّي والمشافهة).
 *
 * Auth: the circle is personal data — sign-in is required (the page links to
 * /access). The server enforces every role rule; the UI only renders what the
 * server returned.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { apiUrl } from "@/lib/api-origin";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-circle.module.css";

interface CircleView {
  role: "parent" | "child" | "teacher";
  circle: {
    id: string;
    inviteCode?: string;
    parentName: string;
    childName: string | null;
    childStatus: "none" | "pending" | "approved" | "rejected";
    teacherName: string | null;
    teacherStatus: "none" | "pending" | "approved" | "rejected";
    focus: string[];
    familyNote: string;
    paused: boolean;
    createdAt: number;
  };
  submissions: Submission[];
}

interface Submission {
  id: string;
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

const FOCUS_OPTIONS = ["الفاتحة", "البقرة", "آل عمران", "الكهف", "يس", "الملك", "جزء عمّ"] as const;

const ENCOURAGEMENTS = ["بارك الله فيكم", "أحسنتم", "مستمرون بإذن الله"] as const;

async function circleFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(path), {
    ...init,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const payload = (await res.json().catch(() => ({}))) as T & { message?: string };
  if (!res.ok) throw new Error(payload.message ?? `request_failed_${res.status}`);
  return payload;
}

function surahName(number: number): string {
  return QURAN_CHAPTERS.find((item) => item.number === number)?.arabicName ?? String(number);
}

function formatDate(at: number): string {
  try {
    return new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short" }).format(new Date(at));
  } catch {
    return new Date(at).toLocaleString();
  }
}

export default function MihrabCirclePage() {
  const { user, loading: authLoading } = useAuth();
  const [view, setView] = useState<CircleView | null>(null);
  const [pending, setPending] = useState<{ role: string; status: string } | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [childName, setChildName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [joinRole, setJoinRole] = useState<"teacher" | "child">("teacher");
  const [joinName, setJoinName] = useState("");
  const [familyNote, setFamilyNote] = useState("");
  const [focus, setFocus] = useState<string[]>([]);
  const [subSurah, setSubSurah] = useState(2);
  const [subFrom, setSubFrom] = useState(1);
  const [subTo, setSubTo] = useState(5);
  const [subNote, setSubNote] = useState("");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const loadCircle = useCallback(async () => {
    setState("loading");
    setError("");
    try {
      const result = await circleFetch<{ view: CircleView | null; pending?: { role: string; status: string } | null }>(
        "/api/mihrab/circle",
      );
      setView(result.view);
      setPending(result.pending ?? null);
      if (result.view) {
        setFamilyNote(result.view.circle.familyNote);
        setFocus(result.view.circle.focus);
      }
      setState("ready");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "تعذّر قراءة الحلقة.");
      setState("error");
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setView(null);
      setState("ready");
      return;
    }
    void loadCircle();
  }, [authLoading, user, loadCircle]);

  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true);
    setNotice("");
    try {
      await fn();
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : "تعذّر تنفيذ الطلب.");
    } finally {
      setBusy(false);
    }
  }, []);

  const createCircle = useCallback(() => run(async () => {
    const result = await circleFetch<{ view: CircleView }>("/api/mihrab/circle", {
      method: "POST",
      body: JSON.stringify({ childName, focus, familyNote }),
    });
    setView(result.view);
    setPending(null);
    setNotice("تم إنشاء الحلقة — شارك رمز الدعوة مع المعلم والطفل.");
  }), [run, childName, focus, familyNote]);

  const joinCircle = useCallback(() => run(async () => {
    const result = await circleFetch<{ pending: { role: string; status: string } }>("/api/mihrab/circle/join", {
      method: "POST",
      body: JSON.stringify({ code: joinCode, role: joinRole, displayName: joinName }),
    });
    setPending(result.pending);
    setNotice("أُرسل الطلب — بانتظار موافقة ولي الأمر.");
  }), [run, joinCode, joinRole, joinName]);

  const consent = useCallback((target: "teacher" | "child", approve: boolean) => run(async () => {
    const result = await circleFetch<{ view: CircleView }>("/api/mihrab/circle/consent", {
      method: "POST",
      body: JSON.stringify({ target, approve }),
    });
    setView(result.view);
    setNotice(approve ? "تمت الموافقة من ولي الأمر." : "تم رفض الربط.");
  }), [run]);

  const saveSettings = useCallback(() => run(async () => {
    const result = await circleFetch<{ view: CircleView }>("/api/mihrab/circle/settings", {
      method: "POST",
      body: JSON.stringify({ focus, familyNote }),
    });
    setView(result.view);
    setNotice("حُفظت إعدادات الحلقة.");
  }), [run, focus, familyNote]);

  const togglePause = useCallback(() => run(async () => {
    if (!view) return;
    const result = await circleFetch<{ view: CircleView }>("/api/mihrab/circle/settings", {
      method: "POST",
      body: JSON.stringify({ paused: !view.circle.paused }),
    });
    setView(result.view);
  }), [run, view]);

  const submitRecitation = useCallback(() => run(async () => {
    await circleFetch<{ submission: Submission }>("/api/mihrab/circle/submissions", {
      method: "POST",
      body: JSON.stringify({ surah: subSurah, ayahFrom: subFrom, ayahTo: subTo, note: subNote }),
    });
    setSubNote("");
    setNotice("تم إرسال التسميع إلى المعلم.");
    await loadCircle();
  }), [run, subSurah, subFrom, subTo, subNote, loadCircle]);

  const reviewSubmission = useCallback((submissionId: string) => run(async () => {
    await circleFetch<{ submission: Submission }>("/api/mihrab/circle/review", {
      method: "POST",
      body: JSON.stringify({ submissionId, teacherNote: reviewNotes[submissionId] ?? "" }),
    });
    setNotice("وُثّق التسميع.");
    await loadCircle();
  }), [run, reviewNotes, loadCircle]);

  const copyCode = useCallback(async () => {
    const code = view?.circle.inviteCode;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setNotice("نُسخ رمز الدعوة.");
    } catch {
      setNotice(`رمز الدعوة: ${code}`);
    }
  }, [view]);

  const downloadReport = useCallback(async (format: "csv" | "json") => {
    try {
      const res = await fetch(apiUrl(`/api/mihrab/circle/report?format=${format}`), { credentials: "same-origin" });
      if (!res.ok) throw new Error("تعذّر تنزيل التقرير.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `circle-report.${format}`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : "تعذّر تنزيل التقرير.");
    }
  }, []);

  const counts = useMemo(() => {
    const list = view?.submissions ?? [];
    return {
      total: list.length,
      pending: list.filter((item) => item.status === "pending").length,
      reviewed: list.filter((item) => item.status === "reviewed").length,
    };
  }, [view]);

  const role = view?.role ?? null;

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-circle" dir="rtl" lang="ar">
      {/* ---- Hero ---- */}
      <header className={styles.hero}>
        <svg className={styles.heroArt} viewBox="0 0 1200 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b08Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#03201a" />
              <stop offset="1" stopColor="#0a3a2b" />
            </linearGradient>
            <linearGradient id="b08Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe1a6" />
              <stop offset="1" stopColor="#e0902a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="240" fill="url(#b08Sky)" />
          <g fill="#0d3b2c">
            <rect x="0" y="190" width="1200" height="50" />
            {[90, 210, 340, 470, 730, 860, 990, 1110].map((x, i) => (
              <g key={x}>
                <rect x={x - 24} y={146 - (i % 2) * 16} width="48" height="52" />
                <path d={`M${x - 32} ${146 - (i % 2) * 16}q32 -46 64 0z`} fill="url(#b08Gold)" opacity="0.5" />
              </g>
            ))}
          </g>
        </svg>
        <MihrabPlate name="circle-hero" position="50% 50%" />
        <div className={styles.heroText}>
          <h1>حلقة العائلة والمعلّم</h1>
          <p>التلقّي الحيّ</p>
        </div>

        {/* The role orbit */}
        <div className={styles.orbit} aria-hidden="true">
          <svg viewBox="0 0 420 200" className={styles.orbitSvg}>
            <defs>
              <radialGradient id="b08Glow" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="#ffd685" stopOpacity="0.4" />
                <stop offset="1" stopColor="#ffd685" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="210" cy="100" rx="190" ry="90" fill="url(#b08Glow)" />
            <ellipse cx="210" cy="100" rx="160" ry="74" fill="none" stroke="#ffd685" strokeWidth="1.6" opacity="0.7" />
            <ellipse cx="210" cy="100" rx="120" ry="55" fill="none" stroke="#ffd685" strokeWidth="1" opacity="0.4" />
            <circle cx="210" cy="100" r="30" fill="#0a3a2b" stroke="#ffd685" strokeWidth="2" />
            <path d="M196 100l14 -10 14 10 -14 10z" fill="#ffd685" opacity="0.9" />
            <circle cx="210" cy="30" r="24" fill="#14543c" stroke="#ffd685" strokeWidth="2" />
            <circle cx="60" cy="120" r="24" fill="#14543c" stroke="#ffd685" strokeWidth="2" />
            <circle cx="360" cy="120" r="24" fill="#14543c" stroke="#ffd685" strokeWidth="2" />
            <text x="210" y="34" textAnchor="middle" fill="#ffe9b5" fontSize="14">م</text>
            <text x="60" y="124" textAnchor="middle" fill="#ffe9b5" fontSize="14">ط</text>
            <text x="360" y="124" textAnchor="middle" fill="#ffe9b5" fontSize="14">و</text>
          </svg>
          <p className={styles.orbitCaptions}>
            <span>المعلّم</span>
            <span>الطفل</span>
            <span>ولي الأمر</span>
          </p>
        </div>
      </header>

      {/* ---- Sign-in required ---- */}
      {!user ? (
        <section className={styles.signInPanel}>
          <h2>هذه المساحة الشخصية تحتاج حسابًا</h2>
          <p>
            الحلقة العائلية بيانات خاصة: الدخول مطلوب لحفظ التقدّم وإدارة الدعوات والصلاحيات.
            القراءة والاستماع والمحتوى العام تظل متاحة دون حساب.
          </p>
          <Link href="/access" className={styles.goldBtn}>الدخول إلى بوابة الحساب</Link>
        </section>
      ) : state === "loading" ? (
        <p className={styles.status} role="status">جارٍ تحميل الحلقة…</p>
      ) : state === "error" ? (
        <div className={styles.status} role="alert">
          {error}
          <button type="button" className={styles.ghostBtn} onClick={() => void loadCircle()}>إعادة المحاولة</button>
        </div>
      ) : (
        <>
          {notice ? <p className={styles.notice} role="status">{notice}</p> : null}

          {/* ---- No circle yet: create or join ---- */}
          {!view ? (
            <div className={styles.onboardRow}>
              {pending ? (
                <section className={styles.invitePanel}>
                  <h2>طلبك بانتظار موافقة ولي الأمر</h2>
                  <p className={styles.note}>
                    دورك المطلوب: {pending.role === "teacher" ? "معلم" : "طفل"}. لا ترى أي بيانات قبل الموافقة.
                  </p>
                  <button type="button" className={styles.ghostBtn} onClick={() => void loadCircle()}>تحديث الحالة</button>
                </section>
              ) : (
                <>
                  <section className={styles.createPanel} aria-labelledby="circle-create-title">
                    <h2 id="circle-create-title">إنشاء حلقة عائلية (ولي الأمر)</h2>
                    <label className={styles.field}>
                      اسم الطفل
                      <input value={childName} onChange={(event) => setChildName(event.target.value)} placeholder="اكتب اسم الطفل" />
                    </label>
                    <fieldset className={styles.focusField}>
                      <legend>أجزاء الحفظ المخصصة</legend>
                      {FOCUS_OPTIONS.map((option) => (
                        <label key={option} className={styles.checkLabel}>
                          <input
                            type="checkbox"
                            checked={focus.includes(option)}
                            onChange={(event) =>
                              setFocus((previous) =>
                                event.target.checked ? [...previous, option] : previous.filter((item) => item !== option),
                              )
                            }
                          />
                          {option}
                        </label>
                      ))}
                    </fieldset>
                    <label className={styles.field}>
                      ملاحظة العائلة
                      <input value={familyNote} onChange={(event) => setFamilyNote(event.target.value)} placeholder="مثال: معًا نحو ختمة مباركة بإذن الله" />
                    </label>
                    <button type="button" className={styles.goldBtn} onClick={() => void createCircle()} disabled={busy} data-circle-create>
                      إنشاء الحلقة ورمز الدعوة
                    </button>
                  </section>

                  <section className={styles.joinPanel} aria-labelledby="circle-join-title">
                    <h2 id="circle-join-title">الانضمام برمز الدعوة</h2>
                    <label className={styles.field}>
                      رمز الدعوة
                      <input value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} placeholder="KNX-XXXX" />
                    </label>
                    <label className={styles.field}>
                      الدور
                      <select value={joinRole} onChange={(event) => setJoinRole(event.target.value as "teacher" | "child")}>
                        <option value="teacher">معلم</option>
                        <option value="child">طفل</option>
                      </select>
                    </label>
                    <label className={styles.field}>
                      الاسم الظاهر
                      <input value={joinName} onChange={(event) => setJoinName(event.target.value)} placeholder="اسمك لدى الحلقة" />
                    </label>
                    <button type="button" className={styles.goldBtn} onClick={() => void joinCircle()} disabled={busy} data-circle-join>
                      إرسال طلب الانضمام
                    </button>
                  </section>
                </>
              )}
            </div>
          ) : (
            <>
              {/* ---- Row 1: invitation + teacher ---- */}
              <div className={styles.topRow}>
                <section className={styles.invitePanel} aria-labelledby="circle-invite-title">
                  <h2 id="circle-invite-title">دعوة معلم جديد</h2>
                  {role === "parent" && view.circle.inviteCode ? (
                    <>
                      <p className={styles.note}>رمز الدعوة</p>
                      <div className={styles.codeRow}>
                        <strong className={styles.code} data-circle-code>{view.circle.inviteCode}</strong>
                        <button type="button" className={styles.ghostBtn} onClick={() => void copyCode()}>نسخ</button>
                      </div>
                    </>
                  ) : (
                    <p className={styles.note}>رمز الدعوة يظهر لولي الأمر فقط.</p>
                  )}
                  <ul className={styles.linkList}>
                    <li>
                      <span>المعلم: {view.circle.teacherName ?? "لم يُربط بعد"}</span>
                      <span className={styles[`state_${view.circle.teacherStatus}`]}>
                        {view.circle.teacherStatus === "approved" ? "✓ تمت الموافقة من ولي الأمر"
                          : view.circle.teacherStatus === "pending" ? "بانتظار موافقة ولي الأمر"
                          : view.circle.teacherStatus === "rejected" ? "مرفوض" : "—"}
                      </span>
                      {role === "parent" && view.circle.teacherStatus === "pending" ? (
                        <span className={styles.consentBtns}>
                          <button type="button" className={styles.goldBtn} onClick={() => void consent("teacher", true)}>موافقة</button>
                          <button type="button" className={styles.ghostBtn} onClick={() => void consent("teacher", false)}>رفض</button>
                        </span>
                      ) : null}
                    </li>
                    <li>
                      <span>الطفل: {view.circle.childName ?? "لم يُربط بعد"}</span>
                      <span className={styles[`state_${view.circle.childStatus}`]}>
                        {view.circle.childStatus === "approved" ? "✓ تمت الموافقة" 
                          : view.circle.childStatus === "pending" ? "بانتظار موافقة ولي الأمر"
                          : view.circle.childStatus === "rejected" ? "مرفوض" : "—"}
                      </span>
                      {role === "parent" && view.circle.childStatus === "pending" ? (
                        <span className={styles.consentBtns}>
                          <button type="button" className={styles.goldBtn} onClick={() => void consent("child", true)}>موافقة</button>
                          <button type="button" className={styles.ghostBtn} onClick={() => void consent("child", false)}>رفض</button>
                        </span>
                      ) : null}
                    </li>
                  </ul>
                </section>

                <section className={styles.teacherPanel} aria-labelledby="circle-teacher-title">
                  <h2 id="circle-teacher-title">لوحة المعلّم</h2>
                  <ul className={styles.countList}>
                    <li><span>التسميعات الواردة</span><b>{counts.total}</b></li>
                    <li><span>بانتظار التوثيق</span><b>{counts.pending}</b></li>
                    <li><span>موثّقة</span><b>{counts.reviewed}</b></li>
                  </ul>
                  {role === "teacher" ? (
                    <p className={styles.note}>اختر تسميعًا من القائمة أدناه، اكتب ملاحظتك، ثم «وثّق التسميع».</p>
                  ) : role === "parent" ? (
                    <p className={styles.note}>
                      {view.circle.teacherStatus === "approved"
                        ? "المعلم مرتبط ويستطيع مراجعة تسميعات الطفل."
                        : "شارك الرمز مع المعلم ليطلب الانضمام، ثم وافق عليه."}
                    </p>
                  ) : (
                    <p className={styles.note}>المعلم يرى تسميعاتك بعد موافقة ولي الأمر.</p>
                  )}
                  <div className={styles.chipRow}>
                    {ENCOURAGEMENTS.map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        className={styles.chip}
                        onClick={() => {
                          const first = view.submissions.find((item) => item.status === "pending");
                          if (first) setReviewNotes((previous) => ({ ...previous, [first.id]: phrase }));
                          setNotice(`رسالة جاهزة: ${phrase}`);
                        }}
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              {/* ---- Row 2: parent + family + report ---- */}
              <div className={styles.midRow}>
                <section className={styles.parentPanel} aria-labelledby="circle-parent-title">
                  <h2 id="circle-parent-title">لوحة ولي الأمر</h2>
                  <ul className={styles.countList}>
                    <li><span>إجمالي التسميعات</span><b>{counts.total}</b></li>
                    <li><span>بانتظار التوثيق</span><b>{counts.pending}</b></li>
                    <li><span>موثّقة</span><b>{counts.reviewed}</b></li>
                  </ul>
                  <p className={styles.note}>
                    {counts.total === 0
                      ? "لا تسميعات بعد — يظهر هنا ما يرسله الطفل فعليًا."
                      : `آخر تسميع: ${formatDate(view.submissions[0].createdAt)} — ${surahName(view.submissions[0].surah)} ${view.submissions[0].ayahFrom}–${view.submissions[0].ayahTo}.`}
                  </p>
                </section>

                <section className={styles.familyPanel} aria-labelledby="circle-family-title">
                  <h2 id="circle-family-title">حلقة العائلة</h2>
                  <p className={styles.note}>دائرة عائلية واحدة .. هدف واحد</p>
                  <fieldset className={styles.focusField}>
                    <legend>أجزاء الحفظ المخصصة</legend>
                    {FOCUS_OPTIONS.map((option) => (
                      <label key={option} className={styles.checkLabel}>
                        <input
                          type="checkbox"
                          checked={focus.includes(option)}
                          disabled={role !== "parent"}
                          onChange={(event) =>
                            setFocus((previous) =>
                              event.target.checked ? [...previous, option] : previous.filter((item) => item !== option),
                            )
                          }
                        />
                        {option}
                      </label>
                    ))}
                  </fieldset>
                  <label className={styles.field}>
                    ملاحظة العائلة
                    <input
                      value={familyNote}
                      disabled={role !== "parent"}
                      onChange={(event) => setFamilyNote(event.target.value)}
                    />
                  </label>
                  {role === "parent" ? (
                    <div className={styles.consentBtns}>
                      <button type="button" className={styles.goldBtn} onClick={() => void saveSettings()} disabled={busy}>
                        حفظ إعدادات الحلقة
                      </button>
                      <button type="button" className={styles.ghostBtn} onClick={() => void togglePause()} disabled={busy}>
                        {view.circle.paused ? "استئناف الحلقة" : "إيقاف الحلقة مؤقتًا"}
                      </button>
                    </div>
                  ) : null}
                  {view.circle.paused ? <p className={styles.note}>الحلقة متوقفة مؤقتًا بقرار ولي الأمر.</p> : null}
                </section>

                <section className={styles.reportPanel} aria-labelledby="circle-report-title">
                  <h2 id="circle-report-title">تقرير المعلّم</h2>
                  <p className={styles.note}>
                    {role === "parent" || role === "teacher"
                      ? "تحميل التقرير بصيغة CSV أو طباعته PDF (بموافقة ولي الأمر المعتمدة)."
                      : "التقرير متاح لولي الأمر والمعلم المعتمد."}
                  </p>
                  {role === "parent" || role === "teacher" ? (
                    <div className={styles.consentBtns}>
                      <button type="button" className={styles.goldBtn} onClick={() => void downloadReport("csv")} data-circle-csv>
                        تنزيل CSV
                      </button>
                      <button type="button" className={styles.ghostBtn} onClick={() => window.print()}>
                        طباعة / PDF
                      </button>
                    </div>
                  ) : null}
                </section>
              </div>

              {/* ---- Child submission form ---- */}
              {role === "child" ? (
                <section className={styles.submitPanel} aria-labelledby="circle-submit-title">
                  <h2 id="circle-submit-title">إرسال تسميع جديد</h2>
                  <div className={styles.submitGrid}>
                    <label className={styles.field}>
                      السورة
                      <select value={subSurah} onChange={(event) => setSubSurah(Number(event.target.value))}>
                        {QURAN_CHAPTERS.map((item) => (
                          <option key={item.number} value={item.number}>{item.number}. {item.arabicName}</option>
                        ))}
                      </select>
                    </label>
                    <label className={styles.field}>
                      من الآية
                      <input type="number" min={1} value={subFrom} onChange={(event) => setSubFrom(Math.max(1, Number(event.target.value) || 1))} />
                    </label>
                    <label className={styles.field}>
                      إلى الآية
                      <input type="number" min={1} value={subTo} onChange={(event) => setSubTo(Math.max(1, Number(event.target.value) || 1))} />
                    </label>
                    <label className={styles.field}>
                      ملاحظة (اختياري)
                      <input value={subNote} onChange={(event) => setSubNote(event.target.value)} placeholder="مثال: تسميع أول البقرة" />
                    </label>
                  </div>
                  <button type="button" className={styles.goldBtn} onClick={() => void submitRecitation()} disabled={busy} data-circle-submit>
                    إرسال التسميع
                  </button>
                </section>
              ) : null}

              {/* ---- Submissions list ---- */}
              <section className={styles.submissionsPanel} aria-labelledby="circle-subs-title">
                <h2 id="circle-subs-title">التسميعات</h2>
                {view.submissions.length === 0 ? (
                  <p className={styles.note}>لا تسميعات بعد.</p>
                ) : (
                  <ul className={styles.submissionList}>
                    {view.submissions.map((item) => (
                      <li key={item.id} className={styles.submissionItem} data-submission-status={item.status}>
                        <div className={styles.submissionHead}>
                          <strong>{surahName(item.surah)} — الآيات {item.ayahFrom}–{item.ayahTo}</strong>
                          <span className={item.status === "reviewed" ? styles.badgeDone : styles.badgePending}>
                            {item.status === "reviewed" ? "موثّق" : "بانتظار التوثيق"}
                          </span>
                        </div>
                        <span className={styles.note}>{formatDate(item.createdAt)}{item.note ? ` — ${item.note}` : ""}</span>
                        {item.teacherNote ? <span className={styles.teacherNote}>ملاحظة المعلم: {item.teacherNote}</span> : null}
                        {role === "teacher" ? (
                          <div className={styles.reviewRow}>
                            <label className={styles.field}>
                              ملاحظة المعلم
                              <input
                                value={reviewNotes[item.id] ?? ""}
                                onChange={(event) => setReviewNotes((previous) => ({ ...previous, [item.id]: event.target.value }))}
                                placeholder="مثال: أحسنت — راعِ المدّ"
                              />
                            </label>
                            <button type="button" className={styles.goldBtn} onClick={() => void reviewSubmission(item.id)} disabled={busy}>
                              وثّق التسميع
                            </button>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </>
      )}

      <footer className={styles.footnote}>
        <p>التطبيق معين للأسرة والمعلم، وليس بديلًا عن التلقي والمشافهة</p>
        <Link href="/mihrab/hifz">العودة إلى محراب الحفظ</Link>
      </footer>
    </main>
  );
}