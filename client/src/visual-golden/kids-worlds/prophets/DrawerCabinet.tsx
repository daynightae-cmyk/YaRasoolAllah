/**
 * The Story Cabinet (K5, layout «drawers-cabinet») — a wooden cabinet with
 * seven drawers, one for each story of the week, and a hidden base drawer.
 *
 * Every drawer face is a wood front with a paper motif and a brass handle.
 * Completion is a real ledger fact: a drawer shows its paper sheet and star
 * only when `story.finished` holds `drawer:<id>` in the ledger. The hidden
 * drawer unlocks only when every week drawer is complete — never painted
 * ahead (identity surprise).
 */
import { useKidsText } from "../core/i18n";
import { PROPHETS_DRAWERS, type ProphetsDrawer } from "./prophets-kids.data";
import { DrawerMotif } from "./Motifs";
import styles from "./prophets.module.css";

export interface DrawerCabinetProps {
  /** Drawer ids completed in the real ledger (`story.finished` uniq refs). */
  completed: readonly string[];
  /** True when all seven week drawers are complete in the ledger. */
  hiddenUnlocked: boolean;
  onOpen: (drawerId: string) => void;
}

export function DrawerCabinet({ completed, hiddenUnlocked, onOpen }: DrawerCabinetProps) {
  const { t } = useKidsText();
  return (
    <div className={styles["kw-prophets-cabinet-wrap"]} data-kids-prophets-cabinet="true">
      <div
        className={styles["kw-prophets-cabinet"]}
        role="group"
        aria-label={t("prophets.cabinetAria")}
      >
        <div className={styles["kw-prophets-cabinet-top"]} aria-hidden="true">
          <span className={styles["kw-prophets-crown"]} />
        </div>
        <div className={styles["kw-prophets-drawers"]}>
          {PROPHETS_DRAWERS.map((drawer) => (
            <CabinetDrawer
              key={drawer.id}
              drawer={drawer}
              done={completed.includes(drawer.id)}
              onOpen={onOpen}
            />
          ))}
        </div>
        <button
          type="button"
          className={styles["kw-prophets-hidden"]}
          data-kids-prophets-drawer="hidden"
          data-unlocked={hiddenUnlocked ? "true" : "false"}
          disabled={!hiddenUnlocked}
          aria-label={
            hiddenUnlocked ? t("prophets.hiddenReady") : t("prophets.hiddenLocked")
          }
          onClick={() => onOpen("hidden")}
        >
          <span className={styles["kw-prophets-hidden-label"]}>
            {t("prophets.hiddenName")}
          </span>
          <span className={styles["kw-prophets-hidden-key"]} aria-hidden="true">
            <svg viewBox="0 0 40 24" width="40" height="24" focusable="false">
              <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="2.6" />
              <path d="M19 12 L36 12 M31 12 L31 18 M25 12 L25 16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            </svg>
          </span>
          <span className={styles["kw-prophets-hidden-handle"]} aria-hidden="true" />
        </button>
        <div className={styles["kw-prophets-cabinet-base"]} aria-hidden="true" />
      </div>
      <p className={styles["kw-prophets-note"]} dir="rtl" lang="ar">
        {t("prophets.cabinetNote")}
      </p>
    </div>
  );
}

interface CabinetDrawerProps {
  drawer: ProphetsDrawer;
  done: boolean;
  onOpen: (drawerId: string) => void;
}

function CabinetDrawer({ drawer, done, onOpen }: CabinetDrawerProps) {
  const { t } = useKidsText();
  return (
    <button
      type="button"
      className={styles["kw-prophets-drawer"]}
      data-kids-prophets-drawer={drawer.id}
      data-done={done ? "true" : "false"}
      aria-pressed={done ? "true" : "false"}
      aria-label={t(done ? "prophets.drawerDoneAria" : "prophets.drawerAria", {
        name: drawer.nameAr,
      })}
      onClick={() => onOpen(drawer.id)}
    >
      <span className={styles["kw-prophets-drawer-paper"]} aria-hidden="true" />
      <span className={styles["kw-prophets-drawer-motif"]} aria-hidden="true">
        <DrawerMotif motif={drawer.motif} />
      </span>
      <span className={styles["kw-prophets-drawer-name"]} aria-hidden="true">
        {drawer.nameAr}
      </span>
      <span className={styles["kw-prophets-drawer-handle"]} aria-hidden="true" />
      {done ? (
        <span className={styles["kw-prophets-drawer-star"]} aria-hidden="true">
          ✦
        </span>
      ) : null}
    </button>
  );
}
