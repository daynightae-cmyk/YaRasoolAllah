/**
 * The Ayah Card (K4) — the reading card of a garden gate.
 *
 * Shows the gate surah's verses verbatim from the governed Tanzil Uthmani-min
 * corpus (`UTHMANI_VERSES`), its attribution, and the signature tap-to-order
 * challenge: put the words of the opening ayah back in order by tapping them
 * one at a time. Every correct tap sprouts a small leaf under the word; a
 * mistake never punishes — it only invites another look. No timers.
 *
 * On completing the surah, the rare oasis flower blooms (identity surprise)
 * and the `ayah.memorized` reward is granted through the published economy
 * table, once per day per surah. A surah already memorized in the real ledger
 * opens already complete — never painted ahead, never re-awarded.
 */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { award, logEvent } from "../core/rewards";
import { chime } from "../core/audio";
import { progressStore } from "../core/useKidsProgress";
import { useKidsText } from "../core/i18n";
import { arabicDigits, getGateSurah, wordChallenge } from "./quran-kids.data";
import { RareFlower } from "./RareFlower";
import styles from "./quran.module.css";

export interface AyahCardProps {
  surah: number;
  /** True when the real ledger already holds `ayah.memorized` for this surah. */
  done: boolean;
  onSolved: (surah: number) => void;
  onClose: () => void;
}

