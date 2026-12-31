/**
 * The Illuminated Gate (K3, section 7.3) — the reverent entrance to the
 * children's Seerah world.
 *
 * A muqarnas-framed night screen where the phrase appears word by word
 * (0.7s per word), then a single «ادخل» button becomes available. The phrase
 * is read from the governed azkar source; the platform has not cleared a
 * salawat matn yet, so today it shows «ﷺ» only (R2 + D06 PENDING_SOURCE).
 *
 * Reverence rules (7.2): four-color palette only (via world tokens), no
 * bouncing, no music, no timer pressure; the frame is static geometry.
 * Reduced motion: the full phrase shows at once.
 */
import { useEffect, useState } from "react";
import { useReducedMotion } from "../core/useReducedMotion";
import { useKidsText } from "../core/i18n";
import { getSalawatText } from "./seerah-kids.data";
import { KidsWorld3D } from "../three/KidsWorld3D";

const WORD_MS = 700;

export interface IlluminatedGateProps {
  onEnter: () => void;
}

export function IlluminatedGate({ onEnter }: IlluminatedGateProps) {
  const reduced = useReducedMotion();
  const { t } = useKidsText();
  const text = getSalawatText();
  const words = (text ?? "ﷺ").split(/\s+/).filter(Boolean);
  const [shown, setShown] = useState(reduced ? words.length : 0);

  useEffect(() => {
    if (reduced) {
      setShown(words.length);
      return;
    }
    if (shown >= words.length) return;
    const timer = window.setTimeout(() => setShown((n) => n + 1), WORD_MS);
    return () => window.clearTimeout(timer);
  }, [shown, reduced, words.length]);

  const complete = shown >= words.length;

  return (
    <section
      className="kw-seerah-gate"
      aria-label={t("seerah.gateAria")}
      data-kids-seerah-gate="true"
    >
      <KidsWorld3D world="seerah" />
      <MuqarnasFrame />
      <div className="kw-seerah-gate-inner">
        <p className="kw-seerah-gate-phrase" dir="rtl" lang="ar">
          {words.map((word, index) => (
            <span
              key={`${word}-${index}`}
              className="kw-seerah-gate-word"
              data-shown={index < shown ? "true" : "false"}
            >
              {word}
            </span>
          ))}
        </p>
        <button
          type="button"
          className="kw-seerah-gate-enter"
          onClick={onEnter}
          disabled={!complete}
          data-shown={complete ? "true" : "false"}
        >
          {t("seerah.enter")}
        </button>
      </div>
      <MuqarnasFrame flipped />
    </section>
  );
}

/**
 * Muqarnas frame: rows of nested arches as pure geometry (R1 — no being, no
 * implied presence). Static by design; the reverent world allows at most a
 * barely-perceptible ambient move, and stillness is the safer choice.
 */
function MuqarnasFrame({ flipped = false }: { flipped?: boolean }) {
  const arches = Array.from({ length: 9 }, (_, index) => index);
  return (
    <svg
      className="kw-seerah-muqarnas"
      data-flipped={flipped ? "true" : "false"}
      viewBox="0 0 900 140"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {arches.map((i) => (
        <path
          key={`outer-${i}`}
          d={`M${i * 100} 0 v40 a50 50 0 0 0 100 0 v-40`}
          fill="none"
          stroke="var(--w-accent, #C9A24B)"
          strokeWidth="1.2"
        />
      ))}
      {arches.map((i) => (
        <path
          key={`inner-${i}`}
          d={`M${i * 100 + 20} 0 v28 a30 30 0 0 0 60 0 v-28`}
          fill="none"
          stroke="var(--w-accent, #C9A24B)"
          strokeWidth="0.8"
          opacity="0.55"
        />
      ))}
    </svg>
  );
}
