/**
 * WorldShell — every kids world is wrapped in this single shell:
 * header (leave · title · date seeds from the real ledger · optional extra ·
 * sound switch · little camel), main content, and the Exit Promise farewell ritual.
 *
 * Colors come solely from worlds.config.ts via worldStyleVars(id).
 * Leaving never happens on the first tap: the child sees what they learned
 * today and can always choose "Keep playing" or "Farewell".
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { WORLDS, worldStyleVars, type WorldId } from "./worlds.config";
import { Mascot } from "./Mascot";
import { ExitRitual } from "./ExitRitual";
import { SoundToggle } from "./SoundToggle";
import { useKidsProgress } from "./useKidsProgress";
import { useKidsText } from "./i18n";
import "./tokens.css";
import styles from "./core.module.css";

export interface WorldShellProps {
  id: WorldId;
  children: ReactNode;
  /** Optional sub-line under the title (world-specific context). */
  subtitle?: ReactNode;
  /** Optional control rendered in the header (e.g. K12 mini Qibla compass). */
  headerExtra?: ReactNode;
  /** Override the heading text; defaults to the registry title. */
  title?: string;
}

export function WorldShell({ id, children, subtitle, headerExtra, title }: WorldShellProps) {
  const world = WORLDS[id];
  const { t, pick, isAr, dir } = useKidsText();
  const startedAt = useRef(Date.now());
  const [leaving, setLeaving] = useState(false);
  const progress = useKidsProgress();
  const heading = title ?? pick(world.titleAr, world.titleEn);

  useEffect(() => {
    document.documentElement.dataset.world = id;
    return () => {
      delete document.documentElement.dataset.world;
    };
  }, [id]);

  return (
    <div
      dir={dir}
      lang={isAr ? "ar" : undefined}
      data-world={id}
      data-kw-world={id}
      className={styles.shell}
      style={worldStyleVars(id)}
    >
      <header className={styles.header}>
        <button
          type="button"
          className={styles.iconBtn}
          onClick={() => setLeaving(true)}
          aria-label={t("shell.exitAria")}
          title={t("shell.exitAria")}
          data-kw-exit="true"
        >
          <span aria-hidden="true">↩</span>
        </button>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 6.5 14 10l3.8.6-2.7 2.7.6 3.8L12 15.3 8.3 17.1l.6-3.8L6.2 10.6 10 10Z" fill="currentColor" />
        </svg>
        <h1 className={styles.title}>{heading}</h1>
        <span className={styles.headerSpacer} aria-hidden="true" />
        <span
          className={styles.dates}
          role="status"
          aria-label={t("shell.datesAria", { count: progress.dates })}
          data-kw-dates="true"
        >
          <span className={styles.datesIcon} aria-hidden="true">🌴</span>
          <span>{progress.dates}</span>
        </span>
        {headerExtra ?? null}
        <SoundToggle />
        <Mascot size={54} mood="idle" still={world.minimumCalm} />
      </header>
      {subtitle ? <div className={styles.subtitleBar}>{subtitle}</div> : null}
      {/* KidsShell owns the single `main#main-content` landmark (T-004); the
          world wraps its content in a section so no nested main landmark is
          ever emitted. */}
      <section className={styles.main} aria-label={heading}>{children}</section>
      {leaving ? (
        <ExitRitual key={startedAt.current} world={id} since={startedAt.current} onStay={() => setLeaving(false)} />
      ) : null}
    </div>
  );
}
