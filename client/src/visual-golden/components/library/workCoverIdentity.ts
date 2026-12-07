import type { CatalogWork } from "@/visual-golden/services/catalog-library";

/**
 * A deterministic, per-work book-cover identity.
 *
 * The reading chamber already opens a book on a 3D spine hinge, but every work
 * shared the same emerald binding — so Bukhari, Muslim, Tirmidhi and the other
 * thousands of catalogued works all wore identical covers. This module derives
 * a stable, honest binding for each work from its own id (never from any
 * screenshot or traced reference): a curated scholarly leather, an original
 * girih/khatam ornament, and a gilded gild line.
 *
 * "Deterministic" is the point: the same work resolves to the same binding on
 * every visit, so a book reads as a real bound volume with its own cover
 * rather than a placeholder. No field is invented — the identity is purely a
 * function of the work's existing id/title; the book's title, author and
 * category still come straight from the catalog record.
 */

export interface WorkCoverIdentity {
  /** Stable 0..N-1 binding index into the curated scholarly palette. */
  binding: number;
  /** Main leather tone. */
  base: string;
  /** Darker binding edge / gutter. */
  deep: string;
  /** Gilded rule + title-plate tone. */
  gild: string;
  /** Subtle accent used on the ornament and corner flourishes. */
  accent: string;
  /** 0..ORNAMENTS-1 — which original girih/khatam motif to draw. */
  ornament: number;
  /** A small integer seed for micro-variation (rotations, gild shifts). */
  seed: number;
}

/**
 * Curated, brand-coherent scholarly bindings. Emerald-led (the house colour)
 * with historically authentic leather tones — oxblood, indigo, forest, gilt,
 * olive, teal-pine, wine. Deliberately no purple/magenta/cyan, to stay inside
 * the emerald/gold brand that the rest of the app uses.
 */
const BINDINGS = [
  { base: "#1c3b31", deep: "#0a1e18", gild: "#e8c547", accent: "#2f9d74" }, // emerald (default)
  { base: "#3d1c17", deep: "#1c0c09", gild: "#e8c547", accent: "#b0623a" }, // oxblood leather
  { base: "#16233d", deep: "#0a1220", gild: "#e8c547", accent: "#3f6fb0" }, // indigo navy
  { base: "#123a2b", deep: "#072019", gild: "#e8c547", accent: "#38a17f" }, // forest
  { base: "#4a3410", deep: "#241a07", gild: "#f0d072", accent: "#c9a03a" }, // gilt bronze
  { base: "#2c2716", deep: "#141107", gild: "#e8c547", accent: "#b7a24a" }, // olive ink
  { base: "#0f3b3a", deep: "#061d1d", gild: "#e8c547", accent: "#2f9c98" }, // teal-pine
  { base: "#3f1526", deep: "#1c0810", gild: "#e8c547", accent: "#b23a5a" }, // wine crimson
] as const;

/** Number of distinct ornament motifs drawn in CoverOrnament. */
export const COVER_ORNAMENTS = 4;

function hashString(value: string): number {
  // FNV-1a 32-bit: stable across sessions and browsers, never random.
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Resolve a work's binding. Keys on the work id (stable and unique); falls
 * back to the Arabic then English title if an id is ever absent, so the
 * identity is still deterministic for any record.
 */
export function workCoverIdentity(work: Pick<CatalogWork, "id" | "titleAr" | "titleEn">): WorkCoverIdentity {
  const key = work.id || work.titleAr || work.titleEn || "work";
  const hash = hashString(key);
  const binding = hash % BINDINGS.length;
  const ornament = Math.floor(hash / BINDINGS.length) % COVER_ORNAMENTS;
  const seed = hash % 7;
  return { binding, ornament, seed, ...BINDINGS[binding] };
}
