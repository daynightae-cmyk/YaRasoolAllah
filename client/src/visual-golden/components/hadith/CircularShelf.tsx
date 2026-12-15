import { type CSSProperties } from "react";
import { BookOpen, ChevronLeft, Sparkles } from "lucide-react";
import type { HadithCollection } from "@/visual-golden/services/hadith";
import styles from "./CircularShelf.module.css";

interface Props {
  collections: HadithCollection[];
  /** Real count of governed local development samples per collection id. */
  localCountFor: (collectionId: string) => number;
  /** Served records in the governed corpus shelf for this collection. */
  corpusCountFor?: (collectionId: string) => number;
  /** Opens the reading hall (samples) or routes to the governed corpus shelf. */
  onOpen: (collectionId: string) => void;
}

/**
 * Positions for a gentle circular shelf. Each book keeps its upright text
 * while the row bows along an arc: `x` is the horizontal centre offset as a
 * percentage of the shelf, `lift` (0..1) raises the inner books so the row
 * domes, and `tilt` fans the outer books a few degrees.
 *
 * Emitted right-to-left so array order matches the RTL reading order: the
 * first collection lands on the right of the arc. Horizontal spacing between
 * centres stays constant, so upright books never overlap (the failure mode of
 * a true radial crown, where the horizon books collide).
 */
interface ShelfSlot {
  x: number;
  lift: number;
  tilt: number;
}

function shelfLayout(count: number): ShelfSlot[] {
  return Array.from({ length: count }, (_, index) => {
    const t = count > 1 ? 1 - (2 * index) / (count - 1) : 0;
    return { x: t * 37, lift: 1 - t * t, tilt: t * 4 };
  });
}

/** Original geometric star (khatam) motif — drawn, never rasterised. */
function Ornament({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.3" vectorEffect="non-scaling-stroke">
        <circle cx="50" cy="50" r="46" opacity="0.6" />
        <rect x="19" y="19" width="62" height="62" rx="2" opacity="0.82" />
        <rect x="19" y="19" width="62" height="62" rx="2" opacity="0.82" transform="rotate(45 50 50)" />
        <circle cx="50" cy="50" r="27" opacity="0.7" />
        <circle cx="50" cy="50" r="14" opacity="0.9" />
        <path d="M50 6 L50 94 M6 50 L94 50" opacity="0.22" />
      </g>
    </svg>
  );
}

export function CircularShelf({ collections, localCountFor, corpusCountFor, onOpen }: Props) {
  const slots = shelfLayout(collections.length);

  return (
    <div className={styles.stage} data-visual="hadith-circular-shelf">
      <div className={styles.backdrop} aria-hidden="true">
        <span className={`${styles.ring} ${styles.ringOuter}`} />
        <span className={`${styles.ring} ${styles.ringRail}`} />
        <span className={`${styles.ring} ${styles.ringInner}`} />
        <span className={styles.hub}>
          <Ornament className={styles.hubStar} />
        </span>
      </div>

      <span className={styles.keystone} aria-hidden="true">
        <Ornament className={styles.keystoneStar} />
      </span>

      <div className={styles.shelf} role="list" aria-label="مصنفات السنة">
        {collections.map((collection, index) => {
          const localCount = localCountFor(collection.id);
          const corpusCount = corpusCountFor?.(collection.id) ?? 0;
          const isAvailable = localCount > 0;
          const openable = isAvailable || corpusCount > 0;
          const slot = slots[index] ?? { x: 0, lift: 0, tilt: 0 };
          const slotStyle = {
            "--x": String(slot.x),
            "--lift": String(slot.lift),
            "--tilt": String(slot.tilt),
          } as CSSProperties;
          const activate = () => {
            if (openable) onOpen(collection.id);
          };

          return (
            <article
              key={collection.id}
              role="listitem"
              className={`${styles.slot} ${openable ? "" : styles.slotUnavailable}`}
              style={slotStyle}
              tabIndex={0}
              aria-disabled={openable ? undefined : true}
              aria-label={
                openable
                  ? `افتح ${collection.nameAr}`
                  : `${collection.nameAr} — قريباً، لا متن متاح بعد`
              }
              onClick={activate}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  activate();
                }
              }}
            >
              <div className={styles.book}>
                <span className={styles.pages} aria-hidden="true" />
                <span className={styles.spine} aria-hidden="true" />
                <div className={styles.cover}>
                  <span className={styles.coverFrame} aria-hidden="true" />
                  <Ornament className={styles.coverOrnament} />
                  <h3 className={styles.title}>{collection.nameAr}</h3>
                  <p className={styles.compiler}>
                    {collection.compiler}
                    <span> (ت {collection.deathHijri}هـ)</span>
                  </p>
                  <div className={styles.metaRow}>
                    <span
                      className={styles.metaChip}
                      aria-label={`${collection.totalHadithCount.toLocaleString("ar-EG")} حديثاً — العدد المسجّل للمصنف`}
                    >
                      <BookOpen size={12} aria-hidden="true" />
                      <strong>{collection.totalHadithCount.toLocaleString("ar-EG")}</strong> حديثاً
                    </span>
                    {localCount > 0 ? (
                      <span
                        className={styles.metaChip}
                        aria-label={`${localCount.toLocaleString("ar-EG")} عينات تطوير محلية`}
                      >
                        <Sparkles size={12} aria-hidden="true" />
                        <strong>{localCount.toLocaleString("ar-EG")}</strong> عينات محلية
                      </span>
                    ) : corpusCount > 0 ? (
                      <span className={styles.metaChip} aria-label="متن الطبعة متاح في رف الحديث">
                        <Sparkles size={12} aria-hidden="true" />
                        <strong>متن الطبعة</strong> في الرف
                      </span>
                    ) : null}
                  </div>
                  <span className={styles.enter}>
                    {isAvailable ? "ادخل القاعة" : openable ? "افتح الرف" : "متابعة التطور"}
                    <ChevronLeft size={13} aria-hidden="true" />
                  </span>
                </div>
              </div>
              {openable ? null : (
                <span className={styles.comingSoon}>قريباً — لا متن متاح بعد</span>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
