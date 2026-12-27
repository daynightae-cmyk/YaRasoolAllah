/**
 * Canonical public-shell routing contract.
 *
 * VisualInstitutionShell owns header, main landmark, footer, and mobile nav
 * for public knowledge routes. AppLayout remains only for intentional
 * administration / notification-settings exceptions.
 */

export const CANONICAL_VISUAL_PATHS = [
  "/",
  "/library",
  "/digital-library",
  "/books",
  "/quran",
  "/tafsir",
  "/seerah",
  "/seerah/database",
  "/seerah/terrain",
  "/seerah/universe",
  "/seerah/world",
  "/seerah/aws",
  "/relationships",
  "/atlas",
  "/sunnah",
  "/hadith",
  "/kids",
  "/kids/library",
  "/quran-kids",
  "/prophets-kids",
  "/seerah-kids",
  "/games-kids",
  "/creative-kids",
  "/values-kids",
  "/sounds-kids",
  "/rewards-kids",
  "/children-tv",
  "/daily",
  "/quran-audio",
  "/audio",
  "/mihrab",
  "/mihrab/audio",
  "/mihrab/hifz",
  "/mihrab/hifz/atlas",
  "/mihrab/hifz/tajweed",
  "/mihrab/hifz/meaning",
  "/mihrab/hifz/khatma",
  "/mihrab/hifz/circle",
  "/mihrab/fortress/shield",
  "/mihrab/fortress/ruqyah",
  "/mihrab/fortress/night",
  "/mihrab/service/accessibility",
  "/mihrab/service/begin",
  "/mihrab/service/cards",
  "/mihrab/service/times",
  "/mihrab/service/prayer",
  "/mihrab/service/calendar",
  "/mihrab/service/zakat",
  "/mihrab/service/library",
  "/basirah",
  "/sources",
  "/ai-assistant",
  "/al-mufti-al-mubeen",
  "/who-is-muhammad",
  "/character",
  "/prophetic-day",
  "/24-hours",
  "/daily-verse",
  "/bab-alsamaa-settings",
  "/prayer-guide",
  "/islamic-knowledge",
  "/five-pillars",
  "/media-review",
  "/noor",
  "/women-in-islam",
  "/calendar",
  "/digital-tasbih",
  "/qibla-compass",
  "/about",
  "/privacy",
  "/terms",
  "/contact",
] as const;

export const CANONICAL_VISUAL_PREFIXES = [
  "/library/work/",
  "/who-is-muhammad/",
] as const;

/** Routes that keep the legacy AppLayout by design, not by neglect.
    /bab-alsamaa-settings moved to the canonical visual shell (2026-12-27). */
export const INTENTIONAL_APP_LAYOUT_PATHS = ["/dashboard"] as const;

/**
 * Public destinations that render outside the visual shell but are still
 * first-class surfaces of the product.
 *
 * The access portal is a cinematic entrance, not an institutional page: it
 * owns the whole viewport, so it must stay outside the shell chrome. It is
 * still a real route, and the shell header links to it from every surface —
 * so the routing contract has to name it explicitly instead of leaving the
 * header pointing at a route the contract does not know.
 */
export const CANONICAL_PUBLIC_ENTRY_PATHS = [
  "/access",
] as const;

export type CanonicalVisualPath = (typeof CANONICAL_VISUAL_PATHS)[number];
export type IntentionalAppLayoutPath = (typeof INTENTIONAL_APP_LAYOUT_PATHS)[number];
export type CanonicalPublicEntryPath = (typeof CANONICAL_PUBLIC_ENTRY_PATHS)[number];

export function isCanonicalVisualPath(path: string): boolean {
  if ((CANONICAL_VISUAL_PATHS as readonly string[]).includes(path)) return true;
  return CANONICAL_VISUAL_PREFIXES.some((prefix) => path.startsWith(prefix));
}

/**
 * True for every real public destination of the product: the shell-owned
 * knowledge routes plus the standalone public entrances.
 */
export function isCanonicalPublicPath(path: string): boolean {
  if (isCanonicalVisualPath(path)) return true;
  return (CANONICAL_PUBLIC_ENTRY_PATHS as readonly string[]).includes(path);
}

export function isIntentionalAppLayoutPath(path: string): boolean {
  return (INTENTIONAL_APP_LAYOUT_PATHS as readonly string[]).includes(path);
}
