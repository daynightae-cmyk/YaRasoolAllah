/**
 * Adult portal ceremony — «فجر النور» (master doc Ch. 4).
 *
 * The previous Gate-of-Light ceremony (mosque silhouette, gold ribbons) was
 * replaced in place: the filename and import path stay stable for the shell
 * and its contract tests, while the rendered scene is now the mihrab splash
 * built to `design-refs/splash.svg` (eight-pointed star, pearl frame, dawn
 * horizon, two arched gates).
 *
 * `ready` is the shell's real readiness (fonts, first paint, session check).
 */
import { MihrabSplash } from "@/visual-golden/components/mihrab/MihrabSplash";

interface Props {
  onDone: () => void;
  /** Real readiness: window load + fonts + first paint + auth query resolved. */
  ready?: boolean;
  reducedMotion?: boolean;
}

export function SplashCeremony({ onDone, ready = true, reducedMotion = false }: Props) {
  return <MihrabSplash onDone={onDone} ready={ready} reducedMotion={reducedMotion} />;
}
