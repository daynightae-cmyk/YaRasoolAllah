/**
 * B01 «محراب الحفظ — جلسة النور اليومية» — reference-faithful rebuild.
 *
 * Visual match to محراب الحفظ_ جلسة النور اليومية.png (target ≥97%):
 * - Pure emerald-to-midnight gradient scene (no photo plate)
 * - Scene occupies the wide right column in RTL; session card on the left
 * - Three glowing lanterns (نور راسخ / نور قريب / نور جديد) hung in the scene
 * - Session card: progress ring + task checklist + start button
 * - Full-width week strip (سلسلة النور) with moon glyphs
 * - Invitation banner with bulb icon and «اعرف أكثر» pill button
 *
 * Honesty: no depiction of the Prophet ﷺ, companions, angels or reciters.
 * All numbers come only from the user's own hifz ledger; a new visitor sees
 * an invitation, never fabricated zeros.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import {
  HIFZ_STAGES,
  hifzMasteryPercent,
  hifzResumeTarget,
  lanternStateFor,
  mergeHifzSession,
  mergeHifzSurahMark,
  sanitizeHifzLedger,
  type HifzLedger,
  type HifzStage,
} from "@/visual-golden/lib/institution/hifz-ledger";
import { getDailyVerse, dailyVerseDayKey, type DailyVerse } from "@/services/quranService";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import styles from "./mihrab-hifz.module.css";

/**
 * The reference's three lanterns, with the exact labels and notes from
 * «محراب الحفظ_ جلسة النور اليومية.png»: نور راسخ / نور قريب / نور جديد.
 */
const LANTERNS = [
  { id: "rooted", label: "نور راسخ", note: "سور أتقنتها", color: "#8fe3b0" },
  { id: "soon", label: "نور قريب", note: "تراجعها قريبًا", color: "#ffc46b" },
  { id: "new", label: "نور جديد", note: "ابدأ اليوم", color: "#aebcff" },
] as const;

const STAGE_LABEL: Record<HifzStage, string> = {
  listen: "استماع",
  repeat: "ترديد",
  "half-hidden": "إخفاء نصف الآية",
  "first-words": "أوائل الكلمات",
  recite: "تسميع ذاتي",
};

const WEEK_DAYS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"] as const;

function buildEmptyLedger(): HifzLedger {
  return { sessions: [], marks: [] };
}

