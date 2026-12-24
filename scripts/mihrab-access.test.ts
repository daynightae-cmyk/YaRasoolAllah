/**
 * B17 «مصحف للجميع» — page contract tests.
 *
 * The accessible mushaf must: read the corpus verses, apply the real
 * accessibility toggles (font size, line spacing, contrast, keyboard arrows,
 * haptic), keep the reading modes, the transport controls and the persisted
 * settings. Verse text is never hard-coded.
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

const page = read("client/src/visual-golden/pages/MihrabAccessPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-access.module.css");
const app = read("client/src/App.tsx");

describe("B17 accessible mushaf route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/service/accessibility"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/service/accessibility"));
    assert.match(app, /<Route path="\/mihrab\/service\/accessibility">/);
    assert.match(app, /const VisualMihrabAccessPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabAccessPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/service/accessibility"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/service/accessibility");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabAccessPage.tsx"));
  });

  it("reads the verses from the corpus, never hard-codes them", () => {
    assert.match(page, /getQuranChapterVerses\(surah\)/);
    assert.ok(!page.includes("بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ"));
  });

  it("applies the real accessibility settings", () => {
    assert.match(page, /fontSize: `\$\{store\.fontSize\}px`/);
    assert.match(page, /lineHeight: store\.lineSpacing \? 2\.3 : 1\.8/);
    assert.match(page, /store\.contrast \? styles\.contrast/);
    assert.match(page, /window\.addEventListener\("keydown", onKey\)/);
    assert.match(page, /event\.key === "ArrowLeft"/);
    assert.match(page, /navigator\.vibrate\(12\)/);
    assert.match(page, /speechSynthesis/);
    assert.match(css, /\.contrast\s*\{/);
  });

  it("keeps the settings persisted and the reference controls", () => {
    assert.match(page, /const KEY = "yra-mihrab-access-v1"/);
    assert.match(page, /localStorage\.setItem\(KEY/);
    assert.match(page, /min=\{24\}/);
    assert.match(page, /max=\{56\}/);
    for (const marker of ["data-access-font", "data-access-toggle", "data-access-surah", "data-access-play", "data-access-mode", "data-access-verse"]) {
      assert.ok(page.includes(marker), `missing ${marker}`);
    }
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