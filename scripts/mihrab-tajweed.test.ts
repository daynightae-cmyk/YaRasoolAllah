/**
 * B05 «معمل التجويد» — page contract tests.
 *
 * The lab must: read the verbatim corpus verse (never hard-coded), paint the
 * computed rule layer over the untouched text, keep the legend + hide toggle,
 * wire the governed recitation stream (never autoplay), provide A–B repeat and
 * speed, keep the recording local-only, and run a quiz derived from the
 * verse's own marks.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { APP_ROUTE_PAGES, isKnownAppRoute } from "../shared/app-routes";
import { CANONICAL_VISUAL_PATHS } from "../client/src/visual-golden/lib/public-shell";
import { routeContentDeclaration, contentShape } from "../client/src/visual-golden/services/content-language";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const page = read("client/src/visual-golden/pages/MihrabTajweedPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-tajweed.module.css");
const app = read("client/src/App.tsx");

describe("B05 tajweed route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/hifz/tajweed"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/hifz/tajweed"));
    assert.match(app, /<Route path="\/mihrab\/hifz\/tajweed">/);
    assert.match(app, /const VisualMihrabTajweedPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabTajweedPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/hifz/tajweed"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/hifz/tajweed");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabTajweedPage.tsx"));
  });

  it("reads the verse from the corpus and computes the rule layer", () => {
    assert.match(page, /getQuranVerse\(surah, ayah\)/);
    assert.match(page, /analyzeTajweed\(text\)/);
    assert.match(page, /splitTajweedRuns\(text, segments\)/);
    // The text is never hard-coded in the page.
    for (const verse of ["بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ", "اللَّهُ لا إِلٰهَ إِلّا هُوَ"]) {
      assert.ok(!page.includes(verse), "verse text must not be hard-coded");
    }
  });

  it("keeps the legend, the hide-colors toggle and the rule definition", () => {
    assert.match(page, /TAJWEED_RULES\.map/);
    assert.match(page, /role="switch"/);
    assert.match(page, /إخفاء الألوان/);
    assert.match(page, /shortAr/);
  });

  it("wires the governed recitation stream without autoplay, with A–B repeat and speed", () => {
    assert.match(page, /getQuranRecitations\(surah/);
    assert.match(page, /preload="none"/);
    assert.doesNotMatch(page, /<audio[^>]*autoPlay/i, "the recitation never autoplays");
    assert.doesNotMatch(page, /\.autoplay\s*=\s*true/i, "the recitation never autoplays");
    assert.match(page, /markA/);
    assert.match(page, /markB/);
    assert.match(page, /loopOn && aMark !== null && bMark !== null/);
    assert.match(page, /playbackRate = speed/);
    assert.match(page, /preservesPitch = true/);
  });

  it("keeps the local recording on the device only (no upload)", () => {
    assert.match(page, /navigator\.mediaDevices\.getUserMedia/);
    assert.match(page, /MediaRecorder/);
    assert.match(page, /URL\.revokeObjectURL/);
    assert.doesNotMatch(page, /fetch\([^)]*record/i, "the recording must never be uploaded");
    assert.match(page, /لا يُرفع إلى أي خادم/);
  });

  it("builds the quiz from the verse's own marks and saves the practice count locally", () => {
    assert.match(page, /const makeQuiz = useCallback/);
    assert.match(page, /segments\[Math\.floor\(Math\.random\(\) \* segments\.length\)\]/);
    assert.match(page, /PRACTICE_KEY = "yra-mihrab-tajweed-v1"/);
    assert.match(page, /localStorage\.setItem\(PRACTICE_KEY/);
  });

  it("names the rule-science reference and never claims to replace the teacher", () => {
    assert.match(page, /التحديد في الإتقان والتجويد/);
    assert.match(page, /ولا يغني عن المعلم/);
  });

  it("stays within the typography and touch floors", () => {
    const below14 = [...css.matchAll(/font(?:-size)?:\s*([^;]+);/g)]
      .map((match) => match[1])
      .filter((value) => /\b0\.(?:[0-7]\d*)rem\b/.test(value) && !/clamp\(/.test(value));
    assert.deepEqual(below14, [], "no font-size below 0.875rem (14px) is allowed");
    assert.match(css, /min-block-size: var\(--mh-tap, 48px\)/);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(css, /@media \(max-width: 1150px\)/);
    assert.match(css, /@media \(max-width: 780px\)/);
  });
});