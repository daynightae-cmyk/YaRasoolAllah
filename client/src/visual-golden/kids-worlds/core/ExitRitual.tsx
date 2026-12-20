/**
 * Exit Promise — the farewell ritual.
 *
 * Always shows, in this order:
 *  1. "What I learned today": lines extracted from the REAL events of this
 *     session through the content-derived resolvers registered by each world.
 *  2. At least one world skill chip.
 *  3. A gentle joy moment (camel + soft chime + twinkling star, reduced-motion safe).
 *  4. A short farewell with a supplication read verbatim from the governed corpus.
 *
 * The child is never trapped: "Keep playing" is always the first button and
 * leaving is always one clear tap away.
 */
import { useCallback, useEffect, useId, useRef } from "react";
import { useLocation } from "wouter";
import { sessionEvents } from "./useKidsProgress";
import { learnLinesFor } from "./learn-lines";
import { getFarewellDua } from "./farewell-dua";
import { WORLDS, SKILL_LABELS, type WorldId } from "./worlds.config";
import { Mascot } from "./Mascot";
import { chime } from "./audio";
import { useKidsText } from "./i18n";
import styles from "./core.module.css";

export interface ExitRitualProps {
  world: WorldId;
  /** Epoch ms when the world session started. */
  since: number;
  onStay: () => void;
  /** Optional hook for the host (e.g. reset state); navigation to /kids still happens. */
  onLeave?: () => void;
  /** Defaults to "/kids". */
  leaveTo?: string;
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ExitRitual({ world, since, onStay, onLeave, leaveTo = "/kids" }: ExitRitualProps) {
  const [, navigate] = useLocation();
  const { t, pick, isAr } = useKidsText();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const stayRef = useRef<HTMLButtonElement>(null);

  const events = sessionEvents(since);
  const lines = learnLinesFor(world, events, 2);
  const skills = WORLDS[world].skills.slice(0, 2);
  const dua = getFarewellDua();

  useEffect(() => {
    chime({ world });
  }, [world]);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    stayRef.current?.focus();
    return () => {
      previous?.focus?.();
    };
  }, []);

  const leave = useCallback(() => {
    onLeave?.();
    navigate(leaveTo);
  }, [leaveTo, navigate, onLeave]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onStay();
      return;
    }
    if (event.key !== "Tab") return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className={styles.overlay} role="presentation">
      <div
        ref={dialogRef}
        className={styles.card}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        data-kw-exit-ritual={world}
      >
        <div className={styles.cardMascot} data-kw-joy="true" aria-hidden="true">
          <Mascot mood="happy" size={104} still={WORLDS[world].minimumCalm} />
        </div>
        <h2 id={titleId} className={styles.cardTitle}>
          {t("exit.title")}
        </h2>

        <h3 className={styles.sectionTitle}>{t("exit.learned")}</h3>
        {lines.length > 0 ? (
          lines.map((line, index) => (
            <p key={index} className={styles.learnedLine} dir="rtl" lang="ar">
              {line}
            </p>
          ))
        ) : (
          <p className={styles.mutedLine}>{t("exit.empty")}</p>
        )}

        <p className={styles.skillsLabel}>{t("exit.skills")}</p>
        <ul className={styles.skills} aria-label={t("exit.skills")}>
          {skills.map((skill) => (
            <li key={skill} className={styles.skillChip}>
              {isAr ? SKILL_LABELS[skill].ar : SKILL_LABELS[skill].en}
            </li>
          ))}
        </ul>

        {dua ? (
          <div className={styles.dua} role="group" aria-label={t("exit.duaLabel")} data-kw-farewell-dua={`${dua.surah}:${dua.ayah}`}>
            <p className={styles.duaText} dir="rtl" lang="ar">
              {dua.text}
            </p>
            <p className={styles.duaRef}>
              {dua.referenceAr} · {pick("تنزيل · عثماني مصغّر 1.1", "Tanzil · Uthmani-min 1.1")}
            </p>
          </div>
        ) : null}

        <div className={styles.actions}>
          <button ref={stayRef} type="button" className={`${styles.btn} ${styles.primaryBtn}`} onClick={onStay}>
            {t("exit.stay")}
          </button>
          <button type="button" className={`${styles.btn} ${styles.ghostBtn}`} onClick={leave}>
            {t("exit.leave")}
          </button>
        </div>
      </div>
    </div>
  );
}
