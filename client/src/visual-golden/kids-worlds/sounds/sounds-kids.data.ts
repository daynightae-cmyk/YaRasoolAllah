/**
 * Kids Worlds — Sounds («سماء الأذكار») data layer (K9).
 *
 * The night dome holds three azkar of the day, read VERBATIM from the
 * governed azkar corpus (`@/data/azkarData`). The set rotates by day through
 * a pure function, so the same day always shows the same three, and nothing
 * is ever typed from memory. The gate phrase is verse 33:41 verbatim from the
 * Quran corpus: "O you who believe, remember Allah with much remembrance".
 *
 * Reciting is self-reported (no microphone - D14): the child taps «رتّلتُها»,
 * the star lights and joins the constellation (identity signature), and the
 * event `dua.recited` (ref `azkar:<id>`) is logged through the ledger.
 * Completing the day's three sends one calm shooting star (identity
 * surprise, `map.completed` ref `shooting-star`).
 */
import { AZKAR_DATA, type AzkarItem } from "@/data/azkarData";
import { UTHMANI_VERSES } from "@/data/quranCorpus";
import { registerLearnLine } from "../core/learn-lines";

export interface DomeAzkar {
  id: string;
  /** The Arabic dhikr text verbatim from the governed corpus. */
  arabic: string;
  translation: string;
  reference: string | null;
  count: number;
}

function toDome(item: AzkarItem): DomeAzkar | null {
  const arabic = (item.arabic || "").trim();
  if (!arabic) return null;
  return {
    id: item.id,
    arabic,
    translation: item.translation,
    reference: item.reference ?? null,
    count: item.count,
  };
}

/** Every governed azkar entry that carries real Arabic text. */
export const GOVERNED_AZKAR: DomeAzkar[] = AZKAR_DATA.map(toDome).filter(
  (item): item is DomeAzkar => item !== null,
);

/** How many stars the dome holds per day. */
export const DOME_SIZE = 3;

/**
 * The three azkar of a given day (pure rotation over the governed list).
 * `dayNumber` is any integer - the page passes the real day index.
 */
export function azkarForDay(dayNumber: number): DomeAzkar[] {
  if (GOVERNED_AZKAR.length < DOME_SIZE) {
    throw new Error("sounds kids binding broken: not enough governed azkar");
  }
  const n = GOVERNED_AZKAR.length;
  const start = ((Math.floor(dayNumber) % n) + n) % n;
  return Array.from({ length: DOME_SIZE }, (_, i) => GOVERNED_AZKAR[(start + i) % n]!);
}

export const azkarRef = (id: string) => `azkar:${id}`;
export const DOME_COMPLETE_REF = "shooting-star";

/** Star position on the dome arc (percent coordinates), left to right. */
export function starPoint(index: number, total: number = DOME_SIZE): { x: number; y: number } {
  const t = total <= 1 ? 0.5 : index / (total - 1);
  const angle = Math.PI * (0.18 + t * 0.64);
  return {
    x: 50 - Math.cos(angle) * 38,
    y: 62 - Math.sin(angle) * 34,
  };
}

/** The gate phrase: verse 33:41 verbatim (null if the corpus is broken). */
export function getGatePhrase(): string | null {
  return UTHMANI_VERSES["33:41"] ?? null;
}

registerLearnLine("sounds", (kind, ref) => {
  if (kind === "dua.recited" && ref.startsWith("azkar:")) {
    const item = GOVERNED_AZKAR.find((entry) => entry.id === ref.slice("azkar:".length));
    // The governed translation, never a truncated Quran/azkar matn.
    return item ? `رتّلتَ ذكرًا: ${item.translation}` : null;
  }
  if (kind === "map.completed" && ref === DOME_COMPLETE_REF) {
    return "أضأتَ نجوم أذكار اليوم كلها، وعبر شهاب هادئ.";
  }
  return null;
});
