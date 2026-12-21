/**
 * Kids Worlds K7 — Creative («ورشة الزخرفة») contracts.
 *
 * - The star board is real symmetric geometry: every tap mirrors four times,
 *   marks dedupe, and a star completes after STAR_TAPS taps.
 * - Gallery storage is JSON geometry only (never HTML), decoded defensively.
 * - The golden frame appears only when the third work really exists.
 * - Progress comes from the real ledger; rewards go through the published
 *   `creation.saved` entry.
 * - Palette: only the creative theme colors or shared kids tokens (7.2).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  GOLDEN_FRAME_SLOT,
  GRID,
  MARKS_PER_TAP,
  STAR_TAPS,
  decodePattern,
  encodePattern,
  hasGoldenFrame,
  marksFor,
  mirrorCells,
  starComplete,
} from "../client/src/visual-golden/kids-worlds/creative/creative-kids.data.ts";
import { learnLinesFor } from "../client/src/visual-golden/kids-worlds/core/learn-lines.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

/** Creative theme colors (worlds.config) + the shared kids token palette. */
const ALLOWED_HEX = new Set([
  "#EDE6FA",
  "#D8CCF2",
  "#2A1F4A",
  "#6B49C0",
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

describe("K7 symmetric star table is real geometry (signature)", () => {
  it("mirrors every tap four times inside the board", () => {
    for (let index = 0; index < GRID * GRID; index += 1) {
      const cells = mirrorCells(index);
      assert.equal(cells.length, MARKS_PER_TAP);
      assert.equal(new Set(cells).size, MARKS_PER_TAP);
      for (const cell of cells) {
        assert.ok(cell >= 0 && cell < GRID * GRID);
      }
      assert.deepEqual(mirrorCells(index), cells, "deterministic");
    }
    assert.deepEqual(mirrorCells(0), [0, 7, 56, 63]);
  });

  it("dedupes marks when taps share a symmetric group", () => {
    const marks = marksFor([0, 7]);
    assert.equal(marks.length, 4, "tapping the mirror of a mark adds nothing new");
    assert.deepEqual(marks, [0, 7, 56, 63]);
  });

  it("completes a star only after the required taps", () => {
    assert.equal(starComplete(Array.from({ length: STAR_TAPS - 1 }, (_, i) => i)), false);
    assert.equal(starComplete(Array.from({ length: STAR_TAPS }, (_, i) => i)), true);
  });
});

describe("K7 gallery stores geometry, not HTML", () => {
  it("round-trips a pattern through encode/decode", () => {
    const taps = [0, 9, 18, 27];
    assert.deepEqual(decodePattern(encodePattern(taps)), taps);
  });

  it("rejects malformed stored data instead of rendering it", () => {
    assert.equal(decodePattern("not json"), null);
    assert.equal(decodePattern("{}"), null);
    assert.equal(decodePattern(JSON.stringify({ v: 2, taps: [0] })), null);
    assert.equal(decodePattern(JSON.stringify({ v: 1, taps: [64] })), null);
    assert.equal(decodePattern(JSON.stringify({ v: 1, taps: ["0"] })), null);
  });

  it("frames the third work only when it really exists", () => {
    assert.equal(GOLDEN_FRAME_SLOT, 2);
    assert.equal(hasGoldenFrame(2, 3), true);
    assert.equal(hasGoldenFrame(2, 2), false);
    assert.equal(hasGoldenFrame(1, 3), false);
  });

  it("never injects stored data as HTML", () => {
    for (const file of ["StarTable.tsx", "GalleryWall.tsx"]) {
      const source = read(`client/src/visual-golden/kids-worlds/creative/${file}`);
      assert.doesNotMatch(source, /dangerouslySetInnerHTML/);
    }
  });
});

describe("K7 progress honesty and rewards", () => {
  it("derives gallery counts from the real progress store", () => {
    const table = read("client/src/visual-golden/kids-worlds/creative/StarTable.tsx");
    assert.match(table, /useKidsProgress\(\)/);
    assert.match(table, /progress\.gallery\.length/);
    assert.match(table, /award\("creative",\s*"creation\.saved",\s*"pattern:star"\)/);
    assert.match(table, /saveGalleryItem\(id,\s*"pattern",\s*encodePattern\(taps\)\)/);
  });

    it("awards coloring sessions through the same published reward", () => {
    const page = read("client/src/visual-golden/pages/CreativeKidsPage.tsx");
    assert.match(page, /award\("creative",\s*"creation\.saved",\s*"coloring:session"\)/);
    assert.match(page, /<ColoringStudio/);
  });

  it("resolves Exit Promise lines from real events only", () => {
    const lines = learnLinesFor(
      "creative",
      [
        { t: Date.now(), world: "creative", kind: "creation.saved", ref: "pattern:star" },
        { t: Date.now(), world: "creative", kind: "creation.saved", ref: "coloring:session" },
        { t: Date.now(), world: "creative", kind: "creation.saved", ref: "unknown:ref" },
      ],
      4,
    );
    assert.equal(lines.length, 2);
    assert.ok(lines.some((line) => line.includes("نجمة")));
    assert.ok(lines.some((line) => line.includes("لوّنتَ")));
  });
});

describe("K7 palette and composition discipline", () => {
  it("uses only the workshop palette and shared tokens via variables", () => {
    const files = [
      "client/src/visual-golden/kids-worlds/creative/StarTable.tsx",
      "client/src/visual-golden/kids-worlds/creative/GalleryWall.tsx",
      "client/src/visual-golden/kids-worlds/creative/WorkshopGate.tsx",
      "client/src/visual-golden/kids-worlds/creative/creative.module.css",
      "client/src/visual-golden/pages/CreativeKidsPage.tsx",
    ];
    for (const file of files) {
      const source = read(file);
      for (const match of source.matchAll(/#[0-9a-fA-F]{3,8}/g)) {
        assert.ok(ALLOWED_HEX.has(match[0].toUpperCase()), `${file}: off-palette color ${match[0]}`);
      }
    }
  });

  it("composes inside the shared WorldShell with no literal counters", () => {
    const page = read("client/src/visual-golden/pages/CreativeKidsPage.tsx");
    assert.match(page, /<WorldShell id="creative"/);
    assert.doesNotMatch(page, />\s*\d{2,}\s*</);
    assert.doesNotMatch(page, /components\/shared\/SectionHead/);
  });

  it("keeps the existing coloring studio untouched (D08 reuse)", () => {
    assert.match(
      read("client/src/visual-golden/components/unique/ColoringStudio.tsx"),
      /export function ColoringStudio/,
    );
  });
});
