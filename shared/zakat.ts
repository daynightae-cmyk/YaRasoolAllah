/**
 * Zakat calculator engine (B14) — transparent, testable maths only.
 *
 * The engine implements the standard annual zakat on monetary wealth:
 *  - zakatable = cash + gold·price + silver·price + trade goods − debts;
 *  - nisab basis: silver (595 g) for the Hanafi school, gold (85 g) for the
 *    majority (Maliki/Shafi'i/Hanbali) — disclosed on the page;
 *  - zakat due = 2.5% of the zakatable net wealth when it reaches the nisab.
 *
 * This is NOT a fatwa: prices are entered by the user with their date, and
 * the page tells the visitor to ask a trusted fatwa body for special cases.
 */

export type ZakatSchool = "hanafi" | "maliki" | "shafii" | "hanbali";

export const NISAB_GOLD_GRAMS = 85;
export const NISAB_SILVER_GRAMS = 595;
export const ZAKAT_RATE = 0.025;

export const ZAKAT_SCHOOLS: { id: ZakatSchool; nameAr: string }[] = [
  { id: "hanafi", nameAr: "الحنفية" },
  { id: "maliki", nameAr: "المالكية" },
  { id: "shafii", nameAr: "الشافعية" },
  { id: "hanbali", nameAr: "الحنابلة" },
];

export interface ZakatInput {
  cash: number;
  goldGrams: number;
  silverGrams: number;
  tradeGoods: number;
  debts: number;
  /** Price of one gram of gold in the user's currency. */
  goldPrice: number;
  /** Price of one gram of silver in the user's currency. */
  silverPrice: number;
  school: ZakatSchool;
}

export interface ZakatResult {
  /** cash + gold value + silver value + trade goods (before debts). */
  totalAssets: number;
  goldValue: number;
  silverValue: number;
  /** totalAssets − debts, never below zero. */
  netWealth: number;
  /** The nisab value used for this school. */
  nisabValue: number;
  /** Which metal set the nisab for this school. */
  nisabBasis: "gold" | "silver";
  eligible: boolean;
  zakatDue: number;
}

function clean(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function zakatNisabBasis(school: ZakatSchool): "gold" | "silver" {
  return school === "hanafi" ? "silver" : "gold";
}

export function computeZakat(input: ZakatInput): ZakatResult {
  const cash = clean(input.cash);
  const goldGrams = clean(input.goldGrams);
  const silverGrams = clean(input.silverGrams);
  const tradeGoods = clean(input.tradeGoods);
  const debts = clean(input.debts);
  const goldPrice = clean(input.goldPrice);
  const silverPrice = clean(input.silverPrice);

  const goldValue = round2(goldGrams * goldPrice);
  const silverValue = round2(silverGrams * silverPrice);
  const totalAssets = round2(cash + goldValue + silverValue + tradeGoods);
  const netWealth = round2(Math.max(0, totalAssets - debts));
  const basis = zakatNisabBasis(input.school);
  const nisabValue = round2(basis === "gold" ? NISAB_GOLD_GRAMS * goldPrice : NISAB_SILVER_GRAMS * silverPrice);
  const eligible = nisabValue > 0 && netWealth >= nisabValue;
  const zakatDue = eligible ? round2(netWealth * ZAKAT_RATE) : 0;

  return { totalAssets, goldValue, silverValue, netWealth, nisabValue, nisabBasis: basis, eligible, zakatDue };
}