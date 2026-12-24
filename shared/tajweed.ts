/**
 * «معمل التجويد» rule layer — deterministic analysis over the verbatim
 * Uthmani-min corpus text (Tanzil v1.1).
 *
 * What this is: a transparent, testable reader of the orthography. It marks
 * the classic rule positions that the Uthmani-min text lets us prove from the
 * letters themselves:
 *
 *  - غُنّة   : نّ / مّ (noon or meem carrying a shadda);
 *  - إدغام   : noon sākinah or tanween before يرملون;
 *  - إخفاء   : noon sākinah or tanween before the fifteen ikhfāʾ letters;
 *  - إقلاب   : noon sākinah or tanween before ب;
 *  - قلقلة   : ق ط ب ج د with no vowel (sākin) or at the end of the verse;
 *  - مدّ      : the small superscript alef (ٰ) of the Uthmani-min text.
 *
 * What this is NOT: a replacement for a teacher or for a licensed tajweed
 * edition. The text is never changed — segments are positions over the
 * original string. Definitions are the standard, agreed rules of Hafs ʿan
 * ʿĀṣim; the reference work for the rule science is recorded in the page
 * (التحديد في الإتقان والتجويد — أبو عمرو الداني، نسخة OpenITI).
 */

export type TajweedRuleId = "ghunnah" | "idgham" | "ikhfa" | "iqlab" | "qalqalah" | "madd";

export interface TajweedRule {
  id: TajweedRuleId;
  nameAr: string;
  /** Soft palette — never red. */
  color: string;
  /** One-line, textbook definition (standard Hafs rule). */
  shortAr: string;
}

export const TAJWEED_RULES: readonly TajweedRule[] = [
  {
    id: "ghunnah",
    nameAr: "غُنّة",
    color: "#7fd7e8",
    shortAr: "صوت أنفيّ يلزم عند تشديد النون أو الميم (نّ / مّ) بمقدار حركتين.",
  },
  {
    id: "idgham",
    nameAr: "إدغام",
    color: "#b9a6ff",
    shortAr: "إدخال النون الساكنة أو التنوين في أحد حروف (يرملون) بعدها.",
  },
  {
    id: "ikhfa",
    nameAr: "إخفاء",
    color: "#ffd27a",
    shortAr: "إخفاء النون الساكنة أو التنوين مع بقاء الغنّة قبل حروف الإخفاء الخمسة عشر.",
  },
  {
    id: "iqlab",
    nameAr: "إقلاب",
    color: "#ffb08a",
    shortAr: "قلب النون الساكنة أو التنوين ميمًا مخفاةً عند الباء.",
  },
  {
    id: "qalqalah",
    nameAr: "قلقلة",
    color: "#8fe3b0",
    shortAr: "اضطراب الصوت عند سكون أحد حروف (قطب جد) أو عند الوقف عليه.",
  },
  {
    id: "madd",
    nameAr: "مدّ",
    color: "#f4e3b0",
    shortAr: "إطالة الصوت بالألف الصغيرة (ٰ) في رسم المصحف؛ مقدارها حركتان في المدّ الطبيعي.",
  },
] as const;

export const TAJWEED_RULE_BY_ID: Record<TajweedRuleId, TajweedRule> = Object.fromEntries(
  TAJWEED_RULES.map((rule) => [rule.id, rule]),
) as Record<TajweedRuleId, TajweedRule>;

/** A highlighted span over the ORIGINAL verse string (never re-written). */
export interface TajweedSegment {
  start: number;
  end: number;
  rule: TajweedRuleId;
}

/** Invisible letters of the Uthmani-min text. */
const SHADDA = 0x0651;
const FATHA = 0x064e;
const DAMMA = 0x064f;
const KASRA = 0x0650;
const TANWEEN = new Set([0x064b, 0x064c, 0x064d]);
const SUPERSCRIPT_ALEF = 0x0670;

const NOON = 0x0646;
const MEEM = 0x0645;
const BEH = 0x0628;

/** يرملون */
const IDGHAM_LETTERS = new Set([0x064a, 0x0631, 0x0645, 0x0644, 0x0648, 0x0646]);
/** ص ذ ث ك ج ش ق س د ط ز ف ت ض ظ */
const IKHFA_LETTERS = new Set([
  0x0635, 0x0630, 0x062b, 0x0643, 0x062c, 0x0634, 0x0642, 0x0633, 0x062f,
  0x0637, 0x0632, 0x0641, 0x062a, 0x0636, 0x0638,
]);
/** ق ط ب ج د */
const QALQALAH_LETTERS = new Set([0x0642, 0x0637, 0x0628, 0x062c, 0x062f]);

interface LetterInfo {
  /** index in the JS string of the base letter */
  index: number;
  /** the base code point */
  cp: number;
  /** true when a shadda follows the base */
  shadda: boolean;
  /** true when a vowel (fatha/damma/kasra) follows */
  vowel: boolean;
  /** true when a tanween mark follows */
  tanween: boolean;
  /** end index (exclusive) of the letter + all its marks */
  end: number;
  /** true when a small superscript alef follows */
  superscriptAlef: boolean;
}

