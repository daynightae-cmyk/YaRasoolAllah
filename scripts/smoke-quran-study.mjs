/**
 * Real-browser evidence for the Quran study surface at /quran.
 *
 *   node scripts/smoke-quran-study.mjs [baseUrl]
 *
 * Proves: the deep link opens the requested surah and ayah, the mushaf
 * renders the verified Tanzil text of every verse, the study panel shows
 * either real provider material or an honest boundary (never a blank),
 * the local corpus search finds real verses, the reading controls actually
 * change the reading, bookmarks survive a reload, the recitation surface
 * states the provider truth, and phone/desktop layouts do not overflow.
 */
/* global document, window, getComputedStyle */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE = (process.argv[2] || process.env.YRA_BASE || "http://localhost:3000").replace(/\/$/, "");
const OUT = "artifacts/quran-study";
mkdirSync(OUT, { recursive: true });

const results = [];
const record = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

/** Strips Arabic diacritics and tatweel so the assertions read the words. */
const stripMarks = (text) =>
  text
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/\u0640/g, "")
    .replace(/[\u06DD\u06DE]/g, "")
    .replace(/\s+/g, " ")
    .trim();

async function waitForServer() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`${BASE}/api/health`);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("Server did not become ready");
}

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 82 });
}

await waitForServer();
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "ar-EG" });
await context.addInitScript(() => {
  localStorage.setItem("institution-welcome-seen", "true");
  localStorage.setItem("preferred-language", "ar");
  localStorage.setItem("divine-mode", "heaven");
  sessionStorage.setItem("yra-splash", "1");
});

const errors = [];
const warnings = [];
const page = await context.newPage();
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() !== "error") return;
  const at = message.location();
  const text = `${message.text()}${at.url ? ` @ ${at.url}:${at.lineNumber ?? 0}` : ""}`;
  // The recitation/translation providers are allowed to be unreachable from a
  // given machine; the product answers that with a stated boundary, and the
  // provider's own network noise is not the product's failure.
  const providerNoise = /alquran\.cloud|quranenc|mp3quran|googleapis|ERR_/i.test(text);
  if (providerNoise) warnings.push(text);
  else errors.push(text);
});

