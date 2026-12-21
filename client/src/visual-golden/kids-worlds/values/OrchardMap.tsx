/**
 * Values world («بستان الأخلاق») — the orchard itself (K8, layout
 * «orchard-trees»).
 *
 * Seven trees in rows under the sun. A tree bears fruit and receives the
 * visiting bird ONLY when the real ledger holds its confirmed deed
 * (`deed.confirmed` ref `tree:<id>`) - a fact, never a decoration.
 */
import { useKidsText } from "../core/i18n";
import { VALUES_TREES, type TreeId } from "./values-kids.data";
import { OrchardSun, OrchardTree } from "./Orchard";
import styles from "./values.module.css";

export interface OrchardMapProps {
  /** Tree ids confirmed in the real ledger. */
  completed: readonly TreeId[];
  onOpen: (id: TreeId) => void;
}

export function OrchardMap({ completed, onOpen }: OrchardMapProps) {
  const { t } = useKidsText();
  return (
    <div className={styles["kw-values-orchard-wrap"]} data-kids-values-orchard="true">
      <div className={styles["kw-values-orchard-head"]} aria-hidden="true">
        <OrchardSun />
      </div>
      <div className={styles["kw-values-orchard"]} role="group" aria-label={t("values.orchardAria")}>
        {VALUES_TREES.map((tree) => {
          const done = completed.includes(tree.id);
          return (
            <button
              key={tree.id}
              type="button"
              className={styles["kw-values-tree"]}
              data-kids-values-tree={tree.id}
              data-done={done ? "true" : "false"}
              aria-pressed={done ? "true" : "false"}
              aria-label={t(done ? "values.treeDoneAria" : "values.treeAria", { name: tree.nameAr })}
              onClick={() => onOpen(tree.id)}
            >
              <OrchardTree fruits={done ? 3 : 0} leaves={0} bird={done} />
              <span className={styles["kw-values-tree-name"]} aria-hidden="true">
                {tree.nameAr}
              </span>
              <span className={styles["kw-values-tree-meaning"]} aria-hidden="true">
                {tree.meaningAr}
              </span>
            </button>
          );
        })}
      </div>
      <p className={styles["kw-values-progress"]} dir="rtl" lang="ar" data-kids-values-progress="true">
        {t("values.progress", {
          done: String(completed.length).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]),
          total: String(VALUES_TREES.length).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]),
        })}
      </p>
    </div>
  );
}
