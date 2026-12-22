import { useEffect, useRef, useState } from "react";
import styles from "./RouteSweep.module.css";

export type SweepSection = "seerah" | "library" | "sources" | "quran" | "hadith" | "atlas" | "kids" | "default";

export function sweepSectionOf(location: string): SweepSection {
  const path = location.split("?")[0];
  if (path.startsWith("/seerah")) return "seerah";
  if (path.startsWith("/library") || path.startsWith("/books") || path.startsWith("/digital-library")) return "library";
  if (path.startsWith("/sources") || path.startsWith("/media-review")) return "sources";
  if (path.startsWith("/quran") || path.startsWith("/tafsir") || path.startsWith("/audio") || path.startsWith("/quran-audio")) return "quran";
  if (path.startsWith("/hadith") || path.startsWith("/sunnah")) return "hadith";
  if (path.startsWith("/atlas")) return "atlas";
  if (path.includes("kids") || path.startsWith("/children-tv")) return "kids";
  return "default";
}

const SECTION_LABEL: Record<SweepSection, string> = {
  seerah: "السيرة والعالم الحي",
  library: "المكتبة والمخزن",
  sources: "خزانة المصادر",
  quran: "القرآن الكريم",
  hadith: "الحديث والسنة",
  atlas: "الأطلس",
  kids: "جزر المعرفة",
  default: "بوابة النور",
};

function Motif({ section }: { section: SweepSection }) {
  switch (section) {
    case "quran":
      // Geometric bloom — eight-point star, no text over the mushaf.
      return (
        <svg viewBox="0 0 80 80" className={styles.motif} aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M40 6 L60 40 L40 74 L20 40 Z" />
            <path d="M16 16 H64 V64 H16 Z" />
            <circle cx="40" cy="40" r="7" />
          </g>
        </svg>
      );
    case "hadith":
      // Isnad chain lighting link after link.
      return (
        <svg viewBox="0 0 160 60" className={styles.motifWide} aria-hidden="true">
          <path d="M14 30 H146" stroke="currentColor" strokeWidth="2" opacity="0.4" />
          {[14, 47, 80, 113, 146].map((cx, index) => (
            <circle key={cx} cx={cx} cy="30" r="9" fill="none" stroke="currentColor" strokeWidth="2.4"
              className={styles.chainLink} style={{ animationDelay: `${index * 90}ms` }} />
          ))}
        </svg>
      );
    case "atlas":
      return (
        <svg viewBox="0 0 80 80" className={`${styles.motif} ${styles.compass}`} aria-hidden="true">
          <circle cx="40" cy="40" r="30" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M40 12 L48 40 L40 68 L32 40 Z" fill="currentColor" opacity="0.85" />
          <path d="M12 40 L40 32 L68 40 L40 48 Z" fill="currentColor" opacity="0.45" />
        </svg>
      );
    case "library":
      return (
        <svg viewBox="0 0 90 70" className={styles.motifWide} aria-hidden="true">
          <path d="M45 12 C34 4 18 4 6 10 V58 C18 52 34 52 45 60 Z" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <path d="M45 12 C56 4 72 4 84 10 V58 C72 52 56 52 45 60 Z" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <path d="M45 12 V60" stroke="currentColor" strokeWidth="2.2" />
        </svg>
      );
    case "sources":
      return (
        <svg viewBox="0 0 80 80" className={styles.motif} aria-hidden="true">
          <path d="M14 70 V34 C14 18 26 8 40 8 C54 8 66 18 66 34 V70 Z" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="40" cy="42" r="11" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <path d="M40 42 V52" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case "seerah":
      return (
        <svg viewBox="0 0 170 70" className={styles.motifWide} aria-hidden="true">
          <path d="M4 56 C40 44 70 50 104 44 C132 39 150 44 166 40" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.5" />
          {[26, 62, 98, 134].map((x, index) => (
            <g key={x} transform={`translate(${x} 44) scale(${0.5 + (index % 2) * 0.14})`} fill="currentColor">
              <path d="M-18 0 C-22-6-18-12-12-12 C-10-18-4-20 0-15 C5-22 14-20 16-13 C22-13 24-8 22-3 L20 0 Z" />
              <path d="M14-8 C20-10 20-18 24-22 L28-18 C24-14 24-6 18-3 Z" />
              <rect x="-14" y="-1" width="3" height="12" rx="1.4" />
              <rect x="8" y="-1" width="3" height="12" rx="1.4" />
            </g>
          ))}
        </svg>
      );
    case "kids":
      return (
        <svg viewBox="0 0 150 70" className={styles.motifWide} aria-hidden="true">
          <path d="M22 50 C8 50 4 36 16 32 C14 20 30 14 38 22 C44 10 64 12 68 24 C82 20 92 32 84 42 C94 46 88 58 76 56 Z"
            fill="currentColor" opacity="0.5" />
          {[[112, 22], [132, 40], [104, 50]].map(([cx, cy]) => (
            <path key={cx} d={`M${cx} ${cy - 8} L${cx + 2.4} ${cy - 2.4} L${cx + 8} ${cy} L${cx + 2.4} ${cy + 2.4} L${cx} ${cy + 8} L${cx - 2.4} ${cy + 2.4} L${cx - 8} ${cy} L${cx - 2.4} ${cy - 2.4} Z`} fill="currentColor" />
          ))}
        </svg>
      );
    default:
      return null;
  }
}

/** The pointer origin of the most recent navigation gesture (CSS px). */
let lastPointer: { x: number; y: number } | null = null;

/**
 * «ستارة الضوء» — the light curtain (master doc Ch. 3.5): a deliberate,
 * fluid section transition that blooms from the point of navigation and
 * briefly dwells on the destination's own identity motif before dissolving.
 *
 * It is decorative and interruptible: `pointer-events: none` never blocks
 * input, it advances on no fake progress, and reduced motion removes it
 * completely (CSS + the shell's data-motion rule).
 */
export function RouteSweep({ location }: { location: string }) {
  const [sweep, setSweep] = useState<{
    section: SweepSection;
    id: number;
    x: number;
    y: number;
  } | null>(null);
  const first = useRef(true);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      lastPointer = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const origin = lastPointer;
    lastPointer = null;
    const x = origin ? Math.round(origin.x) : Math.round(window.innerWidth / 2);
    const y = origin ? Math.round(origin.y) : Math.round(window.innerHeight / 2);
    const id = Date.now();
    setSweep({ section: sweepSectionOf(location), id, x, y });
    const timer = window.setTimeout(() => setSweep(null), 1250);
    return () => window.clearTimeout(timer);
  }, [location]);

  if (!sweep) return null;
  const accent = `var(--mr-accent-${sweep.section}, var(--mr-accent-default))`;

  return (
    <div
      key={sweep.id}
      className={styles.sweep}
      style={
        {
          color: accent,
          "--mh-curtain-x": `${sweep.x}px`,
          "--mh-curtain-y": `${sweep.y}px`,
        } as React.CSSProperties
      }
      aria-hidden="true"
      data-visual="route-sweep"
      data-section={sweep.section}
    >
      <div className={styles.veil} />
      <div className={styles.halo} />
      <div className={styles.badge}>
        <Motif section={sweep.section} />
        <span className={styles.badgeLabel}>{SECTION_LABEL[sweep.section]}</span>
      </div>
    </div>
  );
}
