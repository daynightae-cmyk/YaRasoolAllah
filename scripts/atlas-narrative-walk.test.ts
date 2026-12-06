/**
 * The Atlas narrative walk.
 *
 * The stations of the schematic plate can be visited in the order the
 * chapters record them. This is an *order*, not a route: the slots are
 * illustration positions, so the surface must say so and must never draw a
 * line between two slots as if it were a distance or a path.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  ATLAS_NODES,
  filterNodes,
  narrativeNeighbours,
  narrativeOrder,
} from "../client/src/visual-golden/services/atlas";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const page = readFileSync(
  join(repoRoot, "client/src/visual-golden/pages/AtlasPage.tsx"),
  "utf8",
);
const atlasService = readFileSync(
  join(repoRoot, "client/src/visual-golden/services/atlas.ts"),
  "utf8",
);

test("the walk is ordered by the earliest recorded mention", () => {
  const ordered = narrativeOrder(ATLAS_NODES);
  assert.equal(ordered.length, ATLAS_NODES.length);
  const firstSequence = (node: (typeof ordered)[number]) =>
    Math.min(...node.mentions.map((mention) => mention.sequence));
  const sequences = ordered.map(firstSequence);
  assert.deepEqual(sequences, [...sequences].sort((a, b) => a - b));
  // The very first recorded station opens the walk.
  assert.equal(sequences[0], 1);
  // Every station appears exactly once.
  assert.equal(new Set(ordered.map((node) => node.id)).size, ordered.length);
  // A station's own mentions are recorded in narrative order too.
  for (const node of ordered) {
    const own = node.mentions.map((mention) => mention.sequence);
    assert.deepEqual(own, [...own].sort((a, b) => a - b), node.name);
  }
});

test("the order is stable, not an artefact of the input order", () => {
  const forward = narrativeOrder(ATLAS_NODES).map((node) => node.id);
  const backward = narrativeOrder([...ATLAS_NODES].reverse()).map((node) => node.id);
  assert.deepEqual(forward, backward);
});

test("the first station has no previous and the last has no next", () => {
  const ordered = narrativeOrder(ATLAS_NODES);
  const first = narrativeNeighbours(ATLAS_NODES, ordered[0].id);
  assert.equal(first.index, 0);
  assert.equal(first.total, ATLAS_NODES.length);
  assert.equal(first.previous, null);
  assert.equal(first.next?.id, ordered[1].id);

  const last = narrativeNeighbours(ATLAS_NODES, ordered[ordered.length - 1].id);
  assert.equal(last.index, ATLAS_NODES.length - 1);
  assert.equal(last.next, null);
  assert.equal(last.previous?.id, ordered[ordered.length - 2].id);
});

test("an unknown station resolves to no walk rather than a guess", () => {
  const missing = narrativeNeighbours(ATLAS_NODES, "not-a-station");
  assert.equal(missing.index, -1);
  assert.equal(missing.previous, null);
  assert.equal(missing.next, null);
});

test("the walk of a filtered view only contains the filtered stations", () => {
  const battles = filterNodes("battles");
  const walk = narrativeNeighbours(battles, battles[0].id);
  assert.equal(walk.total, battles.length);
  for (const node of narrativeOrder(battles)) {
    assert.equal(node.battleMention, true, node.name);
  }
});

test("the page uses the walk and writes the selected station into the address", () => {
  assert.match(page, /narrativeNeighbours/);
  assert.match(page, /data-visual="atlas-narrative-walk"/);
  assert.match(page, /data-visual="atlas-narrative-position"/);
  assert.match(page, /placeWalk\.previous/);
  assert.match(page, /placeWalk\.next/);
  // A shared link must resolve to the station the reader was looking at.
  assert.match(page, /params\.set\("place", node\.name\)/);
  assert.match(page, /selectPlace/);
});

test("the walk never pretends to be a geographic route", () => {
  // The surface states the nature of the order…
  assert.match(page, /ترتيب سردي،/);
  assert.match(page, /لا مسار ولا مسافة بين المواضع/);
  // …and no polyline or path is drawn between two stations.
  assert.doesNotMatch(page, /polyline/);
  assert.doesNotMatch(page, /narrativeLinks/);
  assert.doesNotMatch(atlasService, /narrativeLinks/);
  assert.doesNotMatch(atlasService, /polyline/);
});
