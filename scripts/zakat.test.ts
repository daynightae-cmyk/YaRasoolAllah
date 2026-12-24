/**
 * B14 «ميزان الزكاة» — zakat engine contract tests.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  NISAB_GOLD_GRAMS,
  NISAB_SILVER_GRAMS,
  ZAKAT_RATE,
  ZAKAT_SCHOOLS,
  computeZakat,
  zakatNisabBasis,
} from "../shared/zakat.js";

const base = {
  cash: 25000,
  goldGrams: 0,
  silverGrams: 0,
  tradeGoods: 10000,
  debts: 5000,
  goldPrice: 310,
  silverPrice: 3.9,
  school: "shafii" as const,
};

test("constants are the standard nisab and rate", () => {
  assert.equal(NISAB_GOLD_GRAMS, 85);
  assert.equal(NISAB_SILVER_GRAMS, 595);
  assert.equal(ZAKAT_RATE, 0.025);
  assert.equal(ZAKAT_SCHOOLS.length, 4);
});

test("nisab basis: silver for Hanafi, gold for the majority", () => {
  assert.equal(zakatNisabBasis("hanafi"), "silver");
  assert.equal(zakatNisabBasis("maliki"), "gold");
  assert.equal(zakatNisabBasis("shafii"), "gold");
  assert.equal(zakatNisabBasis("hanbali"), "gold");
});

test("computes total, net, nisab and due for the majority school", () => {
  const result = computeZakat(base);
  assert.equal(result.totalAssets, 35000);
  assert.equal(result.netWealth, 30000);
  assert.equal(result.nisabValue, 85 * 310); // 26350
  assert.equal(result.nisabBasis, "gold");
  assert.equal(result.eligible, true);
  assert.equal(result.zakatDue, Math.round(30000 * 0.025 * 100) / 100); // 750
});

test("hanafi school uses the silver nisab (595 g)", () => {
  const result = computeZakat({ ...base, school: "hanafi" });
  assert.equal(result.nisabValue, Math.round(595 * 3.9 * 100) / 100);
  assert.equal(result.nisabBasis, "silver");
  assert.equal(result.eligible, true);
  assert.equal(result.zakatDue, 750);
});

test("wealth below the nisab yields no zakat", () => {
  const result = computeZakat({ ...base, cash: 1000, tradeGoods: 0, debts: 0 });
  assert.equal(result.eligible, false);
  assert.equal(result.zakatDue, 0);
});

test("gold and silver holdings are valued into the total", () => {
  const result = computeZakat({ ...base, cash: 0, tradeGoods: 0, debts: 0, goldGrams: 100, silverGrams: 100 });
  assert.equal(result.goldValue, 31000);
  assert.equal(result.silverValue, 390);
  assert.equal(result.totalAssets, 31390);
  assert.equal(result.eligible, true);
});

test("debts never push net wealth below zero", () => {
  const result = computeZakat({ ...base, debts: 999999 });
  assert.equal(result.netWealth, 0);
  assert.equal(result.eligible, false);
  assert.equal(result.zakatDue, 0);
});

test("negative / non-finite inputs are cleaned to zero", () => {
  const result = computeZakat({ ...base, cash: -50, goldGrams: Number.NaN, debts: -10, goldPrice: -1, silverPrice: 0 });
  assert.equal(result.totalAssets, 10000);
  assert.equal(result.nisabValue, 0);
  assert.equal(result.eligible, false);
  assert.equal(result.zakatDue, 0);
});