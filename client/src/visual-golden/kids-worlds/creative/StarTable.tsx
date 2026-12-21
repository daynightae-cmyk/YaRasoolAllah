/**
 * Creative world («ورشة الزخرفة») — the symmetric star table (K7).
 *
 * The signature moment: the child taps a cell and its line repeats
 * symmetrically across both axes, growing a star in front of them. The board
 * is a real grid of buttons; the star preview renders the same geometry as
 * SVG. Completing the star (STAR_TAPS taps) saves it to the real gallery and
 * grants the published creation reward once per day.
 */
import { useCallback, useState } from "react";
import { useKidsText } from "../core/i18n";
import { useKidsProgress, saveGalleryItem } from "../core/useKidsProgress";
import { award } from "../core/rewards";
import {
  GRID,
  STAR_TAPS,
  encodePattern,
  hasGoldenFrame,
  marksFor,
  mirrorCells,
  starComplete,
} from "./creative-kids.data";
import styles from "./creative.module.css";

export function StarTable() {
  const { t } = useKidsText();
  const [taps, setTaps] = useState<number[]>([]);
  const [savedNote, setSavedNote] = useState<"saved" | "already" | null>(null);
  const progress = useKidsProgress();
  const marks = marksFor(taps);
  const complete = starComplete(taps);

  const tap = useCallback((index: number) => {
    setTaps((list) => {
      // Tapping one of the mirrored cells toggles the whole symmetric group.
      const group = mirrorCells(index);
      const on = group.every((cell) => list.includes(cell));
      if (on) return list.filter((cell) => !group.includes(cell));
      const merged = new Set([...list, ...group]);
      return [...merged].sort((a, b) => a - b);
    });
    setSavedNote(null);
  }, []);

  const save = useCallback(() => {
    if (!complete) return;
    const granted = award("creative", "creation.saved", "pattern:star");
    if (granted > 0) {
      const id = `pattern:${Date.now()}`;
      saveGalleryItem(id, "pattern", encodePattern(taps));
      setSavedNote("saved");
      return;
    }
    setSavedNote("already");
  }, [complete, taps]);

  const galleryCount = progress.gallery.length;

  return (
    <section className={styles["kw-creative-table"]} data-kids-creative-star-table="true">
      <h2 className={styles["kw-creative-table-title"]}>{t("creative.starTable")}</h2>
      <p className={styles["kw-creative-hint"]}>{t("creative.starHint")}</p>
      <div className={styles["kw-creative-board-wrap"]}>
        <div
          className={styles["kw-creative-board"]}
          role="group"
          aria-label={t("creative.boardAria")}
        >
          {Array.from({ length: GRID * GRID }, (_, index) => (
            <button
              key={index}
              type="button"
              className={styles["kw-creative-cell"]}
              data-kids-creative-cell={index}
              data-marked={marks.includes(index) ? "true" : "false"}
              aria-pressed={marks.includes(index) ? "true" : "false"}
              aria-label={t("creative.cellAria", { n: index + 1 })}
              onClick={() => tap(index)}
            />
          ))}
        </div>
        <StarPreview marks={marks} />
      </div>
      <div className={styles["kw-creative-actions"]}>
        <button
          type="button"
          className={styles["kw-creative-save"]}
          data-kids-creative-save="true"
          disabled={!complete}
          onClick={save}
        >
          {t(complete ? "creative.saveStar" : "creative.keepDrawing")}
        </button>
        <p className={styles["kw-creative-status"]} aria-live="polite">
          {savedNote === "saved"
            ? t("creative.saved")
            : savedNote === "already"
              ? t("creative.savedAlready")
              : t("creative.marks", {
                n: String(marks.length).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]),
              })}
        </p>
        <p className={["kw-creative-count", styles["kw-creative-count"]].join(" ")} data-kids-creative-gallery-count="true">
          {t("creative.galleryCount", {
            n: String(galleryCount).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]),
          })}
        </p>
      </div>
    </section>
  );
}

/** The growing star: the same mirrored marks as SVG diamonds and threads. */
export function StarPreview({ marks, compact = false }: { marks: readonly number[]; compact?: boolean }) {
  const size = compact ? 80 : 220;
  const unit = size / GRID;
  return (
    <svg
      className={compact ? styles["kw-creative-mini"] : styles["kw-creative-preview"]}
      viewBox={`0 0 ${size} ${size}`}
      data-kids-creative-preview={compact ? "mini" : "full"}
      data-kids-creative-marks={marks.length}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="0" y="0" width={size} height={size} rx={size * 0.06} fill="var(--kw-ivory, #F6EEDC)" />
      {marks.length === 0 ? (
        <g opacity="0.28" aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={size * 0.3} fill="none" stroke="var(--w-accent, #6B49C0)" strokeWidth={size * 0.008} strokeDasharray={`${size * 0.03} ${size * 0.025}`} />
          <path
            d={`M${size / 2} ${size * 0.2} L${size * 0.55} ${size * 0.45} L${size * 0.8} ${size / 2} L${size * 0.55} ${size * 0.55} L${size / 2} ${size * 0.8} L${size * 0.45} ${size * 0.55} L${size * 0.2} ${size / 2} L${size * 0.45} ${size * 0.45} Z`}
            fill="var(--kw-gold, #C9A24B)"
          />
        </g>
      ) : null}
      {marks.map((mark) => {
        const x = (mark % GRID) * unit + unit / 2;
        const y = Math.floor(mark / GRID) * unit + unit / 2;
        const r = unit * 0.42;
        return (
          <path
            key={mark}
            d={`M${x} ${y - r} L${x + r} ${y} L${x} ${y + r} L${x - r} ${y} Z`}
            fill="var(--w-accent, #6B49C0)"
            opacity="0.9"
          />
        );
      })}
      {marks.map((mark, i) => {
        const next = marks[i + 1];
        if (next === undefined) return null;
        const x1 = (mark % GRID) * unit + unit / 2;
        const y1 = Math.floor(mark / GRID) * unit + unit / 2;
        const x2 = (next % GRID) * unit + unit / 2;
        const y2 = Math.floor(next / GRID) * unit + unit / 2;
        return (
          <line
            key={`l-${mark}`}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="var(--kw-gold, #C9A24B)"
            strokeWidth={Math.max(1, unit * 0.06)}
            opacity="0.55"
          />
        );
      })}
    </svg>
  );
}
