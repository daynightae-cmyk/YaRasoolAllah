/**
 * Adult portal ceremony — «اقرأ» — النور الأول (master doc Ch. 4).
 *
 * The previous «فجر النور» star ceremony was replaced in place after owner
 * review: the filename and import path stay stable for the shell and its
 * contract tests, while the rendered scene is now the first revelation
 * itself — a point of light born in the night of Ḥirāʾ, the word «اقرأ»
 * inscribed right-to-left, the dawn horizon rising, and the two mihrab gates
 * opening onto the application. No created being is depicted.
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
