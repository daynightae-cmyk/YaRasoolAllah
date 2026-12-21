/**
 * Kids Worlds — Quran («واحة الحروف») data layer (K4).
 *
 * R2 contract: NOTHING here is authored religious text. Every verse shown in
 * a surah card is read verbatim from the bundled governed Tanzil Uthmani-min
 * corpus (`UTHMANI_VERSES`), and every surah name / ayah count is read from
 * the shared chapter registry (`QURAN_CHAPTERS`).
 *
 * D-AUTO-2 / D-AUTO-10: zero network. The corpus is a local static asset, so
 * the oasis works offline and the safety scan never sees a fetch.
 *
 * A broken binding (missing chapter or missing verse) throws at module load
 * instead of painting a gap; card lookups return null rather than inventing.
 */
import { QURAN_CHAPTERS, type QuranChapter } from "@shared/quranChapters";
import { QURAN_SOURCE, UTHMANI_VERSES } from "@/data/quranCorpus";
import { registerLearnLine } from "../core/learn-lines";

export interface QuranGateSeed {
  readonly surah: number;
  /** Garden path coordinate on the 1000x600 schematic oasis viewBox. */
  readonly x: number;
  readonly y: number;
}

/**
 * The six short surahs of the oasis, in mushaf order, placed along a garden
 * path that starts on the right (RTL reading) and winds left.
 */
const QURAN_GATE_SEEDS: readonly QuranGateSeed[] = [
  { surah: 1, x: 860, y: 440 },
  { surah: 103, x: 720, y: 300 },
  { surah: 108, x: 580, y: 430 },
  { surah: 112, x: 440, y: 280 },
  { surah: 113, x: 300, y: 420 },
  { surah: 114, x: 160, y: 290 },
];

export interface QuranGate {
  /** Stable gate id — the surah number as a string. */
  id: string;
  surah: number;
  /** Surah name, verbatim from the governed chapter registry. */
  nameAr: string;
  /** Ayah count, verbatim from the governed chapter registry. */
  ayahCount: number;
  /** Garden path coordinate (viewBox 1000x600). */
  x: number;
  y: number;
  /** Position along the garden path, 1-based in mushaf order. */
  order: number;
}

function chapterOf(surah: number): QuranChapter | undefined {
  return QURAN_CHAPTERS.find((chapter) => chapter.number === surah);
}

function verseText(surah: number, ayah: number): string | null {
  const text = UTHMANI_VERSES[`${surah}:${ayah}`];
  return typeof text === "string" && text.length > 0 ? text : null;
}

/**
 * The garden gates: names and ayah counts always come from the governed
 * chapter registry, and every verse the gate will show must exist in the
 * corpus. A broken binding throws here instead of rendering a gap.
 */
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Arabic-Indic digits for child-facing numbers (display only, never a counter). */
export function arabicDigits(value: number): string {
  return String(value).replace(/\d/g, (digit) => AR_DIGITS[Number(digit)] ?? digit);
}

export const QURAN_GATES: QuranGate[] = QURAN_GATE_SEEDS.map((seed, index) => {
  const chapter = chapterOf(seed.surah);
  if (!chapter) {
    throw new Error(`quran kids gate binding broken: missing chapter ${seed.surah}`);
  }
  for (let ayah = 1; ayah <= chapter.ayahCount; ayah += 1) {
    if (!verseText(seed.surah, ayah)) {
      throw new Error(`quran kids gate binding broken: missing verse ${seed.surah}:${ayah}`);
    }
  }
  return {
    id: String(seed.surah),
    surah: seed.surah,
    nameAr: chapter.arabicName,
    ayahCount: chapter.ayahCount,
    x: seed.x,
    y: seed.y,
    order: index + 1,
  };
});

export interface QuranVerseView {
  surah: number;
  ayah: number;
  /** Verbatim Uthmani text from the corpus — never edited. */
  text: string;
}

export interface QuranSurahView {
  surah: number;
  nameAr: string;
  ayahCount: number;
  revelationType: QuranChapter["revelationType"];
  verses: QuranVerseView[];
  /** Verbatim attribution string from the governed corpus source record. */
  attributionAr: string;
}

/**
 * The reading view of a gate surah. Returns null when the surah is not one
 * of the oasis gates or a governed record is missing (never invents).
 */
