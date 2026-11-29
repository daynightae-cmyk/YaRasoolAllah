import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  canReadTextInside,
  type CatalogPayload,
} from "../client/src/visual-golden/services/catalog-library";
import { buildLibraryHallShelves } from "../client/src/visual-golden/services/library-3d";
import {
  layoutStackBands,
  pickStack,
  stackBandHeight,
  stackSlot,
  STACK_GEOMETRY,
} from "../client/src/visual-golden/services/library-stacks";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(
  readFileSync(join(repoRoot, "client/public/data/library-catalog.v1.json"), "utf8"),
) as CatalogPayload;

const shelves = buildLibraryHallShelves(catalog.works);
const bands = layoutStackBands(shelves);

describe("the stack walls carry the whole catalog without overlap", () => {
  it("shelves every catalog work exactly once", () => {
    const seen = new Set<string>();
    for (const band of bands) {
      for (const work of band.works) {
        assert.ok(!seen.has(work.id), `${work.id} shelved twice`);
        seen.add(work.id);
      }
    }
    const titled = catalog.works.filter((work) => work.titleAr || work.titleEn);
    assert.equal(seen.size, titled.length);
  });

  it("keeps every band on its wall inside the room", () => {
    for (const band of bands) {
      assert.ok(
        band.side === 1 || band.side === -1,
        `${band.hallIndex} has no wall`,
      );
      assert.ok(band.zStart < band.zEnd, `${band.hallIndex} has no width`);
      assert.ok(
        Math.abs(band.zStart) <= STACK_GEOMETRY.span / 2 + 0.01,
        `${band.hallIndex} starts outside the room`,
      );
      assert.ok(
        Math.abs(band.zEnd) <= STACK_GEOMETRY.span / 2 + 0.01,
        `${band.hallIndex} ends outside the room`,
      );
      const height = stackBandHeight(band);
      assert.ok(
        STACK_GEOMETRY.baseY + height <= STACK_GEOMETRY.topY + 0.001,
        `${band.hallIndex} grows through the ceiling`,
      );
      assert.ok(
        band.booksPerRow * band.bookWidth <= band.zEnd - band.zStart + 0.001,
        `${band.hallIndex} shelves books wider than its wall`,
      );
    }
  });

  it("does not overlap two halls on the same wall", () => {
    for (const side of [1, -1] as const) {
      const wall = bands
        .filter((band) => band.side === side)
        .sort((a, b) => a.zStart - b.zStart);
      for (let index = 1; index < wall.length; index += 1) {
        assert.ok(
          wall[index].zStart >= wall[index - 1].zEnd - 0.001,
          `${wall[index].hallIndex} overlaps ${wall[index - 1].hallIndex}`,
        );
      }
    }
  });

  it("fits every book into its shelf cell", () => {
    for (const band of bands) {
      const count = band.works.length;
      const capacity = band.booksPerRow * band.rows;
      assert.ok(
        capacity >= count,
        `${band.hallIndex} needs ${count} cells but has ${capacity}`,
      );
      for (const index of [0, Math.floor(count / 2), count - 1]) {
        if (index < 0) continue;
        const slot = stackSlot(band, index);
        assert.ok(slot.row >= 0 && slot.row < band.rows);
        assert.ok(slot.column >= 0 && slot.column < band.booksPerRow);
        assert.ok(
          slot.y + band.bookHeight / 2 <=
            STACK_GEOMETRY.baseY + stackBandHeight(band) + 0.02,
          `${band.hallIndex} book ${index} rises above its shelf run`,
        );
      }
    }
  });

  it("is deterministic and preserves the readable count", () => {
    const again = layoutStackBands(shelves);
    assert.deepEqual(
      bands.map((band) => ({
        hall: band.hallIndex,
        side: band.side,
        start: band.zStart,
        end: band.zEnd,
        rows: band.rows,
      })),
      again.map((band) => ({
        hall: band.hallIndex,
        side: band.side,
        start: band.zStart,
        end: band.zEnd,
        rows: band.rows,
      })),
    );
    const readable = catalog.works.filter(canReadTextInside).length;
    const accounted = bands.reduce((sum, band) => sum + band.readableCount, 0);
    assert.equal(accounted, readable);
    for (const band of bands) {
      assert.ok(band.readableCount <= band.works.length);
      for (let index = 0; index < band.readableCount; index += 1) {
        assert.ok(canReadTextInside(band.works[index]));
      }
    }
  });

  it("picks the exact book under the pointer with analytic wall maths", () => {
    const band = bands.find((candidate) => candidate.works.length > 10);
    assert.ok(band, "no populated band to test");
    const target = Math.min(7, band.works.length - 1);
    const slot = stackSlot(band, target);
    const hit = pickStack(
      bands,
      { x: 0, y: slot.y, z: slot.z },
      { x: band.side, y: 0, z: 0 },
    );
    assert.ok(hit, "ray did not hit the stack");
    assert.equal(hit.band.hallIndex, band.hallIndex);
    assert.equal(hit.index, target);
    assert.equal(hit.band.works[hit.index].id, band.works[target].id);

    const behind = pickStack(
      bands,
      { x: band.side * 8, y: slot.y, z: slot.z },
      { x: band.side, y: 0, z: 0 },
    );
    assert.equal(behind, null);
    const ceiling = pickStack(
      bands,
      { x: 0, y: STACK_GEOMETRY.topY + 1, z: 0 },
      { x: 1, y: 0, z: 0 },
    );
    assert.equal(ceiling, null);
  });
});
