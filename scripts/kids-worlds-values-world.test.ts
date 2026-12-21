/**
 * Kids Worlds K8 — Values («بستان الأخلاق») contracts.
 *
 * - R2: the gate phrase is verse 99:7 verbatim; the scenarios are ordinary
 *   everyday situations and never quote or paraphrase sacred text.
 * - Content: seven trees, three scenarios each, exactly one kind option.
 * - Honesty: fruits and the visiting bird appear only from the real ledger,
 *   and the deed is awarded only after a grown-up confirmation.
 * - Palette: only the values theme colors or shared kids tokens (7.2).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { UTHMANI_VERSES } from "../client/src/data/quranCorpus.ts";
import {
  VALUES_TREES,
  deedRef,
  getGatePhrase,
  getTree,
} from "../client/src/visual-golden/kids-worlds/values/values-kids.data.ts";
import { learnLinesFor } from "../client/src/visual-golden/kids-worlds/core/learn-lines.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

/** Values theme colors (worlds.config) + the shared kids token palette. */
const ALLOWED_HEX = new Set([
  "#E6F4EC",
  "#C9E7D5",
  "#123B30",
  "#0F5B4A",
  "#F6EEDC",
  "#1B2430",
  "#C9A24B",
  "#E8D3A0",
  "#0E1A33",
  "#E9D8B4",
  "#8EC5E8",
  "#5FA85A",
  "#E58A7B",
]);

describe("K8 orchard content is real and safe", () => {
  it("has seven named trees with unique ids", () => {
    assert.equal(VALUES_TREES.length, 7);
    assert.equal(new Set(VALUES_TREES.map((tree) => tree.id)).size, 7);
    assert.equal(new Set(VALUES_TREES.map((tree) => tree.nameAr)).size, 7);
    assert.equal(getTree("nope"), null);
    assert.equal(deedRef("truth"), "tree:truth");
  });

  it("gives every tree three scenarios with exactly one kind option", () => {
    for (const tree of VALUES_TREES) {
      assert.equal(tree.scenarios.length, 3, tree.id);
      assert.ok(tree.meaningAr.length > 0);
      for (const scenario of tree.scenarios) {
        assert.equal(scenario.options.length, 3);
        assert.equal(scenario.options.filter((option) => option.kind).length, 1);
        assert.equal(new Set(scenario.options.map((option) => option.textAr)).size, 3);
      }
      assert.equal(new Set(tree.scenarios.map((scenario) => scenario.id)).size, 3);
    }
  });

  it("never quotes or paraphrases sacred text in the scenarios", () => {
    for (const tree of VALUES_TREES) {
      for (const scenario of tree.scenarios) {
        const text = [scenario.promptAr, ...scenario.options.map((option) => option.textAr)].join(" ");
        assert.doesNotMatch(text, /﴿|﴾|قال رسول الله|قال النبي|عن النبي|الحديث|الآية/);
      }
    }
    const source = read("client/src/visual-golden/kids-worlds/values/values-kids.data.ts");
    assert.doesNotMatch(source, /﴿|قال رسول الله/);
  });

  it("reads the gate phrase verbatim from verse 99:7", () => {
    assert.equal(getGatePhrase(), UTHMANI_VERSES["99:7"]);
  });
});

describe("K8 orchard honesty: fruit is a ledger fact", () => {
  it("derives completed trees from deed.confirmed uniq refs", () => {
    const page = read("client/src/visual-golden/pages/ValuesKidsPage.tsx");
    assert.match(page, /progress\.uniq\["deed\.confirmed"\]/);
    assert.match(page, /confirmed\.includes\(`tree:\$\{tree\.id\}`\)/);
  });

  it("awards the deed only after the grown-up gate passes", () => {
    const card = read("client/src/visual-golden/kids-worlds/values/TreeCard.tsx");
    assert.match(card, /<ParentGate onPass=\{confirm\}/);
    assert.match(card, /award\("values",\s*"deed\.confirmed",\s*deedRef\(treeId\)\)/);
    // The award must live inside the confirm handler, after the gate.
    const confirmIndex = card.indexOf("const confirm = () => {");
    const awardIndex = card.indexOf('award("values"');
    assert.ok(confirmIndex >= 0 && awardIndex > confirmIndex, "award belongs to the confirm step");
  });

  it("logs every solved scenario from the same scenario ids", () => {
    const card = read("client/src/visual-golden/kids-worlds/values/TreeCard.tsx");
    assert.match(card, /logEvent\(progressStore, "values", "scenario\.done", `scenario:\$\{scenario\.id\}`\)/);
  });

  it("paints fruits and the bird only from the ledger flag", () => {
    const map = read("client/src/visual-golden/kids-worlds/values/OrchardMap.tsx");
    assert.match(map, /<OrchardTree fruits=\{done \? 3 : 0\} leaves=\{0\} bird=\{done\} \/>/);
  });

  it("resolves Exit Promise lines from real events only", () => {
    const lines = learnLinesFor(
      "values",
      [
        { t: Date.now(), world: "values", kind: "deed.confirmed", ref: "tree:mercy" },
        { t: Date.now(), world: "values", kind: "scenario.done", ref: "scenario:truth-1" },
        { t: Date.now(), world: "values", kind: "deed.confirmed", ref: "tree:nobody" },
      ],
      4,
    );
    assert.equal(lines.length, 2);
    assert.ok(lines.some((line) => line.includes("الرحمة")));
    assert.ok(lines.some((line) => line.includes("الصدق")));
  });
});

describe("K8 palette and composition discipline", () => {
  it("uses only the orchard palette and shared tokens via variables", () => {
    const files = [
      "client/src/visual-golden/kids-worlds/values/Orchard.tsx",
      "client/src/visual-golden/kids-worlds/values/OrchardGate.tsx",
      "client/src/visual-golden/kids-worlds/values/OrchardMap.tsx",
      "client/src/visual-golden/kids-worlds/values/TreeCard.tsx",
      "client/src/visual-golden/kids-worlds/values/values.module.css",
      "client/src/visual-golden/pages/ValuesKidsPage.tsx",
    ];
    for (const file of files) {
      const source = read(file);
      for (const match of source.matchAll(/#[0-9a-fA-F]{3,8}/g)) {
        assert.ok(ALLOWED_HEX.has(match[0].toUpperCase()), `${file}: off-palette color ${match[0]}`);
      }
    }
  });

  it("composes inside the shared WorldShell with no literal counters", () => {
    const page = read("client/src/visual-golden/pages/ValuesKidsPage.tsx");
    assert.match(page, /<WorldShell id="values"/);
    assert.doesNotMatch(page, />\s*\d{2,}\s*</);
    assert.doesNotMatch(page, /components\/shared\/SectionHead/);
  });

  it("keeps the old values garden on disk untouched (D-AUTO-15)", () => {
    assert.match(
      read("client/src/visual-golden/components/unique/KidsGames.tsx"),
      /KidsValuesGarden/,
    );
  });
});
