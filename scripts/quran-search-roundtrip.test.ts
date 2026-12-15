/**
 * The Quran mirror search answers a page and its total in one round trip.
 *
 * Before this contract the search ran the page query and then a separate
 * `count(*)` query per layer, so a no-match search cost four database round
 * trips. The count now rides along as a window aggregate over the same rows the
 * page is drawn from, which also guarantees the page and its total come from one
 * snapshot. This test pins the shape so a future edit cannot quietly
 * reintroduce the second query.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const source = readFileSync(
  new URL("../server/content-mirror/mirror-store.ts", import.meta.url),
  "utf8",
);

function quranSearchBody(): string {
  const start = source.indexOf("export async function searchMirroredQuran");
  assert.ok(start >= 0, "searchMirroredQuran must exist in the mirror store");
  const end = source.indexOf("export async function readMirrorBook", start);
  assert.ok(end > start, "readMirrorBook must follow searchMirroredQuran");
  return source.slice(start, end);
}

test("both Quran search layers count their matches inside the page query", () => {
  const body = quranSearchBody();
  const windowCounts = body.match(/\(count\(\*\) OVER \(\)\)::int AS total_matches/g) ?? [];
  assert.equal(
    windowCounts.length,
    2,
    "the token page and the substring fallback must each carry the window count",
  );
});

test("the Quran search reports the window count, not a separate total", () => {
  const body = quranSearchBody();
  assert.ok(
    body.includes("totalMatches: Number(tokenResult.rows[0]?.total_matches ?? 0)"),
    "the token layer must report the count that came with its page",
  );
  assert.ok(
    body.includes("totalMatches: Number(fallback.rows[0]?.total_matches ?? 0)"),
    "the substring layer must report the count that came with its page",
  );
});

test("no separate count statement survives in the Quran search", () => {
  const body = quranSearchBody();
  assert.ok(
    !/SELECT count\(\*\)::int AS n FROM quran_ayahs/.test(body),
    "a standalone count query doubles the round trips and can disagree with the page",
  );
});
