/**
 * B02 «قلاع السور» — /mihrab/fortress
 *
 * Matches design-refs/b02-fortress.png (the layout sketch):
 *  - three emerald arches over a brick wall (the wall is the selected surah's
 *    ayahs: gold bricks = positions the visitor actually recorded, dark bricks
 *    = still ahead — never an invented completion);
 *  - the 114 surah cards (castle keys) in a 4-column grid;
 *  - the detail strip of the selected surah with a link into the hifz session;
 *  - the gold primary action.
 *
 * Honesty: every lit brick comes from the visitor's own hifz ledger (sessions
 * + master marks). A new visitor sees the wall dark and an invitation to
 * begin. No depiction of prophets, companions, angels or reciters.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import {
  hifzMasteryPercent,
  sanitizeHifzLedger,
  type HifzLedger,
} from "@/visual-golden/lib/institution/hifz-ledger";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-fortress.module.css";

const BRICK_COLUMNS = 6;

export default function MihrabFortressPage() {
  const surahs = useMemo(() => QURAN_CHAPTERS, []);
  const [selected, setSelected] = useState<number>(2);
  const [ledger, setLedger] = useState<HifzLedger>({ sessions: [], marks: [] });

  useEffect(() => {
    try {
      const raw = localStorage.getItem("yra-visual-golden-v1");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { hifzLedger?: unknown };
      setLedger(sanitizeHifzLedger(parsed.hifzLedger));
    } catch {
      /* storage unavailable: the wall stays dark, honestly */
    }
  }, []);

  const chapter = surahs.find((item) => item.number === selected) ?? surahs[0];
  const mastery = hifzMasteryPercent(ledger);
  const masteredSurahs = useMemo(
    () => new Set(ledger.marks.filter((mark) => mark.mastered).map((mark) => mark.surah)),
    [ledger],
  );
  const touchedSurahs = useMemo(
    () => new Set([
      ...ledger.sessions.map((session) => session.surah),
      ...ledger.marks.filter((mark) => mark.mastered).map((mark) => mark.surah),
    ]),
    [ledger],
  );

  // Bricks for the selected surah: one brick per verse (capped to keep the
  // wall readable) — lit only where the ledger proves real progress.
  const brickCount = Math.min(chapter.ayahCount, 60);
  const session = ledger.sessions.find((item) => item.surah === selected) ?? null;
  const recordedAyahs = session ? Math.min(session.completedAyahs, brickCount) : 0;
  const isMastered = masteredSurahs.has(selected);
  const litBricks = isMastered ? brickCount : recordedAyahs;

  const selectSurah = useCallback((number: number) => setSelected(number), []);

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-fortress" dir="rtl" lang="ar">
      <header className={styles.header}>
        <MihrabPlate name="fortress-gate" position="50% 40%" scrim="strong" className={styles.headerPlate} />
        <h1 className={styles.title}>قلاع السور</h1>
        <p className={styles.subtitle}>اختر سورة لتبدأ رحلتك في حفظها</p>
      </header>

      {/* ---- The citadel stage: three arches + the brick wall ---- */}
      <section className={styles.stage} aria-label="سور السورة المختارة">
        <MihrabPlate name="fortress-city" position="50% 58%" scrim="strong" className={styles.stagePlate} />
        <svg className={styles.arches} viewBox="0 0 1000 420" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <defs>
            <linearGradient id="b02Arch" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1b3a6a" />
              <stop offset="1" stopColor="#0c1c38" />
            </linearGradient>
            <linearGradient id="b02Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffcf7a" />
              <stop offset="1" stopColor="#ffab3d" />
            </linearGradient>
          </defs>

          {/* side arches */}
          <path d="M60 420V210 Q60 90 190 90 Q320 90 320 210V420" fill="url(#b02Arch)" stroke="#ffab3d" strokeWidth="5" opacity="0.9" />
          <path d="M680 420V210 Q680 90 810 90 Q940 90 940 210V420" fill="url(#b02Arch)" stroke="#ffab3d" strokeWidth="5" opacity="0.9" />
          {/* centre arch — taller */}
          <path d="M330 420V190 Q330 40 500 40 Q670 40 670 190V420" fill="url(#b02Arch)" stroke="#ffab3d" strokeWidth="6" />
        </svg>

        <div className={styles.wallBlock}>
          <h2 className={styles.wallTitle}>
            {chapter.arabicName} <span>{chapter.ayahCount} آية</span>
          </h2>
          <div
            className={styles.brickWall}
            role="img"
            aria-label={`جدار ${chapter.arabicName}: ${litBricks} من ${brickCount} بلاطة مسجلة في سجلك`}
          >
            {Array.from({ length: brickCount }, (_, index) => (
              <span
                key={index}
                className={index < litBricks ? styles.brickLit : styles.brickDark}
                data-brick-lit={index < litBricks ? "true" : "false"}
              />
            ))}
          </div>
          <p className={styles.wallNote}>
            {isMastered
              ? "هذه السورة مسجلة كمُتقنة في سجلك."
              : recordedAyahs > 0
                ? `سجّلت ${recordedAyahs} آية عليها — أكمل البناء من جلسة النور.`
                : "الجدار ينتظر أول جلسة — لا بلاطات مفتعلة."}
          </p>
        </div>
      </section>

      {/* ---- The surah cards (castle keys) ---- */}
      <section aria-label="سور القرآن الكريم">
        <div className={styles.surahGrid}>
          {surahs.map((item) => {
            const mastered = masteredSurahs.has(item.number);
            const touched = touchedSurahs.has(item.number);
            return (
              <button
                key={item.number}
                type="button"
                className={`${styles.surahCard} ${selected === item.number ? styles.surahActive : ""}`}
                onClick={() => selectSurah(item.number)}
                aria-pressed={selected === item.number}
                data-surah={item.number}
                data-state={mastered ? "mastered" : touched ? "touched" : "new"}
              >
                <span className={styles.surahNumber}>{item.number}</span>
                <span className={styles.surahName}>{item.arabicName}</span>
                <span className={styles.surahAyahs}>{item.ayahCount} آية</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ---- The gold primary action ---- */}
      <div className={styles.ctaRow}>
        <Link href={`/mihrab/hifz?surah=${selected}`} className={styles.ctaBtn}>
          ابدأ جلسة الحفظ — {chapter.arabicName}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        </Link>
        <Link href="/mihrab/fortress/shield" className={styles.ghostBtn}>
          درع النور اليومي
        </Link>
        {mastery !== null ? (
          <span className={styles.masteryNote}>إتقانك المسجّل: {mastery}٪</span>
        ) : null}
      </div>
    </main>
  );
}