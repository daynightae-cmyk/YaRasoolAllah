/**
 * Three-state sound switch shown in every world's header.
 * Default: voice-only (recitation / adhkar by human voice where available;
 * gentle generated success cues; instrumental music is never played).
 */
import { useSyncExternalStore } from "react";
import {
  getMode,
  nextSoundMode,
  getStoredMode,
  setMode,
  subscribeSoundMode,
  unlock,
  type SoundMode,
} from "./audio";
import { useKidsText } from "./i18n";
import styles from "./core.module.css";

function modeKey(mode: SoundMode): string {
  if (mode === "full") return "sound.full";
  if (mode === "mute") return "sound.mute";
  return "sound.voice";
}

function ModeIcon({ mode }: { mode: SoundMode }) {
  if (mode === "mute") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" />
        <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (mode === "full") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" />
        <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" />
      <path d="M16 9.5a4 4 0 0 1 0 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function SoundToggle() {
  const mode = useSyncExternalStore(subscribeSoundMode, getMode, getMode);
  const { t } = useKidsText();
  const label = t(modeKey(mode));

  const cycle = () => {
    unlock();
    setMode(nextSoundMode(getStoredMode()));
  };

  return (
    <button
      type="button"
      className={styles.soundBtn}
      data-mode={mode}
      data-kw-sound-toggle="true"
      onClick={cycle}
      aria-label={t("sound.aria", { mode: label })}
      title={t("sound.aria", { mode: label })}
    >
      <ModeIcon mode={mode} />
      <span className={styles.soundLabel}>{label}</span>
    </button>
  );
}
