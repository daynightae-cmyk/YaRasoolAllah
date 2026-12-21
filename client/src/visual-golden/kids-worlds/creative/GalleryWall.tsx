/**
 * Creative world («ورشة الزخرفة») — my gallery wall (K7).
 *
 * Every saved pattern is re-rendered from its stored JSON geometry (never
 * HTML). The third work receives the golden frame (identity surprise) once
 * the gallery actually holds three works - a ledger fact, not a decoration
 * painted ahead.
 */
import { useKidsText } from "../core/i18n";
import type { GalleryItem } from "../core/progress-core";
import { decodePattern, hasGoldenFrame } from "./creative-kids.data";
import { StarPreview } from "./StarTable";
import { marksFor } from "./creative-kids.data";
import styles from "./creative.module.css";

export interface GalleryWallProps {
  items: readonly GalleryItem[];
}

export function GalleryWall({ items }: GalleryWallProps) {
  const { t } = useKidsText();
  return (
    <section className={styles["kw-creative-table"]} data-kids-creative-gallery="true">
      <h2 className={styles["kw-creative-table-title"]}>{t("creative.galleryTable")}</h2>
      {items.length === 0 ? (
        <p className={styles["kw-creative-hint"]} data-kids-creative-gallery-empty="true">
          {t("creative.galleryEmpty")}
        </p>
      ) : (
        <ul className={styles["kw-creative-gallery"]}>
          {items.map((item, index) => {
            const taps = item.kind === "pattern" ? decodePattern(item.data) : null;
            const marks = taps ? marksFor(taps) : [];
            const golden = hasGoldenFrame(index, items.length);
            return (
              <li
                key={item.id}
                className={styles["kw-creative-frame"]}
                data-kids-creative-frame={item.id}
                data-golden={golden ? "true" : "false"}
              >
                {marks.length > 0 ? <StarPreview marks={marks} compact /> : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
