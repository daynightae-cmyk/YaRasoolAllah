/**
 * B18 «بداية الطريق» — page + data contract tests.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { APP_ROUTE_PAGES, isKnownAppRoute } from "../shared/app-routes";
import { CANONICAL_VISUAL_PATHS } from "../client/src/visual-golden/lib/public-shell";
import { routeContentDeclaration, contentShape } from "../client/src/visual-golden/services/content-language";
import { BEGINNER_STATIONS, BEGINNER_GLOSSARY, BEGINNER_FAQS, ARABIC_LETTERS, SHORT_SURAHS } from "../shared/beginner-path.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const page = read("client/src/visual-golden/pages/MihrabBeginPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-begin.module.css");
const app = read("client/src/App.tsx");

describe("B18 beginner path data", () => {
  it("has the seven reference stations in order", () => {
    assert.equal(BEGINNER_STATIONS.length, 7);
    assert.deepEqual(
      BEGINNER_STATIONS.map((station) => station.title),
      ["معنى الشهادتين", "الطهارة", "الصلاة", "الحروف العربية", "أقصر السور", "الأذكار", "أخلاق المسلم"],
    );
    assert.equal(BEGINNER_STATIONS.every((station, index) => station.order === index + 1), true);
  });

  it("keeps a useful glossary, FAQ, letters and short surahs", () => {
    assert.ok(BEGINNER_GLOSSARY.length >= 8);
    for (const term of ["الإيمان", "الإسلام", "الصلاة", "الزكاة", "الصيام", "القرآن", "السنة"]) {
      assert.ok(BEGINNER_GLOSSARY.some((item) => item.term === term), `missing term ${term}`);
    }
    assert.ok(BEGINNER_FAQS.length >= 3);
    assert.equal(ARABIC_LETTERS.length, 28);
    assert.ok(SHORT_SURAHS.some((surah) => surah.number === 112));
  });
});

describe("B18 beginner path route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/service/begin"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/service/begin"));
    assert.match(app, /<Route path="\/mihrab\/service\/begin">/);
    assert.match(app, /const VisualMihrabBeginPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabBeginPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/service/begin"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/service/begin");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabBeginPage.tsx"));
  });

  it("drives the stations, progress and completion from real local state", () => {
    assert.match(page, /BEGINNER_STATIONS\.map/);
    assert.match(page, /const KEY = "yra-mihrab-begin-v1"/);
    assert.match(page, /localStorage\.setItem\(KEY/);
    assert.match(page, /data-begin-station=/);
    assert.match(page, /data-begin-complete/);
    assert.match(page, /data-begin-next/);
    assert.match(page, /data-begin-counter/);
    assert.match(page, /data-begin-current/);
  });

  it("reads the short surahs from the corpus and the translation from the governed service", () => {
    assert.match(page, /getQuranChapterVerses\(shortSurah\)/);
    assert.match(page, /getQuranTranslation\(112, lang\)/);
    assert.match(page, /ترجمة التركية غير متاحة في المصدر المعتمد حاليًا/);
    assert.ok(!page.includes("بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ"));
  });

  it("keeps the glossary search and the FAQ expansion", () => {
    assert.match(page, /data-begin-glossary-search/);
    assert.match(page, /BEGINNER_GLOSSARY\.filter/);
    assert.match(page, /showAllFaq/);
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