/**
 * B07 «فلك الختمة» — page contract tests.
 *
 * The khatma orbit must: render the 30 juz as real lantern buttons, keep the
 * progress from the visitor's own record (localStorage), apply the five real
 * templates, keep the three modes, pause/resume, keep the calm family goal
 * (no ranking), the local reminder toggle/time, and the 30-juz grid.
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

const page = read("client/src/visual-golden/pages/MihrabKhatmaPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-khatma.module.css");
const app = read("client/src/App.tsx");

describe("B07 khatma orbit route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/hifz/khatma"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/hifz/khatma"));
    assert.match(app, /<Route path="\/mihrab\/hifz\/khatma">/);
    assert.match(app, /const VisualMihrabKhatmaPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabKhatmaPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/hifz/khatma"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/hifz/khatma");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabKhatmaPage.tsx"));
  });

  it("renders the thirty juz as real buttons on the orbit and in the grid", () => {
    assert.match(page, /QURAN_JUZ/);
    assert.match(page, /data-khatma-juz=\{point\.number\}/);
    assert.match(page, /data-khatma-juz-card=\{juz\.number\}/);
    assert.match(page, /onClick=\{\(\) => toggleJuz\(point\.number\)\}/);
  });

  it("keeps the plan and progress in localStorage with real pause/resume", () => {
    assert.match(page, /const KEY = "yra-mihrab-khatma-v1"/);
    assert.match(page, /localStorage\.getItem\(KEY\)/);
    assert.match(page, /localStorage\.setItem\(KEY/);
    assert.match(page, /paused: !store\.paused/);
    assert.match(page, /تسجيل إنجاز الجزء/);
    assert.match(page, /resetPlan/);
  });

  it("offers the five real templates and the three modes", () => {
    for (const name of ["سور قصار", "جزء تبارك", "الأربعون يومًا", "سورة الكهف أسبوعيًا", "وضع رمضان"]) {
      assert.ok(page.includes(`name: "${name}"`), `missing template ${name}`);
    }
    for (const name of ["ختمة الحفظ", "ختمة القراءة", "ختمة الاستماع"]) {
      assert.ok(page.includes(`name: "${name}"`), `missing mode ${name}`);
    }
  });

  it("keeps the calm family goal without ranking", () => {
    assert.match(page, /تحدي الأسرة الهادئ/);
    assert.match(page, /بلا ترتيب ولا مقارنة/);
    assert.doesNotMatch(page, /leaderboard/i);
    assert.doesNotMatch(page, /ترتيب المتصدرين/);
  });

  it("keeps the local reminder toggle + time", () => {
    assert.match(page, /role="switch"/);
    assert.match(page, /aria-checked=\{store\.reminderEnabled\}/);
    assert.match(page, /type="time"/);
    assert.match(page, /تعيين وقت التذكير/);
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