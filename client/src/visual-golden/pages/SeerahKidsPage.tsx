/**
 * World 03 — سيرة النبي للأطفال: «المخطوطة المضيئة» (K3).
 *
 * The reverent children's Seerah world: an illuminated gate (the phrase
 * appears word by word, read from the governed azkar source — «ﷺ» only while
 * no salawat matn is cleared, R2/D06), then the manuscript map whose lantern
 * stations light in chronological order. Each station opens a quiet card with
 * verbatim governed text and a timer-free comprehension check.
 *
 * Presentation policy (R1): places, tools, geometry and light only — never a
 * being or an implied presence. The little camel stays still in this world.
 *
 * Progress policy (R3): every number is derived from the real local ledger
 * (`yra-kids-worlds-progress-v1`); station completion is awarded once per day
 * through the published economy table.
 *
 * D08 note: this page replaces the former card-fan game composition (which
 * failed the K3 uniqueness, shell and token gates). The old component files
 * remain on disk untouched; the route path is unchanged.
 */
import { useCallback, useState } from "react";
import { WorldShell } from "@/visual-golden/kids-worlds/core";
import { KidsWorld3D } from "@/visual-golden/kids-worlds/three/KidsWorld3D";
import {
  progressStore,
  record,
  useKidsProgress,
} from "@/visual-golden/kids-worlds/core/useKidsProgress";
import { logEvent } from "@/visual-golden/kids-worlds/core/rewards";
import { useKidsText } from "@/visual-golden/kids-worlds/core/i18n";
import { WORLDS } from "@/visual-golden/kids-worlds/core/worlds.config";
import { IlluminatedGate } from "@/visual-golden/kids-worlds/seerah/IlluminatedGate";
import { ManuscriptMap } from "@/visual-golden/kids-worlds/seerah/ManuscriptMap";
import { StationCard } from "@/visual-golden/kids-worlds/seerah/StationCard";
import { SEERAH_STATIONS } from "@/visual-golden/kids-worlds/seerah/seerah-kids.data";
import seerahStyles from "@/visual-golden/kids-worlds/seerah/seerah.module.css";

export default function SeerahKidsPage() {
  const { t, pick } = useKidsText();
  const world = WORLDS.seerah;
  const [entered, setEntered] = useState(false);
  const [openStationId, setOpenStationId] = useState<string | null>(null);
  const progress = useKidsProgress();
  const visitedUniq = progress.uniq["station.opened"] ?? [];
  const visitedCount = SEERAH_STATIONS.filter((station) =>
    visitedUniq.includes(station.id),
  ).length;

  const openStation = useCallback((stationId: string) => {
    setOpenStationId(stationId);
    record("seerah", "station.opened", stationId);
    // The completion lantern is a real ledger fact: log it once, only when
    // every station was actually visited.
    const ledger = progressStore.get();
    const covered = new Set(ledger.uniq["station.opened"] ?? []);
    covered.add(stationId);
    const allVisited = SEERAH_STATIONS.every((station) => covered.has(station.id));
    const alreadyLogged = (ledger.uniq["map.completed"] ?? []).includes("all-stations");
    if (allVisited && !alreadyLogged) {
      logEvent(progressStore, "seerah", "map.completed", "all-stations");
    }
  }, []);

  return (
    <WorldShell id="seerah" subtitle={pick(world.tagline, world.taglineEn)}>
      {!entered ? (
        <IlluminatedGate onEnter={() => setEntered(true)} />
      ) : (
        <section aria-label={t("seerah.mapAria")} data-visual="seerah-kids-manuscript">
          <div className="kw-kids-worldstage">
            <ManuscriptMap visited={visitedUniq} onOpen={openStation} />
            <KidsWorld3D world="seerah" interactive onPick={(id) => openStation(id)} />
          </div>
          <p className={seerahStyles["kw-seerah-progress"]} dir="rtl" lang="ar">
            {t("seerah.visitedOf", { done: visitedCount, total: SEERAH_STATIONS.length })}
          </p>
        </section>
      )}
      {openStationId ? (
        <StationCard stationId={openStationId} onClose={() => setOpenStationId(null)} />
      ) : null}
    </WorldShell>
  );
}
