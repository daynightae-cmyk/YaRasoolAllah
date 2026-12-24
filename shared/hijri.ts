/**
 * Hijri calendar helpers (B13) — Umm al-Qura conversion through the runtime
 * Intl API (`islamic-umalqura`), with the honest caveat that month starts
 * can differ by local moon sighting or authority. Nothing here is a ruling.
 */

export const HIJRI_MONTHS = [
  "محرم",
  "صفر",
  "ربيع الأول",
  "ربيع الآخر",
  "جمادى الأولى",
  "جمادى الآخرة",
  "رجب",
  "شعبان",
  "رمضان",
  "شوال",
  "ذو القعدة",
  "ذو الحجة",
] as const;

export const HIJRI_WEEKDAYS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"] as const;

export interface HijriParts {
  day: number;
  month: number;
  year: number;
}

const partsFormatter = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function utcNoon(date: Date): Date {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12));
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86400000);
}

export function hijriParts(date: Date = new Date()): HijriParts {
  const parts = partsFormatter.formatToParts(utcNoon(date));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { day: get("day"), month: get("month"), year: get("year") };
}

export function hijriMonthName(month: number): string {
  return HIJRI_MONTHS[((month - 1) % 12 + 12) % 12] ?? String(month);
}

/** Saturday-first weekday index (0 = السبت … 6 = الجمعة). */
export function weekdayIndex(date: Date): number {
  return (date.getUTCDay() + 1) % 7;
}

export interface HijriDayCell {
  day: number;
  weekday: number;
  gregorian: Date;
  isToday: boolean;
  isRamadan: boolean;
}

export interface HijriMonthView {
  year: number;
  month: number;
  monthName: string;
  days: HijriDayCell[];
  today: HijriDayCell | null;
}

/**
 * Builds the grid for the Hijri month containing `date` (Umm al-Qura).
 * Steps backward to the 1st of the month and forward through its days.
 */
export function hijriMonthView(date: Date = new Date()): HijriMonthView {
  const base = utcNoon(date);
  const todayParts = hijriParts(date);
  let cursor = base;
  let guard = 0;
  while (hijriParts(cursor).day > 1 && guard < 32) {
    cursor = addDays(cursor, -1);
    guard += 1;
  }
  const year = hijriParts(cursor).year;
  const month = hijriParts(cursor).month;
  const days: HijriDayCell[] = [];
  let todayCell: HijriDayCell | null = null;
  while (days.length < 32) {
    const parts = hijriParts(cursor);
    if (parts.month !== month || parts.year !== year) break;
    const isToday = parts.day === todayParts.day && parts.month === todayParts.month && parts.year === todayParts.year;
    const cell: HijriDayCell = {
      day: parts.day,
      weekday: weekdayIndex(cursor),
      gregorian: new Date(cursor.getTime()),
      isToday,
      isRamadan: parts.month === 9,
    };
    days.push(cell);
    if (isToday) todayCell = cell;
    cursor = addDays(cursor, 1);
  }
  return { year, month, monthName: hijriMonthName(month), days, today: todayCell };
}

/** Days until the next 1 Ramadan (0 when today is 1 Ramadan). */
export function daysUntilRamadan(date: Date = new Date()): number {
  const base = utcNoon(date);
  for (let offset = 0; offset < 400; offset += 1) {
    const parts = hijriParts(addDays(base, offset));
    if (parts.month === 9 && parts.day === 1) return offset;
  }
  return -1;
}

export interface SunanFast {
  id: string;
  name: string;
  note: string;
}

export const SUNAN_FASTING: readonly SunanFast[] = [
  { id: "shawwal", name: "ست شوال", note: "بعد العيد" },
  { id: "ashura", name: "عاشوراء", note: "10 محرم" },
  { id: "arafah", name: "عرفة", note: "9 ذو الحجة" },
  { id: "bayd", name: "الأيام البيض", note: "13 - 14 - 15" },
  { id: "mon-thu", name: "الاثنين والخميس", note: "من كل أسبوع" },
] as const;

/** Which of the known voluntary fasts fall on a given Hijri day (labels only). */
export function sunanForHijri(parts: HijriParts, gregorian: Date): string[] {
  const matches: string[] = [];
  if (parts.month === 10 && parts.day >= 2 && parts.day <= 7) matches.push("shawwal");
  if (parts.month === 1 && parts.day === 10) matches.push("ashura");
  if (parts.month === 12 && parts.day === 9) matches.push("arafah");
  if (parts.day === 13 || parts.day === 14 || parts.day === 15) matches.push("bayd");
  const weekday = weekdayIndex(utcNoon(gregorian));
  // Monday (index 2) and Thursday (index 5) in the Saturday-first week.
  if (weekday === 2 || weekday === 5) matches.push("mon-thu");
  return matches;
}