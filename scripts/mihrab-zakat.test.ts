/**
 * B14 «ميزان الزكاة» — page contract tests.
 *
 * The calculator must use the shared `shared/zakat.ts` engine, keep the five
 * asset inputs, the four schools, the user-dated metal prices, the result
 * panel and the "not a fatwa" disclosures.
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

const page = read("client/src/visual-golden/pages/MihrabZakatPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-zakat.module.css");
const app = read("client/src/App.tsx");

describe("B14 zakat route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/service/zakat"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/service/zakat"));
    assert.match(app, /<Route path="\/mihrab\/service\/zakat">/);
    assert.match(app, /const VisualMihrabZakatPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabZakatPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/service/zakat"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/service/zakat");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabZakatPage.tsx"));
  });

  it("uses the shared zakat engine", () => {
    assert.match(page, /computeZakat\(/);
    assert.match(page, /zakatNisabBasis/);
    assert.match(page, /ZAKAT_SCHOOLS/);
    assert.doesNotMatch(page, /0\.025\s*\*/);
  });

  it("keeps the five asset inputs, the four schools and the dated prices", () => {
    for (const marker of ["data-zakat-cash", "data-zakat-gold", "data-zakat-silver", "data-zakat-trade", "data-zakat-debts"]) {
      assert.ok(page.includes(marker), `missing input ${marker}`);
    }
    for (const school of ["hanafi", "maliki", "shafii", "hanbali"]) {
      assert.match(page, new RegExp(`data-zakat-school=\\{school\\.id\\}`));
      assert.ok(read("shared/zakat.ts").includes(`id: "${school}"`));
    }
    assert.match(page, /data-zakat-gold-price/);
    assert.match(page, /data-zakat-silver-price/);
    assert.match(page, /type="date"/);
  });

  it("keeps the result panel and the not-a-fatwa disclosures", () => {
    assert.match(page, /data-zakat-total/);
    assert.match(page, /data-zakat-nisab/);
    assert.match(page, /data-zakat-due/);
    assert.match(page, /معين حسابي لا فتوى/);
    assert.match(page, /هذه أداة حسابية، وللحالات الخاصة اسأل جهة الفتوى/);
    assert.match(page, /الأرقام المالية تبقى على جهازك/);
    assert.match(page, /الأسعار يُدخلها المستخدم من مصدره/);
  });

  it("persists the inputs locally", () => {
    assert.match(page, /const KEY = "yra-mihrab-zakat-v1"/);
    assert.match(page, /localStorage\.setItem\(KEY/);
    assert.match(page, /localStorage\.getItem\(KEY\)/);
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