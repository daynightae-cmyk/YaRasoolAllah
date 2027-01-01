/**
 * World 04 — القرآن للأطفال: «واحة الحروف» (K4).
 *
 * A leaf-vined garden gate over the opening ayah of the governed corpus, then
 * the oasis map whose gates hold six short surahs in mushaf order. Each gate
 * opens a reading card with the surah's verses verbatim from the bundled
 * Tanzil Uthmani-min corpus (`UTHMANI_VERSES`) and the signature tap-to-order
 * challenge: correct words sprout leaves under the child's finger, and
 * completing a surah blooms the rare oasis flower.
 *
 * Presentation policy (R1): leaves, gates, flowers and light only — never a
 * being. Progress policy (R3): every number is derived from the real local
 * ledger (`yra-kids-worlds-progress-v1`); completion is the `ayah.memorized`
 * unique ref `surah:<n>`, awarded once per day through the published economy
 * table.
 *
 * D-AUTO-11: this page replaces the former «رحلة النور والحروف» bridge game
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
import { GardenGate } from "@/visual-golden/kids-worlds/quran/GardenGate";
import { GardenMap } from "@/visual-golden/kids-worlds/quran/GardenMap";
import { AyahCard } from "@/visual-golden/kids-worlds/quran/AyahCard";
import {
  QURAN_GATES,
  arabicDigits,
} from "@/visual-golden/kids-worlds/quran/quran-kids.data";
import quranStyles from "@/visual-golden/kids-worlds/quran/quran.module.css";

const MEMORIZED_REF = (surah: number) => `surah:${surah}`;

export default function QuranKidsPage() {
  const { t, pick } = useKidsText();
  const world = WORLDS.quran;
  const [entered, setEntered] = useState(false);
  const [openSurahId, setOpenSurahId] = useState<number | null>(null);
  const progress = useKidsProgress();
  const memorized = progress.uniq["ayah.memorized"] ?? [];
  const completedSurahs = QURAN_GATES.filter((gate) =>
    memorized.includes(MEMORIZED_REF(gate.surah)),
  ).map((gate) => gate.surah);

  const openSurah = useCallback((surah: number) => {
    setOpenSurahId(surah);
    logEvent(progressStore, "quran", "surah.opened", String(surah));
  }, []);

  const handleSolved = useCallback((surah: number) => {
    // The rare garden bloom is a real ledger fact: log it once, only when
    // every gate surah is actually memorized.
    const ledger = progressStore.get();
    const refs = new Set(ledger.uniq["ayah.memorized"] ?? []);
    refs.add(MEMORIZED_REF(surah));
    const allDone = QURAN_GATES.every((gate) => refs.has(MEMORIZED_REF(gate.surah)));
    const alreadyLogged = (ledger.uniq["map.completed"] ?? []).includes("garden-bloom");
    if (allDone && !alreadyLogged) {
      logEvent(progressStore, "quran", "map.completed", "garden-bloom");
    }
  }, []);

  return (
    <WorldShell id="quran" subtitle={pick(world.tagline, world.taglineEn)}>
      {!entered ? (
        <GardenGate onEnter={() => setEntered(true)} />
      ) : (
        <section aria-label={t("quran.mapAria")} data-visual="quran-kids-oasis">
          <div className="kw-kids-worldstage">
            <GardenMap completed={completedSurahs} onOpen={openSurah} />
            <KidsWorld3D
              world="quran"
              interactive
              onPick={(id) => {
                if (id === "dhikr-collected") {
                  // TODO: open a special morning-azkar card or modal.
                  logEvent(progressStore, "quran", "dhikr.collected", "leaves:7");
                } else {
                  openSurah(Number(id));
                }
              }}
            />
          </div>
          <p className={quranStyles["kw-quran-progress"]} dir="rtl" lang="ar" data-kids-quran-progress="true">
            {t("quran.progress", {
              done: arabicDigits(completedSurahs.length),
              total: arabicDigits(QURAN_GATES.length),
            })}
          </p>
        </section>
      )}
      {openSurahId !== null ? (
        <AyahCard
          key={openSurahId}
          surah={openSurahId}
          done={completedSurahs.includes(openSurahId)}
          onSolved={handleSolved}
          onClose={() => setOpenSurahId(null)}
        />
      ) : null}
    </WorldShell>
  );
}
