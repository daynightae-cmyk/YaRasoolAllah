/**
 * B13 «رفيق الصيام والتقويم الهجري» — Hijri helper contract tests.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  HIJRI_MONTHS,
  daysUntilRamadan,
  hijriMonthName,
  hijriMonthView,
  hijriParts,
  sunanForHijri,
  weekdayIndex,
} from "../shared/hijri.js";

test("hijri parts come from the Umm al-Qura calendar", () => {
  assert.deepEqual(hijriParts(new Date(2025, 2, 1)), { day: 1, month: 9, year: 1446 });
  assert.deepEqual(hijriParts(new Date(2025, 5, 26)), { day: 1, month: 1, year: 1447 });
  assert.deepEqual(hijriParts(new Date(2026, 1, 18)), { day: 1, month: 9, year: 1447 });
  assert.deepEqual(hijriParts(new Date(2026, 11, 24)), { day: 15, month: 7, year: 1448 });
});

test("month names are the twelve standard Hijri months", () => {
  assert.equal(HIJRI_MONTHS.length, 12);
  assert.equal(hijriMonthName(9), "رمضان");
  assert.equal(hijriMonthName(1), "محرم");
  assert.equal(hijriMonthName(13), "محرم");
});

test("month view starts at day 1 and has 29 or 30 days", () => {
  const view = hijriMonthView(new Date(2026, 1, 20)); // mid Ramadan 1447
  assert.equal(view.month, 9);
  assert.equal(view.year, 1447);
  assert.equal(view.days[0].day, 1);
  assert.ok(view.days.length === 29 || view.days.length === 30, `got ${view.days.length}`);
  assert.equal(view.days[0].weekday, weekdayIndex(view.days[0].gregorian));
  for (let i = 1; i < view.days.length; i += 1) {
    assert.equal(view.days[i].day, view.days[i - 1].day + 1);
  }
  assert.equal(view.days.every((cell) => cell.isRamadan), true);
  assert.ok(view.today);
  assert.equal(view.today?.day, hijriParts(new Date(2026, 1, 20)).day);
});

test("a non-Ramadan month marks isRamadan false", () => {
  const view = hijriMonthView(new Date(2026, 11, 24)); // Rajab 1448
  assert.equal(view.month, 7);
  assert.equal(view.days.some((cell) => cell.isRamadan), false);
});

test("daysUntilRamadan counts to 1 Ramadan from a given day", () => {
  assert.equal(daysUntilRamadan(new Date(2026, 1, 18)), 0);
  assert.equal(daysUntilRamadan(new Date(2026, 1, 10)), 8);
  const fromDec = daysUntilRamadan(new Date(2026, 11, 24));
  assert.ok(fromDec > 0 && fromDec < 120, `unexpected countdown ${fromDec}`);
});

test("sunanForHijri maps the known voluntary fast days", () => {
  assert.deepEqual(sunanForHijri({ day: 10, month: 1, year: 1448 }, new Date(2026, 5, 25)).includes("ashura"), true);
  assert.deepEqual(sunanForHijri({ day: 9, month: 12, year: 1448 }, new Date(2026, 5, 25)).includes("arafah"), true);
  assert.deepEqual(sunanForHijri({ day: 4, month: 10, year: 1448 }, new Date(2026, 5, 25)).includes("shawwal"), true);
  assert.deepEqual(sunanForHijri({ day: 14, month: 3, year: 1448 }, new Date(2026, 5, 25)).includes("bayd"), true);
  // 2026-06-25 is a Thursday → الاثنين والخميس applies.
  assert.deepEqual(sunanForHijri({ day: 1, month: 1, year: 1448 }, new Date(2026, 5, 25)).includes("mon-thu"), true);
});