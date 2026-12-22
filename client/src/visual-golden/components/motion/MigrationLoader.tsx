/**
 * Application boot loader — «لؤلؤة في محراب» (master doc Ch. 5).
 *
 * Replaced in place: the previous «طريق الهجرة» camel caravan was the U0
 * creative direction; the mihrab rebuild (B01–B19) swaps the boot scene to
 * the pearl-in-niche loader built to `design-refs/loader.svg`. The filename
 * and export are kept stable for `App.tsx` and the contract tests.
 *
 * `progress` / `done` are the real boot milestones from `useBootProgress()`
 * (bundle evaluated → DOM ready → fonts → window load → first paint). Extra
 * optional props let the app surface a genuine boot failure and retry.
 */
import { MihrabLoader } from "@/visual-golden/components/mihrab/MihrabLoader";

interface MigrationLoaderProps {
  /** Real loading progress, 0..1 (see lib/boot-progress.ts). */
  progress: number;
  /** True when the application has painted its first frame. */
  done: boolean;
  /** Called after the gates have opened; the parent unmounts the loader. */
  onFinished: () => void;
  /** Optional boot failure message; switches the scene to the retry state. */
  error?: string | null;
  /** Retry handler for the error state. */
  onRetry?: () => void;
  /** Optional verified tip (text + source) shown after 1.2s of waiting. */
  tip?: { text: string; source: string } | null;
}

export function MigrationLoader({
  progress,
  done,
  onFinished,
  error = null,
  onRetry,
  tip = null,
}: MigrationLoaderProps) {
  return (
    <MihrabLoader
      progress={progress}
      done={done}
      onFinished={onFinished}
      error={error}
      onRetry={onRetry}
      tip={tip}
    />
  );
}
