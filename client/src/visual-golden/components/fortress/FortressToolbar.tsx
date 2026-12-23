import { useCallback } from "react";
import { useFortress } from "@/visual-golden/lib/fortress/context";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { FortressCityIcon, FortressListIcon, FortressRestoreIcon, FortressSearchIcon } from "@/visual-golden/icons/FortressIcons";
import styles from "./fortress.module.css";

interface Props {
  onShowCityMap: () => void;
  onRestore: () => void;
  selectedSurah: number | null;
}

export function FortressToolbar({ onShowCityMap, onRestore, selectedSurah }: Props) {
  const fortress = useFortress();
  const lang = useInstitution((state) => state.lang);
  
  const handleCityMap = useCallback(() => {
    onShowCityMap();
  }, [onShowCityMap]);
  
  const handleListView = useCallback(() => {
    fortress.setSelectedSurah(null);
    onShowCityMap();
  }, [fortress, onShowCityMap]);
  
  const handleSearch = useCallback(() => {
    // Open search panel for surahs
    const search = prompt(lang === "ar" ? "ابحث عن سورة" : "Search surah");
    if (search) {
      const surahNumber = parseInt(search);
      if (surahNumber > 0 && surahNumber <= 114) {
        fortress.setSelectedSurah(surahNumber);
      }
    }
  }, [fortress, lang]);
  
  return (
    <div className={styles.fortressToolbar}>
      <button 
        className={`${styles.toolbarBtn} ${!selectedSurah ? styles.active : ''}`}
        onClick={handleListView}
        title={lang === "ar" ? "عرض القائمة" : "List view"}
      >
        <FortressListIcon size={20} />
        <span>{lang === "ar" ? "القائمة" : "List"}</span>
      </button>
      
      <button 
        className={`${styles.toolbarBtn} ${selectedSurah ? styles.active : ''}`}
        onClick={handleCityMap}
        title={lang === "ar" ? "خريطة المدينة" : "City map"}
      >
        <FortressCityIcon size={20} />
        <span>{lang === "ar" ? "الخريطة" : "Map"}</span>
      </button>
      
      <button 
        className={`${styles.toolbarBtn} ${selectedSurah ? styles.active : ''}`}
        onClick={handleSearch}
        title={lang === "ar" ? "بحث سريع" : "Quick search"}
      >
        <FortressSearchIcon size={20} />
        <span>{lang === "ar" ? "بحث" : "Search"}</span>
      </button>
      
      {selectedSurah && (
        <button 
          className={`${styles.toolbarBtn} ${styles.restoreBtn}`}
          onClick={onRestore}
          title={lang === "ar" ? "ترميم القلعة" : "Restore castle"}
        >
          <FortressRestoreIcon size={20} />
          <span>{lang === "ar" ? "ترميم" : "Restore"}</span>
        </button>
      )}
    </div>
  );
}
