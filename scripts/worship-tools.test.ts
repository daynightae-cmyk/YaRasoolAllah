/**
 * Worship tools - pure contracts behind /prayer-guide, /qibla-compass and
 * /digital-tasbih.
 *
 * The pages are allowed to look rich, but their claims must remain measurable:
 * the prayer path reads the governed step dataset without reordering it, the
 * qibla helpers are geometry only, and the tasbih ledger refuses forged ids,
 * stale dates and negative counts. Nothing here invents a ruling, a reward or
 * a sacred text.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  PRAYER_GUIDE_COUNTS,
  PRAYER_GUIDE_STEPS,
} from "../client/src/data/prayerGuideData";
import {
  PRAYER_CATEGORY_ORDER,
  TASBIH_PRESETS,
  TASBIH_TARGETS,
  emptyTasbihDay,
  groupPrayerSteps,
  headingAlignment,
  neighbourPrayerStepId,
  normalizeDegrees,
  normalizeTasbihText,
  prayerProgressPercent,
  sanitizePrayerProgress,
  sanitizeTasbihDay,
  signedHeadingDelta,
  tasbihBeadLit,
  tasbihDayKey,
  tasbihPresetFor,
  tasbihProgress,
} from "../client/src/visual-golden/services/worship-tools";

describe("prayer path reads the governed dataset as-is", () => {
  it("groups every step exactly once, in category order", () => {
    const groups = groupPrayerSteps();
    assert.equal(groups.length, PRAYER_CATEGORY_ORDER.length);
    const flattened = groups.flatMap((group) => group.steps.map((step) => step.id));
    assert.equal(flattened.length, PRAYER_GUIDE_STEPS.length);
    assert.deepEqual(
      [...flattened].sort(),
      PRAYER_GUIDE_STEPS.map((step) => step.id).sort(),
      "grouping must not drop or duplicate a governed step",
    );
    assert.deepEqual(
      groups.map((group) => group.category),
      PRAYER_CATEGORY_ORDER,
      "the four themes must appear in their declared order",
    );
    for (const group of groups) {
      assert.ok(group.steps.length > 0, `${group.category} must not be empty`);
      assert.ok(group.meta.titleAr.length > 0);
      assert.ok(group.meta.hintAr.length > 0);
      const orders = group.steps.map((step) => step.order);
      assert.deepEqual(orders, [...orders].sort((a, b) => a - b), `${group.category} must keep numeric order`);
    }
  });

  it("reports the review state the dataset actually carries", () => {
    assert.equal(PRAYER_GUIDE_COUNTS.steps, PRAYER_GUIDE_STEPS.length);
    assert.equal(
      PRAYER_GUIDE_COUNTS.pendingReview,
      PRAYER_GUIDE_STEPS.filter((step) => step.reviewStatus === "pending_review").length,
    );
    assert.equal(
      PRAYER_GUIDE_COUNTS.pendingReview,
      PRAYER_GUIDE_STEPS.length,
      "the legacy import is still pending review; the page must say so",
    );
  });

  it("accepts only known ids, deduplicated and in dataset order", () => {
    assert.deepEqual(sanitizePrayerProgress(null), []);
    assert.deepEqual(sanitizePrayerProgress({}), []);
    assert.deepEqual(sanitizePrayerProgress(["10", "1", "1", "forged"]), ["1", "10"]);
    assert.deepEqual(sanitizePrayerProgress(PRAYER_GUIDE_STEPS.map((step) => step.id)).length, PRAYER_GUIDE_STEPS.length);
  });

  it("measures progress against the governed step count", () => {
    assert.equal(prayerProgressPercent([]), 0);
    assert.equal(prayerProgressPercent(PRAYER_GUIDE_STEPS.map((step) => step.id)), 100);
    assert.equal(prayerProgressPercent(["1", "2", "3", "4", "5"]), 50);
    assert.equal(prayerProgressPercent(["forged"]), 0);
  });

  it("wraps step navigation in both directions", () => {
    const first = PRAYER_GUIDE_STEPS[0].id;
    const last = PRAYER_GUIDE_STEPS[PRAYER_GUIDE_STEPS.length - 1].id;
    assert.equal(neighbourPrayerStepId(first, -1), last);
    assert.equal(neighbourPrayerStepId(last, 1), first);
    assert.equal(neighbourPrayerStepId("forged", 1), first);
  });
});

describe("qibla helpers are geometry, not devotion", () => {
  it("normalises any angle into [0, 360)", () => {
    assert.equal(normalizeDegrees(0), 0);
    assert.equal(normalizeDegrees(360), 0);
    assert.equal(normalizeDegrees(-90), 270);
    assert.equal(normalizeDegrees(450), 90);
    assert.equal(normalizeDegrees(Number.NaN), 0);
    assert.equal(normalizeDegrees(Number.POSITIVE_INFINITY), 0);
  });

  it("returns a signed shortest turn in (-180, 180]", () => {
    assert.equal(signedHeadingDelta(100, 350), 110);
    assert.equal(signedHeadingDelta(10, 350), 20);
    assert.equal(signedHeadingDelta(350, 10), -20);
    assert.equal(signedHeadingDelta(0, 180), 180);
    assert.equal(signedHeadingDelta(180, 0), 180);
  });

  it("aligns within the tolerance and names the shorter turn otherwise", () => {
    assert.equal(headingAlignment(100, 102), "aligned");
    assert.equal(headingAlignment(100, 95), "aligned");
    assert.equal(headingAlignment(100, 94), "turn-right");
    assert.equal(headingAlignment(100, 106), "turn-left");
    assert.equal(headingAlignment(350, 10), "turn-left");
    assert.equal(headingAlignment(10, 350), "turn-right");
  });
});

describe("tasbih chamber keeps an honest local ledger", () => {
  it("declares only the three offered session targets", () => {
    assert.deepEqual([...TASBIH_TARGETS], [33, 99, 100]);
    for (const preset of TASBIH_PRESETS) {
      assert.ok(TASBIH_TARGETS.includes(preset.target as (typeof TASBIH_TARGETS)[number]));
      assert.ok(preset.textAr.length > 0);
      assert.ok(preset.translation.length > 0, "each preset carries its English rendering");
    }
  });

  it("resolves the saved plain dhikr to its vocalized preset", () => {
    assert.equal(normalizeTasbihText("سُبْحَانَ  اللَّهِ"), "سبحان الله");
    for (const preset of TASBIH_PRESETS) {
      assert.equal(tasbihPresetFor(preset.textAr)?.id, preset.id);
      assert.equal(tasbihPresetFor(normalizeTasbihText(preset.textAr))?.id, preset.id);
    }
    assert.equal(tasbihPresetFor("سبحان الله")?.id, "subhan");
    assert.equal(tasbihPresetFor("   "), null);
    assert.equal(tasbihPresetFor("ذكر مخصص"), null);
  });

  it("counts rounds and remaining beads without inventing rewards", () => {
    assert.deepEqual(tasbihProgress(0, 33), { progress: 0, rounds: 0, remaining: 33 });
    assert.deepEqual(tasbihProgress(33, 33), { progress: 0, rounds: 1, remaining: 0 });
    assert.deepEqual(tasbihProgress(34, 33), { progress: 1, rounds: 1, remaining: 32 });
    assert.deepEqual(tasbihProgress(100, 100), { progress: 0, rounds: 1, remaining: 0 });
    assert.deepEqual(tasbihProgress(-5, 0), { progress: 0, rounds: 0, remaining: 1 });
  });

  it("maps the round onto at most 33 lit beads", () => {
    assert.equal(tasbihBeadLit(0, 33), 0);
    assert.equal(tasbihBeadLit(16, 33), 16);
    assert.equal(tasbihBeadLit(33, 33), 33);
    assert.equal(tasbihBeadLit(50, 100), 17);
    assert.ok(tasbihBeadLit(10_000, 99) <= 33);
  });

  it("drops a stale day and unknown or forged counters", () => {
    const today = new Date(2026, 11, 3);
    assert.equal(tasbihDayKey(today), "2026-12-3");
    assert.deepEqual(emptyTasbihDay(today), { date: "2026-12-3", totals: {}, rounds: {} });
    assert.deepEqual(sanitizeTasbihDay({ date: "2026-12-2", totals: { hamd: 9 } }, TASBIH_PRESETS, today), {
      date: "2026-12-3",
      totals: {},
      rounds: {},
    });
    assert.deepEqual(
      sanitizeTasbihDay(
        {
          date: "2026-12-3",
          totals: { hamd: 12.9, forged: 500, tahlil: -3 },
          rounds: { hamd: 1 },
        },
        TASBIH_PRESETS,
        today,
      ),
      { date: "2026-12-3", totals: { hamd: 12 }, rounds: { hamd: 1 } },
    );
    assert.deepEqual(sanitizeTasbihDay("forged", TASBIH_PRESETS, today), {
      date: "2026-12-3",
      totals: {},
      rounds: {},
    });
  });
});

describe("tasbih page never becomes a horizontal scroll container", () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const pageDir = join(repoRoot, "client/src/visual-golden/pages");
  const css = readFileSync(join(pageDir, "DigitalTasbihPage.module.css"), "utf8");
  const tsx = readFileSync(join(pageDir, "DigitalTasbihPage.tsx"), "utf8");

  it("clips the page instead of hiding overflow on a scroll container", () => {
    assert.match(css, /\.page\s*\{[^}]*overflow-x:\s*clip;/);
    assert.doesNotMatch(css, /\.page\s*\{[^}]*overflow-x:\s*hidden;/);
  });

  it("keeps the bleeding aurora inside its own clipping backdrop", () => {
    assert.match(css, /\.backdrop\s*\{[^}]*overflow:\s*hidden;/);
    assert.match(tsx, /className=\{styles\.backdrop\}[\s\S]*?className=\{styles\.aurora\}/);
  });

  it("clips the orb's rotated bead slots on phones", () => {
    const mobile = css.slice(css.indexOf("@media (max-width: 640px)"));
    assert.match(mobile, /\.orb\s*\{[^}]*overflow:\s*clip;[^}]*overflow-clip-margin:\s*22px;/);
  });
});
