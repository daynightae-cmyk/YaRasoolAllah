import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";

// The mushaf is a paper book: a desk shows a spread (two leaves), a phone shows
// one whole leaf. The verse block never scrolls, so the DOM only holds the pages
// currently on the desk — asserting "7 buttons in the DOM" was wrong on phones.
const base = process.env.VISUAL_BASE_URL ?? "http://localhost:3000";
const output = "artifacts/evidence/mushaf-recovery";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });

const readLeaves = (page) => page.evaluate(() => {
  const mushaf = globalThis.document.querySelector('[data-visual="quran-mushaf"]');
  if (!mushaf) return null;
  const leaves = [...mushaf.querySelectorAll("[data-quran-page]")];
  // `scrollHeight` cannot answer this: the verse block is `flex: 1` with
  // `overflow: hidden`, so its scroll box is always the padded box. The honest
  // test is whether every row sits inside the block's padding box — the bottom
  // padding is reserved for the folio, so ink there is not clipped.
  const overflows = (verses) => {
    const kids = [...verses.children];
    if (!kids.length) return false;
    const box = verses.getBoundingClientRect();
    const cs = globalThis.getComputedStyle(verses);
    const top = box.top + parseFloat(cs.paddingTop || "0");
    const bottom = box.bottom - parseFloat(cs.paddingBottom || "0");
    const rows = kids.map((kid) => kid.getBoundingClientRect());
    return Math.min(...rows.map((row) => row.top)) < top - 0.5
      || Math.max(...rows.map((row) => row.bottom)) > bottom + 0.5;
  };
  return {
    verseCount: Number(mushaf.getAttribute("data-verse-count") ?? 0),
    pageCount: Number(mushaf.getAttribute("data-page-count") ?? 0),
    spreadCount: Number(mushaf.getAttribute("data-spread-count") ?? 0),
    leaves: leaves.map((leaf) => {
      const verses = leaf.querySelector('[class*="_verses_"]');
      return {
        side: leaf.getAttribute("data-quran-page"),
        ayahs: leaf.querySelectorAll("[data-ayah]").length,
        fit: verses?.getAttribute("data-mushaf-fit") ?? null,
        clipped: verses ? overflows(verses) : null,
      };
    }),
  };
});

