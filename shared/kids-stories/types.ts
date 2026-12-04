/**
 * Children's story content model.
 *
 * Every registered adaptation gets a full, individually written narrative —
 * not a one-line summary. Reading levels and reading times are DERIVED from
 * the measured text (see `storyReadingStats`), never hand-typed, so the label
 * on a card always matches the words inside the reader.
 *
 * Religious-content rules encoded here:
 * - a story must declare what kind of narrative it is (`narrativeKind`);
 * - every story carries a provenance note naming its basis;
 * - seerah/Quran retellings must never put invented dialogue in a prophet's
 *   mouth, and illustrations must never depict a prophet or companion.
 */

export type KidsReadingLevel = "early" | "growing" | "fluent";

export type KidsNarrativeKind =
  | "seerah_retelling"
  | "quranic_retelling"
  | "instructional"
  | "original_fiction"
  | "source_literacy";

export type KidsArtDirection = "paper-diorama" | "night-gouache" | "story-clay";

export type KidsStoryActivityKind = "notice" | "think" | "make";

export interface KidsStoryScene {
  /** Short scene title shown as a chapter heading in the reader. */
  headingAr: string;
  /** The scene itself. May contain several short sentences. */
  bodyAr: string;
}

export interface KidsStoryActivity {
  kind: KidsStoryActivityKind;
  promptAr: string;
}

export interface KidsStoryIllustration {
  /** Stable id used by the art provenance manifest. */
  artId: string;
  /** Public path of the original plate. */
  file: string;
  /** Accessible description of what is actually depicted. */
  altAr: string;
  direction: KidsArtDirection;
  /** Exact scene the plate must show — the visual-review checklist. */
  sceneAr: string;
}

export interface KidsStoryContent {
  adaptationId: string;
  narrativeKind: KidsNarrativeKind;
  readingLevel: KidsReadingLevel;
  /** Why this level fits this text (editorial justification, not a formula). */
  readingLevelRationaleAr: string;
  /** One-sentence hook for the card; never spoils the resolution. */
  hookAr: string;
  /** Provenance/limits note shown inside the reader. */
  provenanceNoteAr: string;
  scenes: KidsStoryScene[];
  activities: KidsStoryActivity[];
  illustration: KidsStoryIllustration;
}

export interface KidsReadingLevelSpec {
  labelAr: string;
  /** Words per minute used for the displayed estimate. */
  wordsPerMinute: number;
  minWords: number;
  maxWords: number;
  /** Maximum average sentence length (words) accepted for this level. */
  maxAverageSentenceWords: number;
}

export const KIDS_READING_LEVELS: Record<KidsReadingLevel, KidsReadingLevelSpec> = {
  early: {
    labelAr: "قراءة أولى",
    wordsPerMinute: 70,
    minWords: 110,
    maxWords: 240,
    maxAverageSentenceWords: 11,
  },
  growing: {
    labelAr: "قراءة نامية",
    wordsPerMinute: 100,
    minWords: 200,
    maxWords: 360,
    maxAverageSentenceWords: 16,
  },
  fluent: {
    labelAr: "قراءة متمكنة",
    wordsPerMinute: 130,
    minWords: 300,
    maxWords: 560,
    maxAverageSentenceWords: 20,
  },
};

export const KIDS_ART_DIRECTIONS: Record<KidsArtDirection, { labelAr: string; noteAr: string }> = {
  "paper-diorama": {
    labelAr: "ديوراما ورقية",
    noteAr: "طبقات ورق مقصوص، رملية وفيروزية وذهبية خافتة، بلا أشخاص.",
  },
  "night-gouache": {
    labelAr: "غواش ليلي",
    noteAr: "أزرق ليلي عميق وضوء ذهبي، بلا أشخاص.",
  },
  "story-clay": {
    labelAr: "طين الحكاية",
    noteAr: "طين ناعم بألوان كريمية ومريمية، أشياء وعوالم صغيرة بلا وجوه.",
  },
};

export const KIDS_NARRATIVE_KIND_LABELS: Record<KidsNarrativeKind, string> = {
  seerah_retelling: "إعادة سرد من السيرة",
  quranic_retelling: "إعادة سرد قرآنية",
  instructional: "قصة تعليمية",
  original_fiction: "حكاية أصلية",
  source_literacy: "تربية على المصادر",
};

const ARABIC_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;

/** Count words in a body of Arabic prose. */
export function countStoryWords(text: string): number {
  return text
    .replace(ARABIC_DIACRITICS, "")
    .trim()
    .split(/\s+/)
    .filter((word) => /[\u0621-\u064A0-9]/.test(word)).length;
}

/** Count sentences by terminal punctuation and paragraph breaks. */
export function countStorySentences(text: string): number {
  const parts = text
    .split(/[.؟!…؛]+|\n+/)
    .map((part) => part.trim())
    .filter((part) => countStoryWords(part) > 0);
  return Math.max(1, parts.length);
}

export interface KidsStoryReadingStats {
  words: number;
  sentences: number;
  averageSentenceWords: number;
  /** Rounded-up estimate at the declared level's measured pace. */
  estimatedMinutes: number;
  level: KidsReadingLevel;
  levelLabelAr: string;
}

/**
 * Derive the reading stats the UI displays. Reading time is an estimate and
 * is labelled as such; it is computed from the actual scene text.
 */
export function storyReadingStats(
  content: Pick<KidsStoryContent, "readingLevel" | "scenes">,
): KidsStoryReadingStats {
  const text = content.scenes.map((scene) => scene.bodyAr).join("\n");
  const words = countStoryWords(text);
  const sentences = countStorySentences(text);
  const spec = KIDS_READING_LEVELS[content.readingLevel];
  return {
    words,
    sentences,
    averageSentenceWords: Math.round((words / sentences) * 10) / 10,
    estimatedMinutes: Math.max(1, Math.ceil(words / spec.wordsPerMinute)),
    level: content.readingLevel,
    levelLabelAr: spec.labelAr,
  };
}

/** A stable, human-readable reading-time label. */
export function storyMinutesLabel(minutes: number): string {
  if (minutes <= 1) return "دقيقة واحدة تقريبًا";
  if (minutes === 2) return "دقيقتان تقريبًا";
  if (minutes <= 10) return `${minutes} دقائق تقريبًا`;
  return `${minutes} دقيقة تقريبًا`;
}
