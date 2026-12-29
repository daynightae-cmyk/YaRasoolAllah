/**
 * B10 «رُكن الوعي بالرقية الشرعية» — page contract tests.
 *
 * The page must read the Quranic verses from the corpus (never hard-coded),
 * keep the awareness panels, never diagnose or promise a cure, keep the
 * prohibition/fraud guidance (amber, not red), the authorities list and the
 * parents' guide with a local reading history.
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

const page = read("client/src/visual-golden/pages/MihrabRuqyahPage.tsx");
const css = read("client/src/visual-golden/pages/mihrab-ruqyah.module.css");
const app = read("client/src/App.tsx");
// The verse catalog is single-sourced in shared/mihrab-content.ts (the
// server seeds mh_ruqyah_evidence from it); the page imports it from there.
const catalog = read("shared/mihrab-content.ts");

describe("B10 ruqyah route and contract", () => {
  it("is registered as a canonical page route", () => {
    assert.ok((CANONICAL_VISUAL_PATHS as readonly string[]).includes("/mihrab/fortress/ruqyah"));
    assert.ok((APP_ROUTE_PAGES as readonly string[]).includes("/mihrab/fortress/ruqyah"));
    assert.match(app, /<Route path="\/mihrab\/fortress\/ruqyah">/);
    assert.match(app, /const VisualMihrabRuqyahPage = lazy\(\(\) => import\("@\/visual-golden\/pages\/MihrabRuqyahPage"\)\);/);
    assert.equal(isKnownAppRoute("/mihrab/fortress/ruqyah"), true);
  });

  it("declares Arabic-only content with the page as evidence", () => {
    const declaration = routeContentDeclaration("/mihrab/fortress/ruqyah");
    assert.ok(declaration);
    assert.equal(contentShape(declaration), "arabic_only");
    assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/pages/MihrabRuqyahPage.tsx"));
  });

  it("reads every verse from the local corpus, never hard-codes its text", () => {
    assert.match(page, /getQuranVerse\(verse\.surah, verse\.ayah\)/);
    // Verse text literals must not exist in the source.
    for (const verse of ["اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ", "قُلْ هُوَ اللَّهُ أَحَدٌ", "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ"]) {
      assert.ok(!page.includes(verse), `verse text must not be hard-coded: ${verse}`);
    }
    assert.match(page, /from "@shared\/mihrab-content"/, "the verse catalog is single-sourced in shared/");
    for (const ref of ["surah: 1, ayah: 1", "surah: 2, ayah: 255", "surah: 112, ayah: 1", "surah: 113, ayah: 1", "surah: 114, ayah: 1"]) {
      assert.ok(catalog.includes(ref), `missing canonical reference ${ref}`);
    }
  });

  it("keeps the awareness panels and disclosures", () => {
    for (const title of ["ما الرقية الشرعية؟", "الأذكار والرقي الثابتة", "ما لا يجوز", "الصحة أولاً", "ميزان الاحتيال", "دليل الجهات الموثوقة", "دليل الوالدين"]) {
      assert.ok(page.includes(title), `missing panel ${title}`);
    }
    assert.match(page, /للتوعية لا للتشخيص/);
    assert.match(page, /ولا تدّعي شفاءً ولا تُغني عن الطبيب المختص/);
    assert.match(page, /أذكار الحديث المأثورة تنتظر التوثيق/);
  });

  it("keeps the prohibited list, the fraud list and the authorities", () => {
    for (const item of ["التمائم والأحجبة", "الاستعانة بالجن", "التنجيم وعلم الغيب"]) {
      assert.ok(page.includes(item), `missing prohibited item ${item}`);
    }
    for (const item of ["طلب المال أو المتاع الشخصي", "بيع التمائم أو المنتجات المزعومة", "الإدعاء بمعرفة الغيب"]) {
      assert.ok(page.includes(item), `missing fraud pattern ${item}`);
    }
    for (const body of ["دار الإفتاء المصرية", "اللجنة الدائمة للبحوث العلمية والإفتاء", "المجلس الإماراتي للإفتاء", "المجلس العلمي الأعلى"]) {
      assert.ok(page.includes(body), `missing authority ${body}`);
    }
  });

  it("keeps the read-aloud and the local reading history", () => {
    assert.match(page, /speechSynthesis/);
    assert.match(page, /HISTORY_KEY = "yra-mihrab-ruqyah-v1"/);
    assert.match(page, /localStorage\.setItem\(HISTORY_KEY/);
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