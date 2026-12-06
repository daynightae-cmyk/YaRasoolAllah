/**
 * Atlas marker layout — the placement guarantee that keeps every place on the
 * plate individually reachable by touch.
 *
 * The Atlas is a schematic plate: markers sit in authored percent slots that
 * were drawn for a wide table. On a phone those slots collapse into a few
 * pixels, the 44px touch targets overlap, and a tap lands on whichever
 * marker was painted last instead of the one the reader aimed at. The
 * production layout spreads colliding markers apart; these tests hold that
 * contract against the real implementation (no source-regex assertions for
 * the behaviour itself).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  layoutMarkerSlots,
  markersAreSeparated,
  MARKER_MIN_GAP_PX,
  type AtlasMarkerSlot,
} from "../client/src/visual-golden/components/atlas/atlasMarkerLayout";
import { LIVING_CAMPAIGNS } from "../client/src/visual-golden/data/living-atlas";
import { ATLAS_NODES } from "../client/src/visual-golden/services/atlas";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const componentSource = readFileSync(
  join(repoRoot, "client/src/visual-golden/components/atlas/LivingTerrainTheatre.tsx"),
  "utf8",
);
const componentCss = readFileSync(
  join(repoRoot, "client/src/visual-golden/components/atlas/LivingTerrainTheatre.module.css"),
  "utf8",
);

/** The measured plate of the phone acceptance run (390px viewport). */
const PHONE_PLATE = { width: 368.8, height: 386.2 };
const DESKTOP_PLATE = { width: 1180, height: 700 };

function slotsOf(markers: Array<{ id: string; x: number; y: number }>): AtlasMarkerSlot[] {
  return markers.map((marker) => ({ id: marker.id, x: marker.x, y: marker.y }));
}

test("markers that already have room keep their authored slot exactly", () => {
  const slots: AtlasMarkerSlot[] = [
    { id: "a", x: 20, y: 30 },
    { id: "b", x: 70, y: 60 },
  ];
  const layout = layoutMarkerSlots(slots, DESKTOP_PLATE);
  assert.ok(Math.abs(layout.a.x - 20) < 0.001);
  assert.ok(Math.abs(layout.a.y - 30) < 0.001);
  assert.ok(Math.abs(layout.b.x - 70) < 0.001);
  assert.ok(Math.abs(layout.b.y - 60) < 0.001);
});

test("an unmeasured plate keeps the authored slots until the viewport is measured", () => {
  const slots: AtlasMarkerSlot[] = [{ id: "a", x: 39, y: 52.5 }];
  const layout = layoutMarkerSlots(slots, { width: 0, height: 0 });
  assert.deepEqual(layout.a, { x: 39, y: 52.5 });
});

test("the crowded Badr cluster stays individually reachable on a phone", () => {
  const campaign = LIVING_CAMPAIGNS.find((item) => item.id === "badr");
  assert.ok(campaign, "the Badr campaign must exist");
  const slots = slotsOf(campaign.markers);
  assert.ok(slots.length >= 5, "the Badr campaign carries at least five places");
  const layout = layoutMarkerSlots(slots, PHONE_PLATE);
  assert.equal(
    markersAreSeparated(slots, layout, PHONE_PLATE.width, PHONE_PLATE.height),
    true,
    "no two Badr markers may sit closer than one touch target",
  );
});

test("every campaign stays individually reachable on a phone", () => {
  for (const campaign of LIVING_CAMPAIGNS) {
    const slots = slotsOf(campaign.markers);
    const layout = layoutMarkerSlots(slots, PHONE_PLATE);
    assert.equal(
      markersAreSeparated(slots, layout, PHONE_PLATE.width, PHONE_PLATE.height),
      true,
      `campaign ${campaign.id} must keep separated markers on a phone`,
    );
  }
});

test("the nine Atlas places stay individually reachable on a phone", () => {
  const slots = slotsOf(ATLAS_NODES.map((node) => ({ id: node.id, x: node.x, y: node.y })));
  const layout = layoutMarkerSlots(slots, PHONE_PLATE);
  assert.equal(
    markersAreSeparated(slots, layout, PHONE_PLATE.width, PHONE_PLATE.height),
    true,
  );
});

test("the layout is deterministic and keeps every marker inside the plate", () => {
  const campaign = LIVING_CAMPAIGNS.find((item) => item.id === "badr");
  assert.ok(campaign);
  const slots = slotsOf(campaign.markers);
  const first = layoutMarkerSlots(slots, PHONE_PLATE);
  const second = layoutMarkerSlots(slots, PHONE_PLATE);
  assert.deepEqual(first, second, "the same plate always produces the same layout");
  for (const slot of slots) {
    const placement = first[slot.id];
    assert.ok(placement.x >= 0 && placement.x <= 100, `${slot.id} stays inside the plate`);
    assert.ok(placement.y >= 0 && placement.y <= 100, `${slot.id} stays inside the plate`);
  }
});

test("the layout guarantee matches the 44px touch target it protects", () => {
  assert.ok(MARKER_MIN_GAP_PX >= 44, "the clearance must cover a 44px touch target");
});

test("the theatre draws markers at the computed placement, not the authored slot", () => {
  assert.match(componentSource, /layoutMarkerSlots/);
  assert.match(componentSource, /style=\{\{ left: `\$\{placementOf\(marker\.id\)\.x\}%`/);
  // Focusing must follow the drawn pin, otherwise the viewport centres a
  // point where no marker exists.
  assert.match(componentSource, /const placement = placementOf\(id\)/);
});

test("a phone hides the marker captions that used to cover neighbouring pins", () => {
  const phoneBlock = componentCss.slice(componentCss.indexOf("@media (max-width: 720px)"));
  assert.match(phoneBlock, /\.caption\s*\{\s*display:\s*none;/);
  assert.match(phoneBlock, /\.markerSel \.caption\s*\{\s*display:\s*flex;/);
});
