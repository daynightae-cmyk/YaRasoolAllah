/**
 * Hub facade contract — /mihrab mirrors the owner reference «واجهة القسم»
 * (mission §6-أ) with REAL data only.
 *
 * The facade keeps the owner's composition (progress card + niche + verse
 * leaf hero, five destination cards, journey strip, activity feed, section
 * description, library row, permanent player) while every number comes from
 * the visitor's own records: the hifz ledger, the shield store and the
 * institution store. No fabricated percentages, no invented activity, no red,
 * no emoji, 14px floor, 48px targets.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { APP_ROUTE_PAGES, isKnownAppRoute } from "../shared/app-routes";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const hub = read("client/src/visual-golden/pages/MihrabHubPage.tsx");
const hubCss = read("client/src/visual-golden/pages/mihrab-hub.module.css");
const playerCss = read("client/src/visual-golden/components/mihrab/mihrab-audio.module.css");
const shieldStore = read("client/src/visual-golden/lib/institution/shield-store.ts");

describe("hub facade composition (owner reference «واجهة القسم»)", () => {
  it("keeps the hero trio: progress card, niche, verse leaf", () => {
    assert.match(hub, /aria-label="تقدمي في الحفظ"/);
    assert.match(hub, /id="mihrab-title"[^>]*>محراب النور/);
    assert.match(hub, /aria-label="آية اليوم"/);
    assert.match(hubCss, /\.progressCard \{/);
    assert.match(hubCss, /\.niche \{/);
    assert.match(hubCss, /\.verseLeaf \{/);
  });

  it("lists the five destination cards with real routes", () => {
    for (const destination of [
      { id: "verse", href: "/daily-verse" },
      { id: "rewards", href: "/mihrab/fortress" },
      { id: "service", href: "/daily" },
      { id: "shield", href: "/mihrab/fortress/shield" },
      { id: "hifz", href: "/mihrab/hifz" },
    ]) {
      assert.ok(hub.includes(`id: "${destination.id}"`), `missing destination ${destination.id}`);
      assert.ok(hub.includes(`href: "${destination.href}"`), `missing href for ${destination.id}`);
      assert.equal(isKnownAppRoute(destination.href), true, `${destination.href} must be routed`);
    }
  });

  it("keeps the journey strip, activity feed and section description", () => {
    assert.match(hub, /رحلة القسم/);
    assert.match(hub, /أحدث النشاطات/);
    assert.match(hub, /وصف القسم/);
    assert.match(hub, /journey\.slice\(0, 3\)/);
  });

  it("keeps the permanent player and the governed library", () => {
    assert.match(hub, /<MihrabAudioPlayer/);
    assert.match(hub, /aria-label="مشغل التلاوة الدائم"/);
    assert.match(hub, /api\/content\/audio\/library/);
  });
});

describe("hub facade honesty (mission §6-أ: real data only)", () => {
  it("derives the hifz percentage from the ledger, never invents it", () => {
    assert.match(hub, /hifzMasteryPercent\(ledger\)/);
    assert.match(hub, /mastery === null \? "—"/);
    assert.match(hub, /readHifzLedger/);
    assert.match(hub, /sanitizeHifzLedger/);
  });

  it("reads the shield ward count from the shared store", () => {
    assert.match(hub, /loadShieldStore\(\)/);
    assert.match(hub, /shieldCheckedToday/);
    assert.match(shieldStore, /SHIELD_PROGRESS_KEY = "yra-mihrab-shield-v1"/);
  });

  it("shows only real journey events and reading progress", () => {
    assert.match(hub, /journey\.length === 0/);
    assert.match(hub, /لا نشاط بعد/);
    assert.match(hub, /readingResumeTarget\(reading\)/);
    assert.match(hub, /readingProgressPercent/);
  });

  it("never fabricates statistics or activity", () => {
    // No invented percentages, achievement counts or fabricated feed entries.
    for (const forbidden of ["75%", "98%", "28 ساعة", "12 إنجاز", "60%"]) {
      assert.ok(!hub.includes(forbidden), `fabricated figure ${forbidden} must not appear`);
    }
    assert.ok(!hub.includes("Math.random"), "no random figures");
  });

  it("stays within the typography and touch floors", () => {
    const below14 = [...hubCss.matchAll(/font(?:-size)?:\s*([^;]+);/g)]
      .map((match) => match[1])
      .filter((value) => /\b0\.(?:[0-7]\d*)rem\b/.test(value) && !/clamp\(/.test(value));
    assert.deepEqual(below14, [], "no font-size below 0.875rem (14px) is allowed");
    assert.match(hubCss, /min-block-size: var\(--mh-tap, 48px\)/);
    assert.match(playerCss, /min-block-size: var\(--mh-tap, 48px\)/);
    assert.match(hubCss, /@media \(prefers-reduced-motion: reduce\)/);
  });

  it("keeps every facade link routed (no soft 404)", () => {
    // The facade's links come from the WINGS/DESTINATIONS tables and a few
    // literal hrefs; every one must resolve to a real route.
    const hrefs = [
      ...[...hub.matchAll(/href="([^"]+)"/g)].map((m) => m[1]),
      ...[...hub.matchAll(/href=\{`([^`]+)`\}/g)].map((m) => m[1]),
      ...[...hub.matchAll(/href:\s*"([^"]+)"/g)].map((m) => m[1]),
    ].filter((href) => href.startsWith("/"));
    assert.ok(hrefs.length >= 8, `expected the facade tables, found ${hrefs.length}`);
    for (const href of hrefs) {
      const path = href.split("?")[0];
      assert.equal(isKnownAppRoute(path), true, `${href} must be a real route`);
    }
  });
});