export function AyahCard({ surah, done, onSolved, onClose }: AyahCardProps) {
  const { t } = useKidsText();
  const titleId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const card = getGateSurah(surah);
  const challenge = wordChallenge(surah);
  const total = challenge?.solution.length ?? 0;
  const [placed, setPlaced] = useState(done ? total : 0);
  const [solvedNow, setSolvedNow] = useState(false);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const solved = placed >= total && total > 0;

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Focus the dialog itself, not the bottom close button: focusing a button
    // inside the scrollable card would scroll the child straight to the footer.
    cardRef.current?.focus?.({ preventScroll: true });
    return () => {
      previous?.focus?.();
    };
  }, []);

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

  const tapWord = useCallback(
    (tileId: string, position: number) => {
      if (!challenge || solved) return;
      const expected = challenge.solution[placed];
      if (!expected || position !== expected.position) {
        setWrongId(tileId);
        return;
      }
      setWrongId(null);
      const next = placed + 1;
      setPlaced(next);
      if (next >= challenge.solution.length) {
        setSolvedNow(true);
        chime({ world: "quran" });
        logEvent(progressStore, "quran", "ayah.read", `${surah}:${challenge.ayah}`);
        award("quran", "ayah.memorized", `surah:${surah}`);
        onSolved(surah);
      }
    },
    [challenge, onSolved, placed, solved, surah],
  );

  if (!card || !challenge) return null;

  const placedTiles = challenge.solution.slice(0, placed);
  const remainingTiles = challenge.bank.filter((tile) => tile.position >= placed);
  const feedback = solved
    ? solvedNow || !done
      ? t("quran.correctAll", { name: card.nameAr, count: arabicDigits(card.ayahCount) })
      : t("quran.alreadyDone")
    : wrongId
      ? t("quran.wrongTap")
      : "";

  return (
    <div className={styles["kw-quran-card-overlay"]} role="presentation">
      <div
        ref={cardRef}
        className={styles["kw-quran-card"]}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-kids-quran-card={String(surah)}
        dir="rtl"
        lang="ar"
        tabIndex={-1}
      >
        <h2 id={titleId} className={styles["kw-quran-card-title"]}>
          {card.nameAr}
        </h2>
        <p className={styles["kw-quran-card-meta"]} data-kids-quran-card-meta="true">
          {t("quran.cardMeta", {
            count: arabicDigits(card.ayahCount),
            kind: t(card.revelationType === "meccan" ? "quran.meccan" : "quran.medinan"),
          })}
        </p>

        <div className={styles["kw-quran-card-verses"]} data-kids-quran-verses="true">
          {card.verses.map((verse) => (
            <p
              key={verse.ayah}
              className={styles["kw-quran-card-verse"]}
              data-kids-quran-verse={`${verse.surah}:${verse.ayah}`}
            >
              {verse.text}
              <span
                className={styles["kw-quran-card-ayah-no"]}
                data-kids-quran-ayah-no={String(verse.ayah)}
              >
                {arabicDigits(verse.ayah)}
              </span>
            </p>
          ))}
        </div>

        <div className={styles["kw-quran-challenge"]} data-kids-quran-challenge="true">
          <p className={styles["kw-quran-challenge-prompt"]}>{t("quran.challengePrompt")}</p>
          <div
            className={styles["kw-quran-placed"]}
            role="group"
            aria-label={t("quran.placedAria")}
            data-kids-quran-placed="true"
            data-count={String(placed)}
          >
            {placedTiles.length === 0 ? (
              <span className={styles["kw-quran-placed-empty"]} aria-hidden="true">
                <LeafSprout muted />
              </span>
            ) : null}
            {placedTiles.map((tile) => (
              <span
                key={tile.id}
                className={styles["kw-quran-placed-word"]}
                data-kids-quran-placed-word={tile.id}
                data-sprouted="true"
              >
                <span className={styles["kw-quran-placed-text"]}>{tile.text}</span>
                <LeafSprout />
              </span>
            ))}
          </div>

          {remainingTiles.length > 0 ? (
            <div
              className={styles["kw-quran-bank"]}
              role="group"
              aria-label={t("quran.bankAria")}
              data-kids-quran-bank="true"
            >
              {remainingTiles.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  className={styles["kw-quran-bank-word"]}
                  data-kids-quran-bank-word={tile.id}
                  data-state={wrongId === tile.id ? "wrong" : undefined}
                  onClick={() => tapWord(tile.id, tile.position)}
                >
                  {tile.text}
                </button>
              ))}
            </div>
          ) : null}

          <p
            className={styles["kw-quran-feedback"]}
            data-kids-quran-feedback="true"
            role="status"
            aria-live="polite"
          >
            {feedback}
          </p>
        </div>

        {solved ? (
          <div className={styles["kw-quran-solved"]} data-kids-quran-solved="true">
            <RareFlower
              className={styles["kw-quran-solved-flower"]}
              label={t("quran.surpriseAria")}
            />
          </div>
        ) : null}

        <p className={styles["kw-quran-card-attribution"]} data-kids-quran-attribution="true">
          {t("quran.attributionLabel")}: {card.attributionAr}
        </p>

        <button
          ref={closeRef}
          type="button"
          className={styles["kw-quran-card-close"]}
          data-kids-quran-card-close="true"
          onClick={onClose}
        >
          {t("quran.close")}
        </button>
      </div>
    </div>
  );
}

/**
 * The signature sprout: a two-leaf seedling that grows under a correctly
 * placed word. Pure geometry, no being (R1).
 */
function LeafSprout({ muted }: { muted?: boolean }) {
  return (
    <svg
      className={styles["kw-quran-leaf"]}
      viewBox="0 0 40 20"
      width="40"
      height="20"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M20 20 L20 8"
        stroke={muted ? "var(--kw-leaf, #5FA85A)" : "var(--w-accent, #2F7D3A)"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
        opacity={muted ? 0.35 : 0.9}
      />
      <path
        d="M20 12 C12 12 6 8 4 2 C12 2 18 6 20 12 Z"
        fill="var(--kw-leaf, #5FA85A)"
        opacity={muted ? 0.3 : 0.95}
      />
      <path
        d="M20 14 C28 14 34 10 36 4 C28 4 22 8 20 14 Z"
        fill="var(--kw-leaf, #5FA85A)"
        opacity={muted ? 0.3 : 0.95}
      />
    </svg>
  );
}