try {
  await page.goto(`${BASE}/quran?surah=112&ayah=1`, { waitUntil: "domcontentloaded" });
  const mushaf = page.locator('[data-visual="quran-mushaf"]');
  await mushaf.waitFor({ timeout: 45000 });

  // --- The deep link opens the requested place -----------------------------
  record(
    "the deep link opens the requested surah in the mushaf",
    (await mushaf.getAttribute("data-surah")) === "112",
    `data-surah=${await mushaf.getAttribute("data-surah")}`,
  );
  const selected = page.locator('[data-ayah="112:1"]');
  record(
    "the requested ayah is the selected one",
    (await selected.getAttribute("aria-pressed")) === "true",
  );

  // --- The verified text ----------------------------------------------------
  const verseNodes = page.locator('[data-ayah^="112:"]');
  const verseCount = await verseNodes.count();
  record("Al-Ikhlas renders its four verified verses", verseCount === 4, `${verseCount} verses`);
  const sheetText = await page.locator('[data-visual="quran-sheet"]').innerText();
  const plain = stripMarks(sheetText);
  record(
    "the mushaf shows the real Tanzil text of the surah",
    plain.includes("قل هو الله أحد") && plain.includes("كفوا أحد"),
    plain.slice(0, 60),
  );
  const sheetHead = await page.locator("#quran-reader .sheetHead, #quran-reader h2").first().innerText();
  record(
    "the reader names the surah and its verse count",
    sheetHead.includes("الإخلاص"),
    sheetHead.replace(/\s+/g, " ").slice(0, 60),
  );
  await shot(page, "desktop-mushaf");

  // --- Selecting another verse moves the reading ---------------------------
  // The interactive ayah ids are unique; the fit probe and the turning leaf
  // clone the same verse markup as inert copies during a measurement/turn.
  await page.locator("#quran-ayah-112-3").click();
  await page.waitForFunction(
    () => document.querySelector("#quran-ayah-112-3")?.getAttribute("aria-pressed") === "true",
    null,
    { timeout: 10000 },
  );
  const verseMeta = await page.locator('[class*="selectedVerseMeta"]').innerText();
  record(
    "selecting a verse moves the reading position",
    verseMeta.includes("الآية 3"),
    verseMeta.replace(/\s+/g, " ").slice(0, 60),
  );

  // --- Study mode: real material or a settled honest boundary --------------
  await page.getByRole("tab", { name: "دراسة" }).click();
  // A spinner is not an answer. The panel must reach a terminal state: real
  // material, or the provider's honest boundary. Waiting for it also keeps
  // the assertion from passing on a half-loaded board.
  await page
    .waitForFunction(
      () => {
        const panel = document.querySelector('[data-visual="quran-tafsir-panel"]');
        if (!panel || panel.hidden) return false;
        const box = panel.querySelector('[class*="tafsirBox"]');
        if (!box) return false;
        const text = box.textContent ?? "";
        if (/جارٍ تحميل/.test(text)) return false;
        return /الترجمة|التفسير/.test(text);
      },
      null,
      { timeout: 30000 },
    )
    .catch(() => undefined);
  const tafsirPanelText = await page
    .locator('[data-visual="quran-tafsir-panel"] [class*="tafsirBox"]')
    .innerText()
    .catch(() => "");
  // A settled panel states one of two truths: real provider material, or
  // the boundary that says the provider did not answer. A loading
  // placeholder is neither, so it is not accepted.
  const honestMarkers = ["غير متاحة", "لا تتوفر", "تعذر", "لا يتوفر", "لم يُعثر", "غير ميسّر", "غير متاح"];
  const hasHonestState = (text) => honestMarkers.some((marker) => text.includes(marker));
  const tafsirSection = tafsirPanelText.includes("التفسير") || tafsirPanelText.includes("QuranEnc");
  const tafsirReady = tafsirPanelText.includes("التفسير الميسر:");
  record(
    "the tafsir panel states the provider situation",
    tafsirSection && (tafsirReady || hasHonestState(tafsirPanelText)),
    tafsirPanelText.replace(/\s+/g, " ").slice(0, 110),
  );
  record(
    "the tafsir panel is never blank",
    tafsirPanelText.trim().length > 20,
    `${tafsirPanelText.trim().length} characters`,
  );

  // The hub keeps the full translation/tafsir/source toolkit in its own tab.
  await page.locator('nav[aria-label="أقسام القرآن"] button', { hasText: "أدوات الدراسة" }).click();
  await page.locator('select[aria-label="اختيار ترجمة القرآن"]').waitFor({ timeout: 15000 });
  await page
    .waitForFunction(
      () => {
        const box = document.querySelector('[class*="auxBody"]:not([hidden]) [class*="tafsirBox"]');
        if (!box) return false;
        const text = box.textContent ?? "";
        if (/جارٍ تحميل/.test(text)) return false;
        return /الترجمة|التفسير/.test(text);
      },
      null,
      { timeout: 30000 },
    )
    .catch(() => undefined);
  const panelText = await page.locator('[class*="auxBody"]:not([hidden]) [class*="tafsirBox"]').innerText();
  const hasTranslationSection = panelText.includes("الترجمة");
  const hasTafsirSection = panelText.includes("التفسير") || panelText.includes("QuranEnc");
  const hasRealMaterial = panelText.includes("الترجمة:") || panelText.includes("التفسير الميسر:");
  record(
    "the study panel states the translation and tafsir situation",
    hasTranslationSection && hasTafsirSection && (hasHonestState(panelText) || hasRealMaterial),
    panelText.replace(/\s+/g, " ").slice(0, 110),
  );
  record(
    "the study panel is never blank",
    panelText.trim().length > 20,
    `${panelText.trim().length} characters`,
  );
  const quranEncSelect = page.locator('select[aria-label="اختيار ترجمة معاني QuranEnc"]');
  record(
    "the independent QuranEnc layer is offered separately",
    (await quranEncSelect.count()) === 1,
  );
  await shot(page, "desktop-study");

  // --- The local corpus search finds real verses ---------------------------
  await page.locator("#quran-verse-search").fill("الرحمن");
  await page.getByRole("button", { name: "ابحث في الآيات" }).click();
  await page.waitForFunction(
    () => {
      const panel = document.querySelector("#quran-surah-nav");
      return Boolean(panel && /الرحمن/.test(panel.innerText) && panel.querySelectorAll("button").length > 6);
    },
    null,
    { timeout: 30000 },
  );
  const searchHits = await page.locator("#quran-surah-nav button").count();
  record("the local corpus search returns real verses", searchHits > 6, `${searchHits} buttons in the sidebar`);
  const firstHit = page.locator("#quran-surah-nav button").filter({ hasText: "الرحمن" }).first();
  await firstHit.click();
  await page.waitForFunction(
    () => (document.querySelector('[data-visual="quran-mushaf"]')?.getAttribute("data-surah")) !== "112",
    null,
    { timeout: 15000 },
  );
  record(
    "a search result opens its own surah in the mushaf",
    (await mushaf.getAttribute("data-surah")) !== "112",
    `data-surah=${await mushaf.getAttribute("data-surah")}`,
  );

  // --- Back to Al-Ikhlas for the reading controls --------------------------
  await page.goto(`${BASE}/quran?surah=112&ayah=1`, { waitUntil: "domcontentloaded" });
  await mushaf.waitFor({ timeout: 45000 });
  await page.locator("#quran-ayah-112-1").waitFor({ timeout: 15000 });
  // The mushaf prints at the reader's chosen scale and leading: the page's CSS
  // variables and the persisted settings are the honest proof the controls act.
  const readingState = () => page.evaluate(() => {
    const pageFace = document.querySelector('[data-quran-page="right"]');
    if (!pageFace) return null;
    const pageStyle = getComputedStyle(pageFace);
    return {
      fontScale: pageStyle.getPropertyValue("--mushaf-font-scale").trim(),
      lineHeight: pageStyle.getPropertyValue("--mushaf-line-height").trim(),
    };
  });
  const readingBefore = await readingState();
  const scaleBefore = await page.locator('[aria-label="ضبط عرض القرآن"] span').first().innerText();
  await page.getByRole("button", { name: "تكبير خط القرآن" }).click();
  await page.getByRole("button", { name: "زيادة تباعد السطور" }).click();
  await page.waitForTimeout(400);
  const readingAfter = await readingState();
  const scaleAfter = await page.locator('[aria-label="ضبط عرض القرآن"] span').first().innerText();
  const storedSettings = await page.evaluate(() => localStorage.getItem("quran-reading-settings-v1"));
  record(
    "the reading controls really change the reading",
    Number(readingAfter?.fontScale) > Number(readingBefore?.fontScale)
      && Number(readingAfter?.lineHeight) > Number(readingBefore?.lineHeight)
      && scaleBefore !== scaleAfter
      && (storedSettings ?? "").includes('"fontScale":1.05')
      && (storedSettings ?? "").includes('"lineHeight":2.45'),
    `scale ${readingBefore?.fontScale} → ${readingAfter?.fontScale}; leading ${readingBefore?.lineHeight} → ${readingAfter?.lineHeight}; ${scaleBefore.trim()} → ${scaleAfter.trim()}`,
  );

  // --- Bookmarks survive a reload ------------------------------------------
  await page.locator("#quran-ayah-112-2").click();
  await page.waitForFunction(
    () => document.querySelector("#quran-ayah-112-2")?.getAttribute("aria-pressed") === "true",
    null,
    { timeout: 10000 },
  );
  await page.getByRole("button", { name: "حفظ", exact: true }).click();
  const stored = await page.evaluate(() => localStorage.getItem("quran-bookmarks"));
  record(
    "the bookmark is stored locally with its real key",
    Boolean(stored && stored.includes("112:2")),
    stored ?? "null",
  );
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#quran-ayah-112-2").waitFor({ timeout: 45000 });
  await page.locator("#quran-ayah-112-2").click();
  await page.waitForFunction(
    () => document.querySelector("#quran-ayah-112-2")?.getAttribute("aria-pressed") === "true",
    null,
    { timeout: 15000 },
  );
  const savedLabel = await page.getByRole("button", { name: "محفوظة", exact: true }).count();
  record("the bookmark is still marked after a reload", savedLabel === 1, `${savedLabel} saved control`);
  const footer = await page.locator('[data-visual="quran-footer"]').innerText();
  record(
    "the reader reports the number of stored marks",
    footer.includes("العلامات المحفوظة: 1"),
    footer.match(/العلامات المحفوظة: \d+/)?.[0] ?? footer.slice(0, 60),
  );

  // --- The recitation surface tells the truth ------------------------------
  const player = page.locator('[data-visual="quran-player"]');
  await player.waitFor({ timeout: 15000 });
  const audioSrc = await player.locator("audio").getAttribute("src");
  const playerAlert = await player.locator('[role="alert"]').first().innerText().catch(() => "");
  const reciterSelect = await player.locator('select[aria-label="اختيار قارئ السورة"]').count();
  const hasStream = Boolean(audioSrc && /mp3quran|\\.mp3/i.test(audioSrc));
  record(
    "the recitation surface either carries a real stream or states the boundary",
    hasStream || (reciterSelect === 0 && playerAlert.trim().length > 5),
    hasStream ? audioSrc : `honest alert: ${playerAlert.trim().slice(0, 70)}`,
  );

  // --- Responsive composition ----------------------------------------------
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.waitForTimeout(300);
  const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  record("desktop viewport has no horizontal overflow", !desktopOverflow);
  await shot(page, "desktop-bookmark");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  record("phone viewport has no horizontal overflow", !mobileOverflow);
  const mushafBox = await mushaf.boundingBox();
  record(
    "the mushaf keeps a real reading box on a phone",
    Boolean(mushafBox && mushafBox.width > 250 && mushafBox.height > 200),
    mushafBox ? `${Math.round(mushafBox.width)}x${Math.round(mushafBox.height)}` : "missing",
  );
  await shot(page, "mobile-mushaf");

  record("no first-party runtime errors or console errors", errors.length === 0, errors.join(" | "));
  if (warnings.length) console.log(`WARN  ignored provider console noise (${warnings.length})`);
  const failed = results.filter((item) => !item.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed. Evidence: ${OUT}`);
  writeFileSync(`${OUT}/results.json`, JSON.stringify({ base: BASE, results, errors, warnings }, null, 2));
  if (failed) process.exitCode = 1;
} finally {
  await browser.close();
}
