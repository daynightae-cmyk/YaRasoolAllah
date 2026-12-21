/**
 * Kids Worlds K9 — Sounds («سماء الأذكار») contracts.
 *
 * - R2: every dhikr is verbatim from the governed azkar corpus, the gate
 *   phrase is verse 33:41 verbatim, and the day's set is a pure rotation.
 * - Calm (minimumCalm): no timers, no microphone, motion gated by
 *   useReducedMotion (which honours calm night).
 * - Honesty: stars light and the shooting star appears only from the ledger.
 * - Palette: only the sounds theme colors or shared kids tokens (7.2).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { UTHMANI_VERSES } from "../client/src/data/quranCorpus.ts";
import { AZKAR_DATA } from "../client/src/data/azkarData.ts";
import {
  DOME_COMPLETE_REF,
  DOME_SIZE,
  GOVERNED_AZKAR,
  azkarForDay,
  azkarRef,
  getGatePhrase,
  starPoint,
} from "../client/src/visual-golden/kids-worlds/sounds/sounds-kids.data.ts";
import { learnLinesFor } from "../client/src/visual-golden/kids-worlds/core/learn-lines.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

/** Sounds theme colors (worlds.config) + the shared kids token palette. */
const ALLOWED_HEX = new Set([
  "#0B1330",
  "#1B2A5C",
  "#EAF0FF",
  "#9FB7FF",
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

describe("K9 dome azkar bind to the governed corpus (R2)", () => {
  it("reads every dhikr text verbatim from azkarData", () => {
    const governed = new Map(
      AZKAR_DATA.filter((item) => (item.arabic || "").trim()).map((item) => [item.id, item]),
    );
    assert.equal(GOVERNED_AZKAR.length, governed.size);
    for (const item of GOVERNED_AZKAR) {
      const source = governed.get(item.id);
      assert.ok(source, `unknown azkar id ${item.id}`);
      assert.equal(item.arabic, source.arabic.trim());
      assert.equal(item.translation, source.translation);
      assert.equal(item.reference, source.reference ?? null);
      assert.equal(item.count, source.count);
    }
  });

  it("holds three stars per day and rotates deterministically", () => {
    assert.equal(DOME_SIZE, 3);
    const day0 = azkarForDay(0);
    assert.equal(day0.length, 3);
    assert.equal(new Set(day0.map((item) => item.id)).size, 3);
    assert.deepEqual(azkarForDay(0), day0, "same day, same set");
    assert.deepEqual(azkarForDay(GOVERNED_AZKAR.length), day0, "rotation wraps");
    assert.deepEqual(azkarForDay(-1), azkarForDay(GOVERNED_AZKAR.length - 1), "negative days wrap");
    for (const item of azkarForDay(1)) {
      assert.ok(GOVERNED_AZKAR.some((entry) => entry.id === item.id));
    }
  });

  it("shows the gate phrase verbatim from 33:41", () => {
    assert.equal(getGatePhrase(), UTHMANI_VERSES["33:41"]);
  });

  it("places stars on the dome arc, left to right, inside the frame", () => {
    const first = starPoint(0, 3);
    const last = starPoint(2, 3);
    assert.ok(first.x < last.x, "stars run across the dome");
    for (let i = 0; i < 3; i += 1) {
      const point = starPoint(i, 3);
      assert.ok(point.x >= 8 && point.x <= 92, `x in frame: ${point.x}`);
      assert.ok(point.y >= 20 && point.y <= 65, `y in frame: ${point.y}`);
    }
  });
});

describe("K9 calm rules (minimumCalm)", () => {
  it("never opens a microphone or a timer", () => {
    for (const file of ["NightDome.tsx", "AzkarCard.tsx", "DomeGate.tsx"]) {
      const source = read(`client/src/visual-golden/kids-worlds/sounds/${file}`);
      assert.doesNotMatch(source, /getUserMedia|MediaRecorder|SpeechRecognition/);
      assert.doesNotMatch(source, /setInterval/);
    }
  });

  it("gates every animation behind useReducedMotion", () => {
    const dome = read("client/src/visual-golden/kids-worlds/sounds/NightDome.tsx");
    assert.match(dome, /useReducedMotion\(\)/);
    assert.match(dome, /data-twinkle=\{!reduced && !isLit \? "true" : "false"\}/);
    const css = read("client/src/visual-golden/kids-worlds/sounds/sounds.module.css");
    assert.match(css, /prefers-reduced-motion: reduce/);
  });
});

describe("K9 honesty: lit stars and the shooting star are ledger facts", () => {
  it("derives lit stars from dua.recited uniq refs", () => {
    const page = read("client/src/visual-golden/pages/SoundsKidsPage.tsx");
    assert.match(page, /progress\.uniq\["dua\.recited"\]/);
    assert.match(page, /recited\.includes\(azkarRef\(item\.id\)\)/);
    assert.match(page, /award\("sounds",\s*"dua\.recited",\s*azkarRef\(id\)\)/);
  });

  it("logs the shooting star once when every star of the day is lit", () => {
    const page = read("client/src/visual-golden/pages/SoundsKidsPage.tsx");
    assert.match(page, /logEvent\(progressStore, "sounds", "map\.completed", DOME_COMPLETE_REF\)/);
    assert.match(page, /azkar\.every\(\(item\) => refs\.has\(azkarRef\(item\.id\)\)\)/);
    assert.equal(DOME_COMPLETE_REF, "shooting-star");
  });

  it("resolves Exit Promise lines from real events only", () => {
    const first = GOVERNED_AZKAR[0]!;
    const lines = learnLinesFor(
      "sounds",
      [
        { t: Date.now(), world: "sounds", kind: "dua.recited", ref: azkarRef(first.id) },
        { t: Date.now(), world: "sounds", kind: "map.completed", ref: DOME_COMPLETE_REF },
        { t: Date.now(), world: "sounds", kind: "dua.recited", ref: "azkar:nobody" },
      ],
      4,
    );
    assert.equal(lines.length, 2);
    assert.ok(lines.some((line) => line.includes(first.translation)));
  });
});

describe("K9 palette and composition discipline", () => {
  it("uses only the night palette and shared tokens via variables", () => {
    const files = [
      "client/src/visual-golden/kids-worlds/sounds/NightDome.tsx",
      "client/src/visual-golden/kids-worlds/sounds/AzkarCard.tsx",
      "client/src/visual-golden/kids-worlds/sounds/DomeGate.tsx",
      "client/src/visual-golden/kids-worlds/sounds/sounds.module.css",
      "client/src/visual-golden/pages/SoundsKidsPage.tsx",
    ];
    for (const file of files) {
      const source = read(file);
      for (const match of source.matchAll(/#[0-9a-fA-F]{3,8}/g)) {
        assert.ok(ALLOWED_HEX.has(match[0].toUpperCase()), `${file}: off-palette color ${match[0]}`);
      }
    }
  });

  it("composes inside the shared WorldShell with no literal counters", () => {
    const page = read("client/src/visual-golden/pages/SoundsKidsPage.tsx");
    assert.match(page, /<WorldShell id="sounds"/);
    assert.doesNotMatch(page, />\s*\d{2,}\s*</);
  });

  it("keeps the old azkar garden on disk untouched (D-AUTO-16)", () => {
    assert.match(
      read("client/src/visual-golden/components/sounds-kids/AzkarGardenGame.tsx"),
      /AzkarGardenGame/,
    );
  });
});
