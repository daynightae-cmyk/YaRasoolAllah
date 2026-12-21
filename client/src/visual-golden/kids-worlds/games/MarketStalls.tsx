/**
 * Games world («سوق القافلة») — the market of stalls (K6, layout
 * «market-stalls»).
 *
 * Every stall is a cloth-covered booth with a sign motif and a row of stars
 * that exists ONLY for stalls completed in the real ledger (`game.won` uniq
 * refs). The little caravan walks one stall per completed game (identity
 * signature), and the secret stall appears only when four different stalls
 * are complete (identity surprise) — never painted ahead.
 */
import { useKidsText } from "../core/i18n";
import { STALLS, arabicDigits, type Stall, type StallId } from "./games-kids.data";
import { MarketMotif, StallAwning, Caravan } from "./Motifs";
import styles from "./games.module.css";

export interface MarketStallsProps {
  /** Stall ids completed in the real ledger (`game.won` uniq refs). */
  completed: readonly StallId[];
  /** True when the secret stall is unlocked by the ledger. */
  secretUnlocked: boolean;
  onOpen: (stallId: StallId | "secret") => void;
}

export function MarketStalls({ completed, secretUnlocked, onOpen }: MarketStallsProps) {
  const { t } = useKidsText();
  const doneCount = STALLS.filter((stall) => completed.includes(stall.id)).length;
  return (
    <div className={styles["kw-games-market-wrap"]} data-kids-games-market="true">
      <div className={styles["kw-games-market"]} role="group" aria-label={t("games.marketAria")}>
        {STALLS.map((stall, index) => (
          <MarketStall
            key={stall.id}
            stall={stall}
            done={completed.includes(stall.id)}
            onOpen={onOpen}
            index={index}
          />
        ))}
        <button
          type="button"
          className={styles["kw-games-secret"]}
          data-kids-games-stall="secret"
          data-unlocked={secretUnlocked ? "true" : "false"}
          disabled={!secretUnlocked}
          aria-label={secretUnlocked ? t("games.secretReady") : t("games.secretLocked")}
          onClick={() => onOpen("secret")}
        >
          <span className={styles["kw-games-secret-veil"]} aria-hidden="true" />
          <span className={styles["kw-games-secret-name"]}>{t("games.secretName")}</span>
          <span className={styles["kw-games-secret-star"]} aria-hidden="true">
            ✦
          </span>
        </button>
      </div>
      <div className={styles["kw-games-caravan-row"]} data-caravan-position={doneCount}>
        <Caravan position={doneCount} />
        <p className={styles["kw-games-progress"]} dir="rtl" lang="ar" data-kids-games-progress="true">
          {t("games.progress", {
            done: arabicDigits(doneCount),
            total: arabicDigits(STALLS.length),
          })}
        </p>
      </div>
    </div>
  );
}

interface MarketStallProps {
  stall: Stall;
  done: boolean;
  index: number;
  onOpen: (stallId: StallId) => void;
}

function MarketStall({ stall, done, index, onOpen }: MarketStallProps) {
  const { t } = useKidsText();
  return (
    <button
      type="button"
      className={styles["kw-games-stall"]}
      data-kids-games-stall={stall.id}
      data-done={done ? "true" : "false"}
      style={{ ["--stall-index" as string]: index }}
      aria-pressed={done ? "true" : "false"}
      aria-label={t(done ? "games.stallDoneAria" : "games.stallAria", { name: stall.nameAr })}
      onClick={() => onOpen(stall.id)}
    >
      <span className={styles["kw-games-stall-awning"]} aria-hidden="true">
        <StallAwning motif={stall.motif} />
      </span>
      <span className={styles["kw-games-stall-body"]}>
        <span className={styles["kw-games-stall-motif"]} aria-hidden="true">
          <MarketMotif motif={stall.motif} />
        </span>
        <span className={styles["kw-games-stall-name"]} aria-hidden="true">
          {stall.nameAr}
        </span>
        <span className={styles["kw-games-stall-hook"]} aria-hidden="true" />
      </span>
      {done ? (
        <span className={styles["kw-games-stall-star"]} aria-hidden="true">
          ✦
        </span>
      ) : null}
    </button>
  );
}
