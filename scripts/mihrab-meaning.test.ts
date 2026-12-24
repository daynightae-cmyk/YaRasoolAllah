/**
 * B06 «خريطة المعنى والتدبّر» — page contract tests.
 *
 * The meaning map must read the verbatim verse, make every word a real
 * selection, never invent a lexical gloss (no lexicon is ingested — the page
 * says so), show the governed التفسير الميسر from QuranEnc with attribution,
 * run a real normalised search over the local corpus for topics, and keep the
 * learning levels as real presentation levels.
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

const page = read("client/src/visual-golden/pages/MihrabMeaningPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-meaning.module.css");
const app = read("client/src/App.tsx");

describe("B06 meaning map route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/hifz/meaning"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/hifz/meaning"));
    assert.match(app, /<Route path="\/mihrab\/hifz\/meaning">/);
    assert.match(app, /const VisualMihrabMeaningPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabMeaningPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/hifz/meaning"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/hifz/meaning");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabMeaningPage.tsx"));
  });

  it("reads the verbatim verse and makes every word a real selection", () => {
    assert.match(page, /getQuranVerse\(surah, ayah\)/);
    assert.match(page, /const words = useMemo\(\(\) => text\.split\(\/\\s\+\/\)\.filter\(Boolean\), \[text\]\)/);
    assert.match(page, /data-meaning-word=\{word\}/);
    assert.match(page, /setSelectedWord\(chosen \? null : word\)/);
    // The text is never hard-coded in the page.
    assert.ok(!page.includes("إِنَّ اللَّهَ مَعَ الصَّابِرِينَ"));
  });

  it("uses the governed lexicon for word glosses and never invents one", () => {
    assert.match(page, /loadQuranLexicon\(\)/);
    assert.match(page, /lookupLexicon\(lexicon, selectedWord\)/);
    assert.match(page, /المفردات في غريب القرآن/);
    assert.match(page, /لم يُعثر على مدخل مطابق في المعجم؛ لا يُختلق جذر/);
  });

  it("shows the governed التفسير الميسر with attribution and rights link", () => {
    assert.match(page, /getQuranTafsir\(surah/);
    assert.match(page, /ayahTafsir\.text/);
    assert.match(page, /tafsir\?\.attribution/);
    assert.match(page, /tafsir\?\.rightsUrl/);
    assert.match(page, /التفسير الميسر/);
  });

  it("runs a real normalised search over the local corpus", () => {
    assert.match(page, /UTHMANI_VERSES/);
    assert.match(page, /normalizeArabic/);
    assert.match(page, /const TOPICS = \[/);
    for (const topic of ["الرحمة", "الصبر", "الشكر", "النور"]) {
      assert.ok(page.includes(`label: "${topic}"`), `missing topic ${topic}`);
    }
    assert.match(page, /النتائج تعرض آيات قرآنية موثقة فقط/);
  });

  it("keeps the three learning levels as real presentation levels", () => {
    for (const level of ["4 – 6", "7 – 9", "10 – 12"]) {
      assert.ok(page.includes(`range: "${level}"`), `missing level ${level}`);
    }
    assert.match(page, /data-meaning-level=\{item\.id\}/);
    assert.match(page, /سؤال تدبّر/);
  });

  it("keeps today's verse from the verified corpus with a real start action", () => {
    assert.match(page, /getDailyVerse\(\)/);
    assert.match(page, /data-meaning-daily-start/);
    assert.match(page, /ابدأ الرحلة/);
  });

  it("stays within the typography and touch floors", () => {
    const below14 = [...css.matchAll(/font(?:-size)?:\s*([^;]+);/g)]
      .map((match) => match[1])
      .filter((value) => /\b0\.(?:[0-7]\d*)rem\b/.test(value) && !/clamp\(/.test(value));
    assert.deepEqual(below14, [], "no font-size below 0.875rem (14px) is allowed");
    assert.match(css, /min-block-size: var\(--mh-tap, 48px\)/);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(css, /@media \(max-width: 1100px\)/);
    assert.match(css, /@media \(max-width: 780px\)/);
  });
});