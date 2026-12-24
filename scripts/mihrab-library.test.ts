/**
 * B15 «مكتبة الموثوق» — page contract tests.
 *
 * The library must read the real governed catalog (no invented books),
 * filter by real category + query, link each work to the real reader route
 * and its real source URL when present, and keep the authorities directory.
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

const page = read("client/src/visual-golden/pages/MihrabLibraryPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-library.module.css");
const app = read("client/src/App.tsx");

describe("B15 trusted library route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/service/library"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/service/library"));
    assert.match(app, /<Route path="\/mihrab\/service\/library">/);
    assert.match(app, /const VisualMihrabLibraryPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabLibraryPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/service/library"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/service/library");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabLibraryPage.tsx"));
  });

  it("reads the real governed catalog and never invents books", () => {
    assert.match(page, /loadFullLibraryCatalog\(\)/);
    assert.match(page, /workMatchesCatalogQuery\(work, submitted\)/);
    assert.match(page, /normalizeCatalogSearch/);
    assert.match(page, /work\.titleAr/);
    assert.match(page, /work\.authorAr/);
    assert.match(page, /work\.source/);
    assert.doesNotMatch(page, /const books = \[/);
  });

  it("links every card to the real reader and the real source URL", () => {
    assert.match(page, /href=\{`\/library\/work\/\$\{encodeURIComponent\(work\.id\)\}`\}/);
    assert.match(page, /href=\{work\.sourceUrl\}/);
    assert.match(page, /rel="noreferrer noopener"/);
  });

  it("keeps the category chips and the authorities directory", () => {
    for (const label of ["العقيدة", "الفقه", "الأخلاق", "السيرة", "الأسرة"]) {
      assert.ok(page.includes(`label: "${label}"`), `missing category chip ${label}`);
    }
    assert.match(page, /دليل الجهات الموثوقة/);
    assert.match(page, /الهيئة العامة للشؤون الإسلامية والأوقاف/);
    assert.match(page, /data-library-country/);
  });

  it("keeps the honest source-review counters and the no-source disclaimer", () => {
    assert.match(page, /catalog\.counts\.works/);
    assert.match(page, /لا تظهر نتيجة بلا مصدر موثق/);
    assert.match(page, /catalog\?\.rightsNotice/);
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