/**
 * The reverent station card (K3, sections 7.4–7.5).
 *
 * Opens over the manuscript map with: the abstract place motif (geometry only,
 * R1), the event title and date, three sentences read verbatim from the
 * governed records, the source loci, and a quiet comprehension check —
 * no timer, no pressure, no losing sound. A wrong answer never punishes: it
 * gently reveals the correct one («ما أجمل أنك تفكّر!»). A correct answer
 * earns the published reward once per day through the fixed economy table.
 */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { award } from "../core/rewards";
import { chime } from "../core/audio";
import { useKidsText } from "../core/i18n";
import { getStationCard, stationQuiz, type StationMotif } from "./seerah-kids.data";
import styles from "./seerah.module.css";

export interface StationCardProps {
  stationId: string;
  onClose: () => void;
}

export function StationCard({ stationId, onClose }: StationCardProps) {
  const { t } = useKidsText();
  const titleId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const card = getStationCard(stationId);
  const quiz = stationQuiz(stationId);
  const [result, setResult] = useState<"idle" | "correct" | "revealed">("idle");
  const [revealedAnswer, setRevealedAnswer] = useState<string | null>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => {
      previous?.focus?.();
    };
  }, []);

  const answer = useCallback(
    (optionId: string) => {
      if (!quiz || result !== "idle") return;
      if (optionId === quiz.correctId) {
        setResult("correct");
        chime({ world: "seerah" });
        award("seerah", "story.finished", `station:${stationId}`);
        return;
      }
      // Gentle reveal — never a harsh loss (R5).
      const correct = quiz.options.find((option) => option.id === quiz.correctId);
      setRevealedAnswer(correct?.nameAr ?? null);
      setResult("revealed");
    },
    [quiz, result, stationId],
  );

  useEffect(() => {
    const dialog = cardRef.current;
    if (!dialog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  if (!card) return null;

  return (
    <div className={styles["kw-seerah-card-overlay"]} role="presentation">
      <div
        ref={cardRef}
        className={styles["kw-seerah-card"]}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-kids-seerah-card={card.id}
        dir="rtl"
        lang="ar"
      >
        <div className={styles["kw-seerah-card-motif"]} aria-hidden="true">
          <StationMotif motif={card.motif} />
        </div>
        <h2 id={titleId} className={styles["kw-seerah-card-title"]}>
          {card.titleAr}
        </h2>
        <p className={styles["kw-seerah-card-date"]}>
          {card.dateTextAr} · {card.regionAr}
        </p>
        <p className={styles["kw-seerah-card-line"]}>{card.summaryAr}</p>
        <p className={styles["kw-seerah-card-line"]}>{card.significanceAr}</p>
        <p className={styles["kw-seerah-card-line"]}>{card.placeNoteAr}</p>
        {card.sourcesAr.length > 0 ? (
          <p className={styles["kw-seerah-card-sources"]}>
            {t("seerah.sourcesLabel")}: {card.sourcesAr.join(" · ")}
          </p>
        ) : null}

        {quiz ? (
          <div className={styles["kw-seerah-quiz"]}>
            <p className={styles["kw-seerah-quiz-prompt"]}>{t("seerah.quizPrompt")}</p>
            <div className={styles["kw-seerah-quiz-options"]} role="group" aria-label={t("seerah.quizPrompt")}>
              {quiz.options.map((option) => {
                const state =
                  result === "idle"
                    ? undefined
                    : option.id === quiz.correctId
                      ? result === "correct"
                        ? "correct"
                        : "revealed"
                      : undefined;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={styles["kw-seerah-quiz-option"]}
                    data-kids-seerah-quiz-option={option.id}
                    data-state={state}
                    disabled={result !== "idle"}
                    onClick={() => answer(option.id)}
                  >
                    {option.nameAr}
                  </button>
                );
              })}
            </div>
            <p
              className={styles["kw-seerah-quiz-feedback"]}
              data-kids-seerah-quiz-feedback="true"
              role="status"
              aria-live="polite"
            >
              {result === "correct"
                ? t("seerah.quizRight")
                : result === "revealed"
                  ? t("seerah.quizReveal", { answer: revealedAnswer ?? "" })
                  : ""}
            </p>
          </div>
        ) : null}

        <button
          ref={closeRef}
          type="button"
          className={styles["kw-seerah-card-close"]}
          data-kids-seerah-card-close="true"
          onClick={onClose}
        >
          {t("seerah.close")}
        </button>
      </div>
    </div>
  );
}

/**
 * Abstract place motifs — pure geometry from the four-color palette.
 * No being, no shadow, no implied presence (R1).
 */
function StationMotif({ motif }: { motif: StationMotif }) {
  const common = {
    width: 120,
    height: 90,
    viewBox: "0 0 120 90",
    focusable: "false" as const,
  };
  switch (motif) {
    case "kaaba":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M35 30 L60 18 L85 30 L60 42 Z" fill="var(--kw-night, #0E1A33)" />
          <path d="M35 30 L60 42 L60 78 L35 66 Z" fill="var(--kw-emerald, #0F5B4A)" />
          <path d="M85 30 L60 42 L60 78 L85 66 Z" fill="var(--kw-night, #0E1A33)" />
          <rect x="55" y="56" width="10" height="22" rx="2" fill="var(--kw-gold, #C9A24B)" />
          <path d="M96 12 l2.2 4.8 5 .6 -3.7 3.5 1 5 -4.5-2.6 -4.5 2.6 1-5 -3.7-3.5 5-.6 Z" fill="var(--kw-gold, #C9A24B)" />
        </svg>
      );
    case "cave":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M10 78 L48 22 L86 78 Z" fill="var(--kw-emerald, #0F5B4A)" />
          <path d="M40 78 q8 -22 16 0 Z" fill="var(--kw-night, #0E1A33)" />
          <circle cx="98" cy="18" r="7" fill="var(--kw-gold, #C9A24B)" />
        </svg>
      );
    case "town-hill":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M6 78 Q60 34 114 78 Z" fill="var(--kw-emerald, #0F5B4A)" opacity="0.9" />
          <rect x="40" y="52" width="12" height="14" fill="var(--kw-night, #0E1A33)" />
          <rect x="56" y="46" width="12" height="20" fill="var(--kw-night, #0E1A33)" />
          <rect x="72" y="54" width="12" height="12" fill="var(--kw-night, #0E1A33)" />
          <path d="M62 46 L62 38 L66 34 L66 46 Z" fill="var(--kw-gold, #C9A24B)" />
        </svg>
      );
    case "mosque":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M34 62 q26 -30 52 0 Z" fill="var(--kw-emerald, #0F5B4A)" />
          <rect x="30" y="62" width="60" height="16" fill="var(--kw-night, #0E1A33)" />
          <rect x="92" y="34" width="8" height="44" fill="var(--kw-night, #0E1A33)" />
          <circle cx="96" cy="28" r="5" fill="var(--kw-gold, #C9A24B)" />
          <path d="M18 78 q4 -18 10 -22 M18 78 q-4 -18 -10 -22" stroke="var(--kw-emerald, #0F5B4A)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "valley-water":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M4 66 Q34 44 60 60 T116 58 L116 78 L4 78 Z" fill="var(--kw-emerald, #0F5B4A)" opacity="0.85" />
          <path d="M14 70 q8 -5 16 0 t16 0 t16 0 t16 0 t16 0" stroke="var(--kw-night, #0E1A33)" strokeWidth="2.4" opacity="0.55" fill="none" strokeLinecap="round" />
          <path d="M88 62 L88 40 M88 42 q-10 -8 -16 -2 M88 42 q10 -8 16 -2 M88 40 q-4 -10 -12 -10 M88 40 q4 -10 12 -10" stroke="var(--kw-night, #0E1A33)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "mountain":
      return (
        <svg {...common} aria-hidden="true">
          <path d="M6 78 L40 30 L62 60 L80 38 L114 78 Z" fill="var(--kw-emerald, #0F5B4A)" />
          <circle cx="24" cy="20" r="8" fill="var(--kw-gold, #C9A24B)" />
        </svg>
      );
    case "conquest":
    default:
      return (
        <svg {...common} aria-hidden="true">
          <path d="M42 38 L60 29 L78 38 L60 47 Z" fill="var(--kw-night, #0E1A33)" />
          <path d="M42 38 L60 47 L60 74 L42 65 Z" fill="var(--kw-emerald, #0F5B4A)" />
          <path d="M78 38 L60 47 L60 74 L78 65 Z" fill="var(--kw-night, #0E1A33)" />
          <path
            d="M60 8 L60 18 M60 78 L60 84 M28 46 L38 46 M82 46 L92 46 M37 22 L44 29 M83 22 L76 29 M37 70 L44 63 M83 70 L76 63"
            stroke="var(--kw-gold, #C9A24B)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}
