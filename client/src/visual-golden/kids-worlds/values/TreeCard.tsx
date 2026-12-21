/**
 * Values world («بستان الأخلاق») — the tree card (K8, sections 7.4–7.5).
 *
 * Three scenarios, one kind deed each. A kind choice grows a leaf and logs
 * `scenario.done`; any other choice is answered gently (no loss, no timer).
 * After the third leaf the tree is ready to bear fruit, and a grown-up
 * confirms the real deed through the shared ParentGate - only then is
 * `deed.confirmed` granted (3 dates, once per day per tree) and the fruit
 * appears from the ledger.
 */
import { useEffect, useRef, useState } from "react";
import { award, logEvent } from "../core/rewards";
import { progressStore } from "../core/useKidsProgress";
import { useKidsText } from "../core/i18n";
import { ParentGate } from "../core/ParentGate";
import { deedRef, getTree } from "./values-kids.data";
import { OrchardTree } from "./Orchard";
import styles from "./values.module.css";

export interface TreeCardProps {
  treeId: string;
  /** True when the real ledger already holds this tree's confirmed deed. */
  done: boolean;
  onConfirmed: (treeId: string) => void;
  onClose: () => void;
}

export function TreeCard({ treeId, done, onConfirmed, onClose }: TreeCardProps) {
  const { t } = useKidsText();
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = `kw-values-title-${treeId}`;
  const tree = getTree(treeId);
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [leaves, setLeaves] = useState(0);
  const [wrongOption, setWrongOption] = useState<number | null>(null);
  const [parentOpen, setParentOpen] = useState(false);
  const [justConfirmed, setJustConfirmed] = useState(false);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cardRef.current?.focus?.({ preventScroll: true });
    return () => {
      previous?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !parentOpen) {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, parentOpen]);

  if (!tree) return null;

  const scenario = tree.scenarios[scenarioIndex];
  const ready = leaves >= tree.scenarios.length;
  const fruited = done || justConfirmed;

  const choose = (optionIndex: number) => {
    if (!scenario) return;
    const option = scenario.options[optionIndex];
    if (!option) return;
    if (!option.kind) {
      setWrongOption(optionIndex);
      return;
    }
    setWrongOption(null);
    logEvent(progressStore, "values", "scenario.done", `scenario:${scenario.id}`);
    setLeaves((n) => n + 1);
    setScenarioIndex((i) => i + 1);
  };

  const confirm = () => {
    award("values", "deed.confirmed", deedRef(treeId));
    setJustConfirmed(true);
    setParentOpen(false);
    onConfirmed(treeId);
  };

  return (
    <div className={styles["kw-values-card-overlay"]} role="presentation">
      <div
        ref={cardRef}
        className={styles["kw-values-card"]}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-kids-values-card={tree.id}
        dir="rtl"
        lang="ar"
        tabIndex={-1}
      >
        <h2 id={titleId} className={styles["kw-values-card-title"]}>
          {tree.nameAr}
        </h2>
        <p className={styles["kw-values-card-meaning"]}>{tree.meaningAr}</p>

        <div className={styles["kw-values-card-tree"]} aria-hidden="true">
          <OrchardTree fruits={fruited ? 3 : 0} leaves={leaves} bird={fruited} />
        </div>

        {fruited ? (
          <p className={styles["kw-values-confirmed"]} data-kids-values-confirmed="true">
            {t("values.confirmedNote")}
          </p>
        ) : !ready ? (
          <div className={styles["kw-values-scenario"]} data-kids-values-scenario={scenario?.id}>
            <p className={styles["kw-values-prompt"]}>{scenario?.promptAr}</p>
            <div className={styles["kw-values-options"]} role="group" aria-label={scenario?.promptAr}>
              {scenario?.options.map((option, index) => (
                <button
                  key={option.textAr}
                  type="button"
                  className={styles["kw-values-option"]}
                  data-kids-values-option={index}
                  data-wrong={wrongOption === index ? "true" : "false"}
                  onClick={() => choose(index)}
                >
                  {option.textAr}
                </button>
              ))}
            </div>
            <p className={styles["kw-values-feedback"]} aria-live="polite">
              {wrongOption !== null ? t("values.tryAgain") : ""}
            </p>
          </div>
        ) : (
          <div className={styles["kw-values-ready"]} data-kids-values-ready="true">
            <p className={styles["kw-values-ready-text"]}>{t("values.readyText")}</p>
            <button
              type="button"
              className={styles["kw-values-confirm"]}
              data-kids-values-confirm="true"
              onClick={() => setParentOpen(true)}
            >
              {t("values.confirmWithParent")}
            </button>
          </div>
        )}

        <button
          type="button"
          className={styles["kw-values-card-close"]}
          data-kids-values-card-close="true"
          onClick={onClose}
        >
          {t("values.close")}
        </button>
      </div>
      {parentOpen ? <ParentGate onPass={confirm} onCancel={() => setParentOpen(false)} /> : null}
    </div>
  );
}
