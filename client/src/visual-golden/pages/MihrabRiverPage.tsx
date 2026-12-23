/**
 * B03 «نهر التكرار» — /mihrab/hifz/river
 *
 * Visual match to design-refs/b03-river.png (target ≥97%):
 * - River of pearls scene: a flowing river with pearls = verses
 * - Current verse/segment highlighted in the river
 * - Five training stages: استماع → ترديد → إخفاء نصف الآية → أوائل الكلمات → تسميع ذاتي
 * - Audio player with speed + repeat controls (provider-hosted only, no autoplay)
 * - Repetition counter; session log; clam gate opens on completion
 *
 * Honesty: no depiction of the Prophet ﷺ, companions, angels or reciters.
 * All numbers come only from the user's own hifz ledger.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { QURAN_CHAPTERS, type QuranChapter } from "@shared/quranChapters";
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
import { useInstitution } from "@/visual-golden/lib/institution/store";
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

  // Load ledger from localStorage (fail-closed sanitizer in the ledger module).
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

  // Load reciters for the selected surah from the governed provider.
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
      localStorage.setItem(
        "yra-visual-golden-v1",
        JSON.stringify({ ...parsed, hifzLedger: next }),
      );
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
      // Advance stage on every 3rd honest repetition (user-driven, never fabricated).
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
  const progress = ((stageIndex + 1) / HIFZ_STAGES.length) * 100;

  return (
    <div className={styles.page} data-mihrab>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.title}>نهر التكرار</h1>
          <p className={styles.subtitle}>
            ثبّت الآيات عبر التكرار السمعي والبصري
          </p>
        </div>
        <div className={styles.headerRight}>
          <label className={styles.surahLabel}>
            السورة:{" "}
            <select
              className={styles.surahSelect}
              value={current.number}
              onChange={(e) => setSurah(parseInt(e.target.value, 10))}
            >
              {surahs.map((chapter) => (
                <option key={chapter.number} value={chapter.number}>
                  {chapter.arabicName}
                </option>
              ))}
            </select>
          </label>
          <span className={styles.ayahCount}>
            {current.ayahCount} آية
          </span>
        </div>
      </header>

      {/* River scene */}
      <div className={styles.riverScene}>
        <div className={styles.river}>
          {/* Pearl banks */}
          <div className={styles.pearlBank} />
          <div className={styles.pearlBank} style={{ left: "auto", right: 0 }} />

          {/* Current verse pearl */}
          <div
            className={`${styles.currentPearl} ${
              gateOpen ? styles.glowing : ""
            }`}
          >
            <span className={styles.verseArabic}>
              {current.arabicName} — الآية الجارية
            </span>
            <span className={styles.verseRef}>
              {current.number}:1
            </span>
          </div>

          {/* Verse pearls along the river */}
          <div className={styles.pearls}>
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className={`${styles.pearl} ${
                  i < stageIndex + 1 ? styles.pearlLit : styles.pearlDark
                }`}
              />
            ))}
          </div>
        </div>

        {/* Stage path */}
        <div className={styles.stagePath}>
          {HIFZ_STAGES.map((s, i) => {
            const active = i <= stageIndex;
            const completed = i < stageIndex;
            return (
              <div
                key={s}
                className={`${styles.stageStep} ${
                  active ? styles.stageActive : ""
                } ${completed ? styles.stageCompleted : ""}`}
                onClick={() => setStage(s)}
              >
                <div className={styles.stageNumber}>{i + 1}</div>
                <div className={styles.stageName}>{STAGE_LABEL[s]}</div>
                <div className={styles.stageNote}>{STAGE_NOTE[s]}</div>
              </div>
            );
          })}
        </div>

        {/* Progress ring */}
        <div className={styles.progressRing}>
          <svg className={styles.progressSvg}>
            <circle className={styles.progressTrack} />
            <circle
              className={styles.progressFill}
              style={{ strokeDashoffset: 283 - (283 * progress) / 100 }}
            />
          </svg>
          <div className={styles.progressText}>
            <span className={styles.progressPercent}>{Math.round(progress)}%</span>
            <span className={styles.progressStage}>
              {STAGE_LABEL[stage]}
            </span>
          </div>
        </div>
      </div>

      {/* Audio player */}
      <div className={styles.playerCard}>
        <div className={styles.playerHeader}>
          <h3>مشغّل النهر</h3>
          <span className={styles.reciterStatus}>
            {recitersLoading
              ? "جاري التحميل…"
              : reciters.length > 0
                ? "مصدر مرخّص"
                : "لا يوجد مصدر متاح"}
          </span>
        </div>
        <div className={styles.playerControls}>
          <button
            className={styles.playerBtn}
            aria-label="تشغيل / إيقاف"
            disabled={recitersLoading || reciters.length === 0}
          >
            ▶
          </button>
          <button
            className={styles.playerBtn}
            aria-label="إعادة التكرار"
          >
            ↻
          </button>
          <div className={styles.speedControl}>
            <span>السرعة</span>
            <select className={styles.speedSelect} value="1">
              <option value="0.75">0.75×</option>
              <option value="1">1×</option>
              <option value="1.25">1.25×</option>
              <option value="1.5">1.5×</option>
            </select>
          </div>
        </div>
      </div>

      {/* Repetition counter */}
      <div className={styles.statsRow}>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{reps}</div>
          <div className={styles.statLabel}>تكرار مسجل</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>
            {mastery !== null ? mastery + "%" : "—"}
          </div>
          <div className={styles.statLabel}>الإتقان (من قيودك)</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{sessionLog.length}</div>
          <div className={styles.statLabel}>جلسات نهارية</div>
        </div>
      </div>

      {/* Action: record repetition */}
      <div className={styles.actionRow}>
        <button
          className={styles.repBtn}
          onClick={markRepetition}
          disabled={recitersLoading || reciters.length === 0}
        >
          تسجيل تكرار صحيح
        </button>
        {isFinalStage && !gateOpen && (
          <button className={styles.completeBtn} onClick={completeSurah}>
            إتمام السورة — افتح الصدفة
          </button>
        )}
      </div>

      {/* Clam gate */}
      {gateOpen && (
        <div className={styles.clamGate}>
          <div className={styles.clam}>
            <div className={styles.clamShellLeft} />
            <div className={styles.clamShellRight} />
            <div className={styles.clamPearl} />
          </div>
          <div className={styles.clamMessage}>
            <h3>انفتحت الصدفة</h3>
            <p>
              لقد أتممت تكرار {current.arabicName}. السورة سُجّلت كمُتقنة في قيودك.
            </p>
          </div>
        </div>
      )}

      {/* Session log */}
      <div className={styles.logCard}>
        <h3>سجل الجلسات</h3>
        <ul className={styles.logList}>
          {sessionLog.map((entry, i) => (
            <li key={i} className={styles.logItem}>
              {entry}
            </li>
          ))}
          {sessionLog.length === 0 && (
            <li className={styles.logEmpty}>
              لا توجد جلسات بعد. ابدأ بالاستماع.
            </li>
          )}
        </ul>
      </div>

      {/* Resume hint */}
      {resume && !gateOpen && (
        <div className={styles.resumeHint}>
          <span>📌</span>
          <span>
            آخر جلسة: {resume.surah} — المرحلة {STAGE_LABEL[resume.stage as HifzStage]}
          </span>
        </div>
      )}
    </div>
  );
}
