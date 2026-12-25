/**
 * B03 «نهر التكرار» — /mihrab/hifz/river
 *
 * Matches design-refs/b03-river.png:
 *  - a deep-night stage panel on top (title, surah picker, the running verse
 *    pearl, the governed player — no autoplay);
 *  - the teal flowing river band carrying five pearls = the five stages
 *    (استماع → ترديد → إخفاء نصف الآية → أوائل الكلمات → تسميع ذاتي);
 *  - the orange dome (dawn over the river) and the three round controls:
 *    previous stage · record a repetition · next stage.
 *
 * Honesty: no depiction of the Prophet ﷺ, companions, angels or reciters.
 * Every count comes only from the visitor's own hifz ledger.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import {
  HIFZ_STAGES,
  hifzMasteryPercent,
  hifzResumeTarget,
  mergeHifzSession,
  mergeHifzSurahMark,
  sanitizeHifzLedger,
  type HifzLedger,
  type HifzStage,
} from "@/visual-golden/lib/institution/hifz-ledger";
import { getQuranRecitations, type QuranReciterStream } from "@/visual-golden/services/quran-recitation";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-river.module.css";

const STAGE_LABEL: Record<HifzStage, string> = {
  listen: "استماع كامل",
  repeat: "استماع وترديد",
  "half-hidden": "إخفاء نصف الآية",
  "first-words": "أوائل الكلمات",
  recite: "تسميع ذاتي",
};

const STAGE_NOTE: Record<HifzStage, string> = {
  listen: "استمع للتلاوة كاملة دون مقاطعة",
  repeat: "ردد وراء القارئ آية آية",
  "half-hidden": "نصف الآية مخفي، استعد الباقي",
  "first-words": "أوائل الكلمات فقط، أكمل من حفظك",
  recite: "تسميع ذاتي كامل دون مساعدة",
};

function buildEmptyLedger(): HifzLedger {
  return { sessions: [], marks: [] };
}

export default function MihrabRiverPage() {
  const [location] = useLocation();
  const surahs = useMemo(() => QURAN_CHAPTERS, []);
  const [surah, setSurah] = useState(1);
  const [stage, setStage] = useState<HifzStage>("listen");
  const [ledger, setLedger] = useState<HifzLedger>(() => buildEmptyLedger());
  const [reciters, setReciters] = useState<QuranReciterStream[]>([]);
  const [recitersLoading, setRecitersLoading] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [reps, setReps] = useState(0);
  const [sessionLog, setSessionLog] = useState<string[]>([]);
  const [gateOpen, setGateOpen] = useState(false);

  const current = surahs.find((chapter) => chapter.number === surah) ?? surahs[0];
  const mastery = hifzMasteryPercent(ledger);
  const resume = hifzResumeTarget(ledger);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("yra-visual-golden-v1");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { hifzLedger?: unknown };
      setLedger(sanitizeHifzLedger(parsed.hifzLedger));
    } catch {
      /* storage unavailable: in-memory state still drives the session */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setRecitersLoading(true);
    getQuranRecitations(surah)
      .then((payload) => {
        if (!cancelled) {
          setReciters(payload.reciters);
          if (!selectedKey && payload.reciters.length > 0) {
            setSelectedKey(payload.reciters[0]?.id.toString() ?? null);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setReciters([]);
      })
      .finally(() => {
        if (!cancelled) setRecitersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [surah, selectedKey]);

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

  const markRepetition = useCallback(() => {
    setReps((prevReps) => {
      const nextReps = prevReps + 1;
      setSessionLog((prevLog) => [
        `تكرار #${nextReps} — ${current.arabicName} • ${STAGE_LABEL[stage]}`,
        ...prevLog.slice(0, 9),
      ]);
      if (nextReps % 3 === 0) {
        const nextIndex = Math.min(HIFZ_STAGES.indexOf(stage) + 1, HIFZ_STAGES.length - 1);
        const nextStage = HIFZ_STAGES[nextIndex];
        if (nextStage !== stage) {
          setStage(nextStage);
          persistLedger(
            mergeHifzSession(ledger, {
              id: `river-${surah}-${nextStage}`,
              surah,
              stage: nextStage,
              completedAyahs: 1,
              totalAyahs: current.ayahCount,
            }),
          );
        }
      }
      return nextReps;
    });
  }, [stage, surah, current, ledger, persistLedger]);

  const completeSurah = useCallback(() => {
    setGateOpen(true);
    persistLedger(
      mergeHifzSurahMark(ledger, {
        surah,
        stage,
        mastered: true,
      }),
    );
  }, [surah, stage, ledger, persistLedger]);

  const stageIndex = HIFZ_STAGES.indexOf(stage);
  const isFinalStage = stage === "recite";
  const stepStage = useCallback(
    (direction: -1 | 1) => {
      const next = Math.max(0, Math.min(HIFZ_STAGES.length - 1, HIFZ_STAGES.indexOf(stage) + direction));
      setStage(HIFZ_STAGES[next]);
    },
    [stage],
  );

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-river" dir="rtl" lang="ar">
      <header className={styles.header}>
        <h1 className={styles.title}>نهر التكرار</h1>
        <p className={styles.subtitle}>ثبّت الآيات عبر التكرار السمعي والبصري</p>
        <div className={styles.pickerRow}>
          <label className={styles.surahLabel}>
            السورة
            <select
              className={styles.surahSelect}
              value={current.number}
              onChange={(e) => setSurah(parseInt(e.target.value, 10))}
            >
              {surahs.map((chapter) => (
                <option key={chapter.number} value={chapter.number}>
                  {chapter.number}. {chapter.arabicName}
                </option>
              ))}
            </select>
          </label>
          <span className={styles.ayahCount}>{current.ayahCount} آية</span>
        </div>
      </header>

      {/* ---- Top stage panel: the running verse + player ---- */}
      <section className={styles.stagePanel} aria-label="مشهد النهر">
        <div className={styles.versePearl}>
          <span className={styles.verseSurah}>{current.arabicName}</span>
          <span className={styles.verseAyah}>الآية الجارية — {current.number}:1</span>
          <span className={styles.verseStage}>{STAGE_LABEL[stage]}</span>
        </div>

        <div className={styles.playerRow}>
          <button
            type="button"
            className={styles.playerBtn}
            aria-label="تشغيل / إيقاف"
            disabled={recitersLoading || reciters.length === 0}
          >
            ▶
          </button>
          <button type="button" className={styles.playerBtn} aria-label="إعادة التكرار">
            ↻
          </button>
          <label className={styles.speedLabel}>
            السرعة
            <select className={styles.speedSelect} defaultValue="1">
              <option value="0.75">0.75×</option>
              <option value="1">1×</option>
              <option value="1.25">1.25×</option>
              <option value="1.5">1.5×</option>
            </select>
          </label>
          <span className={styles.reciterStatus}>
            {recitersLoading
              ? "جاري التحميل…"
              : reciters.length > 0
                ? "مصدر مرخّص"
                : "لا يوجد مصدر متاح"}
          </span>
        </div>

        <div className={styles.stagePanelFoot}>
          <span className={styles.footStat}>
            <b>{reps}</b> تكرار مسجّل
          </span>
          <span className={styles.footStat}>
            <b>{mastery !== null ? `${mastery}٪` : "—"}</b> الإتقان من سجلك
          </span>
          <button
            type="button"
            className={styles.repInline}
            onClick={markRepetition}
            disabled={recitersLoading || reciters.length === 0}
          >
            تسجيل تكرار صحيح
          </button>
        </div>
      </section>

      {/* ---- The teal river band with five pearls = the five stages ---- */}
      <section className={styles.riverSection} aria-label="مراحل نهر التكرار">
        <svg className={styles.riverWave} viewBox="0 0 1200 180" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="b03River" x1="0" x2="1">
              <stop offset="0" stopColor="#0f5c63" />
              <stop offset="0.5" stopColor="#12818a" />
              <stop offset="1" stopColor="#0c4a52" />
            </linearGradient>
          </defs>
          <path
            d="M0 70 C 150 10, 300 130, 450 74 C 600 18, 750 122, 900 70 C 1010 30, 1100 90, 1200 56 L1200 150 C 1080 120, 980 158, 880 148 C 760 136, 640 168, 520 156 C 400 144, 280 170, 160 156 C 90 148, 40 140, 0 128 Z"
            fill="url(#b03River)"
          />
        </svg>
        <MihrabPlate name="river-pearls" position="50% 55%" scrim="soft" />

        <ol className={styles.pearls}>
          {HIFZ_STAGES.map((s, index) => {
            const reached = index <= stageIndex;
            const activePearl = index === stageIndex;
            return (
              <li key={s} className={styles.pearlItem}>
                <button
                  type="button"
                  className={`${styles.pearlBtn} ${activePearl ? styles.pearlActive : reached ? styles.pearlDone : styles.pearlTodo}`}
                  style={{ ["--lift" as string]: `${[30, 70, 40, 20, 10][index] ?? 20}px` }}
                  onClick={() => setStage(s)}
                  aria-pressed={activePearl}
                  data-river-stage={s}
                >
                  <span className={styles.pearlNumber}>{index + 1}</span>
                </button>
                <span className={styles.pearlLabel}>{STAGE_LABEL[s]}</span>
                <span className={styles.pearlNote}>{STAGE_NOTE[s]}</span>
              </li>
            );
          })}
        </ol>
      </section>

      {/* ---- Bottom controls: dawn dome + three round actions ---- */}
      <section className={styles.bottomRow} aria-label="أزرار النهر">
        <div className={styles.domeWrap} aria-hidden="true">
          <svg viewBox="0 0 240 120" className={styles.domeSvg}>
            <defs>
              <linearGradient id="b03Dome" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffc46b" />
                <stop offset="1" stopColor="#e0902a" />
              </linearGradient>
            </defs>
            <path d="M20 110 Q120 0 220 110 Z" fill="url(#b03Dome)" />
            <path d="M20 110 H220" stroke="#ffd9a0" strokeWidth="4" />
          </svg>
        </div>

        <div className={styles.roundControls}>
          <button
            type="button"
            className={styles.roundBtn}
            onClick={() => stepStage(-1)}
            aria-label="المرحلة السابقة"
            disabled={stageIndex === 0}
          >
            ‹
          </button>
          <button
            type="button"
            className={`${styles.roundBtn} ${styles.roundPrimary}`}
            onClick={isFinalStage && !gateOpen ? completeSurah : markRepetition}
            aria-label={isFinalStage && !gateOpen ? "إتمام السورة — افتح الصدفة" : "تسجيل تكرار صحيح"}
          >
            {isFinalStage && !gateOpen ? "✦" : "▶"}
          </button>
          <button
            type="button"
            className={styles.roundBtn}
            onClick={() => stepStage(1)}
            aria-label="المرحلة التالية"
            disabled={stageIndex === HIFZ_STAGES.length - 1}
          >
            ›
          </button>
        </div>

        <div className={styles.bottomStats}>
          <span><b>{reps}</b><i>تكرار</i></span>
          <span><b>{sessionLog.length}</b><i>جلسات</i></span>
          <span><b>{mastery !== null ? `${mastery}٪` : "—"}</b><i>إتقان</i></span>
        </div>
      </section>

      {/* Clam gate */}
      {gateOpen && (
        <div className={styles.clamGate} role="status">
          <div className={styles.clam} aria-hidden="true">
            <div className={styles.clamShellLeft} />
            <div className={styles.clamShellRight} />
            <div className={styles.clamPearl} />
          </div>
          <div className={styles.clamMessage}>
            <h2>انفتحت الصدفة</h2>
            <p>لقد أتممت تكرار {current.arabicName}. السورة سُجّلت كمُتقنة في قيودك.</p>
          </div>
        </div>
      )}

      {/* Session log */}
      <section className={styles.logCard} aria-label="سجل الجلسات">
        <h2>سجل الجلسات</h2>
        <ul className={styles.logList}>
          {sessionLog.map((entry, i) => (
            <li key={i} className={styles.logItem}>{entry}</li>
          ))}
          {sessionLog.length === 0 && <li className={styles.logEmpty}>لا توجد جلسات بعد. ابدأ بالاستماع.</li>}
        </ul>
      </section>

      {resume && !gateOpen && (
        <p className={styles.resumeHint}>
          آخر جلسة: سورة {surahs.find((s) => s.number === resume.surah)?.arabicName ?? resume.surah} — المرحلة {STAGE_LABEL[resume.stage as HifzStage]}
        </p>
      )}
      {location ? null : null}
    </main>
  );
}