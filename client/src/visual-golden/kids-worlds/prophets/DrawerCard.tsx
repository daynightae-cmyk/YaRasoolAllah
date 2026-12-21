/**
 * The Drawer Card (K5, sections 7.4–7.5) — the pulled drawer.
 *
 * Pulling a drawer reveals a three-layer paper-cut scene in depth (far, mid,
 * near) with the drawer's Quranic verses read verbatim from the governed
 * corpus (`UTHMANI_VERSES`), each with its surah name from the registry. Then
 * a quiet comprehension check: «عن أي نبي تتحدث هذه الآيات؟» — no timer, no
 * losing sound; a wrong answer gently reveals the right name. A correct
 * answer grants `story.finished` (ref `drawer:<id>`) once per day through the
 * published economy table.
 *
 * The hidden drawer has no quiz: it shows its verse and the surprise note.
 * Geometry only (R1): paper layers, places, tools, animals.
 */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { award, logEvent } from "../core/rewards";
import { chime } from "../core/audio";
import { progressStore } from "../core/useKidsProgress";
import { useReducedMotion } from "../core/useReducedMotion";
import { useKidsText } from "../core/i18n";
import { arabicDigits } from "../quran/quran-kids.data";
import { drawerQuiz, getDrawer } from "./prophets-kids.data";
import { DrawerMotif, FarLayer, MidLayer } from "./Motifs";
import styles from "./prophets.module.css";

export interface DrawerCardProps {
  drawerId: string;
  /** True when the real ledger already holds `story.finished` drawer:<id>. */
  done: boolean;
  onSolved: (drawerId: string) => void;
  onClose: () => void;
}

