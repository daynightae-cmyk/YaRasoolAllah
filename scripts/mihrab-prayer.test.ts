/**
 * B12 «طريق الصلاة» — page contract tests.
 *
 * The path must read the governed prayer-guide dataset (no invented steps),
 * keep the shared progress ledger sanitised against the dataset, provide
 * prev/next navigation, completion marking, listen, the Fatiha from the
 * corpus, the honest provenance disclosure and the quiz built from the
 * dataset order.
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

const page = read("client/src/visual-golden/pages/MihrabPrayerPathPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-prayer.module.css");
const app = read("client/src/App.tsx");

describe("B12 prayer path route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/service/prayer"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/service/prayer"));
    assert.match(app, /<Route path="\/mihrab\/service\/prayer">/);
    assert.match(app, /const VisualMihrabPrayerPathPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabPrayerPathPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/service/prayer"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/service/prayer");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabPrayerPathPage.tsx"));
  });

  it("reads the governed step dataset and never invents steps", () => {
    assert.match(page, /PRAYER_GUIDE_STEPS/);
    assert.match(page, /PRAYER_GUIDE_PROVENANCE/);
    assert.doesNotMatch(page, /const steps = \[\s*\{/);
    // The Fatiha text comes from the corpus, not from source literals.
    assert.match(page, /getQuranChapterVerses\(1\)/);
    assert.ok(!page.includes("بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ"));
  });

  it("uses the shared sanitised progress ledger with real navigation and completion", () => {
    assert.match(page, /PRAYER_PROGRESS_KEY/);
    assert.match(page, /sanitizePrayerProgress/);
    assert.match(page, /prayerProgressPercent/);
    assert.match(page, /neighbourPrayerStepId/);
    assert.match(page, /data-prayer-prev/);
    assert.match(page, /data-prayer-next/);
    assert.match(page, /data-prayer-toggle/);
    assert.match(page, /data-prayer-reset/);
  });

  it("keeps the listen actions and the quiz built from dataset order", () => {
    assert.match(page, /speechSynthesis/);
    assert.match(page, /data-prayer-listen/);
    assert.match(page, /PRAYER_GUIDE_STEPS\[index \+ 1\]/);
    assert.match(page, /data-prayer-quiz/);
  });

  it("discloses the pending review provenance honestly", () => {
    assert.match(page, /التوثيق الشرعي قيد المراجعة/);
    assert.match(page, /PRAYER_GUIDE_PROVENANCE\.note/);
  });

  it("keeps the six reference-style cards and bottom row", () => {
    for (const title of ["تعلّمت الوضوء", "أركان الصلاة", "الواجبات والسنن", "أذكار الصلاة", "المصادر", "إعادة المسار", "اختبار معرفتك", "رحلتك في التعلم"]) {
      assert.ok(page.includes(title), `missing card ${title}`);
    }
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