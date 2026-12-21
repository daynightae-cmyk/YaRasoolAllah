/**
 * Kids Worlds K3 — Seerah («المخطوطة المضيئة») contracts.
 *
 * - R2: every card sentence is verbatim from the governed seerah database;
 *   the salawat lookup only ever returns text that exists in the azkar source
 *   (null today → the gate shows «ﷺ» only, D06 PENDING_SOURCE).
 * - Calm: the comprehension check carries no timers or pressure (7.5).
 * - Exit Promise: learn lines resolve from real events, never invented.
 * - Reverence: four-color palette discipline via tokens (7.2), and the world
 *   stays `minimumCalm` so the shell keeps the camel still.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  SEERAH_STATIONS,
  getStationCard,
  getSalawatText,
  stationQuiz,
} from "../client/src/visual-golden/kids-worlds/seerah/seerah-kids.data.ts";
import { getSeerahEvent, getSeerahPlace } from "../client/src/data/seerah/index.ts";
import { AZKAR_DATA } from "../client/src/data/azkarData.ts";
import { learnLinesFor } from "../client/src/visual-golden/kids-worlds/core/learn-lines.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

/** The reverent palette: ivory, emerald, gold, night (+ the sand scroll, D-AUTO-8). */
const ALLOWED_HEX = new Set(["#F6EEDC", "#0F5B4A", "#C9A24B", "#0E1A33", "#E9D8B4"]);

describe("K3 seerah stations bind to governed records (R2)", () => {
  it("has at least seven stations in strictly increasing governed order", () => {
    assert.ok(SEERAH_STATIONS.length >= 7, `stations=${SEERAH_STATIONS.length}`);
    for (let i = 1; i < SEERAH_STATIONS.length; i += 1) {
      assert.ok(
        SEERAH_STATIONS[i].order > SEERAH_STATIONS[i - 1].order,
        `order not increasing at ${SEERAH_STATIONS[i].id}`,
      );
    }
    for (const station of SEERAH_STATIONS) {
      const event = getSeerahEvent(station.eventId);
      const place = getSeerahPlace(station.placeId);
      assert.ok(event, `missing governed event: ${station.eventId}`);
      assert.ok(place, `missing governed place: ${station.placeId}`);
      assert.equal(station.order, event.order, `order drift on ${station.id}`);
    }
  });

  it("shows card text verbatim from the source records", () => {
    for (const station of SEERAH_STATIONS) {
      const card = getStationCard(station.id);
      const event = getSeerahEvent(station.eventId);
      const place = getSeerahPlace(station.placeId);
      assert.ok(card, `no card for ${station.id}`);
      assert.ok(event && place);
      assert.equal(card.titleAr, event.titleAr);
      assert.equal(card.dateTextAr, event.dateTextAr);
      assert.equal(card.summaryAr, event.summaryAr);
      assert.equal(card.significanceAr, event.significanceAr);
      assert.equal(card.placeNoteAr, place.noteAr);
      assert.equal(card.regionAr, place.regionAr);
      assert.deepEqual(card.sourcesAr, event.sources.map((citation) => citation.locusAr));
    }
  });

  it("returns null for an unknown station instead of inventing content", () => {
    assert.equal(getStationCard("not-a-station"), null);
    assert.equal(stationQuiz("not-a-station"), null);
  });
});

describe("K3 salawat honesty (R2 / D06)", () => {
  it("only ever returns text that exists verbatim in the azkar source", () => {
    const salawat = getSalawatText();
    if (salawat === null) {
      // No salawat matn is cleared in the source yet: the gate shows «ﷺ» only
      // and the gap stays recorded as PENDING_SOURCE. Nothing is invented.
      return;
    }
    assert.ok(
      AZKAR_DATA.some((item) => item.text === salawat),
      "salawat text must exist verbatim in AZKAR_DATA",
    );
  });
});

describe("K3 quiet comprehension check (7.5)", () => {
  it("offers three real station names including the correct one, deterministically", () => {
    for (const station of SEERAH_STATIONS) {
      const quiz = stationQuiz(station.id);
      assert.ok(quiz, `no quiz for ${station.id}`);
      assert.equal(quiz.options.length, 3);
      assert.equal(new Set(quiz.options.map((option) => option.id)).size, 3, "duplicate option");
      assert.equal(quiz.correctId, station.id);
      assert.ok(quiz.options.some((option) => option.id === quiz.correctId));
      for (const option of quiz.options) {
        assert.ok(
          SEERAH_STATIONS.some((candidate) => candidate.nameAr === option.nameAr),
          `option is not a real station name: ${option.nameAr}`,
        );
      }
      // Deterministic: the same station always yields the same option order.
      assert.deepEqual(stationQuiz(station.id), quiz);
    }
  });

  it("the card source carries no timers or pressure", () => {
    const card = read("client/src/visual-golden/kids-worlds/seerah/StationCard.tsx");
    assert.doesNotMatch(card, /setInterval/);
    assert.doesNotMatch(card, /countdown|timeLeft|deadline/i);
  });
});

describe("K3 Exit Promise learn lines are content-derived", () => {
  it("resolves a visited station into its real event line", () => {
    const badr = getSeerahEvent("badr");
    assert.ok(badr);
    const lines = learnLinesFor(
      "seerah",
      [{ t: Date.now(), world: "seerah", kind: "station.opened", ref: "badr" }],
      2,
    );
    assert.equal(lines.length, 1);
    assert.ok(lines[0].includes(badr.titleAr));
  });

  it("resolves a completed station quiz into the summary line", () => {
    const badr = getSeerahEvent("badr");
    assert.ok(badr);
    const lines = learnLinesFor(
      "seerah",
      [{ t: Date.now(), world: "seerah", kind: "story.finished", ref: "station:badr" }],
      2,
    );
    assert.equal(lines.length, 1);
    assert.ok(lines[0].includes(badr.titleAr));
    assert.ok(lines[0].includes(badr.summaryAr));
  });

  it("invents nothing for unknown refs", () => {
    const lines = learnLinesFor(
      "seerah",
      [{ t: Date.now(), world: "seerah", kind: "station.opened", ref: "unknown-station" }],
      2,
    );
    assert.equal(lines.length, 0);
  });
});

describe("K3 reverent palette and calm discipline", () => {
  it("uses only the four-color palette (plus the sand scroll) via tokens", () => {
    const files = [
      "client/src/visual-golden/kids-worlds/seerah/IlluminatedGate.tsx",
      "client/src/visual-golden/kids-worlds/seerah/ManuscriptMap.tsx",
      "client/src/visual-golden/kids-worlds/seerah/StationCard.tsx",
      "client/src/visual-golden/kids-worlds/seerah/seerah.module.css",
      "client/src/visual-golden/pages/SeerahKidsPage.tsx",
    ];
    for (const file of files) {
      const source = read(file);
      for (const match of source.matchAll(/#[0-9a-fA-F]{3,8}/g)) {
        assert.ok(
          ALLOWED_HEX.has(match[0].toUpperCase()),
          `${file}: off-palette color ${match[0]}`,
        );
      }
    }
  });

  it("keeps the world minimumCalm so the shell keeps the camel still", () => {
    const config = read("client/src/visual-golden/kids-worlds/core/worlds.config.ts");
    assert.match(config, /id: "seerah"[\s\S]*?minimumCalm: true/);
  });

  it("keeps the page honest about numbers (no literal counters)", () => {
    const page = read("client/src/visual-golden/pages/SeerahKidsPage.tsx");
    assert.doesNotMatch(page, />\s*\d{2,}\s*</, "literal counter in page JSX");
  });
});
