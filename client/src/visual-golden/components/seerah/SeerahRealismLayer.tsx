/**
 * SeerahRealismLayer — atmospheric realism applied to every Seerah page and
 * section (owner directive 2026-12-16: realism is not limited to the 3D world).
 *
 * Renders a purely presentational, pointer-events-none layer driven by
 * SEERAH_PAGE_REALISM_PROFILES: lighting gradient, fog, wind-tilted dust motes
 * and a small disclosure ribbon (lighting + soundscape label). Motion stops
 * under reduced motion. No audio engine is created here — the single audio
 * engine remains WorldAudio inside /seerah/world.
 */
import { useMemo } from "react";
import { getSeerahPageRealismProfile } from "./world/population/RealismRegistry";
import styles from "./SeerahRealismLayer.module.css";

export interface SeerahRealismLayerProps {
  profileId: string;
  reducedMotion?: boolean;
}

export function SeerahRealismLayer({ profileId, reducedMotion = false }: SeerahRealismLayerProps) {
  const profile = useMemo(() => getSeerahPageRealismProfile(profileId), [profileId]);
  const dust = useMemo(() => Array.from({ length: 14 }, (_, i) => i), []);
  return (
    <div
      className={`${styles.layer} ${reducedMotion ? styles.reduced : ""}`}
      data-visual="seerah-realism-layer"
      data-realism-profile={profile.id}
      data-realism-lighting={profile.lighting}
      data-realism-fog={profile.fog}
      data-realism-soundscape={profile.soundscape.join("|")}
      aria-hidden="true"
      style={{
        // CSS custom properties drive the gradient/dust palette per profile.
        ["--realism-bg-a" as string]: profile.palette[0],
        ["--realism-bg-b" as string]: profile.palette[1],
        ["--realism-accent" as string]: profile.palette[2],
        ["--realism-wind" as string]: `${profile.windDeg}deg`,
      }}
    >
      <div className={styles.sky} />
      <div className={styles.fog} />
      <div className={styles.sun} />
      {dust.map((i) => (
        <span
          key={i}
          className={styles.mote}
          style={{
            left: `${(i * 37) % 100}%`,
            top: `${(i * 53 + 11) % 100}%`,
            animationDelay: `${(i % 7) * -1.6}s`,
            animationDuration: `${16 + (i % 5) * 4}s`,
            opacity: 0.18 + profile.dust * 0.5 * ((i % 4) / 4 + 0.4),
          }}
        />
      ))}
      <div className={styles.ribbon} data-visual="seerah-realism-ribbon">
        <span className={styles.ribbonDot} />
        <span>{profile.labelAr}</span>
        <span className={styles.ribbonSep}>·</span>
        <span>{profile.lighting}</span>
        <span className={styles.ribbonSep}>·</span>
        <span>{profile.fog}</span>
      </div>
    </div>
  );
}

SeerahRealismLayer.displayName = "SeerahRealismLayer";
