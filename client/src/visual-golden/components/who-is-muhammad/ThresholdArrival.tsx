/**
 * ThresholdArrival — «المدخل» for /who-is-muhammad (the living-city vision §3).
 *
 * A silent night over the Meccan hills: a single line — «رجلٌ غيّر وجه التاريخ.
 * من هو؟» — and, as the visitor begins to move, dawn rises slowly and the
 * ground is revealed, then the visitor chooses a road:
 *
 *   - «أتعرّف عليه لأول مرة»  → human, simple language (chapter 1, discovery)
 *   - «أحبّه وأريد أن أزداد»  → depth, character and narrations (chapter 8)
 *   - «أبحث وأتحقق»           → chains, references, scholars' words (chapter 12)
 *   - «أنا مع أطفالي»         → the family world (/character)
 *
 * Honesty rules (platform red lines):
 * - No depiction of the Prophet ﷺ, any prophet, or any companion; the dawn and
 *   the hills are landscape only, never a figure or a halo standing for a person.
 * - No invented text: the four roads and their destinations come from the
 *   governed chapter set; nothing is fabricated.
 * - Reduced motion: the night is already dawn — no animation, the roads are
 *   simply present.
 * - The arrival is an overlay on the existing page; it never replaces the
 *   governed chapters, and the visitor can always reach them by scrolling.
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { Baby, BookOpen, Heart, Search } from "lucide-react";
import styles from "./ThresholdArrival.module.css";

interface Road {
  id: string;
  label: string;
  hint: string;
  href: string;
  Icon: typeof Heart;
}

const ROADS: Road[] = [
  {
    id: "first",
    label: "أتعرّف عليه لأول مرة",
    hint: "لغة إنسانية بسيطة لا تفترض معرفة سابقة",
    href: "/who-is-muhammad/human-before-mission",
    Icon: Heart,
  },
  {
    id: "love",
    label: "أحبّه وأريد أن أزداد",
    hint: "عمق وشمائل وروايات",
    href: "/who-is-muhammad/family-and-personal-character",
    Icon: BookOpen,
  },
  {
    id: "verify",
    label: "أبحث وأتحقق",
    hint: "الأسانيد والمراجع وأقوال أهل العلم",
    href: "/who-is-muhammad/legacy-and-primary-evidence",
    Icon: Search,
  },
  {
    id: "family",
    label: "أنا مع أطفالي",
    hint: "ينتقل إلى عالم العائلة",
    href: "/character",
    Icon: Baby,
  },
];

const NIGHT_LINE = "رجلٌ غيّر وجه التاريخ. من هو؟";

export function ThresholdArrival({ onEnter }: { onEnter: () => void }) {
  const [dawn, setDawn] = useState(false);
  const [entered, setEntered] = useState(false);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced.current) {
      // Reduced motion: the night is already dawn.
      setDawn(true);
      return undefined;
    }
    // The first real movement (scroll or pointer) starts the dawn.
    const begin = () => setDawn(true);
    window.addEventListener("wheel", begin, { once: true, passive: true });
    window.addEventListener("touchmove", begin, { once: true, passive: true });
    window.addEventListener("pointerdown", begin, { once: true, passive: true });
    return () => {
      window.removeEventListener("wheel", begin);
      window.removeEventListener("touchmove", begin);
      window.removeEventListener("pointerdown", begin);
    };
  }, []);

  const choose = (href: string) => {
    setEntered(true);
    // Let the roads settle for a beat, then hand the visitor to the page.
    window.setTimeout(() => {
      onEnter();
      if (href !== "/who-is-muhammad") window.location.href = href;
    }, 420);
  };

  return (
    <div
      className={`${styles.arrival} ${dawn ? styles.dawn : ""} ${entered ? styles.entered : ""}`}
      data-visual="threshold-arrival"
      data-dawn={dawn ? "true" : "false"}
      role="dialog"
      aria-label="مدخل من هو محمد ﷺ"
      aria-modal="true"
    >
      {/* The night sky: stars over the Meccan hills. Landscape only — no figure. */}
      <div className={styles.sky} aria-hidden>
        <span className={styles.star} style={{ top: "18%", left: "22%" }} />
        <span className={styles.star} style={{ top: "12%", left: "48%", animationDelay: "0.8s" }} />
        <span className={styles.star} style={{ top: "26%", left: "70%", animationDelay: "1.6s" }} />
        <span className={styles.star} style={{ top: "9%", left: "84%", animationDelay: "2.2s" }} />
        <span className={styles.star} style={{ top: "30%", left: "38%", animationDelay: "1.1s" }} />
        <span className={styles.horizonGlow} />
      </div>

      <div className={styles.center}>
        <p className={styles.nightLine} data-visual="arrival-line">
          {NIGHT_LINE}
        </p>
        <p className={styles.dawnHint} aria-hidden={!dawn}>
          {dawn ? "اختر طريقك" : "مرّر لتشرق الشمس"}
        </p>

        <nav className={styles.roads} aria-label="طرق الدخول الأربع">
          {ROADS.map((road) => (
            <button
              key={road.id}
              type="button"
              className={styles.road}
              data-arrival-road={road.id}
              onClick={() => choose(road.href)}
              disabled={!dawn}
            >
              <road.Icon size={20} aria-hidden />
              <span className={styles.roadLabel}>{road.label}</span>
              <span className={styles.roadHint}>{road.hint}</span>
            </button>
          ))}
        </nav>

        <button type="button" className={styles.skip} onClick={onEnter}>
          تخطَّ المدخل
        </button>
      </div>
    </div>
  );
}
