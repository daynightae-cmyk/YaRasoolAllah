/**
 * Sounds world («سماء الأذكار») — the azkar card (K9, sections 7.4–7.5).
 *
 * Shows one dhikr verbatim from the governed azkar corpus with its governed
 * translation and reference. The child recites it and taps «رتّلتُها»
 * (self-report, no microphone - D14): the star lights, `dua.recited` is
 * granted (1 date, once per day per dhikr) and it joins the constellation.
 * No timer, no scoring, no failure.
 */
import { useEffect, useRef } from "react";
import { useKidsText } from "../core/i18n";
import type { DomeAzkar } from "./sounds-kids.data";
import styles from "./sounds.module.css";

export interface AzkarCardProps {
  item: DomeAzkar;
  /** True when the ledger already holds this dhikr today. */
  lit: boolean;
  onRecited: (id: string) => void;
  onClose: () => void;
}

export function AzkarCard({ item, lit, onRecited, onClose }: AzkarCardProps) {
  const { t } = useKidsText();
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = `kw-sounds-title-${item.id}`;

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cardRef.current?.focus?.({ preventScroll: true });
    return () => {
      previous?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className={styles["kw-sounds-card-overlay"]} role="presentation">
      <div
        ref={cardRef}
        className={styles["kw-sounds-card"]}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-kids-sounds-card={item.id}
        dir="rtl"
        lang="ar"
        tabIndex={-1}
      >
        <h2 id={titleId} className={styles["kw-sounds-card-title"]}>
          {t("sounds.cardTitle")}
        </h2>
        <p className={styles["kw-sounds-dhikr"]} data-kids-sounds-dhikr={item.id}>
          {item.arabic}
        </p>
        <p className={styles["kw-sounds-translation"]}>{item.translation}</p>
        {item.reference ? (
          <p className={styles["kw-sounds-reference"]} data-kids-sounds-reference="true">
            {t("sounds.referenceLabel")}: {item.reference}
          </p>
        ) : null}
        {lit ? (
          <p className={styles["kw-sounds-lit-note"]} data-kids-sounds-lit-note="true">
            {t("sounds.alreadyLit")}
          </p>
        ) : (
          <button
            type="button"
            className={styles["kw-sounds-recite"]}
            data-kids-sounds-recite="true"
            onClick={() => onRecited(item.id)}
          >
            {t("sounds.recited")}
          </button>
        )}
        <button
          type="button"
          className={styles["kw-sounds-card-close"]}
          data-kids-sounds-card-close="true"
          onClick={onClose}
        >
          {t("sounds.close")}
        </button>
      </div>
    </div>
  );
}
