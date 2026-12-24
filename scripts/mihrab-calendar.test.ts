/**
 * B13 «رفيق الصيام والتقويم الهجري» — page contract tests.
 *
 * The page must use the runtime Hijri helpers (Umm al-Qura), keep the
 * month navigation, today highlight, the moon-sighting disclosure + authority
 * select, the sunan fasting tiles, the Ramadan countdown, the family
 * checklist and the local persistence. No invented dates.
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

const page = read("client/src/visual-golden/pages/MihrabCalendarPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-calendar.module.css");
const app = read("client/src/App.tsx");

describe("B13 fasting and Hijri calendar route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/service/calendar"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/service/calendar"));
    assert.match(app, /<Route path="\/mihrab\/service\/calendar">/);
    assert.match(app, /const VisualMihrabCalendarPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabCalendarPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/service/calendar"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/service/calendar");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabCalendarPage.tsx"));
  });

  it("uses the runtime Hijri month view and navigation", () => {
    assert.match(page, /hijriMonthView\(viewMonth\)/);
    assert.match(page, /hijriParts\(today\)/);
    assert.match(page, /daysUntilRamadan\(today\)/);
    assert.match(page, /sunanForHijri\(todayHijri, today\)/);
    assert.match(page, /data-cal-prev/);
    assert.match(page, /data-cal-next/);
    assert.match(page, /data-cal-day=\{cell\.day\}/);
  });

  it("keeps the moon-sighting disclosure and the authority select", () => {
    assert.match(page, /بداية الشهور الهجرية قد تختلف حسب رؤية الهلال أو الجهة المحلية/);
    assert.match(page, /اعتماد جهة بلدي/);
    assert.match(page, /data-cal-authority/);
  });

  it("keeps the sunan tiles, the countdown and the family checklist", () => {
    const hijri = read("shared/hijri.ts");
    for (const name of ["ست شوال", "عاشوراء", "عرفة", "الأيام البيض", "الاثنين والخميس"]) {
      assert.ok(hijri.includes(name), `missing sunan ${name}`);
    }
    assert.match(page, /SUNAN_FASTING\.map/);
    assert.match(page, /data-cal-countdown/);
    assert.match(page, /إتمام جزء من القرآن/);
    assert.match(page, /الأذكار اليومية/);
    assert.match(page, /الصدقات والخير/);
    assert.match(page, /data-cal-fast-today/);
  });

  it("keeps the local persistence", () => {
    assert.match(page, /const KEY = "yra-mihrab-fasting-v1"/);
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