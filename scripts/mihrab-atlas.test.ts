/**
 * B04 «أطلس المتشابهات» — contract tests.
 *
 * The atlas is the honesty surface of similar verses: every similarity comes
 * from the verbatim Tanzil corpus via /api/content/quran/similar, the method
 * is disclosed, the verse text is never altered, and both owner-reference
 * actions (ما الفرق؟ / أين أكمل؟) are wired to real behaviour.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CANONICAL_VISUAL_PATHS } from "../client/src/visual-golden/lib/public-shell";
import { APP_ROUTE_PAGES, isKnownAppRoute } from "../shared/app-routes";
import { routeContentDeclaration, contentShape } from "../client/src/visual-golden/services/content-language";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const page = read("client/src/visual-golden/pages/MihrabAtlasPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-atlas.module.css");
const service = read("client/src/visual-golden/services/mutashabihat.ts");
const app = read("client/src/App.tsx");
const server = read("server/content-routes.ts");

describe("B04 atlas route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/hifz/atlas"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/hifz/atlas"));
    assert.match(app, /<Route path="\/mihrab\/hifz\/atlas">/);
    assert.match(app, /const VisualMihrabAtlasPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabAtlasPage"\)\);/);
    assert.match(app, /<VisualMihrabAtlasPage \/>/);
    assert.equal(isKnownAppRoute("/mihrab/hifz/atlas"), true);
  });

  it("declares its content language as Arabic-only with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/hifz/atlas");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabAtlasPage.tsx"));
  });

  it("computes similarity from the server endpoint and never hard-codes verse text", () => {
    assert.match(service, /\/api\/content\/quran\/similar\?surah=\$\{surah\}&ayah=\$\{ayah\}/);
    assert.match(service, /export async function getSimilarVerses/);
    assert.match(page, /getSimilarVerses\(selected\.surah, selected\.ayah/);
    // No verse text literal in the page: text always comes from the API.
    for (const verse of ["بِسمِ اللَّهِ", "الحمد لله", "قل هو الله أحد"]) {
      assert.ok(!page.includes(verse), `verse text must not be hard-coded: ${verse}`);
    }
    assert.match(page, /diffVerses\(/);
    assert.match(server, /app\.get\("\/api\/content\/quran\/similar"/);
    assert.match(server, /findSimilarVerses\(surah, ayah, corpus\)/);
  });

  it("discloses the similarity method on the page", () => {
    assert.match(page, /trigram/);
    assert.match(page, /result\.method\.threshold/);
    assert.match(page, /النص المعروض لا يتغير/);
  });

  it("implements both owner-reference actions with real behaviour", () => {
    assert.match(page, /data-atlas-action="diff"/);
    assert.match(page, /data-atlas-action="recall"/);
    assert.match(page, /ما الفرق؟/);
    assert.match(page, /أين أكمل؟/);
    assert.match(page, /setMode\("diff"\)/);
    assert.match(page, /setMode\("recall"\)/);
    assert.match(page, /setReveal\(true\)/);
    assert.match(page, /wordDiff/);
  });

  it("renders the selected group panel, constellation nodes and facing verse cards", () => {
    assert.match(page, /data-atlas-node=/);
    assert.match(page, /data-atlas-pair/);
    assert.match(page, /data-atlas-count/);
    assert.match(page, /data-atlas-score/);
    assert.match(page, /data-atlas-own-text/);
    assert.match(page, /data-atlas-partner-text/);
    assert.match(page, /المجموعة المحددة/);
    assert.match(page, /مقارنة الآيات/);
    assert.match(page, /constellation/);
  });

  it("stays within the typography and touch-target floors", () => {
    assert.match(css, /font-size: 0\.875rem/);
    const below14 = [...css.matchAll(/font(?:-size)?:\s*([^;]+);/g)]
      .map((match) => match[1])
      .filter((value) => /\b0\.(?:[0-7]\d*)rem\b/.test(value) && !/clamp\(/.test(value));
    assert.deepEqual(below14, [], "no font-size below 0.875rem (14px) is allowed");
    assert.match(css, /min-height: var\(--mh-tap, 48px\)/);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(css, /@media \(max-width: 960px\)/);
  });

  it("shows honest empty and error states with retry", () => {
    assert.match(page, /status === "error"/);
    assert.match(page, /إعادة المحاولة/);
    assert.match(page, /status === "empty"/);
    assert.match(css, /\.notice\b/);
    assert.ok(existsSync(join(repoRoot, "client/src/visual-golden/pages/mihrab-atlas.module.css")));
  });
});
