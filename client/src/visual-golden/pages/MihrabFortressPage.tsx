import { useCallback, useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { useAuth } from "@/contexts/AuthContext";
import { MihrabFortressCastle } from "@/visual-golden/components/fortress/MihrabFortressCastle";
import { MihrabFortressCityMap } from "@/visual-golden/components/fortress/MihrabFortressCityMap";
import { FortressProgressPanel } from "@/visual-golden/components/fortress/FortressProgressPanel";
import { FortressToolbar } from "@/visual-golden/components/fortress/FortressToolbar";
import { FortressProvider } from "@/visual-golden/lib/fortress/context";
import { type QuranChapter } from "@shared/quranChapters";
import styles from "./mihrab-fortress.module.css";

export default function MihrabFortressPage() {
  const [location] = useLocation();
  const { user } = useAuth();
  const lang = useInstitution((state) => state.lang);
  const [selectedSurah, setSelectedSurah] = useState<number | null>(null);
  const [showCityMap, setShowCityMap] = useState(false);
  const [chapters, setChapters] = useState<QuranChapter[]>([]);

  useEffect(() => {
    setChapters(QURAN_CHAPTERS);
  }, []);

  const handleCastleClick = useCallback((surahNumber: number) => {
    setSelectedSurah(surahNumber);
  }, []);

  const handleRoomClick = useCallback((surahNumber: number, ayahRange: string) => {
    const search = new URLSearchParams();
    search.set("sura", surahNumber.toString());
    search.set("segment", ayahRange);
    window.location.href = `/mihrab/hifz?${search.toString()}`;
  }, []);

  const handleRestoreClick = useCallback(() => {
    if (selectedSurah) {
      // repairCastle accessed via context inside children
    }
    setSelectedSurah(null);
  }, [selectedSurah]);

  const handleCloseCastle = useCallback(() => {
    setSelectedSurah(null);
  }, []);

  const selectedChapter = selectedSurah !== null ? chapters.find((c) => c.number === selectedSurah) : undefined;

  return (
    <FortressProvider chapters={chapters}>
      <div className={styles.fortressPage}>
        <header className={styles.header}>
          <h1>{lang === "ar" ? "قلاع السور" : "Fortress of Surahs"}</h1>
          <p>
            {lang === "ar"
              ? "اختر سورة لتبدأ رحلتك في حفظها"
              : "Choose a surah to begin your memorization journey"}
          </p>
        </header>

        <div className={styles.mainContent}>
          {showCityMap ? (
            <MihrabFortressCityMap
              chapters={chapters}
              onSurahClick={handleCastleClick}
              selectedSurah={selectedSurah}
            />
          ) : (
            <div className={styles.castlesGrid}>
              {chapters.map((chapter) => (
                <MihrabFortressCastle
                  key={chapter.number}
                  surah={chapter}
                  onClick={handleCastleClick}
                  selected={selectedSurah === chapter.number}
                />
              ))}
            </div>
          )}

          {selectedSurah && selectedChapter && (
            <div className={styles.castleDetail}>
              <MihrabFortressCastle
                key={selectedSurah}
                surah={selectedChapter}
                detailed={true}
                onRoomClick={handleRoomClick}
                onClose={handleCloseCastle}
              />
              <FortressProgressPanel surahNumber={selectedSurah} />
            </div>
          )}
        </div>

        <FortressToolbar
          onShowCityMap={() => setShowCityMap(!showCityMap)}
          onRestore={handleRestoreClick}
          selectedSurah={selectedSurah}
        />
      </div>
    </FortressProvider>
  );
}
