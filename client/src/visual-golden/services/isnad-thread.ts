/**
 * isnad-thread — maps a chapter's evidence work names to governed source-registry
 * ids so «خذني إلى الكتاب» can deep-link into /sources?source=<id>.
 *
 * Honesty rule: only works that actually exist in the shared source registry are
 * mapped. An unmapped work returns null, and the UI says the book is awaiting
 * registration rather than linking somewhere false.
 */
import { sourceRegistry } from "@shared/source-registry";

/** Work-name fragments (Arabic) -> registry sourceId, for the seerah works we
 *  actually cite. Keys are matched as substrings of `compilerOrWork`/`source`. */
const WORK_TO_SOURCE: Array<{ match: string[]; sourceId: string }> = [
  // Hadith collections cited in the seerah chapters.
  { match: ["البخاري"], sourceId: "src-dorar-reference" },
  { match: ["مسلم"], sourceId: "src-dorar-reference" },
  { match: ["أبو داود", "سنن أبو داود"], sourceId: "src-dorar-reference" },
  { match: ["الترمذي", "سنن الترمذي"], sourceId: "src-dorar-reference" },
  { match: ["النسائي"], sourceId: "src-dorar-reference" },
  { match: ["ابن ماجه", "سنن ابن ماجه"], sourceId: "src-dorar-reference" },
  { match: ["أحمد", "مسند الإمام أحمد", "مسند أحمد"], sourceId: "src-dorar-reference" },
  // Seerah / history works.
  { match: ["ابن هشام", "السيرة النبوية"], sourceId: "src-openiti-historical-texts-pinned" },
  { match: ["ابن كثير", "البداية والنهاية"], sourceId: "src-openiti-historical-texts-pinned" },
  { match: ["البيهقي", "دلائل النبوة", "السنن الكبرى"], sourceId: "src-openiti-historical-texts-pinned" },
  { match: ["ابن سعد", "الطبقات الكبرى"], sourceId: "src-openiti-historical-texts-pinned" },
  { match: ["ابن عبد RB", "سيرة"], sourceId: "src-openiti-historical-texts-pinned" },
  { match: ["مصنف", "عبد الرزاق"], sourceId: "src-openiti-historical-texts-pinned" },
  { match: ["ابن أبي شيبة"], sourceId: "src-openiti-historical-texts-pinned" },
  // Quran.
  { match: ["القرآن", "Tanzil", "تanzil"], sourceId: "src-tanzil-uthmani-min-1-1-acquired" },
];

/** Resolve a governed sourceRegistry id for one evidence entry, or null. */
export function resolveIsnadSourceId(evidence: {
  source: string;
  compilerOrWork: string;
  reference: string;
}): string | null {
  const haystack = `${evidence.source} ${evidence.compilerOrWork}`;
  for (const entry of WORK_TO_SOURCE) {
    if (entry.match.some((fragment) => haystack.includes(fragment))) {
      // Only link when the id truly exists in the governed registry.
      if (sourceRegistry.some((source) => source.sourceId === entry.sourceId)) {
        return entry.sourceId;
      }
      return null;
    }
  }
  return null;
}
