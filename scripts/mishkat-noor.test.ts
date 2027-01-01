/**
 * MishkatNoor contract (P0-10 §4 / spec 05 §4) — the alcove walk must be a
 * real experience with honest content:
 *
 * - twelve niches, one per governed chapter, each a real route link,
 * - the active niche shows summary + values + one evidence badge labelled
 *   exactly as the record states it (never an unearned «مُحقَّق»),
 * - reflection mode with a 20-second window,
 * - progress read from the page's own ledger key,
 * - reduced-motion support and keyboard reachability.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const component = read("client/src/visual-golden/components/who-is-muhammad/MishkatNoor.tsx");
const css = read("client/src/visual-golden/components/who-is-muhammad/MishkatNoor.module.css");
const page = read("client/src/visual-golden/pages/WhoIsMuhammadPage.tsx");

describe("mishkat al-noor", () => {
  it("is mounted on the who-is-muhammad page", () => {
    assert.match(page, /MishkatNoor/);
    assert.match(component, /data-visual="mishkat-noor"/);
  });

  it("walks the twelve governed chapters with real links", () => {
    assert.match(component, /WHO_IS_MUHAMMAD_CHAPTERS|chapters\.map/);
    // Each window is a real route: the door landing's "enter chapter" link and
    // the active niche's "read in full" link both resolve to the chapter route.
    assert.match(component, /\/who-is-muhammad\/\$\{doorChapterId\}/);
    assert.match(component, /\/who-is-muhammad\/\$\{activeChapter\.id\}/);
    assert.match(component, /aria-current/);
  });

  it("keeps every claim inside the governed data", () => {
    // Only the data module supplies narrative text and evidence.
    assert.match(component, /summaryAr|fullNarrativeAr/);
    assert.match(component, /coreEvidence/);
    assert.match(component, /valuesHighlighted/);
    // Evidence labels stay honest: approximate stays approximate.
    assert.match(component, /تقريبي تاريخيًا/);
    assert.match(component, /متعدد المصادر/);
    assert.doesNotMatch(component, /مُحقَّق/);
  });

  it("never depicts a person; light is the metaphor", () => {
    assert.doesNotMatch(component, /<img/);
    assert.match(css, /radial-gradient/);
  });

  it("offers the 20-second reflection mode", () => {
    assert.match(component, /REFLECTION_SECONDS = 20/);
    assert.match(component, /mishkat-reflection/);
    assert.match(component, /تأمل \{REFLECTION_SECONDS\} ثانية/);
  });

  it("respects reduced motion and the accessibility floor", () => {
    assert.match(css, /prefers-reduced-motion/);
    assert.match(css, /min-height: 44px/);
  });
});
