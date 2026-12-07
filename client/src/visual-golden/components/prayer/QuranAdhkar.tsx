/**
 * QuranAdhkar — remembrance texts drawn from the verified local Quran corpus.
 *
 * Every item is a canonical verse reference; its Arabic text is read at
 * runtime from the governed Tanzil Uthmani-min corpus (quranService), never
 * typed or paraphrased here. Each card opens the exact verse in the mushaf.
 *
 * Honesty contract:
 * - Text comes only from the verified corpus; a failed read shows an honest
 *   unavailable state instead of invented text.
 * - These are Quranic remembrance verses, NOT the narrated morning/evening
 *   adhkar collection: the hadith corpus is still development samples under
 *   editorial review, so no prophetic dhikr matn is claimed until cleared.
 *
 * Presentation: the landing row shows one reference at a time behind a compact
 * tab strip (the reference's own tabbed adhkar column); every reference in the
 * verified list stays reachable. The full text of the active verse stays a
 * single click away in the mushaf reader.
 */

import { useEffect, useState } from "react";
import { Link } from "wouter";
import { BookOpen } from "lucide-react";
import { getQuranVerse } from "@/services/quranService";
import styles from "./QuranDuas.module.css";

interface AdhkarReference {
  id: string;
  titleAr: string;
  shortAr: string;
  surah: number;
  ayah: number;
  surahNameAr: string;
}

/** Canonical Quranic remembrance verses — references only, text is fetched. */
const QURAN_ADHKAR: AdhkarReference[] = [
  { id: "ayat-al-kursi", titleAr: "آية الكرسي", shortAr: "آية الكرسي", surah: 2, ayah: 255, surahNameAr: "البقرة" },
  { id: "heart-rest", titleAr: "ذكر الله وطمأنينة القلوب", shortAr: "طمأنينة القلوب", surah: 13, ayah: 28, surahNameAr: "الرعد" },
  { id: "much-remembrance", titleAr: "الإكثار من ذكر الله", shortAr: "الإكثار من الذكر", surah: 33, ayah: 41, surahNameAr: "الأحزاب" },
  { id: "remember-me", titleAr: "اذكروني أذكركم", shortAr: "اذكروني أذكركم", surah: 2, ayah: 152, surahNameAr: "البقرة" },
  { id: "amanar-rasul", titleAr: "خواتيم سورة البقرة — آمن الرسول", shortAr: "آمن الرسول", surah: 2, ayah: 285, surahNameAr: "البقرة" },
  { id: "hasbunallah", titleAr: "حسبنا الله ونعم الوكيل", shortAr: "حسبنا الله", surah: 3, ayah: 173, surahNameAr: "آل عمران" },
];

interface AdhkarState {
  reference: AdhkarReference;
  text: string | null;
  failed: boolean;
}

export function QuranAdhkar() {
  const [items, setItems] = useState<AdhkarState[]>(() =>
    QURAN_ADHKAR.map((reference) => ({ reference, text: null, failed: false })),
  );
  const [active, setActive] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const resolved = await Promise.all(
        QURAN_ADHKAR.map(async (reference) => {
          try {
            const verse = await getQuranVerse(reference.surah, reference.ayah);
            const text = verse?.arabic?.trim() ?? "";
            return { reference, text: text.length > 0 ? text : null, failed: text.length === 0 };
          } catch {
            return { reference, text: null, failed: true };
          }
        }),
      );
      if (!cancelled) setItems(resolved);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const current = items[active] ?? items[0];

  return (
    <div className={styles.adhkarShell} data-visual="quran-adhkar" aria-label="أذكار من القرآن الكريم">
      <div className={styles.adhkarPicker}>
        <label htmlFor="adhkar-select" className={styles.pickerLabel}>الذكر</label>
        <select
          id="adhkar-select"
          className={styles.picker}
          value={active}
          onChange={(event) => setActive(Number(event.target.value))}
        >
          {items.map((item, index) => (
            <option key={item.reference.id} value={index}>
              {item.reference.shortAr}
            </option>
          ))}
        </select>
      </div>

      {current ? (
        <article
          key={current.reference.id}
          className={styles.adhkarCard}
          data-adhkar={current.reference.id}
        >
          <header className={styles.head}>
            <h4>{current.reference.titleAr}</h4>
            <span className={styles.ref}>
              {current.reference.surahNameAr} · الآية {current.reference.ayah}
            </span>
          </header>
          {current.text ? (
            <p className={`${styles.text} ${styles.textClamp}`} lang="ar" dir="rtl" title="عرض مختصر — النص الكامل عبر «افتح الآية في المصحف»">
              {current.text}
            </p>
          ) : current.failed ? (
            <p className={styles.unavailable} role="status">
              تعذر قراءة نص الآية من المصحف المحلي — لا يُعرض نص بديل غير موثق.
            </p>
          ) : (
            <p className={styles.loading} role="status">
              جارٍ قراءة الآية من المصحف المحلي…
            </p>
          )}
          <Link
            className={styles.open}
            href={`/quran?surah=${current.reference.surah}&ayah=${current.reference.ayah}`}
          >
            <BookOpen size={13} aria-hidden />
            افتح الآية في المصحف
          </Link>
        </article>
      ) : null}

      <p className={styles.scope}>
        النصوص أعلاه آيات ذكر مقروءة مباشرة من المصحف العربي المحلي الموثق (تنزيل · عثماني minimal 1.1).
        مجموعة أذكار الصباح والمساء المأثورة ستُضاف عند اكتمال مراجعة مدونة الحديث — لا نعرض متنًا نبويًا غير موثق.
      </p>
    </div>
  );
}

QuranAdhkar.displayName = "QuranAdhkar";