export function DrawerCard({ drawerId, done, onSolved, onClose }: DrawerCardProps) {
  const { t } = useKidsText();
  const reduced = useReducedMotion();
  const titleId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawer = getDrawer(drawerId);
  const quiz = drawerQuiz(drawerId);
  const [pulled, setPulled] = useState(reduced);
  const [result, setResult] = useState<"idle" | "correct">(done ? "correct" : "idle");
  const [revealedAnswer, setRevealedAnswer] = useState<string | null>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Focus the dialog itself, not the bottom close button: focusing a button
    // inside the scrollable card would scroll the child straight to the footer.
    cardRef.current?.focus?.({ preventScroll: true });
    return () => {
      previous?.focus?.();
    };
  }, []);

  // The signature pull: layers slide out after the dialog settles.
  useEffect(() => {
    if (reduced || pulled) return;
    const timer = window.setTimeout(() => setPulled(true), 60);
    return () => window.clearTimeout(timer);
  }, [pulled, reduced]);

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

  const answer = useCallback(
    (optionId: string) => {
      if (!quiz || result !== "idle") return;
      if (optionId === quiz.correctId) {
        setResult("correct");
        chime({ world: "prophets" });
        logEvent(progressStore, "prophets", "drawer.pulled", `drawer:${drawerId}`);
        award("prophets", "story.finished", `drawer:${drawerId}`);
        onSolved(drawerId);
        return;
      }
      // Gentle reveal — never a harsh loss (R5), and the child may still try.
      const correct = quiz.options.find((option) => option.drawerId === quiz.correctId);
      setRevealedAnswer(correct?.nameAr ?? null);
    },
    [drawerId, onSolved, quiz, result],
  );

  if (!drawer) return null;

  const title = drawer.hidden ? t("prophets.hiddenName") : drawer.nameAr;
  const feedback = !quiz
    ? ""
    : result === "correct"
      ? t("prophets.quizRight")
      : revealedAnswer
        ? t("prophets.quizReveal", { answer: revealedAnswer })
        : "";

  return (
    <div className={styles["kw-prophets-card-overlay"]} role="presentation">
      <div
        ref={cardRef}
        className={styles["kw-prophets-card"]}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-kids-prophets-card={drawer.id}
        dir="rtl"
        lang="ar"
        tabIndex={-1}
      >
        <h2 id={titleId} className={styles["kw-prophets-card-title"]}>
          {title}
        </h2>

        {/* The pulled drawer: three paper-cut layers in depth. */}
        <div
          className={styles["kw-prophets-scene"]}
          data-kids-prophets-scene="true"
          data-pulled={pulled ? "true" : "false"}
          aria-label={t("prophets.layersAria")}
          role="img"
        >
          <svg className={styles["kw-prophets-layer-far"]} viewBox="0 0 400 160" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <FarLayer motif={drawer.motif} />
          </svg>
          <svg className={styles["kw-prophets-layer-mid"]} viewBox="0 0 400 160" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <MidLayer motif={drawer.motif} />
          </svg>
          <div className={styles["kw-prophets-layer-near"]} aria-hidden="true">
            <DrawerMotif motif={drawer.motif} />
          </div>
        </div>

        <div className={styles["kw-prophets-verses"]} data-kids-prophets-verses="true">
          {drawer.verses.map((verse) => (
            <figure
              key={`${verse.surah}:${verse.ayah}`}
              className={styles["kw-prophets-verse"]}
              data-kids-prophets-verse={`${verse.surah}:${verse.ayah}`}
            >
              <figcaption className={styles["kw-prophets-verse-caption"]}>
                {t("prophets.surahLabel", { name: verse.surahNameAr })} ·{" "}
                {t("prophets.ayahLabel", { n: arabicDigits(verse.ayah) })}
              </figcaption>
              <p className={styles["kw-prophets-verse-text"]}>{verse.text}</p>
            </figure>
          ))}
        </div>

        {drawer.hidden ? (
          <div className={styles["kw-prophets-hidden-note"]} data-kids-prophets-hidden-found="true">
            <p className={styles["kw-prophets-hidden-found"]}>{t("prophets.hiddenFound")}</p>
            <p className={styles["kw-prophets-hidden-explain"]}>{t("prophets.hiddenNote")}</p>
          </div>
        ) : null}

        {quiz ? (
          <div className={styles["kw-prophets-quiz"]}>
            {done ? (
              <p className={styles["kw-prophets-done-note"]} data-kids-prophets-done-note="true">
                {t("prophets.doneNote")}
              </p>
            ) : (
              <>
                <p className={styles["kw-prophets-quiz-prompt"]}>{t("prophets.quizPrompt")}</p>
                <div
                  className={styles["kw-prophets-quiz-options"]}
                  role="group"
                  aria-label={t("prophets.quizPrompt")}
                >
                  {quiz.options.map((option) => {
                    const state =
                      option.drawerId !== quiz.correctId
                        ? undefined
                        : result === "correct"
                          ? "correct"
                          : revealedAnswer
                            ? "revealed"
                            : undefined;
                    return (
                      <button
                        key={option.drawerId}
                        type="button"
                        className={styles["kw-prophets-quiz-option"]}
                        data-kids-prophets-quiz-option={option.drawerId}
                        data-state={state}
                        disabled={result === "correct"}
                        onClick={() => answer(option.drawerId)}
                      >
                        {option.nameAr}
                      </button>
                    );
                  })}
                </div>
                <p
                  className={styles["kw-prophets-quiz-feedback"]}
                  data-kids-prophets-quiz-feedback="true"
                  role="status"
                  aria-live="polite"
                >
                  {feedback}
                </p>
              </>
            )}
          </div>
        ) : null}

        <p className={styles["kw-prophets-card-attribution"]} data-kids-prophets-attribution="true">
          {t("prophets.attributionLabel")}: {drawer.attributionAr}
        </p>

        <button
          ref={closeRef}
          type="button"
          className={styles["kw-prophets-card-close"]}
          data-kids-prophets-card-close="true"
          onClick={onClose}
        >
          {t("prophets.close")}
        </button>
      </div>
    </div>
  );
}
