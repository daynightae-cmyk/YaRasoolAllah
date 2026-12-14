/**
 * Arabic search normalisation shared by the content mirror loader and any
 * client-side search aid.
 *
 * The transmitted text is never modified by this function: it produces a
 * separate comparable copy. Arabic diacritics (harakat), tatweel and the
 * Quran annotation marks are removed, the hamza/ya variants are folded, and
 * whitespace is collapsed, so a search for "بسم الله" matches the fully
 * vocalised corpus text. PostgreSQL tokenises that copy with the `simple`
 * configuration because the built-in configurations stem for languages the
 * corpus is not written in.
 */

const REMOVED_RANGES: Array<[number, number]> = [
  [0x0610, 0x061a], // Arabic signs
  [0x064b, 0x065f], // harakat, sukun, shadda, maddah above/below
  [0x0670, 0x0670], // superscript alef
  [0x06d6, 0x06dc], // small high ligatures / Quran marks
  [0x06dd, 0x06dd], // end-of-ayah mark
  [0x06de, 0x06de], // start-of-surah mark
  [0x06df, 0x06e8], // small high signs
  [0x06ea, 0x06ed], // Quran annotation marks
  [0x0640, 0x0640], // tatweel (kashida)
];

const VARIANT_FOLDINGS: Record<string, string> = {
  "\u0622": "\u0627", // maddah above alef -> alef
  "\u0623": "\u0627", // alef with hamza above
  "\u0624": "\u0648", // waw with hamza above
  "\u0625": "\u064A", // alef with hamza below
  "\u0629": "\u0647", // teh marbouta -> heh
  "\u0649": "\u064A", // final alef maksura -> ya
};

function isRemoved(codePoint: number): boolean {
  for (const [start, end] of REMOVED_RANGES) {
    if (codePoint >= start && codePoint <= end) return true;
  }
  return false;
}

/**
 * Returns a lowercase, diacritic-free, variant-folded copy of the input with
 * whitespace collapsed. Returns an empty string for input that carries no
 * searchable characters (so a caller can detect a degenerate row rather than
 * index an empty document).
 */
export function normalizeArabicSearchText(value: string): string {
  let out = "";
  for (const character of value) {
    const codePoint = character.codePointAt(0)!;
    if (isRemoved(codePoint)) continue;
    out += VARIANT_FOLDINGS[character] ?? character;
  }
  return out.toLowerCase().replace(/\s+/gu, " ").trim();
}
