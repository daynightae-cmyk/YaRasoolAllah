import { useEffect, useRef, useState } from "react";
import styles from "./RouteSweep.module.css";

export type SweepSection = "seerah" | "library" | "sources" | "quran" | "hadith" | "atlas" | "kids" | "audio" | "mihrab" | "default";

export function sweepSectionOf(location: string): SweepSection {
  const path = location.split("?")[0];
  if (path.startsWith("/seerah") || path.startsWith("/who-is-muhammad")) return "seerah";
  if (path.startsWith("/library") || path.startsWith("/books") || path.startsWith("/digital-library")) return "library";
  if (path.startsWith("/sources") || path.startsWith("/media-review") || path.startsWith("/islamic-knowledge")) return "sources";
  // The mihrab audio wing has its own section; this check must precede the
  // broader /mihrab rule so the wing lights with its own accent.
  if (path.startsWith("/mihrab/audio")) return "audio";
  if (path.startsWith("/mihrab")) return "mihrab";
  if (path.startsWith("/quran") || path.startsWith("/tafsir") || path.startsWith("/audio") || path.startsWith("/quran-audio")) return "quran";
  if (path.startsWith("/hadith") || path.startsWith("/sunnah")) return "hadith";
  if (path.startsWith("/atlas") || path.startsWith("/relationships")) return "atlas";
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
  audio: "جناح التلاوات",
  mihrab: "محراب النور",
  default: "بوابة النور",
};

/**
 * The destination section's emblem, drawn in code (pure geometry: stars,
 * chains, books, compasses — never a created being). Each emblem self-draws
 * inside the opening door of light.
 */
function Motif({ section }: { section: SweepSection }) {
  switch (section) {
    case "quran":
      // Eight-point star over the mushaf niche — geometry, no text overlay.
      return (
        <svg viewBox="0 0 80 80" className={styles.motif} aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M40 6 L60 40 L40 74 L20 40 Z" className={styles.draw} />
            <path d="M16 16 H64 V64 H16 Z" className={styles.drawSlow} />
            <circle cx="40" cy="40" r="7" className={styles.draw} />
          </g>
        </svg>
      );
    case "audio":
      // The recitation niche: a mihrab arch over a rising sound wave — pure
      // geometry, never a created being.
      return (
        <svg viewBox="0 0 80 80" className={styles.motif} aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 70 V40 A22 22 0 0 1 62 40 V70" className={styles.draw} />
            <path d="M24 52 H30 M36 44 H44 M50 52 H56" strokeLinecap="round" className={styles.drawSlow} />
            <path d="M24 60 C30 54 34 66 40 60 C46 54 50 66 56 60" className={styles.drawSlow} />
          </g>
        </svg>
      );
    case "mihrab":
      // The hall of light: a mihrab arch over three hanging lanterns — pure
      // geometry, never a created being.
      return (
        <svg viewBox="0 0 80 80" className={styles.motif} aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M16 72 V40 A24 24 0 0 1 64 40 V72" className={styles.draw} />
            <path d="M30 30 V44 M40 26 V40 M50 30 V44" strokeLinecap="round" className={styles.drawSlow} />
            <circle cx="30" cy="48" r="3.4" fill="currentColor" className={styles.drawSlow} />
            <circle cx="40" cy="44" r="3.4" fill="currentColor" />
            <circle cx="50" cy="48" r="3.4" fill="currentColor" className={styles.drawSlow} />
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
          <path d="M40 34 L48 22 L56 34 Z" fill="currentColor" opacity="0.9" />
          <path d="M116 30 L124 16 L132 30 Z" fill="currentColor" opacity="0.6" />
          <circle cx="150" cy="20" r="4" fill="currentColor" opacity="0.85" />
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
      // The mihrab arch itself: the gateway of light.
      return (
        <svg viewBox="0 0 80 80" className={styles.motif} aria-hidden="true">
          <path d="M18 70 V38 A22 22 0 0 1 62 38 V70 Z" fill="none" stroke="currentColor" strokeWidth="2.4" className={styles.draw} />
          <path d="M26 70 V42 A14 14 0 0 1 54 42 V70" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.55" />
          <circle cx="40" cy="52" r="4" fill="currentColor" />
        </svg>
      );
  }
}

/** The pointer origin of the most recent navigation gesture (CSS px). */
let lastPointer: { x: number; y: number } | null = null;

/**
 * «باب القسم» — the door of the destination (owner mandate: the loading
 * between sections shows the section's own icon). A seam of light opens at
 * the point of navigation, the destination's emblem self-draws inside the
 * gap with the section's name, then the two door-leaves part and the new
 * section stands behind them.
 *
 * It is decorative and interruptible: `pointer-events: none` never blocks
 * input, it advances on no fake progress, and reduced motion removes it
 * completely (CSS rule below).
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
      {/* The two door-leaves of the destination wing. */}
      <div className={styles.veil} />
      <div className={`${styles.leaf} ${styles.leafStart}`}>
        <span className={styles.edge} />
      </div>
      <div className={`${styles.leaf} ${styles.leafEnd}`}>
        <span className={styles.edge} />
      </div>
      <div className={styles.seam} />
      <div className={styles.emblem}>
        <Motif section={sweep.section} />
        <span className={styles.emblemLabel}>{SECTION_LABEL[sweep.section]}</span>
      </div>
    </div>
  );
}
