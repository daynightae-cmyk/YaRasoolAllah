/**
 * World 05 - إبداع الأطفال: «ورشة الزخرفة» (K7).
 *
 * A workshop of three real tables: the symmetric star board (signature: the
 * child's line repeats across both axes and a star grows), the coloring
 * studio (the existing real product, reused - D08), and my gallery wall of
 * saved works where the third work hangs in a golden frame (surprise, only
 * once three works really exist).
 *
 * Progress policy (R3): a finished star is saved to the real gallery and
 * granted the published `creation.saved` reward (2 dates, once per day);
 * every count on the page comes from the local ledger or the real gallery.
 *
 * D-AUTO-14: the old page composition (ColoringStudio modal + session
 * counter in a private localStorage key) is replaced; ColoringStudio itself
 * stays untouched and is still the coloring surface. Route path unchanged.
 */
import { useState } from "react";
import { WorldShell } from "@/visual-golden/kids-worlds/core";
import { KidsWorld3D } from "@/visual-golden/kids-worlds/three/KidsWorld3D";
import { useKidsProgress } from "@/visual-golden/kids-worlds/core/useKidsProgress";
import { award } from "@/visual-golden/kids-worlds/core/rewards";
import { useKidsText } from "@/visual-golden/kids-worlds/core/i18n";
import { WORLDS } from "@/visual-golden/kids-worlds/core/worlds.config";
import { WorkshopGate } from "@/visual-golden/kids-worlds/creative/WorkshopGate";
import { StarTable } from "@/visual-golden/kids-worlds/creative/StarTable";
import { GalleryWall } from "@/visual-golden/kids-worlds/creative/GalleryWall";
import { ColoringStudio } from "@/visual-golden/components/unique/ColoringStudio";
import styles from "@/visual-golden/kids-worlds/creative/creative.module.css";

export default function CreativeKidsPage() {
  const { t, pick } = useKidsText();
  const world = WORLDS.creative;
  const [entered, setEntered] = useState(false);
  const [coloringOpen, setColoringOpen] = useState(false);
  const progress = useKidsProgress();

  return (
    <WorldShell id="creative" subtitle={pick(world.tagline, world.taglineEn)}>
      {!entered ? (
        <WorkshopGate onEnter={() => setEntered(true)} />
      ) : (
        <section
          className={styles["kw-creative-workshop"]}
          aria-label={t("creative.workshopAria")}
          data-visual="creative-kids-workshop"
        >
          <div className="kw-kids-worldstage">
            <StarTable />
            <KidsWorld3D
              world="creative"
              interactive
              onPick={(id) => {
                if (id === "tile-colored") award("creative", "creation.saved", "tile:colored");
              }}
            />
          </div>
          <section className={styles["kw-creative-table"]} data-kids-creative-coloring-table="true">
            <h2 className={styles["kw-creative-table-title"]}>{t("creative.coloringTable")}</h2>
            <p className={styles["kw-creative-hint"]}>{t("creative.coloringHint")}</p>
            <button
              type="button"
              className={styles["kw-creative-open"]}
              data-kids-creative-open-coloring="true"
              onClick={() => setColoringOpen(true)}
            >
              {t("creative.openColoring")}
            </button>
          </section>
          <GalleryWall items={progress.gallery} />
        </section>
      )}
      {coloringOpen ? (
        <ColoringStudio
          onClose={() => setColoringOpen(false)}
          onSessionComplete={() => {
            award("creative", "creation.saved", "coloring:session");
          }}
        />
      ) : null}
    </WorldShell>
  );
}
