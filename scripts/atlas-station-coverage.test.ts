import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { seerahChapters } from "../client/src/data/seerahData";
import {
  ATLAS_COMPOSITE_ROUTES,
  ATLAS_COUNTS,
  ATLAS_NODES,
  isCompositeRouteLocation,
} from "../client/src/visual-golden/services/atlas";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const page = readFileSync(
  join(repoRoot, "client/src/visual-golden/pages/AtlasPage.tsx"),
  "utf8",
);

/** Every location the Seerah timeline records, with the events recorded there. */
function recordedStations() {
  const stations = new Map<string, string[]>();
  for (const chapter of seerahChapters) {
    for (const event of chapter.timelineEvents ?? []) {
      const location = (event.location ?? "").trim();
      if (!location) continue;
      stations.set(location, [...(stations.get(location) ?? []), event.id]);
    }
  }
  return stations;
}

test("every documented station is either a schematic pin or a declared route", () => {
  const stations = recordedStations();
  const coveredEvents = new Set<string>();
  for (const node of ATLAS_NODES) {
    for (const mention of node.mentions) coveredEvents.add(mention.eventId);
  }
  for (const route of ATLAS_COMPOSITE_ROUTES) {
    for (const mention of route.mentions) coveredEvents.add(mention.eventId);
  }
  const missing = [...stations.values()]
    .flat()
    .filter((eventId) => !coveredEvents.has(eventId));
  assert.deepEqual(
    missing,
    [],
    `every recorded station must be drawn or declared — missing: ${missing.join(", ")}`,
  );
  assert.equal(
    ATLAS_COUNTS.nodes + ATLAS_COUNTS.compositeRoutes,
    ATLAS_COUNTS.stations,
    "the plate and the declared routes must account for every station",
  );
});

/** The recorded stations whose location string names more than one place. */
const RECORDED_MULTI_PLACE_STATIONS = [
  "بيت عائشة - المدينة المنورة",
  "مكة - القدس - السماوات",
  "مكة المكرمة وعرفة",
];

test("a composite route is exactly a location that names more than one place", () => {
  const stations = recordedStations();
  const expected = [...stations.keys()].filter(
    (location) => location.split(/\s+-\s+|\s+و(?=\S)/).filter(Boolean).length > 1,
  );
  // The measured list is locked: a route that disappears from the page, or a
  // single-place station that gets declared as a route, is a regression.
  assert.deepEqual(expected.sort(), [...RECORDED_MULTI_PLACE_STATIONS].sort());
  assert.deepEqual(
    ATLAS_COMPOSITE_ROUTES.map((route) => route.location).sort(),
    expected.sort(),
  );
  assert.ok(
    ATLAS_COMPOSITE_ROUTES.every((route) => isCompositeRouteLocation(route.location)),
    "a single-place location is never declared as a route",
  );
  assert.ok(
    ATLAS_COMPOSITE_ROUTES.every((route) => route.mentions.length > 0),
    "a declared route must carry the stations it holds",
  );
});

test("the first nine schematic pins keep their published deep-link ids", () => {
  // The node id is derived from the slot index, so inserting a slot in the
  // middle would silently break every shared /atlas?place= link.
  const ids = ATLAS_NODES.slice(0, 9).map((node) => node.id);
  assert.deepEqual(ids, [
    "node-0-11",
    "node-1-15",
    "node-2-3",
    "node-3-7",
    "node-4-8",
    "node-5-7",
    "node-6-4",
    "node-7-7",
    "node-8-9",
  ]);
});

test("every pin carries the station it stands for", () => {
  for (const node of ATLAS_NODES) {
    assert.ok(node.mentions.length > 0, `${node.name} must record a station`);
    for (const mention of node.mentions) {
      const chapter = seerahChapters.find((item) => item.id === mention.chapterId);
      assert.ok(chapter, `${mention.chapterId} must be a real chapter`);
      assert.ok(
        chapter.timelineEvents?.some((event) => event.id === mention.eventId),
        `${mention.eventId} must be a real station of ${chapter.id}`,
      );
    }
  }
});

test("the atlas honours the table address and declares the routes it cannot draw", () => {
  // `?table=open` is the address the Seerah world exit uses. It used to be
  // inert: the reader landed in the theatre with no idea what was asked for.
  assert.match(page, /get\("table"\)/);
  assert.match(page, /table === "open"/);
  assert.match(page, /params\.set\("table", "open"\)/);
  assert.match(page, /params\.delete\("table"\)/);
  // The routes that cannot be drawn as a pin are declared on the page.
  assert.match(page, /data-visual="atlas-composite-routes"/);
  assert.match(page, /ATLAS_COMPOSITE_ROUTES\.map/);
});