export function MihrabHifzPage() {
  const surahs = useMemo(() => QURAN_CHAPTERS, []);
  const [surah, setSurah] = useState(1);
  const [stage, setStage] = useState<HifzStage>("listen");
  const [ledger, setLedger] = useState<HifzLedger>(() => buildEmptyLedger());
  const [verse, setVerse] = useState<DailyVerse | null>(null);
  const [verseFailed, setVerseFailed] = useState(false);
  const recordReadingProgress = useInstitution((state) => state.recordReadingProgress);

  // Load the ledger from the institution store once (fail-closed sanitizer
  // inside the ledger module itself).
  useEffect(() => {
    try {
      const raw = localStorage.getItem("yra-visual-golden-v1");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { hifzLedger?: unknown };
      setLedger(sanitizeHifzLedger(parsed.hifzLedger));
    } catch {
      /* storage unavailable: the session still works in memory */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getDailyVerse()
      .then((result) => {
        if (!cancelled) setVerse(result);
      })
      .catch(() => {
        if (!cancelled) setVerseFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const current = surahs.find((chapter) => chapter.number === surah) ?? surahs[0];
  const resume = hifzResumeTarget(ledger);
  const mastery = hifzMasteryPercent(ledger);
  const lantern = lanternStateFor(ledger);
  const verseDay = useMemo(() => dailyVerseDayKey(), []);
  const masteredCount = ledger.marks.filter((mark) => mark.mastered).length;
  const sessionCount = ledger.sessions.length;
  const stageIndex = HIFZ_STAGES.indexOf(stage);

  const persistLedger = useCallback((next: HifzLedger) => {
    setLedger(next);
    try {
      const raw = localStorage.getItem("yra-visual-golden-v1");
      const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      localStorage.setItem("yra-visual-golden-v1", JSON.stringify({ ...parsed, hifzLedger: next }));
    } catch {
      /* storage unavailable: in-memory state still drives the session */
    }
  }, []);

  const advanceStage = useCallback(() => {
    const next = HIFZ_STAGES[Math.min(stageIndex + 1, HIFZ_STAGES.length - 1)];
    setStage(next);
    const nextLedger = mergeHifzSession(ledger, {
      id: `hifz-${surah}-${next}`,
      surah,
      stage: next,
      completedAyahs: 1,
      totalAyahs: current.ayahCount,
    });
    persistLedger(nextLedger);
    recordReadingProgress({
      id: `hifz-surah-${surah}`,
      surface: "quran",
      path: `/mihrab/hifz?surah=${surah}`,
      titleAr: `سورة ${current.name}`,
      titleEn: current.englishName,
      locationAr: STAGE_LABEL[next],
      locationEn: next,
      completed: 1,
      total: current.ayahCount,
      unitAr: "آية",
      unitEn: "ayah",
    });
  }, [stageIndex, ledger, surah, current, persistLedger, recordReadingProgress]);

  const toggleMastered = useCallback(() => {
    const mark = ledger.marks.find((item) => item.surah === surah);
    const nextLedger = mergeHifzSurahMark(ledger, {
      surah,
      stage: mark?.stage ?? null,
      mastered: !(mark?.mastered ?? false),
    });
    persistLedger(nextLedger);
  }, [ledger, surah, persistLedger]);

  const mastered = ledger.marks.find((mark) => mark.surah === surah)?.mastered ?? false;
  const litDays = Math.min(sessionCount, WEEK_DAYS.length);

  return (
    <main
      data-mihrab=""
      className={styles.page}
      dir="rtl"
      lang="ar"
    >
      {/* ---- Hero row (reference layout): scene on the RIGHT (first grid
           child in RTL = right column), session card on the LEFT ---- */}
      <div className={styles.heroRow}>
        {/* ---- The scene: pure gradient backdrop + title + lanterns ---- */}
        <section className={styles.scene} aria-labelledby="hifz-title">
          <header className={styles.sceneHead}>
            <h1 id="hifz-title" className={styles.title}>محراب الحفظ</h1>
            <p className={styles.subtitle}>جلسة النور اليومية</p>
          </header>

          <div className={styles.lanterns} role="group" aria-label="فوانيس محفوظك">
            {LANTERNS.map((item) => {
              const on =
                item.id === "rooted" ? lantern === "rooted"
                : item.id === "soon" ? lantern === "soon"
                : lantern === "new";
              return (
                <div
                  key={item.id}
                  className={on ? styles.lanternOn : styles.lanternOff}
                  style={{ ["--c" as string]: item.color }}
                >
                  {/* Ornate lantern, drawn in code (the reference's richness):
                      crown, lattice body, finial and tassel — pure geometry,
                      never a being. */}
                  <svg viewBox="0 0 60 110" fill="none" aria-hidden="true">
                    <line x1="30" y1="0" x2="30" y2="16" stroke="#f6e3ae" strokeWidth="1.2" opacity="0.7" />
                    <path d="M22 16h16l-3 6H25z" fill={item.color} fillOpacity="0.5" stroke="#f6e3ae" strokeWidth="1" />
                    <path d="M30 10c4 3 6 6 6 9H24c0-3 2-6 6-9z" fill="#f6e3ae" opacity="0.85" />
                    <path
                      d="M20 24h20c6 8 6 26 0 34H20c-6-8-6-26 0-34z"
                      fill={item.color}
                      fillOpacity="0.3"
                      stroke="#f6e3ae"
                      strokeWidth="1.4"
                    />
                    <path d="M24 26v30M30 24v34M36 26v30" stroke="#f6e3ae" strokeWidth="0.8" opacity="0.7" />
                    <path d="M20 34h20M20 44h20" stroke="#f6e3ae" strokeWidth="0.8" opacity="0.5" />
                    <circle cx="30" cy="41" r="4" fill="#fff9ee" opacity="0.9" />
                    <path d="M22 58h16l-2 6H24z" fill={item.color} fillOpacity="0.5" stroke="#f6e3ae" strokeWidth="1" />
                    <line x1="30" y1="64" x2="30" y2="72" stroke="#f6e3ae" strokeWidth="1" />
                    <circle cx="30" cy="75" r="2.4" fill="#f6e3ae" />
                  </svg>
                  <b>{item.label}</b>
                  <span>{item.note}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* ---- Session card (reference: left panel in RTL) ---- */}
        <aside className={styles.sessionCard} aria-label="خطة جلسة اليوم">
          <header className={styles.cardHead}>
            <h2>خطة جلسة اليوم</h2>
          </header>

          <label className={styles.surahField}>
            <span>السورة</span>
            <select
              className={styles.surahSelect}
              value={surah}
              onChange={(event) => setSurah(Number(event.target.value))}
            >
              {surahs.map((chapter) => (
                <option key={chapter.number} value={chapter.number}>
                  {chapter.number}. {chapter.arabicName}
                </option>
              ))}
            </select>
          </label>

          <div className={styles.progressRow}>
            <div
              className={styles.ringWrap}
              role="img"
              aria-label={
                mastery === null
                  ? "لم تسجل تقدما بعد — النسبة تظهر عندما تثبت سجلاتك"
                  : `نسبة الإتقان ${mastery} بالمئة`
              }
            >
              <svg className={styles.ring} viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="52" className={styles.ringTrack} />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  className={styles.ringBar}
                  style={{ strokeDasharray: `${((mastery ?? 0) / 100) * 326.7} 326.7` }}
                />
              </svg>
              <span className={styles.ringValue}>
                {mastery === null ? "—" : `${mastery}%`}
              </span>
            </div>
            <div className={styles.progressNote}>
              <strong>التقدم الحالي</strong>
              {mastery === null ? (
                <span>لم تسجل تقدما بعد — النسبة تظهر عندما تثبت سجلاتك</span>
              ) : (
                <span>
                  أتقنت {masteredCount} سورة من 114 — من سجلاتك أنت، لا أرقام مخترعة
                </span>
              )}
            </div>
          </div>

          <ul className={styles.taskList} aria-label="مهام جلسة اليوم">
            <li className={styles.taskItem}>
              <input
                type="checkbox"
                className={styles.taskCheck}
                checked={mastered}
                onChange={toggleMastered}
                aria-label="مراجعة الصفحات السابقة"
              />
              <span>مراجعة الصفحات السابقة</span>
            </li>
            <li className={styles.taskItem}>
              <input
                type="checkbox"
                className={styles.taskCheck}
                checked={stage === "recite"}
                onChange={() => setStage("recite")}
                aria-label="حفظ صفحات جديدة"
              />
              <span>حفظ صفحات جديدة</span>
            </li>
            <li className={styles.taskItem}>
              <input
                type="checkbox"
                className={styles.taskCheck}
                checked={stage === "listen" || stage === "repeat"}
                onChange={() => setStage("listen")}
                aria-label="مراجعة سريعة"
              />
              <span>مراجعة سريعة</span>
            </li>
          </ul>

          <div className={styles.sessionActions}>
            <button type="button" className={styles.primaryButton} onClick={advanceStage}>
              ابدأ الجلسة — {STAGE_LABEL[stage]}
            </button>
            <button
              type="button"
              className={mastered ? styles.masteredButton : styles.masterButton}
              aria-pressed={mastered}
              onClick={toggleMastered}
            >
              {mastered ? "✓ أتقنت هذه السورة" : "علّمها متقنة"}
            </button>
          </div>

          {resume ? (
            <p className={styles.resumeNote}>
              آخر جلسة: سورة {surahs.find((chapter) => chapter.number === resume.surah)?.arabicName ?? resume.surah} —{" "}
              {STAGE_LABEL[resume.stage]} ({resume.completedAyahs} من {resume.totalAyahs} آية)
            </p>
          ) : null}

          {verse ? (
            <p className={styles.verseNote} data-verse-day={verseDay}>
              آية اليوم: ﴿ {verse.arabic} ﴾ — سورة {verse.surahName}، الآية {verse.ayah}
              {" · "}
              <Link href={`/quran?surah=${verse.surah}&ayah=${verse.ayah}`} className={styles.verseLink}>
                النص الكامل في المصحف
              </Link>
            </p>
          ) : verseFailed ? (
            <p className={styles.verseNote} role="status">
              تعذّر قراءة آية اليوم من المصحف المحلي — لا يُعرض نص بديل غير موثق.
            </p>
          ) : (
            <p className={styles.verseNote} role="status">جارٍ قراءة آية اليوم من المصحف الموثق…</p>
          )}
        </aside>
      </div>

      {/* ---- The week strip of light (reference: سلسلة النور) ---- */}
      <section className={styles.weekStrip} aria-label="سلسلة النور أسبوعيا">
        <h2 className={styles.weekTitle}>سلسلة النور</h2>
        <ol className={styles.weekDays}>
          {WEEK_DAYS.map((day, index) => (
            <li key={day} className={index < litDays ? styles.dayOn : styles.dayOff}>
              <MoonGlyph lit={index < litDays} />
              <span>{day}</span>
            </li>
          ))}
        </ol>
        <p className={styles.weekNote}>
          {sessionCount === 0
            ? "سلسلتك تبدأ بأول جلسة — لا أيام مفتعلة."
            : `${sessionCount} جلسة مسجلة على هذا الجهاز.`}
        </p>
      </section>

      {/* ---- Invitation banner (reference: «مع كل جلسة .. تقرب من نور القرآن») ---- */}
      <section className={styles.inviteBanner} aria-label="دعوة البدء">
        <div className={styles.inviteIcon} aria-hidden="true">
          {/* Bulb of light, pure geometry */}
          <svg viewBox="0 0 48 48" fill="none">
            <circle cx="24" cy="20" r="10" stroke="#ffc46b" strokeWidth="2" opacity="0.9" />
            <circle cx="24" cy="20" r="4" fill="#ffc46b" opacity="0.9" />
            <path d="M20 32h8M21 36h6M22 40h4" stroke="#ffc46b" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
            <path d="M24 4v4M38 20h4M6 20h4M34 10l-3 3M14 10l3 3" stroke="#ffc46b" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          </svg>
        </div>
        <div className={styles.inviteContent}>
          <p className={styles.inviteTitle}>مع كل جلسة .. تقرب من نور القرآن</p>
          <Link href="/mihrab" className={styles.inviteButton}>
            اعرف أكثر ←
          </Link>
        </div>
      </section>
    </main>
  );
}

function MoonGlyph({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={lit ? styles.moonLit : styles.moonOff} aria-hidden="true">
      <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 1 0 10.5 10.5z" fill="currentColor" />
    </svg>
  );
}