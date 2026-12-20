/**
 * Parent gate — a soft arithmetic barrier for the grown-ups' corner.
 *
 * It is NOT a security control: it stores nothing and sends nothing. It only
 * makes accidental taps by very young children unlikely before exposing
 * progress export/clear, daily play time, age band or calm night.
 */
import { useId, useMemo, useRef, useState, useEffect } from "react";
import { useKidsText } from "./i18n";
import styles from "./core.module.css";

function freshQuestion(): { a: number; b: number } {
  return {
    a: 7 + Math.floor(Math.random() * 6),
    b: 6 + Math.floor(Math.random() * 5),
  };
}

export interface ParentGateProps {
  onPass: () => void;
  onCancel: () => void;
}

export function ParentGate({ onPass, onCancel }: ParentGateProps) {
  const { t } = useKidsText();
  const titleId = useId();
  const [question, setQuestion] = useState(freshQuestion);
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const answer = useMemo(() => question.a * question.b, [question]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = () => {
    if (Number(value) === answer) {
      onPass();
      return;
    }
    setWrong(true);
    setValue("");
    setQuestion(freshQuestion());
  };

  return (
    <div
      className={styles.overlay}
      role="presentation"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onCancel();
        }
      }}
    >
      <div
        className={`${styles.card} ${styles.parentCard}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-kw-parent-gate="true"
      >
        <h2 id={titleId} className={styles.parentTitle}>
          {t("parent.title")}
        </h2>
        <p className={styles.parentPrompt}>{t("parent.prompt", { a: question.a, b: question.b })}</p>
        <input
          ref={inputRef}
          className={styles.parentInput}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          dir="ltr"
          value={value}
          aria-label={t("parent.inputAria")}
          aria-describedby="kw-parent-feedback"
          onChange={(event) => {
            setWrong(false);
            setValue(event.target.value.replace(/\D/g, "").slice(0, 4));
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              submit();
            }
          }}
        />
        <p id="kw-parent-feedback" className={styles.parentError} role="status" aria-live="polite">
          {wrong ? t("parent.wrong") : ""}
        </p>
        <div className={styles.parentActions}>
          <button type="button" className={`${styles.btn} ${styles.ghostBtn}`} onClick={onCancel}>
            {t("parent.cancel")}
          </button>
          <button type="button" className={`${styles.btn} ${styles.primaryBtn}`} onClick={submit} disabled={value.length === 0}>
            {t("parent.enter")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Pure helper exported for tests: is `input` the right answer to a·b? */
export function isParentAnswer(input: string, a: number, b: number): boolean {
  if (!/^\d+$/.test(input)) return false;
  return Number(input) === a * b;
}
