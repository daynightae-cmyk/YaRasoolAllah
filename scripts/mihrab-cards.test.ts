/**
 * B19 «بطاقات النور» — page contract tests.
 *
 * The card designer must: fetch the verse from the corpus, block export and
 * share until the text is verified, always draw the reference plate, offer
 * the real backgrounds/inks/contrast/font-size controls, render a real PNG
 * via canvas and keep saved cards in localStorage.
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

const page = read("client/src/visual-golden/pages/MihrabCardsPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-cards.module.css");
const app = read("client/src/App.tsx");

describe("B19 light cards route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/service/cards"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/service/cards"));
    assert.match(app, /<Route path="\/mihrab\/service\/cards">/);
    assert.match(app, /const VisualMihrabCardsPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabCardsPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/service/cards"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/service/cards");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabCardsPage.tsx"));
  });

  it("verifies the verse from the corpus before export and share", () => {
    assert.match(page, /getQuranVerse\(store\.surah, store\.ayah\)/);
    assert.match(page, /if \(!verified \|\| !text\)/);
    assert.match(page, /لا يمكن التصدير قبل التحقق من النص ومصدره/);
    assert.match(page, /لا يمكن المشاركة قبل التحقق من النص ومصدره/);
    assert.ok(!page.includes("بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ"));
  });

  it("always draws the reference plate and renders a real PNG", () => {
    assert.match(page, /سورة \$\{chapterName\} — الآية \$\{store\.ayah\}/);
    assert.match(page, /canvas\.toDataURL\("image\/png"\)/);
    assert.match(page, /data-cards-export/);
    assert.match(page, /canvas\.toBlob\(/);
    assert.match(page, /navigator/);
  });

  it("offers the real design controls", () => {
    assert.match(page, /BACKGROUNDS: readonly CardBackground\[\] = \[/);
    assert.equal([...page.matchAll(/\{ id: \d+, name: "/g)].length, 10, "5 gradient + 5 painted backgrounds");
    assert.match(page, /INKS = \[/);
    assert.match(page, /data-cards-bg=\{item\.id\}/);
    assert.match(page, /data-cards-ink=\{index\}/);
    assert.match(page, /data-cards-contrast/);
    assert.match(page, /data-cards-size/);
    assert.match(page, /data-cards-preview/);
    assert.match(page, /data-cards-save/);
    assert.match(page, /data-cards-verified=/);
  });

  it("keeps the saved cards gallery in localStorage", () => {
    assert.match(page, /const KEY = "yra-mihrab-cards-v1"/);
    assert.match(page, /localStorage\.setItem\(KEY/);
    assert.match(page, /localStorage\.getItem\(KEY\)/);
    assert.match(page, /بطاقاتي المحفوظة/);
    assert.match(page, /ملاحظة مهمة/);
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