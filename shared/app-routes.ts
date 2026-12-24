/**
 * The application's public route surface (pages, redirects and dynamic
 * prefixes), shared by the browser router contract and the production static
 * handler so an unknown pathname answers a real HTTP 404 instead of a soft 404
 * with HTTP 200 (T-005). Keep this list in sync with client/src/App.tsx — the
 * route-contract test pins the two together.
 */
export const APP_ROUTE_PAGES = [
  "/",
  "/access",
  "/who-is-muhammad",
  "/sunnah",
  "/hadith",
  "/sources",
  "/character",
  "/prophetic-day",
  "/24-hours",
  "/library",
  "/daily",
  "/quran",
  "/tafsir",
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
  "/mihrab/fortress",
  "/mihrab/fortress/shield",
  "/mihrab/fortress/ruqyah",
  "/mihrab/service/times",
  "/mihrab/service/prayer",
  "/mihrab/service/calendar",
  "/mihrab/service/zakat",
  "/mihrab/service/library",
  "/mihrab/fortress/night",
  "/mihrab/service/accessibility",
  "/mihrab/service/begin",
  "/mihrab/service/cards",
  "/mihrab/hifz/river",
  "/daily-verse",
  "/bab-alsamaa-settings",
  "/basirah",
  "/digital-library",
  "/books",
  "/seerah",
  "/seerah/database",
  "/seerah/terrain",
  "/seerah/universe",
  "/seerah/world",
  "/seerah/aws",
  "/relationships",
  "/atlas",
  "/prayer-guide",
  "/islamic-knowledge",
  "/five-pillars",
  "/women-in-islam",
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
  "/noor",
  "/media-review",
  "/calendar",
  "/digital-tasbih",
  "/qibla-compass",
  "/about",
  "/privacy",
  "/terms",
  "/contact",
  "/dashboard",
  "/content-management",
] as const;

/** Legacy paths whose only job is to redirect to a canonical destination. */
export const APP_ROUTE_REDIRECTS = [
  "/login",
  "/home",
  "/islamic-ai-management",
  "/al-mufti-al-mubeen",
  "/ai-assistant",
  "/daily-reminders",
  "/media-theater",
] as const;

/** Dynamic route prefixes served by the app router. */
export const APP_ROUTE_PREFIXES = [
  "/library/work/",
  "/who-is-muhammad/",
] as const;

const KNOWN_PAGES = new Set<string>([...APP_ROUTE_PAGES, ...APP_ROUTE_REDIRECTS]);

function normalizePathname(pathname: string): string {
  let path = pathname.split(/[?#]/, 1)[0] || "/";
  try {
    path = decodeURIComponent(path);
  } catch {
    // Malformed escapes are simply unknown paths.
  }
  if (path.length > 1 && path.endsWith("/")) path = path.replace(/\/+$/, "");
  return path || "/";
}

/**
 * True when `pathname` is served by the application router (a page, a legacy
 * redirect, or a dynamic prefix). False means the caller should answer 404.
 */
export function isKnownAppRoute(pathname: string): boolean {
  const path = normalizePathname(pathname);
  if (KNOWN_PAGES.has(path)) return true;
  return APP_ROUTE_PREFIXES.some((prefix) => path.startsWith(prefix) && path.length > prefix.length);
}

/** True for an asset-like path (has a file extension in its last segment). */
export function looksLikeAssetPath(pathname: string): boolean {
  const path = normalizePathname(pathname);
  const last = path.split("/").pop() ?? "";
  return /\.[a-z0-9]{1,8}$/i.test(last);
}
