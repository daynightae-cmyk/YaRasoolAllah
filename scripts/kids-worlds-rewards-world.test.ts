/**
 * Kids Worlds K10 — Rewards («درب الإنجاز») contracts.
 *
 * - Every station line is derived from the real ledger: visited only with
 *   events, camel at the last visited station, golden station only when the
 *   whole trail is walked.
 * - Totals come from the ledger's own fields (never recomputed guesses).
 * - Relative day labels are pure, bounded and in Arabic-Indic digits.
 * - Palette: only the rewards theme colors or shared kids tokens (7.2).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  GOLDEN_STATION_REF,
  TRAIL_WORLDS,
  relativeDayLabel,
  summarizeTrail,
} from "../client/src/visual-golden/kids-worlds/rewards/rewards-kids.data.ts";
import { WORLDS } from "../client/src/visual-golden/kids-worlds/core/worlds.config.ts";
import {
  appendEvent,
  emptyProgress,
} from "../client/src/visual-golden/kids-worlds/core/progress-core.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

/** Rewards theme colors (worlds.config) + the shared kids token palette. */
const ALLOWED_HEX = new Set([
  "#FFF3D6",
  "#F5D98F",
  "#4A3910",
  "#24739B",
  "#F6EEDC",
  "#1B2430",
  "#C9A24B",
  "#E8D3A0",
  "#0F5B4A",
  "#0E1A33",
  "#E9D8B4",
  "#8EC5E8",
  "#5FA85A",
  "#E58A7B",
]);

const NOW = new Date("2026-12-21T12:00:00").getTime();
const DAY = 86400000;

function withEvents(events: { world: string; kind: string; ref: string; t: number }[]) {
  let progress = emptyProgress();
  for (const event of events) {
    progress = appendEvent(progress, {
      t: event.t,
      world: event.world,
      kind: event.kind,
      ref: event.ref,
    });
  }
  return progress;
}

describe("K10 trail is derived from the real ledger", () => {
  it("has one station per playable world in registry order", () => {
    const progress = withEvents([]);
    const trail = summarizeTrail(progress);
    assert.equal(trail.stations.length, TRAIL_WORLDS.length);
    assert.deepEqual(
      trail.stations.map((station) => station.world),
      [...TRAIL_WORLDS],
    );
    for (const station of trail.stations) {
      assert.equal(station.titleAr, WORLDS[station.world].titleAr);
      assert.equal(station.visited, false);
    }
    assert.equal(trail.camelAt, 0);
    assert.equal(trail.goldenUnlocked, false);
    assert.equal(trail.totalDates, 0);
    assert.equal(trail.totalFeats, 0);
    assert.equal(trail.daysRecorded, 0);
  });

  it("lights a station only when the ledger holds its events", () => {
    const progress = withEvents([
      { world: "quran", kind: "ayah.memorized", ref: "surah:112", t: NOW - 2 * DAY },
      { world: "quran", kind: "surah.opened", ref: "112", t: NOW - 2 * DAY },
      { world: "games", kind: "game.won", ref: "stall:memory", t: NOW - DAY },
    ]);
    const trail = summarizeTrail(progress);
    const quran = trail.stations.find((station) => station.world === "quran")!;
    assert.equal(quran.visited, true);
    assert.equal(quran.activities, 2);
    assert.deepEqual(quran.feats.sort(), ["ayah.memorized:surah:112", "surah.opened:112"]);
    assert.equal(quran.lastAt, NOW - 2 * DAY);
    assert.equal(trail.camelAt, 2);
    assert.equal(trail.daysRecorded, 2);
    assert.equal(trail.totalFeats, 3);
  });

  it("unlocks the golden station only when the whole trail is walked", () => {
    const partial = TRAIL_WORLDS.slice(0, TRAIL_WORLDS.length - 1).map((world, i) => ({
      world,
      kind: "map.completed",
      ref: `ref-${i}`,
      t: NOW,
    }));
    const notYet = summarizeTrail(withEvents(partial));
    assert.equal(notYet.goldenUnlocked, false);
    assert.equal(notYet.camelAt, TRAIL_WORLDS.length - 1);

    const all = [...partial, { world: "sounds", kind: "dua.recited", ref: "azkar:1", t: NOW }];
    const complete = summarizeTrail(withEvents(all));
    assert.equal(complete.goldenUnlocked, true);
    assert.equal(complete.goldenLogged, false);
  });

  it("reads the golden discovery back from the ledger", () => {
    const progress = withEvents([
      { world: "rewards", kind: "map.completed", ref: GOLDEN_STATION_REF, t: NOW },
    ]);
    const trail = summarizeTrail(progress);
    assert.equal(trail.goldenLogged, true);
    assert.equal(GOLDEN_STATION_REF, "golden-station");
  });
});

describe("K10 calm day labels", () => {
  it("labels today, yesterday and older days in Arabic-Indic digits", () => {
    assert.equal(relativeDayLabel(null, NOW), null);
    assert.equal(relativeDayLabel(NOW, NOW), "اليوم");
    assert.equal(relativeDayLabel(NOW - DAY, NOW), "أمس");
    assert.equal(relativeDayLabel(NOW - 3 * DAY, NOW), "قبل ٣ أيام");
    assert.equal(relativeDayLabel(NOW - 12 * DAY, NOW), "قبل ١٢ أيام");
  });
});

describe("K10 rewards board composition", () => {
  it("logs the golden station exactly once and never awards for looking", () => {
    const page = read("client/src/visual-golden/pages/RewardsKidsPage.tsx");
    assert.match(page, /if \(!trail\.goldenUnlocked \|\| trail\.goldenLogged\) return;/);
    assert.match(page, /logEvent\(progressStore, "rewards", "map\.completed", GOLDEN_STATION_REF\)/);
    assert.doesNotMatch(page, /award\(/, "the board grants no reward");
  });

  it("composes inside the shared WorldShell with no literal counters", () => {
    const page = read("client/src/visual-golden/pages/RewardsKidsPage.tsx");
    assert.match(page, /<WorldShell id="rewards"/);
    assert.doesNotMatch(page, />\s*\d{2,}\s*</);
  });

  it("keeps the old rewards board on disk untouched (D-AUTO-17)", () => {
    assert.match(
      read("client/src/visual-golden/components/rewards-kids/RewardsBoard.tsx"),
      /RewardsBoard/,
    );
  });

  it("uses only the trail palette and shared tokens via variables", () => {
    const files = [
      "client/src/visual-golden/kids-worlds/rewards/TrailPath.tsx",
      "client/src/visual-golden/kids-worlds/rewards/rewards.module.css",
      "client/src/visual-golden/pages/RewardsKidsPage.tsx",
    ];
    for (const file of files) {
      const source = read(file);
      for (const match of source.matchAll(/#[0-9a-fA-F]{3,8}/g)) {
        assert.ok(ALLOWED_HEX.has(match[0].toUpperCase()), `${file}: off-palette color ${match[0]}`);
      }
    }
  });
});
