/**
 * World 07 - أذكار الأطفال: «سماء الأذكار» (K9).
 *
 * A night dome holding three azkar of the day, read verbatim from the
 * governed azkar corpus. Reciting one lights its star and joins it to the
 * child's constellation (identity signature); the third completes the sky and
 * sends one calm shooting star (identity surprise). Calm by design
 * (minimumCalm): every animation is gated by `useReducedMotion`, which also
 * honours the parent's calm-night setting - no timers, no scores.
 *
 * Progress policy (R3): a recited dhikr is `dua.recited` ref `azkar:<id>`
 * (1 date, once per day), the lit constellation comes from the ledger's uniq
 * refs, and the shooting star logs `map.completed` ref `shooting-star` once.
 *
 * D-AUTO-16: replaces the former AzkarGardenGame page composition; the old
 * component stays on disk untouched. Route path unchanged.
 */
import { useCallback, useMemo, useState } from "react";
import { WorldShell } from "@/visual-golden/kids-worlds/core";
import { KidsWorld3D } from "@/visual-golden/kids-worlds/three/KidsWorld3D";
import {
  progressStore,
  useKidsProgress,
} from "@/visual-golden/kids-worlds/core/useKidsProgress";
import { award, logEvent } from "@/visual-golden/kids-worlds/core/rewards";
import { useKidsText } from "@/visual-golden/kids-worlds/core/i18n";
import { WORLDS } from "@/visual-golden/kids-worlds/core/worlds.config";
import { DomeGate } from "@/visual-golden/kids-worlds/sounds/DomeGate";
import { NightDome } from "@/visual-golden/kids-worlds/sounds/NightDome";
import { AzkarCard } from "@/visual-golden/kids-worlds/sounds/AzkarCard";
import {
  DOME_COMPLETE_REF,
  azkarForDay,
  azkarRef,
} from "@/visual-golden/kids-worlds/sounds/sounds-kids.data";

export default function SoundsKidsPage() {
  const { t, pick } = useKidsText();
  const world = WORLDS.sounds;
  const [entered, setEntered] = useState(false);
  const [openAzkar, setOpenAzkar] = useState<string | null>(null);
  const progress = useKidsProgress();
  const recited = progress.uniq["dua.recited"] ?? [];
  const azkar = useMemo(() => azkarForDay(Math.floor(Date.now() / 86400000)), []);
  const litIds = azkar.filter((item) => recited.includes(azkarRef(item.id))).map((item) => item.id);

  const handleRecited = useCallback(
    (id: string) => {
      award("sounds", "dua.recited", azkarRef(id));
      const ledger = progressStore.get();
      const refs = new Set(ledger.uniq["dua.recited"] ?? []);
      refs.add(azkarRef(id));
      const allLit = azkar.every((item) => refs.has(azkarRef(item.id)));
      const alreadyLogged = (ledger.uniq["map.completed"] ?? []).includes(DOME_COMPLETE_REF);
      if (allLit && !alreadyLogged) {
        logEvent(progressStore, "sounds", "map.completed", DOME_COMPLETE_REF);
      }
    },
    [azkar],
  );

  const openItem = azkar.find((item) => item.id === openAzkar) ?? null;

  return (
    <WorldShell id="sounds" subtitle={pick(world.tagline, world.taglineEn)}>
      {!entered ? (
        <DomeGate onEnter={() => setEntered(true)} />
      ) : (
        <section aria-label={t("sounds.domeAria")} data-visual="sounds-kids-dome">
          <div className="kw-kids-worldstage">
            <NightDome azkar={azkar} lit={litIds} onOpen={(id) => setOpenAzkar(id)} />
            <KidsWorld3D
              world="sounds"
              interactive
              onPick={(id) => {
                if (azkar.some((item) => item.id === id)) setOpenAzkar(id);
              }}
            />
          </div>
        </section>
      )}
      {openItem ? (
        <AzkarCard
          key={openItem.id}
          item={openItem}
          lit={litIds.includes(openItem.id)}
          onRecited={handleRecited}
          onClose={() => setOpenAzkar(null)}
        />
      ) : null}
    </WorldShell>
  );
}
