/**
 * Adult portal ceremony — «رحمةً للعالمين» (mission §3, 21:107).
 *
 * The retired «اقرأ» and «قبة النور» scenes were replaced by the exclusive
 * mihrab entrance built from the mission reference (kit/splash.html): a lamp
 * descends, the arch draws itself, rings of mercy wake the geometry, then
 * «مُحَمَّدٌ رَسُولُ اللَّهِ ﷺ», the verified verse (الأنبياء ١٠٧), the
 * salutation, and an eight-point aperture opens onto the application. No
 * created being is depicted. The filename and import path stay stable for the
 * shell and its contract tests.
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
