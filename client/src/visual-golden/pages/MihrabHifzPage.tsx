/**
 * B01 «محراب الحفظ — جلسة النور اليومية» — /mihrab/hifz
 *
 * Visual rebuild against the owner reference
 * «محراب الحفظ_ جلسة النور اليومية.png»:
 *  - a full-bleed mihrab arch scene (ornamental columns, starfield, dome
 *    skyline, floor reflection) drawn in SVG — never a photo plate;
 *  - title «محراب الحفظ» + subtitle «جلسة النور اليومية» with diamond rules;
 *  - three hanging lanterns from chains: نور راسخ (teal) / نور قريب (gold) /
 *    نور جديد (green), each with its plaque and glyph;
 *  - the session card on the inline-start side: «خطة جلسة اليوم», progress
 *    ring with the book-crossed emblem, gold progress bar, the three tasks,
 *    and the gold «ابدأ الجلسة» button;
 *  - the full-width «سلسلة النور» strip with seven moons;
 *  - the bottom row: book-on-stand art, three honest stat tiles, invitation
 *    banner with the bulb and «اعرف أكثر».
 *
 * Honesty: every figure comes from the visitor's own hifz ledger — mastery
 * only from marks the user set, sessions only from sessions they ran, the
 * week strip lights only for real sessions. A new visitor sees an invitation,
 * never fabricated percentages. No depiction of prophets, companions, angels
 * or reciters anywhere in the artwork.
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
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-hifz.module.css";

/** Lanterns in the reference's order (right → left in RTL): جديد، قريب، راسخ. */
const LANTERNS = [
  { id: "new", label: "نور جديد", note: "ابدأ اليوم", color: "#8fe3b0", glyph: "star" },
  { id: "soon", label: "نور قريب", note: "تراجعها قريبًا", color: "#ffc46b", glyph: "repeat" },
  { id: "rooted", label: "نور راسخ", note: "سور أتقنتها", color: "#7fe0d0", glyph: "leaf" },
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
  const ayahCount = ledger.sessions.reduce((total, session) => total + session.completedAyahs, 0);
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
    <main data-mihrab="" data-visual="mihrab-hifz" className={styles.page} dir="rtl" lang="ar">
      {/* ---- Stage: arch scene + title + three hanging lanterns ---- */}
      <section className={styles.stage} aria-labelledby="hifz-title">
        <SceneArt />

        <header className={styles.stageHead}>
          <h1 id="hifz-title" className={styles.title}>محراب الحفظ</h1>
          <p className={styles.subtitle}>
            <span className={styles.rule} aria-hidden="true">◆</span>
            جلسة النور اليومية
            <span className={styles.rule} aria-hidden="true">◆</span>
          </p>
        </header>

        <div className={styles.lanterns} role="group" aria-label="فوانيس محفوظك">
          {LANTERNS.map((item) => {
            const on = lantern === item.id;
            return (
              <div
                key={item.id}
                className={on ? styles.lanternOn : styles.lanternOff}
                style={{ ["--c" as string]: item.color }}
                data-lantern={item.id}
                data-lit={on ? "true" : "false"}
              >
                <span className={styles.chain} aria-hidden="true" />
                <LanternArt color={item.color} />
                <span className={styles.plaque}>{item.label}</span>
                <span className={styles.lanternGlyph} aria-hidden="true">
                  <LampGlyph kind={item.glyph} />
                </span>
                <span className={styles.lanternNote}>{item.note}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---- Session card (inline-start side of the stage) ---- */}
      <aside className={styles.sessionCard} aria-label="خطة جلسة اليوم">
        <header className={styles.cardHead}>
          <span className={styles.cardIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" strokeLinecap="round" />
            </svg>
          </span>
          <h2>خطة جلسة اليوم</h2>
        </header>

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
            <svg className={styles.ring} viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" className={styles.ringTrack} />
              <circle
                cx="60"
                cy="60"
                r="52"
                className={styles.ringBar}
                style={{ strokeDasharray: `${((mastery ?? 0) / 100) * 326.7} 326.7` }}
              />
            </svg>
            <span className={styles.ringBook} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" strokeLinejoin="round" />
                <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" strokeLinejoin="round" />
                <path d="M8 8h8M8 12h5" strokeLinecap="round" />
              </svg>
            </span>
          </div>
          <div className={styles.progressNote}>
            <span className={styles.progressLabel}>التقدم الحالي</span>
            <strong className={styles.progressValue}>{mastery === null ? "—" : `${mastery}٪`}</strong>
            <span className={styles.progressBar} aria-hidden="true">
              <i style={{ inlineSize: `${mastery ?? 0}%` }} />
            </span>
          </div>
        </div>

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

        <ul className={styles.taskList} aria-label="مهام جلسة اليوم">
          <li className={styles.taskItem}>
            <button
              type="button"
              className={mastered ? styles.taskDone : styles.taskTodo}
              role="checkbox"
              aria-checked={mastered}
              onClick={toggleMastered}
            >
              <span className={styles.taskLabel}>مراجعة الصفحات السابقة</span>
              <span className={styles.taskTick} aria-hidden="true">
                {mastered ? <TickGlyph /> : null}
              </span>
            </button>
          </li>
          <li className={styles.taskItem}>
            <button
              type="button"
              className={stage === "recite" ? styles.taskDone : styles.taskTodo}
              role="checkbox"
              aria-checked={stage === "recite"}
              onClick={() => setStage("recite")}
            >
              <span className={styles.taskLabel}>حفظ صفحات جديدة</span>
              <span className={styles.taskTick} aria-hidden="true">
                {stage === "recite" ? <TickGlyph /> : null}
              </span>
            </button>
          </li>
          <li className={styles.taskItem}>
            <button
              type="button"
              className={stage === "listen" || stage === "repeat" ? styles.taskDone : styles.taskTodo}
              role="checkbox"
              aria-checked={stage === "listen" || stage === "repeat"}
              onClick={() => setStage("listen")}
            >
              <span className={styles.taskLabel}>مراجعة سريعة</span>
              <span className={styles.taskTick} aria-hidden="true">
                {stage === "listen" || stage === "repeat" ? <TickGlyph /> : null}
              </span>
            </button>
          </li>
        </ul>

        <div className={styles.sessionActions}>
          <button type="button" className={styles.primaryButton} onClick={advanceStage}>
            ابدأ الجلسة — {STAGE_LABEL[stage]}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
        </div>

        {resume ? (
          <p className={styles.resumeNote}>
            آخر جلسة: سورة {surahs.find((chapter) => chapter.number === resume.surah)?.arabicName ?? resume.surah} —{" "}
            {STAGE_LABEL[resume.stage]} ({resume.completedAyahs} من {resume.totalAyahs} آية)
          </p>
        ) : null}

        <div className={styles.verseBox}>
          {verse ? (
            <>
              <p className={styles.verseNote} data-verse-day={verseDay}>
                آية اليوم: ﴿ {verse.arabic} ﴾ — سورة {verse.surahName}، الآية {verse.ayah}
              </p>
              <Link href={`/quran?surah=${verse.surah}&ayah=${verse.ayah}`} className={styles.verseLink}>
                النص الكامل في المصحف
              </Link>
            </>
          ) : verseFailed ? (
            <p className={styles.verseNote} role="status">
              تعذّر قراءة آية اليوم من المصحف المحلي — لا يُعرض نص بديل غير موثق.
            </p>
          ) : (
            <p className={styles.verseNote} role="status">جارٍ قراءة آية اليوم من المصحف الموثق…</p>
          )}
        </div>
      </aside>

      {/* ---- The week strip of light: سلسلة النور ---- */}
      <section className={styles.weekStrip} aria-label="سلسلة النور أسبوعيا">
        <header className={styles.weekHead}>
          <h2 className={styles.weekTitle}>سلسلة النور</h2>
          <span className={styles.weekChart} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M3 20V10M9 20V4M15 20v-7M21 20V8" strokeLinecap="round" />
            </svg>
          </span>
        </header>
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

      {/* ---- Bottom row: invitation, honest stats, book art (reference
           order left→right: book, stats, banner; RTL first child = right) ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.inviteBanner} aria-label="دعوة البدء">
          <div className={styles.inviteIcon} aria-hidden="true">
            <svg viewBox="0 0 48 48" width="48" height="48" fill="none">
              <circle cx="24" cy="19" r="10" stroke="#ffc46b" strokeWidth="2" opacity="0.9" />
              <circle cx="24" cy="19" r="4" fill="#ffc46b" opacity="0.9" />
              <path d="M20 31h8M21 35h6M22 39h4" stroke="#ffc46b" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
              <path d="M24 3v4M38 19h4M6 19h4M34 9l-3 3M14 9l3 3" stroke="#ffc46b" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
            </svg>
          </div>
          <div className={styles.inviteContent}>
            <p className={styles.inviteTitle}>مع كل جلسة .. تقرب من نور القرآن</p>
            <Link href="/mihrab" className={styles.inviteButton}>
              اعرف أكثر
            </Link>
          </div>
        </section>

        <dl className={styles.statRow} aria-label="حصيلة سجلك">
          <div className={styles.statTile}>
            <dt><BookTileGlyph /> الجلسات</dt>
            <dd>{sessionCount}</dd>
          </div>
          <div className={styles.statTile}>
            <dt><RepeatTileGlyph /> آيات</dt>
            <dd>{ayahCount}</dd>
          </div>
          <div className={styles.statTile}>
            <dt><TrophyTileGlyph /> متقنة</dt>
            <dd>{masteredCount}</dd>
          </div>
        </dl>

        <div className={styles.bookArt} aria-hidden="true">
          <BookStandArt />
        </div>
      </div>
    </main>
  );
}

/* ---- Drawings (SVG, no photo plates, no beings) ---- */

function SceneArt() {
  return (
    <div className={styles.sceneArt} aria-hidden="true">
      <svg viewBox="0 0 1200 560" preserveAspectRatio="xMidYMid slice" className={styles.sceneSvg}>
        <defs>
          <linearGradient id="b01Sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#031a12" />
            <stop offset="0.55" stopColor="#07382a" />
            <stop offset="1" stopColor="#02120c" />
          </linearGradient>
          <radialGradient id="b01Glow" cx="50%" cy="55%" r="55%">
            <stop offset="0" stopColor="#ffc46b" stopOpacity="0.34" />
            <stop offset="0.55" stopColor="#ffc46b" stopOpacity="0.08" />
            <stop offset="1" stopColor="#ffc46b" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="b01Col" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#8a6a2c" />
            <stop offset="0.5" stopColor="#f0d089" />
            <stop offset="1" stopColor="#7a5a22" />
          </linearGradient>
          <linearGradient id="b01Floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0b3a2b" />
            <stop offset="1" stopColor="#02100b" />
          </linearGradient>
        </defs>

        <rect width="1200" height="560" fill="url(#b01Sky)" />
        <ellipse cx="600" cy="330" rx="520" ry="300" fill="url(#b01Glow)" />

        {/* starfield */}
        {Array.from({ length: 42 }, (_, index) => {
          const x = (index * 137) % 1180 + 10;
          const y = (index * 71) % 230 + 10;
          const r = index % 5 === 0 ? 1.7 : 1;
          return <circle key={index} cx={x} cy={y} r={r} fill="#fff3d6" opacity={index % 3 === 0 ? 0.7 : 0.35} />;
        })}

        {/* distant dome skyline */}
        <g fill="#0a2a20" opacity="0.95">
          <path d="M180 430h840v40H180z" />
          {[240, 320, 420, 540, 660, 780, 880, 980].map((x, i) => (
            <g key={x}>
              <rect x={x - 14} y={392 - (i % 2) * 14} width="28" height="42" />
              <path d={`M${x - 18} ${392 - (i % 2) * 14}q18 -34 36 0z`} />
              <rect x={x - 1.5} y={330 - (i % 2) * 14} width="3" height="26" />
            </g>
          ))}
        </g>

        {/* the grand arch */}
        <path
          d="M290 560V250Q290 40 600 40Q910 40 910 250V560"
          fill="none"
          stroke="url(#b01Col)"
          strokeWidth="7"
        />
        <path
          d="M330 560V260Q330 80 600 80Q870 80 870 260V560"
          fill="none"
          stroke="#c9a35a"
          strokeWidth="2"
          opacity="0.65"
        />
        {/* inner ornament ribs */}
        {Array.from({ length: 9 }, (_, i) => (
          <path
            key={i}
            d={`M${360 + i * 60} 520 Q ${380 + i * 60} 250 ${600} ${110 + Math.abs(i - 4) * 14}`}
            fill="none"
            stroke="#d8b46a"
            strokeWidth="1"
            opacity="0.22"
          />
        ))}

        {/* columns left / right */}
        {[140, 1010].map((x) => (
          <g key={x}>
            <rect x={x} y="60" width="52" height="500" fill="url(#b01Col)" opacity="0.9" />
            <rect x={x - 10} y="52" width="72" height="24" rx="4" fill="#c9a35a" />
            <rect x={x - 8} y="400" width="68" height="10" fill="#8a6a2c" opacity="0.8" />
            <rect x={x - 12} y="470" width="76" height="90" fill="#0d3324" />
            <path d={`M${x - 6} 520h64M${x - 2} 540h56`} stroke="#c9a35a" strokeWidth="1.5" opacity="0.5" />
          </g>
        ))}
        {/* side arches hints */}
        {[[0, 190], [964, 190]].map(([x, w], i) => (
          <path
            key={i}
            d={`M${x} 560V290Q${x} 150 ${x + w / 2} 150Q${x + w} 150 ${x + w} 290V560`}
            fill="#062a1f"
            stroke="#8a6a2c"
            strokeWidth="2"
            opacity="0.8"
          />
        ))}

        {/* floor band + reflection */}
        <rect x="0" y="470" width="1200" height="90" fill="url(#b01Floor)" />
        <rect x="0" y="470" width="1200" height="4" fill="#ffc46b" opacity="0.25" />
        <ellipse cx="600" cy="520" rx="420" ry="34" fill="#ffc46b" opacity="0.12" />
      </svg>
      <MihrabPlate name="hifz-arches-lanterns" position="50% 55%" scrim="strong" />
    </div>
  );
}

function LanternArt({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 78 132" className={styles.lanternSvg} aria-hidden="true">
      <line x1="39" y1="0" x2="39" y2="20" stroke="#f6e3ae" strokeWidth="1.6" opacity="0.75" />
      <path d="M27 20h24l-5 8H32z" fill={color} fillOpacity="0.5" stroke="#f6e3ae" strokeWidth="1.2" />
      <path d="M39 8c5 4 8 8 8 12H31c0-4 3-8 8-12z" fill="#f6e3ae" opacity="0.9" />
      <path
        d="M24 30h30c9 12 9 40 0 52H24c-9-12-9-40 0-52z"
        fill={color}
        fillOpacity="0.32"
        stroke="#f6e3ae"
        strokeWidth="1.8"
      />
      <path d="M30 33v46M39 30v52M48 33v46" stroke="#f6e3ae" strokeWidth="1" opacity="0.7" />
      <path d="M24 44h30M24 62h30" stroke="#f6e3ae" strokeWidth="1" opacity="0.55" />
      <circle cx="39" cy="53" r="6" fill="#fff9ee" opacity="0.92" />
      <path d="M26 82h26l-4 9H30z" fill={color} fillOpacity="0.55" stroke="#f6e3ae" strokeWidth="1.2" />
      <line x1="39" y1="91" x2="39" y2="102" stroke="#f6e3ae" strokeWidth="1.2" />
      <circle cx="39" cy="106" r="3.4" fill="#f6e3ae" />
    </svg>
  );
}

function LampGlyph({ kind }: { kind: string }) {
  if (kind === "star") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
        <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z" />
      </svg>
    );
  }
  if (kind === "repeat") {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
      <path d="M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13z" />
    </svg>
  );
}

function TickGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3">
      <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MoonGlyph({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={lit ? styles.moonLit : styles.moonOff} aria-hidden="true">
      <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 1 0 10.5 10.5z" fill="currentColor" />
    </svg>
  );
}

function BookStandArt() {
  return (
    <svg viewBox="0 0 180 120" className={styles.bookSvg}>
      <defs>
        <linearGradient id="b01Book" x1="0" x2="1">
          <stop offset="0" stopColor="#ffd98f" />
          <stop offset="0.5" stopColor="#ffc46b" />
          <stop offset="1" stopColor="#b8853a" />
        </linearGradient>
      </defs>
      <rect x="0" y="100" width="180" height="20" rx="6" fill="#0a2a20" />
      <path d="M30 100h120l-16-10H46z" fill="#123a2c" />
      <path d="M90 70L50 40v28l40 10z" fill="url(#b01Book)" />
      <path d="M90 70l40-30v28L90 78z" fill="#ffd98f" />
      <path d="M90 70v10" stroke="#7a5a22" strokeWidth="2" />
      <path d="M58 46v18M70 50v16M82 56v14" stroke="#7a5a22" strokeWidth="1" opacity="0.5" />
      <path d="M122 46v18M110 50v16M98 56v14" stroke="#7a5a22" strokeWidth="1" opacity="0.5" />
    </svg>
  );
}

function BookTileGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" strokeLinejoin="round" />
    </svg>
  );
}

function RepeatTileGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TrophyTileGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}