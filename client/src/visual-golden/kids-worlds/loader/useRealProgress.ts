import { useEffect, useState } from "react";

/**
 * Real loading progress for kids worlds (section 6).
 *
 * Progress is the fraction of the given async tasks that have actually
 * finished — never a decorative timer. A failed task still counts as done
 * (`finally`) so one failure cannot strand the loader (D11). With no tasks the
 * loader is considered ready (progress 1).
 */
export function useRealProgress(tasks: Array<() => Promise<unknown>>): number {
  const [done, setDone] = useState(0);

  useEffect(() => {
    let alive = true;
    setDone(0);
    if (tasks.length === 0) {
      setDone(0);
      return;
    }
    tasks.forEach((task) =>
      task()
        .catch(() => null)
        .finally(() => {
          if (alive) setDone((d) => d + 1);
        }),
    );
    return () => {
      alive = false;
    };
    // Intentionally mount-only: the task list is fixed for the loader's life.
  }, []);

  return tasks.length ? done / tasks.length : 1;
}
