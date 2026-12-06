/**
 * Atlas place deep-link contract.
 *
 * The audit found a real broken deep link: the campaign effect calls
 * `theatreRef.current?.reset()` on mount, and the places theatre wired
 * `onReset` to select `places[0]`. So `/atlas?place=<any>` landed on the
 * first station (مكة المكرمة) instead of the linked place — the Seerah
 * "غار ثور في الأطلس" link opened مكة. The address write-back made the bug
 * visible; the selection bug was already there.
 *
 * This suite locks the fix: resetting the view must never change the
 * selected station, and a shared `?place=` link must resolve to that station.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { ATLAS_NODES } from "../client/src/visual-golden/services/atlas";
import { findAtlasNodeByQuery } from "../client/src/visual-golden/services/atlas-seerah";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const page = readFileSync(
  join(repoRoot, "client/src/visual-golden/pages/AtlasPage.tsx"),
  "utf8",
);

test("the places map never reselects a station when the view is reset", () => {
  // The only onReset in the file belongs to the theatre (campaign) map. The
  // places map must not carry an onReset that selects a place.
  const placesBlock = page.slice(
    page.indexOf('markers={places.map((node) => ({'),
    page.indexOf('bounds={[0, 0, 100, 100]}', page.indexOf('markers={places.map((node) => ({')),
  );
  assert.ok(placesBlock.length > 0, "the places theatre block must exist");
  assert.match(placesBlock, /onSelect=\{selectPlace\}/);
  assert.doesNotMatch(placesBlock, /onReset=/);
  assert.doesNotMatch(page, /selectPlace\(places\[0\]/);
});

test("the mount-time campaign reset cannot overwrite a place deep link", () => {
  // The campaign effect resets the shared theatre handle on mount. The places
  // map must not respond to that reset by changing its selection.
  const resetEffect = page.slice(
    page.indexOf("setPhaseIndex(0);"),
    page.indexOf("}, [campaignId]);"),
  );
  assert.match(resetEffect, /theatreRef\.current\?\.reset\(\)/);
  // The places map has no onReset, so reset() only touches the transform.
  const placesBlock = page.slice(
    page.indexOf('markers={places.map((node) => ({'),
    page.indexOf('bounds={[0, 0, 100, 100]}', page.indexOf('markers={places.map((node) => ({')),
  );
  assert.doesNotMatch(placesBlock, /onReset/);
});

test("a station query resolves by id and by name, and unknown queries resolve to nothing", () => {
  for (const node of ATLAS_NODES) {
    assert.equal(findAtlasNodeByQuery(node.id)?.id, node.id, node.id);
    assert.equal(findAtlasNodeByQuery(node.name)?.id, node.id, node.name);
  }
  assert.equal(findAtlasNodeByQuery("not-a-station"), null);
});

test("selecting a station writes the sharable name into the address", () => {
  assert.match(page, /params\.set\("place", node\.name\)/);
  assert.match(page, /params\.set\("table", "open"\)/);
});

test("a deep link keeps the reader's filter unless the station is hidden by it", () => {
  // `setPlaceFilter("all")` on every ?place= change silently dropped the
  // reader's filter; the widen-only-when-needed rule replaced it.
  assert.doesNotMatch(page, /setPlaceFilter\("all"\);\s*\n\s*setPlaceId\(requested\.id\)/);
  assert.match(page, /filterNodes\(current\)\.some\(\(node\) => node\.id === requested\.id\)/);
});