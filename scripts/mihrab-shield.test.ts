/**
 * B09 «درع النور» — contract tests.
 *
 * The shield's daily ring reads verbatim Quranic verses from the governed
 * Tanzil corpus (never typed by hand), discloses that narrated hadith adhkar
 * are not shown yet, invents no family statistics, and persists the day's
 * checkmarks + reminder locally.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CANONICAL_VISUAL_PATHS } from "../client/src/visual-golden/lib/public-shell";
import { APP_ROUTE_PAGES, isKnownAppRoute } from "../shared/app-routes";
import { routeContentDeclaration, contentShape } from "../client/src/visual-golden/services/content-language";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const page = read("client/src/visual-golden/pages/MihrabShieldPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-shield.module.css");
const app = read("client/src/App.tsx");
// The dhikr catalog is single-sourced in shared/mihrab-content.ts (the
// server seeds mh_adhkar_items from it); the page imports it from there.
const catalog = read("shared/mihrab-content.ts");

describe("B09 shield route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/fortress/shield"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/fortress/shield"));
    assert.match(app, /<Route path="\/mihrab\/fortress\/shield">/);
    assert.match(app, /const VisualMihrabShieldPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabShieldPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/fortress/shield"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/fortress/shield");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabShieldPage.tsx"));
  });

  it("reads every verse from the local corpus, never hard-codes its text", () => {
    assert.match(page, /getQuranVerse\(ref\.surah, ref\.ayah\)/);
    assert.match(page, /المصدر: سورة \{selectedRef\.surahNameAr\}، الآية \{selectedRef\.ayah\}/);
    // No verse text literal in the source.
    for (const verse of ["اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ", "قُلْ هُوَ اللَّهُ أَحَدٌ", "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ"]) {
      assert.ok(!page.includes(verse), `verse text must not be hard-coded: ${verse}`);
    }
    assert.match(page, /from "@shared\/mihrab-content"/, "the dhikr catalog is single-sourced in shared/");
    // References point at real verses: Al-Baqarah 255/285, 112, 113, 114, 3:173, 20:25, 1:2.
    for (const ref of ["surah: 2, ayah: 255", "surah: 2, ayah: 285", "surah: 112, ayah: 1", "surah: 113, ayah: 1", "surah: 114, ayah: 1", "surah: 3, ayah: 173", "surah: 20, ayah: 25", "surah: 1, ayah: 2"]) {
      assert.ok(catalog.includes(ref), `missing canonical reference ${ref}`);
    }
  });

  it("discloses that narrated hadith adhkar are not shown yet", () => {
    assert.match(page, /أذكار الحديث المأثورة تنتظر التوثيق/);
    assert.match(page, /لا نعرض هنا متنًا نبويًا غير محقق/);
  });

  it("never invents family percentages", () => {
    assert.ok(!page.includes("pct: ringPercent"), "no derived family percentages");
    assert.ok(!page.includes("Math.max(0, ringPercent -"), "no invented member deltas");
    // The removed fabricated member list must not return as data.
    for (const member of ['who: "الأب"', 'who: "الأم"', 'who: "العائلة"', 'who: "الطفل"']) {
      assert.ok(!page.includes(member), `fabricated family member ${member} must not return`);
    }
    assert.match(page, /لا حسابات ولا نسب لأشخاص آخرين/);
  });

  it("persists checkmarks and the reminder locally with real controls", () => {
    assert.match(page, /PROGRESS_KEY = SHIELD_PROGRESS_KEY/);
    assert.match(page, /loadShieldStore\(\)/);
    assert.match(page, /saveShieldStore\(store\)/);
    assert.match(page, /role="switch"/);
    assert.match(page, /aria-checked=\{store\.reminderEnabled\}/);
    assert.match(page, /type="time"/);
    assert.match(page, /data-shield-category=/);
  });

  it("offers the four owner-reference categories and a working read-aloud", () => {
    for (const title of ["أذكار الصباح", "أذكار المساء", "أذكار النوم", "أذكار الدخول والخروج"]) {
      assert.ok(page.includes(`title: "${title}"`), `missing category ${title}`);
    }
    assert.match(page, /window\.speechSynthesis/);
    assert.match(page, /SpeechSynthesisUtterance/);
    assert.match(page, /data-shield-reminder-toggle/);
  });

  it("stays within typography and touch-target floors", () => {
    const below14 = [...css.matchAll(/font(?:-size)?:\s*([^;]+);/g)]
      .map((match) => match[1])
      .filter((value) => /\b0\.(?:[0-7]\d*)rem\b/.test(value) && !/clamp\(/.test(value));
    assert.deepEqual(below14, [], "no font-size below 0.875rem (14px) is allowed");
    assert.match(css, /min-height: var\(--mh-tap, 48px\)/);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(css, /@media \(max-width: 1100px\)/);
  });
});
