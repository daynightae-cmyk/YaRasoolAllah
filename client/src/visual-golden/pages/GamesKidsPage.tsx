/**
 * World 04 - ألعاب الأطفال: «سوق القافلة» (K6).
 *
 * A four-stall market where every stall is a real little game: a memory
 * match, governed Quran-metadata riddles, a first-letter hunt on a verbatim
 * ayah, and date counting against a real surah's ayah count. The little
 * caravan walks one stall per win (identity signature) and a secret stall
 * appears only after four different stalls are won (identity surprise) -
 * both derived from the real local ledger, never painted ahead.
 *
 * Progress policy (R3): completion is `game.won` with ref `stall:<id>`,
 * awarded through the published economy table (2 dates, once per day). The
 * secret stall's discovery is `map.completed` ref `secret-stall`.
 *
 * D-AUTO-13: replaces the former three-tab letter games page. The old
 * `components/games-kids/*` files stay on disk untouched and the route path
 * is unchanged.
 */
import { useCallback, useState } from "react";
import { WorldShell } from "@/visual-golden/kids-worlds/core";
import { KidsWorld3D } from "@/visual-golden/kids-worlds/three/KidsWorld3D";
import {
  progressStore,
  useKidsProgress,
} from "@/visual-golden/kids-worlds/core/useKidsProgress";
import { award, logEvent } from "@/visual-golden/kids-worlds/core/rewards";
import { useKidsText } from "@/visual-golden/kids-worlds/core/i18n";
import { WORLDS } from "@/visual-golden/kids-worlds/core/worlds.config";
import { CaravanGate } from "@/visual-golden/kids-worlds/games/CaravanGate";
import { MarketStalls } from "@/visual-golden/kids-worlds/games/MarketStalls";
import { StallCard } from "@/visual-golden/kids-worlds/games/StallCard";
import {
  SECRET_STALL_REF,
  SECRET_UNLOCK_COUNT,
  STALLS,
  stallRef,
  type StallId,
} from "@/visual-golden/kids-worlds/games/games-kids.data";

type OpenStall = StallId | "secret";

export default function GamesKidsPage() {
  const { t, pick } = useKidsText();
  const world = WORLDS.games;
  const [entered, setEntered] = useState(false);
  const [openStall, setOpenStall] = useState<OpenStall | null>(null);
  const progress = useKidsProgress();
  const wonRefs = progress.uniq["game.won"] ?? [];
  const completed = STALLS.filter((stall) => wonRefs.includes(stallRef(stall.id))).map(
    (stall) => stall.id,
  );
  const secretUnlocked = completed.length >= SECRET_UNLOCK_COUNT;

  const openStallCard = useCallback(
    (stallId: OpenStall) => {
      setOpenStall(stallId);
      if (stallId === "secret") {
        const ledger = progressStore.get();
        const logged = (ledger.uniq["map.completed"] ?? []).includes(SECRET_STALL_REF);
        if (!logged) logEvent(progressStore, "games", "map.completed", SECRET_STALL_REF);
        return;
      }
      logEvent(progressStore, "games", "stall.opened", stallId);
    },
    [],
  );

  const handleWon = useCallback((stallId: string) => {
    award("games", "game.won", stallRef(stallId));
  }, []);

  return (
    <WorldShell id="games" subtitle={pick(world.tagline, world.taglineEn)}>
      {!entered ? (
        <CaravanGate onEnter={() => setEntered(true)} />
      ) : (
        <section aria-label={t("games.marketAria")} data-visual="games-kids-market">
          <div className="kw-kids-worldstage">
            <MarketStalls
              completed={completed}
              secretUnlocked={secretUnlocked}
              onOpen={openStallCard}
            />
            <KidsWorld3D world="games" interactive onPick={(id) => openStallCard(id as OpenStall)} />
          </div>
        </section>
      )}
      {openStall !== null ? (
        <StallCard
          key={openStall}
          stallId={openStall}
          done={
            openStall !== "secret" &&
            completed.includes(openStall)
          }
          completedStalls={completed.length}
          onWon={handleWon}
          onClose={() => setOpenStall(null)}
        />
      ) : null}
    </WorldShell>
  );
}
