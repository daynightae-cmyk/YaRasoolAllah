/**
 * Games world («سوق القافلة») — the stall card (K6, sections 7.4–7.5).
 *
 * One dialog holds the real little game of the opened stall:
 *  - «ذاكرة السوق»: match the six market motif pairs.
 *  - «ألغاز القافلة»: three real questions from the governed chapter
 *    metadata (`buildKidsQuiz`) with the registry reference shown after
 *    each right answer.
 *  - «حروف السوق»: pick the first letter of each verbatim word of 112:1.
 *  - «سلة التمر»: collect date seeds equal to a surah's real ayah count.
 *
 * No timer, no losing sound (7.5): a wrong choice turns amber and the child
 * simply tries again. Winning the game calls `onWon` exactly once per game
 * instance; the page grants the published `game.won` reward through the
 * ledger (which dedupes per day).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { buildKidsQuiz } from "@/visual-golden/services/kids-quiz";
import { useKidsText } from "../core/i18n";
import {
  MEMORY_MOTIFS,
  baseText,
  countTarget,
  letterRounds,
  memoryDeck,
  type GamesMotif,
} from "./games-kids.data";
import { MarketMotif } from "./Motifs";
import styles from "./games.module.css";

export interface StallCardProps {
  stallId: string;
  done: boolean;
  /** Number of stalls completed in the ledger (drives the date target). */
  completedStalls: number;
  onWon: (stallId: string) => void;
  onClose: () => void;
}

