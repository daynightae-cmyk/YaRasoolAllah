/**
 * «محراب النور» content charter guard (master doc Ch. 1, addendum §3).
 *
 * What this module owns:
 * - the six content grades (`content_status`), and the rule that only the
 *   first three are ever shown to a visitor;
 * - the list of banned phrases (diagnosis, possession/sihr/ayn claims,
 *   guaranteed reward, fear-driven wording, fabricated counters);
 * - the ruqyah intent allow-list (no diagnosis options) and the grounding
 *   conditions that must be acknowledged before the ruqyah player opens.
 *
 * `scripts/content-charter.test.ts` runs the banned-phrase scan over every
 * shipped source file so a violation fails CI before it reaches a screen.
 */

export const CONTENT_STATUSES = [
  "verified",
  "licensed_asset",
  "original_reviewed",
  "needs_review",
  "source_required",
  "rejected",
] as const;

export type ContentStatus = (typeof CONTENT_STATUSES)[number];

/** The only grades a visitor may ever see. */
export const SHOWABLE_STATUSES: readonly ContentStatus[] = [
  "verified",
  "licensed_asset",
  "original_reviewed",
];

export function isShowableStatus(status: string): boolean {
  return (SHOWABLE_STATUSES as readonly string[]).includes(status);
}

/** Valid ages bands for a child profile (KNOUX learning worlds). */
export const AGE_BANDS = ["4-6", "7-9", "10-12"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

/**
 * The ruqyah intent picker. Only these four — explicitly no possession,
 * sihr, ayn or any other diagnostic option (addendum §3).
 */
export const RUQYAH_INTENTS = [
  "illness",
  "before_sleep",
  "pain_spot",
  "morning_evening",
] as const;
export type RuqyahIntent = (typeof RUQYAH_INTENTS)[number];

/** The three grounding statements a guardian must acknowledge first. */
export const RUQYAH_GROUNDING_KEYS = [
  "not_a_diagnosis",
  "not_a_replacement_for_treatment",
  "seek_specialist_first",
] as const;

/** Fixed closing invocation after a ruqyah sitting (addendum §3). */
export const RUQYAH_CLOSING = "نسأل الله العافية";

/** Fixed phrase shown on the adult gate (addendum §3). */
export const RUQYAH_ADULT_GATE = "هذا الركن للكبار فقط";

/**
 * Banned phrase families. Each entry carries an Arabic pattern family and the
 * English equivalent. Matching is lowercase, whitespace-normalised, and
 * Arabic-letter normalised (أ/إ/آ -> ا، ى -> ي، ة -> ه، diacritics stripped)
 * so a diacritic or alef variation cannot smuggle a banned claim through.
 */
export interface BannedPhraseFamily {
  id: string;
  description: string;
  patterns: string[];
}

export const BANNED_PHRASE_FAMILIES: BannedPhraseFamily[] = [
  {
    id: "diagnosis",
    description: "Diagnosing or asserting possession / sihr / ayn about a person",
    patterns: [
      "فيك مس",
      "عندك مس",
      "ممسوس",
      "معيون",
      "مصاب بعين",
      "عين حاسد",
      "أنت مسحور",
      "انتَ مسحور",
      "عليك سحر",
      "التشخيص",
    ],
  },
  {
    id: "exorcism",
    description: "Exorcism instructions, reciting over someone, or commanding jinn",
    patterns: [
      "أخرج الجن",
      "طرد الجن",
      "استخراج الجن",
      "رقية على المريض",
      "اقرأ عليه",
      "تحصين المريض",
      "يا أيتها الجن",
    ],
  },
  {
    id: "guarantee",
    description: "Guaranteed cure, guaranteed reward or guaranteed outcome",
    patterns: [
      "مضمون الشفاء",
      "يشفي 100",
      "شفاء أكيد",
      "ضمان الشفاء",
      "أجر مضمون",
      "ستكسب",
      "ربح مضمون",
      "مضمون لك",
      "بإذن الله سيشفى",
      "سيشفى 100",
    ],
  },
  {
    id: "fear",
    description: "Fear-driven wording that threatens the child",
    patterns: [
      "ستصاب",
      "سيمسك",
      "راح يجيك",
      "سيلحق بك",
      "بدون الذكر ستخسر",
      "إن لم تقرأ ستندم",
    ],
  },
  {
    id: "fake_counter",
    description: "Fabricated social proof: fake view counts, ratings or download totals",
    patterns: [
      "عدد المشاهدات",
      "عدد التحميلات",
      "تقييم المستخدمين",
      "آراء المستخدمين",
      "الأكثر استماعا",
      "ملايين الاستماع",
      "أكثر من مليون",
      "5 نجوم من",
    ],
  },
];

/** Normalises Arabic variants and whitespace for phrase matching. */
export function normalizeForCharter(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[\u200C-\u200F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface CharterViolation {
  familyId: string;
  pattern: string;
  line: number;
  excerpt: string;
}

/** Finds every banned phrase in a source file's text. */
export function scanBannedPhrases(text: string): CharterViolation[] {
  const violations: CharterViolation[] = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const normalized = normalizeForCharter(raw);
    for (const family of BANNED_PHRASE_FAMILIES) {
      for (const pattern of family.patterns) {
        const needle = normalizeForCharter(pattern);
        if (needle.length > 0 && normalized.includes(needle)) {
          violations.push({
            familyId: family.id,
            pattern,
            line: index + 1,
            excerpt: raw.trim().slice(0, 140),
          });
        }
      }
    }
  }
  return violations;
}

/**
 * Filters a list of rows down to the showable grades only. Every read route
 * for mihrab content goes through this so a `needs_review` / `source_required`
 * / `rejected` row can never leak into a public response.
 */
export function showableOnly<T extends { status: string }>(rows: readonly T[]): T[] {
  return rows.filter((row) => isShowableStatus(row.status));
}
