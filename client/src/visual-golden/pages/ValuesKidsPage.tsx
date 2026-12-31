/**
 * World 06 - أخلاق الأطفال: «بستان الأخلاق» (K8).
 *
 * An orchard of seven trees, one per character value. Each tree holds three
 * everyday scenarios: choosing the kind deed grows a leaf, and after the
 * third leaf a grown-up confirms the real deed through the shared ParentGate
 * - only then does the tree bear fruit and the visiting bird arrive (identity
 * signature + surprise), all read back from the real ledger.
 *
 * Progress policy (R3): a confirmed deed is `deed.confirmed` ref `tree:<id>`
 * (3 dates, once per day), scenarios log `scenario.done`. No number on the
 * page is typed: tree fruits, birds and the progress line come from the
 * local ledger.
 *
 * D-AUTO-15: the old page composition (KidsValuesGarden in a modal plus the
 * legacy->core bridge) is replaced; the old garden component stays on disk
 * untouched (preserve-first, D-AUTO-9 pattern). Route path unchanged.
 */
import { useCallback, useState } from "react";
import { WorldShell } from "@/visual-golden/kids-worlds/core";
import { KidsWorld3D } from "@/visual-golden/kids-worlds/three/KidsWorld3D";
import { useKidsProgress } from "@/visual-golden/kids-worlds/core/useKidsProgress";
import { useKidsText } from "@/visual-golden/kids-worlds/core/i18n";
import { WORLDS } from "@/visual-golden/kids-worlds/core/worlds.config";
import { OrchardGate } from "@/visual-golden/kids-worlds/values/OrchardGate";
import { OrchardMap } from "@/visual-golden/kids-worlds/values/OrchardMap";
import { TreeCard } from "@/visual-golden/kids-worlds/values/TreeCard";
import {
  VALUES_TREES,
  type TreeId,
} from "@/visual-golden/kids-worlds/values/values-kids.data";

export default function ValuesKidsPage() {
  const { t, pick } = useKidsText();
  const world = WORLDS.values;
  const [entered, setEntered] = useState(false);
  const [openTree, setOpenTree] = useState<TreeId | null>(null);
  const progress = useKidsProgress();
  const confirmed = progress.uniq["deed.confirmed"] ?? [];
  const completed = VALUES_TREES.filter((tree) => confirmed.includes(`tree:${tree.id}`)).map(
    (tree) => tree.id,
  );

  const handleConfirmed = useCallback(() => {
    // The ledger is the only source of truth; the subscription re-renders.
  }, []);

  return (
    <WorldShell id="values" subtitle={pick(world.tagline, world.taglineEn)}>
      {!entered ? (
        <OrchardGate onEnter={() => setEntered(true)} />
      ) : (
        <section aria-label={t("values.orchardAria")} data-visual="values-kids-orchard">
          <div className="kw-kids-worldstage">
            <OrchardMap completed={completed} onOpen={(id) => setOpenTree(id)} />
            <KidsWorld3D world="values" interactive onPick={(id) => setOpenTree(id as TreeId)} />
          </div>
        </section>
      )}
      {openTree !== null ? (
        <TreeCard
          key={openTree}
          treeId={openTree}
          done={completed.includes(openTree)}
          onConfirmed={handleConfirmed}
          onClose={() => setOpenTree(null)}
        />
      ) : null}
    </WorldShell>
  );
}
