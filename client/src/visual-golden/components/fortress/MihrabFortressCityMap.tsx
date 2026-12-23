import { useMemo } from "react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { useFortress } from "@/visual-golden/lib/fortress/context";
import { type QuranChapter } from "@shared/quranChapters";
import styles from "./fortress.module.css";

interface Props {
  chapters: QuranChapter[];
  onSurahClick: (surahNumber: number) => void;
  selectedSurah: number | null;
}

export function MihrabFortressCityMap({ chapters, onSurahClick, selectedSurah }: Props) {
  const fortress = useFortress();
  const lang = useInstitution((state) => state.lang);

  const parts = useMemo(() => {
    const partMap: Record<number, QuranChapter[]> = {};

    chapters.forEach((chapter) => {
      const part = Math.ceil(chapter.number / 4); // Approximate Juz grouping
      if (!partMap[part]) partMap[part] = [];
      partMap[part].push(chapter);
    });

    return Object.entries(partMap)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([partStr, surahs]) => ({
        part: Number(partStr),
        surahs,
      }));
  }, [chapters]);

  const getSurahStatus = (surahNumber: number) => {
    const castle = fortress.getCastle(surahNumber);
    if (!castle) return "locked";
    return castle.status;
  };

  const completedCount = chapters.filter((c) => getSurahStatus(c.number) === "completed").length;

  return (
    <div className={styles.cityMap}>
      <div className={styles.citySkyline}>
        {parts.map((part, partIndex) => (
          <div key={partIndex} className={styles.partSection}>
            <div className={styles.partLabel}>
              <span>{lang === "ar" ? "جزء" : "Part"}</span>
              <span>{part.part}</span>
            </div>
            <div className={styles.partCastles}>
              {part.surahs.map((surah) => (
                <button
                  key={surah.number}
                  className={`${styles.cityCastle} ${styles[`status-${getSurahStatus(surah.number)}`]} ${selectedSurah === surah.number ? styles.selected : ""}`}
                  onClick={() => onSurahClick(surah.number)}
                  aria-label={`${lang === "ar" ? surah.arabicName : surah.name} - سورة ${surah.number}`}
                >
                  <div className={styles.castleIcon} />
                  <div className={styles.surahNumber}>{surah.number}</div>
                  {getSurahStatus(surah.number) === "completed" && (
                    <div className={styles.completionSeal} />
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className={styles.cityGround}>
        <div className={styles.groundPath} />
        <div className={styles.groundDetails}>
          <div className={styles.journeyInfo}>
            <span>📍</span>
            <span>{lang === "ar" ? "خريطة مدينة السور" : "Surah City Map"}</span>
          </div>
          <div className={styles.progressSummary}>
            <div className={styles.progressBar}>
              {chapters.map((chapter, index) => {
                const status = getSurahStatus(chapter.number);
                const isCompleted = status === "completed";
                return (
                  <div
                    key={index}
                    className={`${styles.progressSegment} ${isCompleted ? styles.segmentCompleted : styles.segmentLocked}`}
                    title={`${lang === "ar" ? chapter.arabicName : chapter.name} - ${isCompleted ? "مكتملة" : "غير مكتملة"}`}
                  />
                );
              })}
            </div>
            <div className={styles.progressText}>
              <span>{completedCount}</span>
              <span>/</span>
              <span>{chapters.length}</span>
              <span>{lang === "ar" ? "سورة مكتملة" : "Surahs Completed"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
