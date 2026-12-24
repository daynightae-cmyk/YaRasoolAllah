/**
 * B16 «مصباح الليل» — page contract tests.
 *
 * The night lamp must: keep the real timer that stops audio at zero (pause +
 * volume fade in the last 15 s), the governed stream for سورة الملك (never
 * autoplay), the corpus verses for the adhkar option, the duration options,
 * the gradual dim toggle and the local session history.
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

const page = read("client/src/visual-golden/pages/MihrabNightPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-night.module.css");
const app = read("client/src/App.tsx");

describe("B16 night lamp route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/fortress/night"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/fortress/night"));
    assert.match(app, /<Route path="\/mihrab\/fortress\/night">/);
    assert.match(app, /const VisualMihrabNightPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabNightPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/fortress/night"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/fortress/night");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabNightPage.tsx"));
  });

  it("stops the audio when the timer reaches zero and fades the volume", () => {
    assert.match(page, /const timer = window\.setInterval/);
    assert.match(page, /audio\.pause\(\)/);
    assert.match(page, /window\.speechSynthesis\.cancel\(\)/);
    assert.match(page, /FADE_SECONDS = 15/);
    assert.match(page, /audio\.volume = Math\.max\(0, Math\.min\(1, store\.volume \* fade\)\)/);
    assert.match(page, /setRunning\(false\)/);
  });

  it("reads the corpus verses and uses the governed stream without autoplay", () => {
    assert.match(page, /getQuranVerse\(verse\.surah, verse\.ayah\)/);
    assert.match(page, /getQuranRecitations\(67/);
    assert.match(page, /preload="none"/);
    assert.doesNotMatch(page, /<audio[^>]*autoPlay/i);
    assert.ok(!page.includes("بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ"));
  });

  it("keeps the timer options, dim toggle, volume and history", () => {
    assert.match(page, /const DURATIONS = \[15, 30, 45, 60\]/);
    assert.match(page, /data-night-duration/);
    assert.match(page, /role="switch"/);
    assert.match(page, /aria-checked=\{store\.fadeScreen\}/);
    assert.match(page, /data-night-volume/);
    assert.match(page, /const KEY = "yra-mihrab-night-v1"/);
    assert.match(page, /localStorage\.setItem\(KEY/);
    assert.match(page, /history: \[/);
  });

  it("keeps the reference composition: routine, timer ring, dim overlay, footer", () => {
    for (const text of ["روتين النوم الهادئ", "تلاوة قرآنية هادئة", "أذكار النوم", "خيارات المؤقت", "إطفاء الشاشة تدريجيًا", "مستوى الصوت", "راحة قلبك .. في طاعة ربك"]) {
      assert.ok(page.includes(text), `missing ${text}`);
    }
    assert.match(css, /\.dimOverlay/);
    assert.match(css, /\.timerRing/);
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