const results = [];
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: "reduce", hasTouch: width === 390 });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${base}/quran?surah=1&ayah=1&door=0&ceremony=0`);
    const mushaf = page.locator('[data-visual="quran-mushaf"]');
    await mushaf.waitFor({ timeout: 60000 });
    assert.equal(await mushaf.count(), 1);
    assert.equal(await mushaf.locator('[data-visual="quran-spread"]').count(), 1);
    // Fitting runs after web fonts land, so wait for the rendered page to be
    // settled instead of sampling a pre-fit frame.
    await page.waitForFunction(() => {
      const leaves = [...globalThis.document.querySelectorAll('[data-visual="quran-mushaf"] [data-quran-page]')];
      const overflows = (verses) => {
        const kids = [...verses.children];
        if (!kids.length) return true;
        const box = verses.getBoundingClientRect();
        const cs = globalThis.getComputedStyle(verses);
        const top = box.top + parseFloat(cs.paddingTop || "0");
        const bottom = box.bottom - parseFloat(cs.paddingBottom || "0");
        const rows = kids.map((kid) => kid.getBoundingClientRect());
        return Math.min(...rows.map((row) => row.top)) < top - 0.5
          || Math.max(...rows.map((row) => row.bottom)) > bottom + 0.5;
      };
      return leaves.length > 0 && leaves.every((leaf) => {
        const verses = leaf.querySelector('[class*="_verses_"]');
        return verses && verses.querySelectorAll("[data-ayah]").length > 0
          && verses.hasAttribute("data-mushaf-fit") && !overflows(verses);
      });
    }, { timeout: 30000 }).catch(() => {});
    const opening = await readLeaves(page);
    assert.ok(opening, "the mushaf publishes its own counts");
    assert.equal(opening.verseCount, 7, "Al-Fatiha has seven verses");
    assert.equal(opening.leaves.length, width <= 640 ? 1 : 2, "a phone shows one leaf, a desk a spread");
    for (const leaf of opening.leaves) {
      assert.ok(leaf.ayahs > 0, "every visible leaf carries verses");
      assert.equal(leaf.clipped, false, "no visible leaf clips its text");
    }
    await mushaf.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${output}/opening-${width}.png`, clip: await mushaf.boundingBox() ?? undefined });
    await page.goto(`${base}/quran?surah=2&ayah=1&door=0&ceremony=0`);
    await mushaf.waitFor({ timeout: 60000 });
    const book = mushaf.getByRole("group");
    const first = await mushaf.locator('[data-quran-page="right"] [data-ayah]').first().getAttribute("data-ayah");
    await book.focus();
    await book.press("PageDown");
    await page.waitForFunction((previous) => globalThis.document.querySelector('[data-quran-page="right"] [data-ayah]')?.getAttribute("data-ayah") !== previous, first);
    const next = await mushaf.locator('[data-quran-page="right"] [data-ayah]').first().getAttribute("data-ayah");
    assert.notEqual(first, next);
    await book.focus();
    await book.press("PageUp");
    await page.waitForFunction((expected) => globalThis.document.querySelector('[data-quran-page="right"] [data-ayah]')?.getAttribute("data-ayah") === expected, first);
    await mushaf.locator('[data-quran-page="right"] [data-ayah]').first().click();
    assert.equal(await mushaf.locator('[data-quran-page="right"] [data-ayah]').first().getAttribute("aria-pressed"), "true");
    if (width === 390) {
      const corner = mushaf.locator('[data-page-corner="next"]');
      await corner.scrollIntoViewIfNeeded();
      const bounds = await corner.boundingBox();
      assert.ok(bounds);
      const x = bounds.x + bounds.width / 2;
      const y = bounds.y + bounds.height / 2;
      const cdp = await context.newCDPSession(page);
      // RTL book: the next corner sits at the bottom-left and is dragged toward
      // the right to flip the leaf forward. Dragging left is a cancelled turn.
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + 85, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForFunction((expected) => globalThis.document.querySelector('[data-quran-page="right"] [data-ayah]')?.getAttribute("data-ayah") === expected, next);
      assert.equal(await mushaf.locator('[data-quran-page="right"] [data-ayah]').first().getAttribute("data-ayah"), next);
      await cdp.detach();
    }
    await mushaf.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${output}/reading-${width}.png`, clip: await mushaf.boundingBox() ?? undefined });
    assert.deepEqual(errors, []);
    results.push({
      width,
      singleMushaf: true,
      verseCount: opening.verseCount,
      pageCount: opening.pageCount,
      spreadCount: opening.spreadCount,
      visibleLeaves: opening.leaves.map((leaf) => leaf.side),
      noClippedLeaves: opening.leaves.every((leaf) => leaf.clipped === false),
      first,
      next,
      keyboardForwardBack: true,
      ayahSelection: true,
      touchCornerSingleTurn: width === 390 ? true : "not applicable",
      errors,
    });
    await context.close();
  }

  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: "no-preference" });
  const page = await context.newPage();
  await page.goto(`${base}/quran?surah=2&ayah=1&door=0&ceremony=0`);
  const mushaf = page.locator('[data-visual="quran-mushaf"]');
  await mushaf.waitFor({ timeout: 60000 });
  assert.equal(await mushaf.getAttribute("data-reduced-motion"), "false");
  const first = await mushaf.locator('[data-quran-page="right"] [data-ayah]').first().getAttribute("data-ayah");
  await mushaf.evaluate((element) => {
    globalThis.mushafRotationSamples = [];
    globalThis.mushafHiddenFocusableCount = 0;
    globalThis.mushafRotationObserver = new globalThis.MutationObserver(() => {
      const leaf = element.querySelector('[data-visual="quran-turning-leaf"]');
      if (!leaf) return;
      globalThis.mushafHiddenFocusableCount = Math.max(globalThis.mushafHiddenFocusableCount, Array.from(leaf.querySelectorAll("button")).filter((button) => button.tabIndex >= 0).length);
      const transform = globalThis.getComputedStyle(leaf).transform;
      if (Math.abs(new globalThis.DOMMatrix(transform).m13) > 0.02 && leaf.getBoundingClientRect().width > 1) globalThis.mushafRotationSamples.push(transform);
    });
    globalThis.mushafRotationObserver.observe(element, { subtree: true, attributes: true, childList: true });
  });
  await mushaf.getByRole("group").focus();
  await mushaf.getByRole("group").press("PageDown");
  const leaf = mushaf.locator('[data-visual="quran-turning-leaf"]');
  await page.waitForFunction(() => globalThis.mushafRotationSamples.length > 0);
  const transform = await page.evaluate(() => {
    globalThis.mushafRotationObserver.disconnect();
    return globalThis.mushafRotationSamples[0];
  });
  assert.ok(transform.startsWith("matrix3d("));
  assert.equal(await page.evaluate(() => globalThis.mushafHiddenFocusableCount), 0);
  await leaf.waitFor({ state: "detached" });
  const afterTurn = await mushaf.locator('[data-quran-page="right"] [data-ayah]').first().getAttribute("data-ayah");
  assert.notEqual(afterTurn, first);
  const corner = mushaf.locator('[data-page-corner="next"]');
  await corner.scrollIntoViewIfNeeded();
  const bounds = await corner.boundingBox();
  assert.ok(bounds);
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  // RTL: forward is a drag toward the right, matching the touch path above.
  await page.mouse.move(bounds.x + bounds.width + 220, bounds.y + bounds.height / 2, { steps: 8 });
  assert.equal(await leaf.count(), 1);
  await page.mouse.up();
  await leaf.waitFor({ state: "detached" });
  const afterDrag = await mushaf.locator('[data-quran-page="right"] [data-ayah]').first().getAttribute("data-ayah");
  assert.notEqual(afterDrag, afterTurn);
  results.push({ fullMotion: true, leafTransform: transform, first, afterTurn, afterDrag, pointerDrag: true });
  await context.close();
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