export function StallCard({ stallId, done, completedStalls, onWon, onClose }: StallCardProps) {
  const { t } = useKidsText();
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = `kw-games-title-${stallId}`;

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

  const title =
    stallId === "memory"
      ? t("games.stallMemory")
      : stallId === "riddles"
        ? t("games.stallRiddles")
        : stallId === "letters"
          ? t("games.stallLetters")
          : stallId === "dates"
            ? t("games.stallDates")
            : t("games.secretName");

  return (
    <div className={styles["kw-games-card-overlay"]} role="presentation">
      <div
        ref={cardRef}
        className={styles["kw-games-card"]}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-kids-games-card={stallId}
        dir="rtl"
        lang="ar"
        tabIndex={-1}
      >
        <h2 id={titleId} className={styles["kw-games-card-title"]}>
          {title}
        </h2>
        {done ? <p className={styles["kw-games-done-note"]}>{t("games.doneNote")}</p> : null}

        {stallId === "memory" ? <MemoryGame onWon={() => onWon("memory")} /> : null}
        {stallId === "riddles" ? <RiddleGame onWon={() => onWon("riddles")} /> : null}
        {stallId === "letters" ? <LetterGame onWon={() => onWon("letters")} /> : null}
        {stallId === "dates" ? (
          <DateGame completedStalls={completedStalls} onWon={() => onWon("dates")} />
        ) : null}
        {stallId === "secret" ? <SecretStall /> : null}

        <button
          type="button"
          className={styles["kw-games-card-close"]}
          data-kids-games-card-close="true"
          onClick={onClose}
        >
          {t("games.close")}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared win hook: calls onWon exactly once per mounted game.         */
/* ------------------------------------------------------------------ */
function useWinOnce(won: boolean, onWon: () => void) {
  const fired = useRef(false);
  useEffect(() => {
    if (!won || fired.current) return;
    fired.current = true;
    onWon();
  }, [won, onWon]);
}

/* ------------------------- memory match --------------------------- */

function MemoryGame({ onWon }: { onWon: () => void }) {
  const { t } = useKidsText();
  const deck = useMemo(memoryDeck, []);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<GamesMotif[]>([]);
  const [wrongPair, setWrongPair] = useState(false);
  const timer = useRef<number | null>(null);
  const won = matched.length === MEMORY_MOTIFS.length;
  useWinOnce(won, onWon);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const flip = (index: number) => {
    const motif = deck[index];
    if (!motif || open.length === 2 || open.includes(index) || matched.includes(motif)) return;
    const next = [...open, index];
    setOpen(next);
    if (next.length !== 2) return;
    const [a, b] = next as [number, number];
    if (deck[a] === deck[b]) {
      setMatched((list) => [...list, deck[a]!]);
      setOpen([]);
      return;
    }
    setWrongPair(true);
    timer.current = window.setTimeout(() => {
      setOpen([]);
      setWrongPair(false);
      timer.current = null;
    }, 700);
  };

  return (
    <div className={styles["kw-games-game"]} data-kids-games-memory="true">
      <p className={styles["kw-games-prompt"]}>{t("games.memoryPrompt")}</p>
      <div className={styles["kw-games-memory-grid"]} role="group" aria-label={t("games.memoryPrompt")}>
        {deck.map((motif, index) => {
          const shown = open.includes(index) || matched.includes(motif);
          const motifName = MEMORY_MOTIFS.find((m) => m.id === motif)?.nameAr ?? motif;
          return (
            <button
              key={index}
              type="button"
              className={styles["kw-games-memory-card"]}
              data-kids-games-memory-card={index}
              data-motif={motif}
              data-shown={shown ? "true" : "false"}
              data-wrong={wrongPair && open.includes(index) ? "true" : "false"}
              aria-label={shown ? motifName : t("games.cardHiddenAria")}
              onClick={() => flip(index)}
            >
              {shown ? <MarketMotif motif={motif} /> : <span aria-hidden="true">✦</span>}
            </button>
          );
        })}
      </div>
      <p className={styles["kw-games-status"]} aria-live="polite">
        {won ? t("games.memoryWon") : t("games.memoryPairs", { n: matched.length })}
      </p>
    </div>
  );
}

/* --------------------------- riddles ------------------------------ */

function RiddleGame({ onWon }: { onWon: () => void }) {
  const { t } = useKidsText();
  const questions = useMemo(
    () => buildKidsQuiz(QURAN_CHAPTERS, 6)?.questions.slice(0, 3) ?? [],
    [],
  );
  const [index, setIndex] = useState(0);
  const [wrongOption, setWrongOption] = useState<number | null>(null);
  const [lastReference, setLastReference] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const question = questions[index];
  useWinOnce(solved, onWon);

  const choose = (optionIndex: number) => {
    if (!question || solved) return;
    if (optionIndex !== question.correctIndex) {
      setWrongOption(optionIndex);
      return;
    }
    setWrongOption(null);
    setLastReference(question.referenceAr);
    if (index + 1 >= questions.length) {
      setSolved(true);
    } else {
      setIndex(index + 1);
    }
  };

  if (!question) return null;

  return (
    <div className={styles["kw-games-game"]} data-kids-games-riddles="true">
      <p className={styles["kw-games-prompt"]} data-kids-games-question={question.id}>
        {question.promptAr}
      </p>
      <div className={styles["kw-games-options"]} role="group" aria-label={question.promptAr}>
        {question.options.map((option, optionIndex) => (
          <button
            key={option}
            type="button"
            className={styles["kw-games-option"]}
            data-kids-games-option={optionIndex}
            data-wrong={wrongOption === optionIndex ? "true" : "false"}
            onClick={() => choose(optionIndex)}
          >
            {option}
          </button>
        ))}
      </div>
      <p className={styles["kw-games-status"]} aria-live="polite">
        {solved ? t("games.riddlesWon") : wrongOption !== null ? t("games.tryAgain") : ""}
      </p>
      {lastReference ? (
        <p className={styles["kw-games-reference"]} data-kids-games-reference="true">
          {lastReference}
        </p>
      ) : null}
    </div>
  );
}

/* -------------------------- letters -------------------------------- */

function LetterGame({ onWon }: { onWon: () => void }) {
  const { t } = useKidsText();
  const rounds = useMemo(letterRounds, []);
  const [index, setIndex] = useState(0);
  const [wrongOption, setWrongOption] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const round = rounds[index];
  useWinOnce(solved, onWon);

  const choose = (option: string) => {
    if (!round || solved) return;
    if (option !== round.first) {
      setWrongOption(option);
      return;
    }
    setWrongOption(null);
    if (index + 1 >= rounds.length) {
      setSolved(true);
    } else {
      setIndex(index + 1);
    }
  };

  if (!round) return null;

  return (
    <div className={styles["kw-games-game"]} data-kids-games-letters="true">
      <p className={styles["kw-games-prompt"]}>{t("games.lettersPrompt")}</p>
      <p className={styles["kw-games-word"]} data-kids-games-word={baseText(round.word)}>
        {round.word}
      </p>
      <div className={styles["kw-games-options"]} role="group" aria-label={t("games.lettersPrompt")}>
        {round.options.map((option) => (
          <button
            key={option}
            type="button"
            className={styles["kw-games-option"]}
            data-kids-games-letter={option}
            data-wrong={wrongOption === option ? "true" : "false"}
            onClick={() => choose(option)}
          >
            {option}
          </button>
        ))}
      </div>
      <p className={styles["kw-games-status"]} aria-live="polite">
        {solved ? t("games.lettersWon") : wrongOption !== null ? t("games.tryAgain") : ""}
      </p>
    </div>
  );
}

/* --------------------------- dates -------------------------------- */

function DateGame({ completedStalls, onWon }: { completedStalls: number; onWon: () => void }) {
  const { t } = useKidsText();
  const target = useMemo(() => countTarget(completedStalls), [completedStalls]);
  const [collected, setCollected] = useState(0);
  const won = collected >= target.ayahCount;
  useWinOnce(won, onWon);

  return (
    <div className={styles["kw-games-game"]} data-kids-games-dates="true">
      <p className={styles["kw-games-prompt"]}>{t("games.datesPrompt")}</p>
      <div className={styles["kw-games-dates-basket"]} role="group" aria-label={t("games.datesPrompt")}>
        {Array.from({ length: target.ayahCount }, (_, i) => (
          <button
            key={i}
            type="button"
            className={styles["kw-games-date"]}
            data-kids-games-date={i}
            data-collected={i < collected ? "true" : "false"}
            disabled={i < collected}
            aria-label={t("games.dateAria", { n: i + 1 })}
            onClick={() => setCollected((n) => (i === n ? n + 1 : n))}
          >
            <MarketMotif motif="date" />
          </button>
        ))}
      </div>
      <p className={styles["kw-games-status"]} aria-live="polite" data-kids-games-counted={collected}>
        {won
          ? t("games.datesWon", {
              name: target.surahNameAr,
              n: String(target.ayahCount).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]),
            })
          : t("games.datesCount", {
              n: String(collected).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]),
            })}
      </p>
    </div>
  );
}