function isMark(cp: number): boolean {
  // Arabic harakat + Quranic annotation marks (0x064B–0x065F, 0x0670, 0x06D6–0x06ED, 0x0610–0x061A)
  return (
    (cp >= 0x064b && cp <= 0x065f) ||
    cp === 0x0670 ||
    (cp >= 0x0610 && cp <= 0x061a) ||
    (cp >= 0x06d6 && cp <= 0x06ed)
  );
}

function readLetters(text: string): LetterInfo[] {
  const letters: LetterInfo[] = [];
  let i = 0;
  while (i < text.length) {
    const cp = text.codePointAt(i)!;
    const step = cp > 0xffff ? 2 : 1;
    if (cp === 0x20 || isMark(cp)) {
      i += step;
      continue;
    }
    // Base letter: gather following marks.
    let j = i + step;
    let shadda = false;
    let vowel = false;
    let tanween = false;
    let superscriptAlef = false;
    while (j < text.length) {
      const m = text.codePointAt(j)!;
      if (!isMark(m)) break;
      if (m === SHADDA) shadda = true;
      if (m === FATHA || m === DAMMA || m === KASRA) vowel = true;
      if (TANWEEN.has(m)) tanween = true;
      if (m === SUPERSCRIPT_ALEF) superscriptAlef = true;
      j += m > 0xffff ? 2 : 1;
    }
    letters.push({ index: i, cp, shadda, vowel, tanween, end: j, superscriptAlef });
    i = j;
  }
  return letters;
}

/**
 * Analyze a verbatim verse string and return non-overlapping segments sorted
 * by position. Pure and deterministic — the same input always gives the same
 * marks.
 */
export function analyzeTajweed(text: string): TajweedSegment[] {
  if (!text) return [];
  const letters = readLetters(text);
  if (letters.length === 0) return [];

  const found: TajweedSegment[] = [];
  const push = (start: number, end: number, rule: TajweedRuleId) => {
    found.push({ start, end, rule });
  };

  for (let i = 0; i < letters.length; i += 1) {
    const letter = letters[i];
    const next = letters[i + 1] ?? null;

    // غنّة: نّ / مّ
    if ((letter.cp === NOON || letter.cp === MEEM) && letter.shadda) {
      push(letter.index, letter.end, "ghunnah");
      continue;
    }

    // نون ساكنة أو تنوين
    if (letter.cp === NOON && !letter.vowel && !letter.shadda && !letter.tanween) {
      if (next) {
        if (next.cp === BEH) push(letter.index, letter.end, "iqlab");
        else if (IDGHAM_LETTERS.has(next.cp)) push(letter.index, letter.end, "idgham");
        else if (IKHFA_LETTERS.has(next.cp)) push(letter.index, letter.end, "ikhfa");
      }
    } else if (letter.tanween && next) {
      if (next.cp === BEH) push(letter.index, letter.end, "iqlab");
      else if (IDGHAM_LETTERS.has(next.cp)) push(letter.index, letter.end, "idgham");
      else if (IKHFA_LETTERS.has(next.cp)) push(letter.index, letter.end, "ikhfa");
    }

    // قلقلة: حرف من قطب جد ساكن (بلا حركة) أو آخر حرف في الآية
    if (QALQALAH_LETTERS.has(letter.cp) && !letter.vowel && !letter.shadda) {
      const isLast = i === letters.length - 1;
      push(letter.index, letter.end, isLast ? "qalqalah" : "qalqalah");
    }

    // مدّ: الألف الصغيرة (ٰ) في الرسم العثماني
    if (letter.superscriptAlef) {
      push(letter.index, letter.end, "madd");
    }
  }

  // Keep the first rule per overlapping position, sorted by start.
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const result: TajweedSegment[] = [];
  let cursor = 0;
  for (const segment of found) {
    if (segment.start < cursor) continue;
    result.push(segment);
    cursor = segment.end;
  }
  return result;
}

/** Count segments per rule — used by the legend and the quiz. */
export function tajweedSummary(segments: readonly TajweedSegment[]): Record<TajweedRuleId, number> {
  const summary: Record<TajweedRuleId, number> = {
    ghunnah: 0,
    idgham: 0,
    ikhfa: 0,
    iqlab: 0,
    qalqalah: 0,
    madd: 0,
  };
  for (const segment of segments) summary[segment.rule] += 1;
  return summary;
}

/** Split the text into plain and rule-marked runs (text never changes). */
export interface TajweedRun {
  text: string;
  rule: TajweedRuleId | null;
}

export function splitTajweedRuns(text: string, segments: readonly TajweedSegment[]): TajweedRun[] {
  if (!text) return [];
  const runs: TajweedRun[] = [];
  let cursor = 0;
  for (const segment of segments) {
    if (segment.start > cursor) runs.push({ text: text.slice(cursor, segment.start), rule: null });
    runs.push({ text: text.slice(segment.start, segment.end), rule: segment.rule });
    cursor = segment.end;
  }
  if (cursor < text.length) runs.push({ text: text.slice(cursor), rule: null });
  return runs;
}