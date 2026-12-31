/**
 * World 05 — قصص الأنبياء للأطفال: «خزانة الحكايات» (K5).
 *
 * A wooden cabinet gate over the verse about the stories themselves
 * (verbatim 12:111), then the story cabinet: seven drawers of the week, each
 * holding Quranic verses read verbatim from the bundled Tanzil Uthmani-min
 * corpus with surah names from the governed chapter registry. Pulling a
 * drawer reveals its paper-cut scene layers in depth (identity signature), and
 * a quiet comprehension check («عن أي نبي تتحدث هذه الآيات؟») never punishes.
 * Completing the week's drawers unlocks the hidden drawer (identity surprise),
 * a ledger fact — never painted ahead.
 *
 * Presentation policy (R1): wood, paper layers, places, tools and animals
 * only — never a figure or an implied presence; the story is in the text.
 * Progress policy (R3): every number is derived from the real local ledger
 * (`yra-kids-worlds-progress-v1`); completion is `story.finished` with ref
 * `drawer:<id>`, awarded once per day through the published economy table.
 *
 * D-AUTO-12: this page replaces the former «مسار الأنبياء» path game
 * composition. The old component files stay on disk untouched; the route path
 * is unchanged.
 */
import { useCallback, useState } from "react";
import { WorldShell } from "@/visual-golden/kids-worlds/core";
import { KidsWorld3D } from "@/visual-golden/kids-worlds/three/KidsWorld3D";
import {
  progressStore,
  useKidsProgress,
} from "@/visual-golden/kids-worlds/core/useKidsProgress";
import { logEvent } from "@/visual-golden/kids-worlds/core/rewards";
import { useKidsText } from "@/visual-golden/kids-worlds/core/i18n";
import { WORLDS } from "@/visual-golden/kids-worlds/core/worlds.config";
import { CabinetGate } from "@/visual-golden/kids-worlds/prophets/CabinetGate";
import { DrawerCabinet } from "@/visual-golden/kids-worlds/prophets/DrawerCabinet";
import { DrawerCard } from "@/visual-golden/kids-worlds/prophets/DrawerCard";
import { PROPHETS_DRAWERS } from "@/visual-golden/kids-worlds/prophets/prophets-kids.data";
import { arabicDigits } from "@/visual-golden/kids-worlds/quran/quran-kids.data";
import prophetsStyles from "@/visual-golden/kids-worlds/prophets/prophets.module.css";

const FINISHED_REF = (drawerId: string) => `drawer:${drawerId}`;

export default function ProphetsKidsPage() {
  const { t, pick } = useKidsText();
  const world = WORLDS.prophets;
  const [entered, setEntered] = useState(false);
  const [openDrawerId, setOpenDrawerId] = useState<string | null>(null);
  const progress = useKidsProgress();
  const finished = progress.uniq["story.finished"] ?? [];
  const completedIds = PROPHETS_DRAWERS.filter((drawer) =>
    finished.includes(FINISHED_REF(drawer.id)),
  ).map((drawer) => drawer.id);
  const hiddenUnlocked = completedIds.length === PROPHETS_DRAWERS.length;

  const openDrawer = useCallback((drawerId: string) => {
    setOpenDrawerId(drawerId);
    logEvent(
      progressStore,
      "prophets",
      drawerId === "hidden" ? "hidden.opened" : "drawer.opened",
      drawerId,
    );
  }, []);

  const handleSolved = useCallback((drawerId: string) => {
    // The hidden drawer's completion note is a real ledger fact: log it once,
    // only when every week drawer is actually finished.
    const ledger = progressStore.get();
    const refs = new Set(ledger.uniq["story.finished"] ?? []);
    refs.add(FINISHED_REF(drawerId));
    const allDone = PROPHETS_DRAWERS.every((drawer) => refs.has(FINISHED_REF(drawer.id)));
    const alreadyLogged = (ledger.uniq["map.completed"] ?? []).includes("hidden-drawer");
    if (allDone && !alreadyLogged) {
      logEvent(progressStore, "prophets", "map.completed", "hidden-drawer");
    }
  }, []);

  return (
    <WorldShell id="prophets" subtitle={pick(world.tagline, world.taglineEn)}>
      {!entered ? (
        <CabinetGate onEnter={() => setEntered(true)} />
      ) : (
        <section aria-label={t("prophets.cabinetAria")} data-visual="prophets-kids-cabinet">
          <div className="kw-kids-worldstage">
            <DrawerCabinet
              completed={completedIds}
              hiddenUnlocked={hiddenUnlocked}
              onOpen={openDrawer}
            />
            <KidsWorld3D world="prophets" interactive onPick={(id) => openDrawer(id)} />
          </div>
          <p
            className={prophetsStyles["kw-prophets-progress"]}
            dir="rtl"
            lang="ar"
            data-kids-prophets-progress="true"
          >
            {t("prophets.progress", {
              done: arabicDigits(completedIds.length),
              total: arabicDigits(PROPHETS_DRAWERS.length),
            })}
          </p>
        </section>
      )}
      {openDrawerId !== null ? (
        <DrawerCard
          key={openDrawerId}
          drawerId={openDrawerId}
          done={openDrawerId !== "hidden" && completedIds.includes(openDrawerId)}
          onSolved={handleSolved}
          onClose={() => setOpenDrawerId(null)}
        />
      ) : null}
    </WorldShell>
  );
}