/* --------------------------- secret ------------------------------- */

function SecretStall() {
  const { t } = useKidsText();
  return (
    <div className={styles["kw-games-secret-found"]} data-kids-games-secret-found="true">
      <p className={styles["kw-games-secret-title"]}>{t("games.secretFound")}</p>
      <p className={styles["kw-games-secret-note"]}>{t("games.secretNote")}</p>
      <div className={styles["kw-games-secret-tree"]} aria-hidden="true">
        <svg viewBox="0 0 160 120" focusable="false">
          <path d="M80 112 L80 64" stroke="var(--w-ink, #4A2B10)" strokeWidth="6" strokeLinecap="round" />
          <path d="M80 74 q-26 -8 -34 -34 q26 4 34 34 Z" fill="var(--kw-leaf, #5FA85A)" />
          <path d="M80 70 q26 -8 34 -34 q-26 4 -34 34 Z" fill="var(--kw-leaf, #5FA85A)" opacity="0.85" />
          <circle cx="62" cy="56" r="5" fill="var(--w-accent, #F08A3C)" />
          <circle cx="98" cy="52" r="5" fill="var(--w-accent, #F08A3C)" />
          <circle cx="80" cy="44" r="5" fill="var(--kw-gold, #C9A24B)" />
          <path d="M52 112 L108 112" stroke="var(--kw-sand, #E9D8B4)" strokeWidth="6" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}
