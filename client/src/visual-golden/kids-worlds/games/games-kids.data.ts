/**
 * Kids Worlds — Games («سوق القافلة») data layer (K6).
 *
 * Four market stalls, each a real little game:
 *  - «ذاكرة السوق»: a memory match deck of market motifs (pure logic).
 *  - «ألغاز القافلة»: questions built by `buildKidsQuiz` from the governed
 *    Quran chapter metadata (real names, real ayah counts) - never invented.
 *  - «حروف السوق»: the first letter of each word of a verbatim ayah
 *    (سورة الإخلاص) with the option bank taken from the same verse's words.
 *  - «سلة التمر»: date seeds equal to a surah's real ayah count; the child
 *    collects them and the caption names the counted fact from the registry.
 *
 * R2: every religious string is read from the governed corpus/registry;
 * nothing here authors sacred text. R1: motifs are objects only.
 * Zero network: all data is local and static.
 */
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { UTHMANI_VERSES } from "@/data/quranCorpus";
import { registerLearnLine } from "../core/learn-lines";

export type GamesMotif = "date" | "lantern" | "basket" | "jar" | "saddle" | "flag";

/** The six memory pairs: a motif id and its Arabic name. */
export const MEMORY_MOTIFS: readonly { id: GamesMotif; nameAr: string }[] = [
  { id: "date", nameAr: "تمرة" },
  { id: "lantern", nameAr: "فانوس" },
  { id: "basket", nameAr: "سلة" },
  { id: "jar", nameAr: "جرة" },
  { id: "saddle", nameAr: "سرج" },
  { id: "flag", nameAr: "راية" },
];

/**
 * Deterministic memory deck: each motif twice, ordered by a fixed LCG walk
 * (seeded, no Math.random) so the same child sees the same deck on reload
 * and tests can assert it exactly.
 */
export function memoryDeck(): GamesMotif[] {
  const deck: GamesMotif[] = [...MEMORY_MOTIFS.map((m) => m.id), ...MEMORY_MOTIFS.map((m) => m.id)];
  let state = 6;
  const next = () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    const a = deck[i]!;
    deck[i] = deck[j]!;
    deck[j] = a;
  }
  return deck;
}

/**
 * The letter stall's verse: every word verbatim from سورة الإخلاص ١١٢:١.
 * The stored first ayah includes the basmala prefix (the corpus keeps it
 * verbatim), so the rounds cover every word of the stored text.
 */
export const LETTER_VERSE_REF = "112:1";

export interface LetterRound {
  /** The verbatim word from the governed corpus. */
  word: string;
  /** Base first letter (marks removed) - the correct option. */
  first: string;
  /** Deterministic option bank: the distinct first letters of the verse's words. */
  options: string[];
}

const ARABIC_MARKS = /[\u064B-\u065F\u06D6-\u06ED\u0670\u0640]/g;

/** Remove diacritics/tatweel so letters can be compared as written bases. */
export function baseText(value: string): string {
  return value.replace(ARABIC_MARKS, "");
}

/** The four letter rounds derived from the verbatim verse (throws if broken). */
export function letterRounds(): LetterRound[] {
  const verse = UTHMANI_VERSES[LETTER_VERSE_REF];
  if (!verse) throw new Error(`games kids binding broken: missing verse ${LETTER_VERSE_REF}`);
  const words = verse.split(/\s+/).filter(Boolean);
  if (words.length < 3) throw new Error("games kids binding broken: verse has too few words");
  const options = [...new Set(words.map((word) => baseText(word)[0] ?? ""))].filter(Boolean);
  if (options.length < 3) throw new Error("games kids binding broken: too few distinct letters");
  return words
    .map((word) => ({ word, first: baseText(word)[0] ?? "", options }))
    .filter((round) => round.first);
}

/**
 * The date-counting stall: the real ayah count of one small surah, chosen
 * from the ledger's own completion count (never random, never typed).
 * Only chapters small enough for a child to count.
 */
export const COUNT_SURAHS = [112, 108, 103, 1] as const;

export interface CountTarget {
  surah: number;
  surahNameAr: string;
  ayahCount: number;
}

export function countTarget(completedStalls: number): CountTarget {
  const surah = COUNT_SURAHS[completedStalls % COUNT_SURAHS.length]!;
  const chapter = QURAN_CHAPTERS.find((item) => item.number === surah);
  if (!chapter) throw new Error(`games kids binding broken: missing chapter ${surah}`);
  return { surah, surahNameAr: chapter.arabicName, ayahCount: chapter.ayahCount };
}

export type StallId = "memory" | "riddles" | "letters" | "dates";
export const STALL_IDS: readonly StallId[] = ["memory", "riddles", "letters", "dates"];

export interface Stall {
  id: StallId;
  nameAr: string;
  motif: GamesMotif;
}

export const STALLS: readonly Stall[] = [
  { id: "memory", nameAr: "ذاكرة السوق", motif: "basket" },
  { id: "riddles", nameAr: "ألغاز القافلة", motif: "lantern" },
  { id: "letters", nameAr: "حروف السوق", motif: "flag" },
  { id: "dates", nameAr: "سلة التمر", motif: "date" },
];

export function getStall(id: string): Stall | null {
  return STALLS.find((stall) => stall.id === id) ?? null;
}

/** Reward refs: one per stall, so uniq refs are the real completion set. */
export const stallRef = (id: string) => `stall:${id}`;

export const SECRET_STALL_REF = "secret-stall";
export const SECRET_UNLOCK_COUNT = 4;

/** Arabic-Indic digits for every rendered number (mirrors the other worlds). */
export function arabicDigits(value: number): string {
  return String(value).replace(/[0-9]/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]!);
}

registerLearnLine("games", (kind, ref) => {
  if (kind === "game.won" && ref.startsWith("stall:")) {
    const stall = getStall(ref.slice("stall:".length));
    return stall ? `لعبتَ في كشك «${stall.nameAr}» وفزت.` : null;
  }
  if (kind === "game.tried" && ref.startsWith("stall:")) {
    const stall = getStall(ref.slice("stall:".length));
    return stall ? `جرّبتَ لعبة «${stall.nameAr}».` : null;
  }
  if (kind === "map.completed" && ref === SECRET_STALL_REF) {
    return "اكتشفتَ الكشك السري بعد الفوز في أربعة أكشاك.";
  }
  return null;
});
