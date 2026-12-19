import { useEffect, useState } from "react";
import { useRouteProgress } from "@/visual-golden/lib/route-progress";
import styles from "./NavigationThread.module.css";

/**
 * The caravan rope: a thin thread at the top of the screen that is visible
 * only while a route is genuinely loading, and completes when the destination
 * has rendered (owner mandate §14.3).
 */
export function NavigationThread() {
  const { active, sequence } = useRouteProgress();
  const [visible, setVisible] = useState(false);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    if (sequence === 0) return;
    setVisible(true);
    setComplete(!active);
    if (!active) {
      const timer = window.setTimeout(() => setVisible(false), 460);
      return () => window.clearTimeout(timer);
    }
  }, [active, sequence]);

  if (!visible) return null;

  return (
    <div
      className={`${styles.thread} ${complete ? styles.complete : styles.active}`}
      aria-hidden="true"
      data-visual="navigation-thread"
    >
      <span className={styles.rope} />
      <span className={styles.pull} />
    </div>
  );
}
