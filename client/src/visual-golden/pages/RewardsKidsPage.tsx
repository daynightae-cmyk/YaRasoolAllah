/**
 * World 08 - مكافآت الأطفال: «درب الإنجاز» (K10).
 *
 * A trail of milestones, one per children's world, read entirely from the
 * real local ledger: every visited station is lit, the little camel stands at
 * the last one (identity signature), and the hidden golden station appears
 * only when the whole trail is walked (identity surprise). The badge shelf
 * shows only badges the ledger really holds.
 *
 * Progress policy (R3): no number is typed - the totals (date seeds, feats,
 * recorded days) and every station line come from `summarizeTrail(progress)`.
 *
 * D-AUTO-17: replaces the former RewardsBoard page composition; the old board
 * stays on disk untouched. Route path unchanged.
 */
import { useEffect } from "react";
import { useLocation } from "wouter";
import { WorldShell } from "@/visual-golden/kids-worlds/core";
import { KidsWorld3D } from "@/visual-golden/kids-worlds/three/KidsWorld3D";
import {
  progressStore,
  useKidsProgress,
} from "@/visual-golden/kids-worlds/core/useKidsProgress";
import { logEvent } from "@/visual-golden/kids-worlds/core/rewards";
import { useKidsText } from "@/visual-golden/kids-worlds/core/i18n";
import { WORLDS } from "@/visual-golden/kids-worlds/core/worlds.config";
import { TrailPath } from "@/visual-golden/kids-worlds/rewards/TrailPath";
import {
  GOLDEN_STATION_REF,
  TRAIL_WORLDS,
  summarizeTrail,
} from "@/visual-golden/kids-worlds/rewards/rewards-kids.data";
import styles from "@/visual-golden/kids-worlds/rewards/rewards.module.css";

export default function RewardsKidsPage() {
  const { t, pick } = useKidsText();
  const world = WORLDS.rewards;
  const progress = useKidsProgress();
  const trail = summarizeTrail(progress);
  const now = Date.now();
  const [, navigate] = useLocation();
  // A tap on a trail station in the 3D trail walks to that world.
  const openTrailStation = (stationId: string) => {
    if (!TRAIL_WORLDS.includes(stationId as (typeof TRAIL_WORLDS)[number])) return;
    const target = WORLDS[stationId as keyof typeof WORLDS];
    if (target) navigate(target.route);
  };

  // The golden station's discovery is a ledger fact, logged exactly once.
  useEffect(() => {
    if (!trail.goldenUnlocked || trail.goldenLogged) return;
    logEvent(progressStore, "rewards", "map.completed", GOLDEN_STATION_REF);
  }, [trail.goldenUnlocked, trail.goldenLogged]);

  return (
    <WorldShell id="rewards" subtitle={pick(world.tagline, world.taglineEn)}>
      <section aria-label={t("rewards.trailAria")} data-visual="rewards-kids-trail" data-kids-world-stage="rewards">
        <div className="kw-kids-worldstage">
          <TrailPath trail={trail} now={now} />
          <KidsWorld3D world="rewards" interactive onPick={openTrailStation} />
        </div>
        <div className={styles["kw-rewards-badges"]} data-kids-rewards-badges="true">
          <h2 className={styles["kw-rewards-badges-title"]}>{t("rewards.badgesTitle")}</h2>
          {progress.badges.length === 0 ? (
            <p className={styles["kw-rewards-badges-empty"]} data-kids-rewards-badges-empty="true">
              {t("rewards.badgesEmpty")}
            </p>
          ) : (
            <ul className={styles["kw-rewards-badges-list"]}>
              {progress.badges.map((badge) => (
                <li key={badge} className={styles["kw-rewards-badge"]}>
                  {badge}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </WorldShell>
  );
}