export function getGateSurah(surah: number): QuranSurahView | null {
  if (!QURAN_GATES.some((gate) => gate.surah === surah)) return null;
  const chapter = chapterOf(surah);
  if (!chapter) return null;
  const verses: QuranVerseView[] = [];
  for (let ayah = 1; ayah <= chapter.ayahCount; ayah += 1) {
    const text = verseText(surah, ayah);
    if (!text) return null;
    verses.push({ surah, ayah, text });
  }
  return {
    surah,
    nameAr: chapter.arabicName,
    ayahCount: chapter.ayahCount,
    revelationType: chapter.revelationType,
    verses,
    attributionAr: QURAN_SOURCE.attributionAr,
  };
}

/**
 * The gate phrase: the opening ayah of the governed corpus, verbatim. It is
 * the first ayah of سورة الفاتحة as stored in `UTHMANI_VERSES["1:1"]`;
 * returns null rather than a typed fallback.
 */
export function getGatePhrase(): string | null {
  return verseText(1, 1);
}

export interface QuranWordTile {
  /** `${surah}:${ayah}:${index}` — stable identity inside the real verse. */
  id: string;
  /** Verbatim word from the corpus — never edited. */
  text: string;
  /** 0-based position in the real ayah. */
  position: number;
}

export interface QuranWordChallenge {
  surah: number;
  ayah: number;
  /** Verbatim full ayah from the corpus. */
  verse: string;
  /** The real words in correct mushaf order. */
  solution: QuranWordTile[];
  /** The same tiles in a deterministic scrambled order (never the solution). */
  bank: QuranWordTile[];
}

/**
 * The signature tap-to-order challenge: put the words of the gate's opening
 * ayah back in their real order by tapping them one at a time. Every word
 * comes verbatim from `UTHMANI_VERSES`; the scramble is a deterministic
 * reverse + rotation by surah number (no randomness, no timers, no invented
 * words). Returns null when the surah is not a gate or has no usable verse.
 */
export function wordChallenge(surah: number): QuranWordChallenge | null {
  const view = getGateSurah(surah);
  const anchor = view?.verses[0];
  if (!view || !anchor) return null;
  const words = anchor.text.split(/\s+/).filter((word) => word.length > 0);
  if (words.length < 2) return null;
  const solution: QuranWordTile[] = words.map((text, index) => ({
    id: `${surah}:${anchor.ayah}:${index}`,
    text,
    position: index,
  }));
  const n = solution.length;
  const reversed = [...solution].reverse();
  const shift = surah % n;
  let bank = reversed.slice(shift).concat(reversed.slice(0, shift));
  // Guarantee the bank is scrambled — it must never start in the answer order.
  if (bank.every((tile, index) => tile.id === solution[index]?.id)) {
    bank = [bank[n - 1]!, ...bank.slice(0, n - 1)];
  }
  return { surah, ayah: anchor.ayah, verse: anchor.text, solution, bank };
}

/**
 * Exit Promise learn lines: derived from the real events the child produced.
 * Registered at module load so the ExitRitual resolves session events.
 */
registerLearnLine("quran", (kind, ref) => {
  if (kind === "surah.opened") {
    const surah = Number(ref);
    const view = getGateSurah(surah);
    if (!view) return null;
    return `فتحتَ بوابة سورة ${view.nameAr}.`;
  }
  if (kind === "ayah.read") {
    const [surahPart, ayahPart] = ref.split(":");
    const surah = Number(surahPart);
    const ayah = Number(ayahPart);
    const view = getGateSurah(surah);
    const verse = view?.verses.find((item) => item.ayah === ayah);
    if (!view || !verse) return null;
    return `قرأتَ الآية ${verse.ayah} من سورة ${view.nameAr}.`;
  }
  if (kind === "ayah.memorized" && ref.startsWith("surah:")) {
    const surah = Number(ref.slice("surah:".length));
    const view = getGateSurah(surah);
    if (!view) return null;
    return `أتممتَ سورة ${view.nameAr} — ${view.ayahCount} آية.`;
  }
  if (kind === "map.completed" && ref === "garden-bloom") {
    return "فتحتَ زهرة الواحة النادرة بإتمام جميع البوابات.";
  }
  return null;
});
