/**
 * B11 «مواقيت وقبلة» — page contract tests.
 *
 * The page must use the governed prayer service (loadPrayerTimes), never
 * synthesize times, keep the compass + qibla bearing (qiblaBearing from the
 * existing service), the city/method/school settings wired to the institution
 * store, the geolocation consent button, the adhan permission toggle and the
 * honest cache disclosure.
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

const page = read("client/src/visual-golden/pages/MihrabTimesPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-times.module.css");
const app = read("client/src/App.tsx");

describe("B11 prayer times and qibla route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/service/times"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/service/times"));
    assert.match(app, /<Route path="\/mihrab\/service\/times">/);
    assert.match(app, /const VisualMihrabTimesPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabTimesPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/service/times"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/service/times");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabTimesPage.tsx"));
  });

  it("uses the governed provider and never synthesizes times", () => {
    assert.match(page, /loadPrayerTimes\(location, calc\)/);
    assert.match(page, /readCache\(key\)/);
    assert.match(page, /writeCache\(key, fresh\)/);
    assert.match(page, /setState\(cached \? "offline" : "error"\)/);
    assert.match(page, /إعادة المحاولة/);
    assert.match(page, /computeNextPrayer\(result\.timings, result\.tomorrowFajr, result\.timezone, now\)/);
    // No hard-coded prayer times.
    assert.doesNotMatch(page, /\b04:\d\d|\b05:\d\d\b.*\b18:\d\d/);
  });

  it("keeps the compass + qibla with the real bearing helper", () => {
    assert.match(page, /qiblaBearing\(location\.lat, location\.lng\)/);
    assert.match(page, /compassCardinal\(bearing, "ar"\)/);
    assert.match(page, /deviceorientationabsolute/);
    assert.match(page, /إعادة المعايرة/);
    assert.match(page, /شمال/);
    assert.match(page, /شرق/);
    assert.match(page, /جنوب/);
    assert.match(page, /غرب/);
  });

  it("wires city, method and school to the shared institution store", () => {
    assert.match(page, /useInstitution\(\(s\) => s\.locationId\)/);
    assert.match(page, /setCalc\(\{ method: id \}\)/);
    assert.match(page, /setCalc\(\{ school: 0 \}\)/);
    assert.match(page, /setCalc\(\{ school: 1 \}\)/);
    assert.match(page, /navigator\.geolocation\.getCurrentPosition/);
    assert.match(page, /setLocation\(gps\)/);
    assert.match(page, /رُفض إذن الموقع/);
  });

  it("keeps the adhan permission toggle honest", () => {
    assert.match(page, /role="switch"/);
    assert.match(page, /aria-checked=\{notifyEnabled\}/);
    assert.match(page, /Notification\.requestPermission\(\)/);
    assert.match(page, /لم يُمنح إذن الإشعارات/);
  });

  it("keeps the honest cache disclosure in the footer", () => {
    assert.match(page, /تُحفظ آخر المواقيت محليًا/);
    assert.match(page, /عند توفر نسخة محفوظة/);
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