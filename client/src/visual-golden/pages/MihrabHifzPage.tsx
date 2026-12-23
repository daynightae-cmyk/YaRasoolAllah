/**
 * B01 «محراب الحفظ — جلسة النور اليومية» — the real reference scene.
 *
 * The owner-approved environment artwork for the audio/mihrab world
 * (02_ENVIRONMENT_ART/03_audio.png, SHA-256 recorded in
 * client/public/visual-golden/art/worlds/manifest.json) is used as a real
 * scene plate — exactly what MISSION §7-ب allows: «استعملها مشاهد وخلفيات
 * علوية حقيقية (WebP/AVIF محسنة داخل المشروع)، ولا تستبدلها بتدرجات لونية
 * مسطحة». The reference composition (محراب الحفظ_ جلسة النور اليومية.png)
 * is rebuilt in code on top of it: the grand mihrab arch frame, three named
 * lanterns with the reference's labels and notes, the today-session card
 * with a real progress ring, the week strip, and the bottom stats row.
 *
 * Honesty: no depiction of the Prophet ﷺ, companions, angels or reciters —
 * the artwork is architecture only. Numbers come only from the user's own
 * hifz ledger; a new visitor sees an invitation, never zeros.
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
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import styles from "./mihrab-hifz.module.css";

/**
 * The reference's three lanterns, with the exact labels and notes from
 * «محراب الحفظ_ جلسة النور اليومية.png»: نور راسخ / نور قريب / نور جديد.
 * The state of each lantern comes from the user's own ledger — never from
 * invented counts.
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

const STAGE_NOTE: Record<HifzStage, string> = {
  listen: "استمع للآية من التلاوة الموثقة",
  repeat: "ردّد الآية بعد القارئ",
  "half-hidden": "نُخفي نصف الآية وتكملها",
  "first-words": "نكشف أوائل الكلمات فقط",
  recite: "سمّع الآية كاملة من حفظك",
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
      {/* ---- The scene: real environment plate + the reference composition ---- */}
      <section className={styles.scene} aria-labelledby="hifz-title">
        <img
          className={styles.scenePlate}
          src={worldPlateForWing("mihrab").plate}
          alt=""
          aria-hidden="true"
        />
        <div className={styles.sceneShade} aria-hidden="true" />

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
                <svg viewBox="0 0 60 90" fill="none" stroke="#f6e3ae" strokeWidth="1.5" aria-hidden="true">
                  <path d="M30 0v14M20 24h20L30 14zM20 24C8 36 8 58 20 70h20c12-12 12-34 0-46" fill={item.color} fillOpacity="0.35" />
                  <path d="M30 24v46M14 47h32M18 76h24M30 76v10" />
                </svg>
                <b>{item.label}</b>
                <span>{item.note}</span>
              </div>
            );
          })}
        </div>

        <p className={styles.invitation}>
          {lantern === "new"
            ? "ابدأ بأول آية: اختر سورة ثم اضغط «استماع». الحفظ رحلة، وأول خطوة هي أن تسمع."
            : "مع كل جلسة .. تقرب من نور القرآن"}
        </p>
      </section>

      {/* ---- Today-session card: real progress, never a fake percentage ---- */}
      <section className={styles.sessionCard} aria-label="خطة جلسة اليوم">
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

        <ul className={styles.stageList} aria-label="مراحل الجلسة">
          {HIFZ_STAGES.map((item, index) => {
            const reached = stageIndex >= index;
            return (
              <li key={item}>
                <button
                  type="button"
                  className={reached ? styles.stageItemOn : styles.stageItem}
                  aria-pressed={reached}
                  onClick={() => setStage(item)}
                >
                  <b>{STAGE_LABEL[item]}</b>
                  <span>{STAGE_NOTE[item]}</span>
                </button>
              </li>
            );
          })}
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
      </section>

      {/* ---- The week strip of light (reference: سللسلة النور) ---- */}
      <section className={styles.weekStrip} aria-label="سللسلة النور أسبوعيا">
        <h2 className={styles.weekTitle}>سللسلة النور</h2>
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

      {/* ---- Bottom stats row (reference:_prev 5 / current 3 / home 2) ---- */}
      <section className={styles.statsRow} aria-label="إحصاءات جلستك">
        <div className={styles.statItem}>
          <strong>السابق</strong>
          <span>{resume ? STAGE_LABEL[resume.stage] : "—"}</span>
        </div>
        <span className={styles.statDivider} aria-hidden="true" />
        <div className={styles.statItem}>
          <strong>الحالي</strong>
          <span>{STAGE_LABEL[stage]}</span>
        </div>
        <span className={styles.statDivider} aria-hidden="true" />
        <div className={styles.statItem}>
          <strong>المفضلة</strong>
          <span>{masteredCount > 0 ? `${masteredCount} سورة` : "—"}</span>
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
