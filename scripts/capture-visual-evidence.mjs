import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";
import { inflateSync } from "node:zlib";

const origin = process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:4173";
const chromePath = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const evidenceDir = resolve("artifacts", "visual-evidence");
const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const debuggingPort = 9337;
/**
 * Optional case filter. `VISUAL_CASES=media-shelf` captures only the cases
 * whose name matches, so a targeted before/after review never overwrites the
 * historical evidence of unrelated routes.
 */
const caseFilter = process.env.VISUAL_CASES ? new RegExp(process.env.VISUAL_CASES, "i") : null;
const outputDir = process.env.VISUAL_OUTPUT_DIR
  ? resolve(process.env.VISUAL_OUTPUT_DIR)
  : evidenceDir;

export const cases = [
  { name: "gate-1440-light-rtl", path: "/", width: 1440, height: 1000, theme: "light", language: "ar" },
  { name: "gate-360-dark-ltr", path: "/", width: 360, height: 900, theme: "dark", language: "en" },
  { name: "gate-768-dark-rtl", path: "/home", width: 768, height: 1024, theme: "dark", language: "ur" },
  { name: "library-1440-dark-rtl", path: "/library", search: "?view=shelves&ceremony=0&door=0", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="library-living-shelf"]' },
  { name: "library-360-light-ltr", path: "/library", search: "?view=shelves&ceremony=0&door=0", width: 360, height: 900, theme: "light", language: "en", readySelector: '[data-visual="library-living-shelf"]' },
  { name: "library-facade-1440-dark-rtl", path: "/library", search: "?view=shelves&ceremony=0&door=0", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="library-living-shelf"]', scrollSelector: '[data-visual="library-living-shelf"]', scrollOffset: -20 },
  { name: "library-facade-390-dark-rtl", path: "/library", search: "?view=shelves&ceremony=0&door=0", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="library-living-shelf"]', scrollSelector: '[data-visual="library-living-shelf"]', scrollOffset: -20 },
  { name: "library-domain-shelves-1440-dark-rtl", path: "/library", search: "?view=shelves&ceremony=0&door=0", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="library-gateways"]', scrollSelector: '[data-visual="library-gateways"]', scrollOffset: -20 },
  { name: "library-3d-1440-dark-rtl", path: "/library", search: "?ceremony=0&door=0", width: 1440, height: 1000, theme: "dark", language: "ar", reference: "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/library/REF-04-scholars-speakers-catalog.png", clickText: "عرض ثلاثي الأبعاد", readySelector: '[data-visual="library-3d"][data-library-3d-state="ready"]', scrollSelector: '[data-visual="library-3d"]', scrollOffset: -20 },
  { name: "library-3d-390-dark-rtl", path: "/library", search: "?ceremony=0&door=0", width: 390, height: 844, theme: "dark", language: "ar", reference: "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/library/REF-04-scholars-speakers-catalog.png", clickText: "عرض ثلاثي الأبعاد", readySelector: '[data-visual="library-3d"][data-library-3d-state="ready"]', scrollSelector: '[data-visual="library-3d"]', scrollOffset: -20 },
  { name: "library-reader-quran-1440-dark-rtl", path: "/library/work/openiti_work_0001Quran.Mushaf", search: "?ceremony=0&door=0", route: "/library/work/:workId", width: 1440, height: 1000, theme: "dark", language: "ar", clickSequence: ["فتح غرفة القراءة", "قراءة"], readySelector: '[data-reader-governed="true"]', scrollSelector: '[data-visual="library-chamber"]', scrollOffset: -20 },
  { name: "library-reader-quran-390-dark-rtl", path: "/library/work/openiti_work_0001Quran.Mushaf", search: "?ceremony=0&door=0", route: "/library/work/:workId", width: 390, height: 844, theme: "dark", language: "ar", clickSequence: ["فتح غرفة القراءة", "قراءة"], readySelector: '[data-reader-governed="true"]', scrollSelector: '[data-visual="library-chamber"]', scrollOffset: -20 },
  // The open book: the reading chamber must render as a real two-page spread
  // (facing pages + central binding), not a single scrolling column.
  { name: "reader-open-book-1440-dark-rtl", path: "/library/work/openiti_work_0001Quran.Mushaf", search: "?ceremony=0&door=0", route: "/library/work/:workId", width: 1440, height: 1000, theme: "dark", language: "ar", clickSequence: ["فتح غرفة القراءة", "قراءة"], readySelector: '[data-visual="reading-book-spread"]', settleMs: 2500, scrollSelector: '[data-visual="reading-book-spread"]', scrollOffset: -20 },
  { name: "reader-open-book-390-dark-rtl", path: "/library/work/openiti_work_0001Quran.Mushaf", search: "?ceremony=0&door=0", route: "/library/work/:workId", width: 390, height: 844, theme: "dark", language: "ar", clickSequence: ["فتح غرفة القراءة", "قراءة"], readySelector: '[data-visual="reading-book-spread"]', settleMs: 2500 },
  { name: "quran-1440-light-rtl", path: "/quran", width: 1440, height: 1000, theme: "light", language: "ar", readySelector: '[data-visual="quran-sheet"]', scrollSelector: '[data-visual="quran-mushaf"]', scrollOffset: -120 },
  { name: "quran-360-dark-ltr", path: "/quran", width: 360, height: 900, theme: "dark", language: "en", readySelector: '[data-visual="quran-sheet"]', scrollSelector: '[data-visual="quran-mushaf"]', scrollOffset: -120 },
  { name: "audio-1440-dark-rtl", path: "/audio", width: 1440, height: 1000, theme: "dark", language: "ar" },
  { name: "audio-360-light-ltr", path: "/audio", width: 360, height: 900, theme: "light", language: "en" },
  { name: "seerah-1440-dark-rtl", path: "/seerah", width: 1440, height: 1000, theme: "dark", language: "ar" },
  { name: "seerah-hero-1440-dark-rtl", path: "/seerah", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-hero"]', scrollSelector: '[data-visual="seerah-hero"]', scrollOffset: -70 },
  { name: "seerah-explore-rail-1440-dark-rtl", path: "/seerah", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-explore-rail"]', scrollSelector: '[data-visual="seerah-explore-rail"]', scrollOffset: -80 },
  { name: "seerah-hero-390-dark-rtl", path: "/seerah", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-hero"]', scrollSelector: '[data-visual="seerah-hero"]', scrollOffset: -70 },
  { name: "seerah-explore-rail-390-dark-rtl", path: "/seerah", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-explore-rail"]', scrollSelector: '[data-visual="seerah-explore-rail"]', scrollOffset: -20 },
  { name: "seerah-graph-768-dark-rtl", path: "/seerah", width: 768, height: 1024, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-event-graph"]', scrollSelector: '[data-visual="seerah-event-graph"]', scrollOffset: -80 },
  { name: "atlas-1440-dark-rtl", path: "/atlas", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[role="tablist"]', clickText: "مسرح الغزوات", scrollSelector: '[data-visual="atlas-theatre-evidence"]', scrollOffset: -80 },
  { name: "atlas-place-badr-1440-dark-rtl", path: "/atlas", search: `?place=${encodeURIComponent("بدر")}`, width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="atlas-place-timeline"]', scrollSelector: '[data-visual="atlas-place-timeline"]', scrollOffset: -80 },
  { name: "atlas-campaign-record-1440-dark-rtl", path: "/atlas", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[role="tablist"]', clickText: "مسرح الغزوات", scrollSelector: '[data-visual="atlas-campaign-record"]', scrollOffset: -80 },
  { name: "atlas-hero-1440-dark-rtl", path: "/atlas", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="atlas-era-rail"]', scrollSelector: '[data-visual="atlas-hero"]', scrollOffset: -10 },
  { name: "atlas-lower-deck-1440-dark-rtl", path: "/atlas", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="atlas-lower-deck"]', scrollSelector: '[data-visual="atlas-lower-deck"]', scrollOffset: -60 },
  { name: "atlas-stage-1440-dark-rtl", path: "/atlas", width: 1440, height: 1200, theme: "dark", language: "ar", readySelector: '[data-visual="atlas-era-rail"]', scrollSelector: '[data-visual="atlas-theatre-divider"]', scrollOffset: -10 },
  { name: "atlas-stage-768-dark-rtl", path: "/atlas", width: 768, height: 1024, theme: "dark", language: "ar", readySelector: '[data-visual="atlas-era-rail"]', scrollSelector: '[data-visual="atlas-theatre-divider"]', scrollOffset: -10 },
  { name: "atlas-stage-390-dark-rtl", path: "/atlas", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="atlas-era-rail"]', scrollSelector: '[data-visual="atlas-theatre-divider"]', scrollOffset: -10 },
  { name: "atlas-hero-390-dark-rtl", path: "/atlas", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="atlas-era-rail"]', scrollSelector: '[data-visual="atlas-hero"]', scrollOffset: -10 },
  { name: "atlas-lower-deck-390-dark-rtl", path: "/atlas", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="atlas-lower-deck"]', scrollSelector: '[data-visual="atlas-lower-deck"]', scrollOffset: -20 },
  { name: "seerah-768-light-ltr", path: "/seerah", width: 768, height: 1024, theme: "light", language: "en", scrollSelector: '[data-visual="content-language-notice"]', scrollOffset: -80 },
  { name: "seerah-birth-1440-dark-rtl", path: "/seerah", search: "?chapter=birth-and-upbringing", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-scene="birth-and-upbringing"]', scrollSelector: '[data-scene="birth-and-upbringing"]', scrollOffset: -80 },
  { name: "seerah-revelation-1440-dark-rtl", path: "/seerah", search: "?chapter=prophethood-beginning", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-scene="prophethood-beginning"]', scrollSelector: '[data-scene="prophethood-beginning"]', scrollOffset: -80 },
  { name: "seerah-hijrah-1440-dark-rtl", path: "/seerah", search: "?chapter=hijra-to-madinah", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-scene="hijra-to-madinah"]', scrollSelector: '[data-scene="hijra-to-madinah"]', scrollOffset: -80 },
  { name: "seerah-battles-1440-dark-rtl", path: "/seerah", search: "?chapter=battles-conquests", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-scene="battles-conquests"]', scrollSelector: '[data-scene="battles-conquests"]', scrollOffset: -80 },
  { name: "seerah-reading-1440-dark-rtl", path: "/seerah", search: "?chapter=hijra-to-madinah", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-reading"]', scrollSelector: '[data-visual="seerah-reading"]', scrollOffset: -80 },
  { name: "seerah-journey-theatre-1440-dark-rtl", path: "/seerah", width: 1440, height: 1000, theme: "dark", language: "ar", reference: "artifacts/visual-references/approved/06_seerah_hijrah.png", readySelector: '[data-visual="seerah-journey-theatre"]', scrollSelector: '[data-visual="seerah-journey-theatre"]', scrollOffset: -80 },
  { name: "seerah-journey-thawr-1440-dark-rtl", path: "/seerah", search: "?journey=hijrah-thawr", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-journey-stop="hijrah-thawr"]', scrollSelector: '[data-visual="seerah-journey-theatre"]', scrollOffset: -80 },
  { name: "seerah-journey-theatre-390-dark-rtl", path: "/seerah", width: 390, height: 844, theme: "dark", language: "ar", reference: "artifacts/visual-references/approved/06_seerah_hijrah.png", readySelector: '[data-visual="seerah-journey-theatre"]', scrollSelector: '[data-visual="seerah-journey-theatre"]', scrollOffset: -80 },
  { name: "seerah-stage-hijrah-1440-dark-rtl", path: "/seerah", search: "?chapter=hijra-to-madinah", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-chapter-stage="hijra-to-madinah"]', scrollSelector: '[data-visual="seerah-chapter-stage"]', scrollOffset: -80 },
  { name: "seerah-stage-hajj-1440-dark-rtl", path: "/seerah", search: "?chapter=farewell-hajj", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-chapter-stage="farewell-hajj"]', scrollSelector: '[data-visual="seerah-chapter-stage"]', scrollOffset: -80 },
  { name: "seerah-stage-hijrah-390-dark-rtl", path: "/seerah", search: "?chapter=hijra-to-madinah", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-chapter-stage="hijra-to-madinah"]', scrollSelector: '[data-visual="seerah-chapter-stage"]', scrollOffset: -80 },
  { name: "ghazawat-badr-1440-dark-rtl", path: "/seerah", search: "?chapter=battles-conquests&event=badr", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-ghazwah="badr"]', scrollSelector: '[data-ghazwah="badr"]', scrollOffset: -80 },
  { name: "ghazawat-uhud-1440-dark-rtl", path: "/seerah", search: "?chapter=battles-conquests&event=uhud", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-ghazwah="uhud"]', scrollSelector: '[data-ghazwah="uhud"]', scrollOffset: -80 },
  { name: "ghazawat-khandaq-1440-dark-rtl", path: "/seerah", search: "?chapter=battles-conquests&event=khandaq", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-ghazwah="khandaq"]', scrollSelector: '[data-ghazwah="khandaq"]', scrollOffset: -80 },
  { name: "ghazawat-mecca-conquest-1440-dark-rtl", path: "/seerah", search: "?chapter=battles-conquests&event=mecca-conquest", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-ghazwah="mecca-conquest"]', scrollSelector: '[data-ghazwah="mecca-conquest"]', scrollOffset: -80 },
  { name: "ghazawat-khaybar-1440-dark-rtl", path: "/seerah", search: "?chapter=battles-conquests&event=khaybar", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-ghazwah="khaybar"]', scrollSelector: '[data-ghazwah="khaybar"]', scrollOffset: -80 },
  { name: "ghazawat-hunayn-1440-dark-rtl", path: "/seerah", search: "?chapter=battles-conquests&event=hunayn", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-ghazwah="hunayn"]', scrollSelector: '[data-ghazwah="hunayn"]', scrollOffset: -80 },
  { name: "ghazawat-tabuk-1440-dark-rtl", path: "/seerah", search: "?chapter=battles-conquests&event=tabuk", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-ghazwah="tabuk"]', scrollSelector: '[data-ghazwah="tabuk"]', scrollOffset: -80 },
  { name: "seerah-database-1440-dark-rtl", path: "/seerah/database", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-database"]' },
  { name: "seerah-database-badr-1440-light-rtl", path: "/seerah/database", search: "?event=badr", width: 1440, height: 1000, theme: "light", language: "ar", readySelector: '[data-visual="seerah-database-detail"]', scrollSelector: '[data-visual="seerah-database-detail"]', scrollOffset: -80 },
  { name: "seerah-database-quran-1440-dark-rtl", path: "/seerah/database", search: "?event=badr", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-database-quran"]', scrollSelector: '[data-visual="seerah-database-quran"]', scrollOffset: -90 },
  { name: "seerah-database-hadith-360-dark-rtl", path: "/seerah/database", search: "?event=badr", width: 360, height: 900, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-database-hadith"]', scrollSelector: '[data-visual="seerah-database-hadith"]', scrollOffset: -80 },
  { name: "children-360-light-rtl", path: "/kids", width: 360, height: 900, theme: "light", language: "ar" },
  { name: "children-1440-dark-ltr", path: "/children-tv", width: 1440, height: 1000, theme: "dark", language: "en" },
  { name: "hadith-768-dark-rtl", path: "/sunnah", width: 768, height: 1024, theme: "dark", language: "ar" },
  { name: "hadith-360-dark-rtl", path: "/sunnah", width: 360, height: 900, theme: "dark", language: "ar" },
  { name: "hadith-archive-1440-dark-rtl", path: "/hadith", width: 1440, height: 1000, theme: "dark", language: "ar", scrollSelector: '[data-visual="hadith-corpus-scope"]', scrollOffset: -80 },
  { name: "hadith-archive-360-light-ltr", path: "/hadith", width: 360, height: 900, theme: "light", language: "en", scrollSelector: '[data-visual="hadith-corpus-scope"]', scrollOffset: -80 },
  { name: "sources-1440-light-ltr", path: "/sources", width: 1440, height: 1000, theme: "light", language: "en" },
  { name: "sources-deck-1440-dark-rtl", path: "/sources", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="sources-browse-deck"]', scrollSelector: '[data-visual="sources-stats"]', scrollOffset: -20 },
  { name: "sources-deck-390-dark-rtl", path: "/sources", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="sources-browse-deck"]', scrollSelector: '[data-visual="sources-browse-deck"]', scrollOffset: -20 },
  { name: "sources-360-dark-rtl", path: "/sources", width: 360, height: 900, theme: "dark", language: "ar" },
  { name: "daily-768-light-rtl", path: "/daily", width: 768, height: 1024, theme: "light", language: "ar", readySelector: '[data-visual="prayer-observatory"]:not([data-prayer-state="loading"])' },
  { name: "daily-360-dark-ltr", path: "/daily", width: 360, height: 900, theme: "dark", language: "en", readySelector: '[data-visual="prayer-observatory"]:not([data-prayer-state="loading"])' },
  { name: "daily-verse-honesty-1440-dark-rtl", path: "/daily-verse", width: 1440, height: 1000, theme: "dark", language: "ar", scrollSelector: '[data-honesty="no-reward-claim"]', scrollOffset: -140 },
  { name: "prophetic-day-360-light-rtl", path: "/prophetic-day", width: 360, height: 900, theme: "light", language: "ar" },
  { name: "prophetic-day-status-360-dark-rtl", path: "/prophetic-day", width: 360, height: 900, theme: "dark", language: "ar", scrollSelector: ".reflection-nook__summary", scrollOffset: -120 },
  { name: "basirah-1440-dark-rtl", path: "/basirah", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="basirah-desk"]:not([data-basirah-state="loading"])' },
  { name: "basirah-360-light-ltr", path: "/basirah", width: 360, height: 900, theme: "light", language: "en", readySelector: '[data-visual="basirah-desk"]:not([data-basirah-state="loading"])' },
  { name: "who-is-muhammad-1440-light-rtl", path: "/who-is-muhammad", width: 1440, height: 1000, theme: "light", language: "ar" },
  { name: "who-is-muhammad-360-dark-ltr", path: "/who-is-muhammad", width: 360, height: 900, theme: "dark", language: "en" },
  { name: "tafsir-1440-light-rtl", path: "/tafsir", width: 1440, height: 1000, theme: "light", language: "ar", readySelector: '[data-visual="tafsir-study"][data-tafsir-state="ready"]' },
  { name: "library-1440-light-rtl", path: "/library", search: "?view=shelves&ceremony=0&door=0", width: 1440, height: 1000, theme: "light", language: "ar", readySelector: '[data-visual="library-living-shelf"]' },
  { name: "hadith-1440-light-rtl", path: "/hadith", width: 1440, height: 1000, theme: "light", language: "ar", readySelector: '[data-visual="hadith-corpus-scope"]' },
  { name: "hadith-action-band-1440-dark-rtl", path: "/hadith", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="hadith-action-band"]', scrollSelector: '[data-visual="hadith-action-band"]', scrollOffset: -140 },
  { name: "hadith-action-band-390-dark-rtl", path: "/hadith", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="hadith-action-band"]', scrollSelector: '[data-visual="hadith-action-band"]', scrollOffset: -120 },
  { name: "hadith-browse-deck-1440-dark-rtl", path: "/hadith", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="hadith-browse-deck"]', scrollSelector: '[data-visual="hadith-browse-deck"]', scrollOffset: -20 },
  { name: "hadith-browse-deck-390-dark-rtl", path: "/hadith", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="hadith-browse-deck"]', scrollSelector: '[data-visual="hadith-browse-deck"]', scrollOffset: -20 },
  // Post-consolidation evidence: the unified media shelf, the parent source
  // panel, and the two legacy-baseline routes that were empty before.
  { name: "kids-hero-1440-dark-rtl", path: "/kids", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="kids-hero"]', scrollSelector: '[data-visual="kids-hero"]', scrollOffset: -70 },
  { name: "kids-interest-rail-1440-dark-rtl", path: "/kids", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="kids-interest-rail"]', scrollSelector: '[data-visual="kids-interest-rail"]', scrollOffset: -120 },
  { name: "kids-safety-band-1440-dark-rtl", path: "/kids", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="kids-safety-band"]', scrollSelector: '[data-visual="kids-safety-band"]', scrollOffset: -80 },
  { name: "kids-explore-rail-1440-dark-rtl", path: "/kids", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="kids-explore-rail"]', scrollSelector: '[data-visual="kids-explore-rail"]', scrollOffset: -80 },
  { name: "kids-hero-390-dark-rtl", path: "/kids", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="kids-hero"]', scrollSelector: '[data-visual="kids-hero"]', scrollOffset: -70 },
  { name: "daily-hero-1440-dark-rtl", path: "/daily", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="daily-hero"]', scrollSelector: '[data-visual="daily-hero"]', scrollOffset: -70 },
  { name: "daily-routine-1440-dark-rtl", path: "/daily", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="daily-routine"]', scrollSelector: '[data-visual="daily-routine"]', scrollOffset: -80 },
  { name: "daily-progress-tools-1440-dark-rtl", path: "/daily", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="daily-tools"]', scrollSelector: '[data-visual="daily-tools"]', scrollOffset: -80 },
  { name: "daily-hero-390-dark-rtl", path: "/daily", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="daily-hero"]', scrollSelector: '[data-visual="daily-hero"]', scrollOffset: -70 },
  { name: "audio-hero-1440-dark-rtl", path: "/audio", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="audio-hero"]', scrollSelector: '[data-visual="audio-hero"]', scrollOffset: -70 },
  { name: "audio-player-1440-dark-rtl", path: "/audio", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="audio-player"]', scrollSelector: '[data-visual="audio-player"]', scrollOffset: -80 },
  { name: "audio-hero-390-dark-rtl", path: "/audio", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="audio-hero"]', scrollSelector: '[data-visual="audio-hero"]', scrollOffset: -70 },
  { name: "kids-media-shelf-1440-dark-rtl", path: "/kids", width: 1440, height: 1000, theme: "dark", language: "ar", scrollSelector: '[data-visual="media-library"]', scrollOffset: -80 },
  { name: "kids-source-panel-1440-dark-rtl", path: "/kids", width: 1440, height: 1000, theme: "dark", language: "ar", clickText: "اقرأ الحكاية", scrollSelector: '[data-visual="kids-source-panel"]', scrollOffset: -140 },
  { name: "noor-theatre-1672-dark-rtl", path: "/noor", search: "?ceremony=0", width: 1672, height: 941, theme: "dark", language: "ar", readySelector: '[data-visual="noor-theatre"]', scrollSelector: '[data-visual="noor-theatre"]', scrollOffset: -20 },
  { name: "noor-theatre-1440-dark-rtl", path: "/noor", search: "?ceremony=0", width: 1440, height: 900, theme: "dark", language: "ar", reference: "artifacts/visual-references/candidates/04_noor_media_theatre.png", readySelector: '[data-visual="noor-theatre"]', scrollSelector: '[data-visual="noor-theatre"]', scrollOffset: -20 },
  { name: "noor-theatre-768-dark-rtl", path: "/noor", search: "?ceremony=0", width: 768, height: 1024, theme: "dark", language: "ar", readySelector: '[data-visual="noor-theatre"]', scrollSelector: '[data-visual="noor-theatre"]', scrollOffset: -20 },
  { name: "noor-theatre-390-dark-rtl", path: "/noor", search: "?ceremony=0", width: 390, height: 844, theme: "dark", language: "ar", reference: "artifacts/visual-references/candidates/04_noor_media_theatre.png", readySelector: '[data-visual="noor-theatre"]', scrollSelector: '[data-visual="noor-theatre"]', scrollOffset: -20 },
  { name: "noor-theatre-360-light-ltr", path: "/noor", search: "?ceremony=0", width: 360, height: 800, theme: "light", language: "en", readySelector: '[data-visual="noor-theatre"]', scrollSelector: '[data-visual="noor-theatre"]', scrollOffset: -20 },
  // Noor auditorium: the seated audience + hall remote, and the live screen.
  { name: "noor-audience-1440-dark-rtl", path: "/noor", search: "?ceremony=0", width: 1440, height: 900, theme: "dark", language: "ar", readySelector: '[data-visual="noor-theatre"]', clickText: "ريموت القاعة", scrollSelector: '[data-visual="noor-theatre"]', scrollOffset: -20 },
  { name: "noor-audience-explore-1440-dark-rtl", path: "/noor", search: "?ceremony=0", width: 1440, height: 900, theme: "dark", language: "ar", readySelector: '[data-visual="noor-theatre"]', clickText: "استكشف القاعة", scrollSelector: '[data-visual="noor-theatre"]', scrollOffset: -20 },
  { name: "noor-audience-390-dark-rtl", path: "/noor", search: "?ceremony=0", width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="noor-theatre"]', clickText: "ريموت القاعة", scrollSelector: '[data-visual="noor-theatre"]', scrollOffset: -20 },
  { name: "manuscript-gallery-1440-dark-rtl", path: "/library", search: "?view=shelves&ceremony=0&door=0", width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="manuscript-gallery"]', scrollSelector: '[data-visual="manuscript-gallery"]', scrollOffset: -80 },
  { name: "manuscript-gallery-390-light-ltr", path: "/library", search: "?view=shelves&ceremony=0&door=0", width: 390, height: 844, theme: "light", language: "en", readySelector: '[data-visual="manuscript-gallery"]', scrollSelector: '[data-visual="manuscript-gallery"]', scrollOffset: -80 },
  { name: "prayer-guide-1440-light-rtl", path: "/prayer-guide", width: 1440, height: 1000, theme: "light", language: "ar", scrollSelector: '[data-visual="prayer-guide-review"]', scrollOffset: -80 },
  { name: "islamic-knowledge-1440-dark-rtl", path: "/islamic-knowledge", width: 1440, height: 1000, theme: "dark", language: "ar", scrollSelector: '[data-visual="islamic-knowledge-review"]', scrollOffset: -80 },
  // Paired before/after review set. The same case names are captured from the
  // pre-consolidation commit and from `main`, so the two folders can be
  // compared side by side without scroll or click differences.
  { name: "compare-kids-1440-dark-rtl", path: "/kids", width: 1440, height: 1000, theme: "dark", language: "ar" },
  { name: "compare-prayer-guide-1440-light-rtl", path: "/prayer-guide", width: 1440, height: 1000, theme: "light", language: "ar" },
  { name: "compare-islamic-knowledge-1440-dark-rtl", path: "/islamic-knowledge", width: 1440, height: 1000, theme: "dark", language: "ar" },
  { name: "compare-seerah-1440-dark-rtl", path: "/seerah", width: 1440, height: 1000, theme: "dark", language: "ar" },
  // Batch 1b: reference-dimension captures for pixel parity. Each capture is
  // made at its reference's exact dimensions (match, do not crop) and compared
  // against every reference in its `reference` array.
  { name: "refb-library-1672x941", path: "/library", search: "?view=shelves&ceremony=0&door=0", width: 1672, height: 941, theme: "dark", language: "ar", reference: ["docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/library/REF-04-scholars-speakers-catalog.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-rooms/REF-58-library-courtyard-diorama.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/library/REF-66-grand-recitation-library-interior.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/library/REF-67-digital-library-dashboard.png"], readySelector: '[data-visual="library-living-shelf"]' },
  { name: "refb-library-sunset-1752x897", path: "/library", search: "?view=shelves&ceremony=0&door=0", width: 1752, height: 897, theme: "dark", language: "ar", reference: ["docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-rooms/REF-57-library-sunset-hall.png"], readySelector: '[data-visual="library-living-shelf"]' },
  { name: "refb-library-work-1671x941", path: "/library/work/openiti_work_0001Quran.Mushaf", search: "?ceremony=0&door=0", route: "/library/work/:workId", width: 1671, height: 941, theme: "dark", language: "ar", reference: ["docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/library/REF-68-living-seerah-library-work-detail.png"], clickSequence: ["فتح غرفة القراءة", "قراءة"], readySelector: '[data-reader-governed="true"]' },
  { name: "refb-seerah-1672x941", path: "/seerah", width: 1672, height: 941, theme: "dark", language: "ar", reference: ["artifacts/visual-references/approved/05_seerah_madinah.png", "artifacts/visual-references/approved/06_seerah_hijrah.png", "artifacts/visual-references/approved/07_seerah_ghazawat.png"], readySelector: '[data-visual="seerah-hero"]' },
  { name: "refb-sources-1672x941", path: "/sources", search: "?view=shelves&ceremony=0&door=0", width: 1672, height: 941, theme: "dark", language: "ar", reference: ["docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/archive/REF-11-reference-library-interface.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/archive/REF-21-source-verification-desk.png", "artifacts/visual-references/approved/02_sources_archive.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-rooms/REF-56-archive-office.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-rooms/REF-59-manuscript-workshop.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/archive/REF-65-digital-heritage-collection.png"], readySelector: '[data-visual="sources-browse-deck"]' },
  { name: "refb-sources-1536x1024", path: "/sources", search: "?view=shelves&ceremony=0&door=0", width: 1536, height: 1024, theme: "dark", language: "ar", reference: ["docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-rooms/REF-10-manuscript-restoration-diorama.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-rooms/REF-55-archive-diorama.png"], readySelector: '[data-visual="sources-browse-deck"]' },
  { name: "refb-kids-1254x1254", path: "/kids", width: 1254, height: 1254, theme: "dark", language: "ar", reference: ["docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-kids/REF-44-camel-mascot.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-kids/REF-45-fennec-fox-mascot.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-kids/REF-46-golden-lantern.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-kids/REF-47-date-palm.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-kids/REF-48-stone-water-well.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-kids/REF-49-desert-tent.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-kids/REF-50-clay-jug-bowl.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-kids/REF-51-owl-mascot.png"], readySelector: '[data-visual="kids-hero"]' },
  { name: "refb-kids-1671x941", path: "/kids", width: 1671, height: 941, theme: "dark", language: "ar", reference: ["docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/kids/REF-53-childrens-learning-corner.png"], readySelector: '[data-visual="kids-hero"]' },
  { name: "refb-audio-1672x941", path: "/audio", width: 1672, height: 941, theme: "dark", language: "ar", reference: ["docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-rooms/REF-62-recitation-studio-set.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/audio/REF-71-noble-quran-recitation-studio.png"], readySelector: '[data-visual="audio-hero"]' },
  { name: "refb-audio-1536x1024", path: "/audio", width: 1536, height: 1024, theme: "dark", language: "ar", reference: ["docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-rooms/REF-60-quran-recording-console.png"], readySelector: '[data-visual="audio-hero"]' },
  { name: "refb-quran-1672x941", path: "/quran", width: 1672, height: 941, theme: "dark", language: "ar", reference: ["docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/quran/REF-18-quran-hadith-study-desk.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/quran/REF-64-surah-fatiha-dashboard.png", "docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/assets-rooms/REF-61-quran-research-library.png"], readySelector: '[data-visual="quran-sheet"]', scrollSelector: '[data-visual="quran-mushaf"]', scrollOffset: -120 },
  { name: "refb-atlas-1672x941", path: "/atlas", width: 1672, height: 941, theme: "dark", language: "ar", reference: ["docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/atlas/REF-16-relief-table-atlas.png"], readySelector: '[role="tablist"]' },
  { name: "refb-home-1672x941", path: "/", width: 1672, height: 941, theme: "dark", language: "ar", reference: ["docs/prompts/MISTRAL_REFERENCE_EXECUTION_20261124/references/entrance/REF-69-living-seerah-home-alternative.png"] },
  // Living battle worlds: the full-screen terrain studio for each ghazwah,
  // where the standing armies (ranks of riderless mounts, baggage trains,
  // rock lines, camp fires, tent + house encampments) are built in WebGL.
  // These are the interactive 3D references the owner approved.
  { name: "terrain-badr-1440-dark-rtl", path: "/seerah/terrain", search: `?event=${encodeURIComponent("badr")}`, width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-terrain-theatre"]', settleMs: 4000 },
  { name: "terrain-uhud-1440-dark-rtl", path: "/seerah/terrain", search: `?event=${encodeURIComponent("uhud")}`, width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-terrain-theatre"]', settleMs: 4000 },
  { name: "terrain-khandaq-1440-dark-rtl", path: "/seerah/terrain", search: `?event=${encodeURIComponent("khandaq")}`, width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-terrain-theatre"]', settleMs: 4000 },
  { name: "terrain-hunayn-1440-dark-rtl", path: "/seerah/terrain", search: `?event=${encodeURIComponent("hunayn")}`, width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-terrain-theatre"]', settleMs: 4000 },
  { name: "terrain-tabuk-1440-dark-rtl", path: "/seerah/terrain", search: `?event=${encodeURIComponent("tabuk")}`, width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-terrain-theatre"]', settleMs: 4000 },
  { name: "terrain-mecca-1440-dark-rtl", path: "/seerah/terrain", search: `?event=${encodeURIComponent("mecca-conquest")}`, width: 1440, height: 1000, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-terrain-theatre"]', settleMs: 4000 },
  { name: "terrain-badr-390-dark-rtl", path: "/seerah/terrain", search: `?event=${encodeURIComponent("badr")}`, width: 390, height: 844, theme: "dark", language: "ar", readySelector: '[data-visual="seerah-terrain-theatre"]', settleMs: 4000 },
];

// ---------------------------------------------------------------------------
// Reference comparison: dependency-free PNG decoder + pixel diff.
// ---------------------------------------------------------------------------
// The reference pack ships lossless PNGs. To report a measured verdict instead
// of an assertion-free claim, a captured route is rendered to PNG (lossless)
// and decoded here alongside its reference PNG. A deterministic pixel diff is
// only meaningful when both images share dimensions; otherwise the comparison
// is recorded as a size mismatch and the caller falls back to structural
// evidence (element hooks, geometry, transforms, sampled canvas pixels).
function decodePng(buffer) {
  if (buffer.length < 8) throw new Error("PNG decode: buffer too small");
  const signature = buffer.subarray(0, 8);
  const expected = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!signature.equals(expected)) throw new Error("PNG decode: not a PNG file");

  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idatChunks = [];
  let offset = 8;
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString("latin1");
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[10];
    } else if (type === "IDAT") {
      idatChunks.push(data);
    } else if (type === "IEND") {
      break;
    }
    offset += 12 + length;
    if (offset > buffer.length) throw new Error("PNG decode: truncated chunk stream");
  }
  if (interlace !== 0) throw new Error(`PNG decode: interlaced PNGs are not supported (${width}x${height})`);
  if (bitDepth !== 8) throw new Error(`PNG decode: only 8-bit PNGs are supported (${width}x${height})`);
  if (colorType !== 2 && colorType !== 6) throw new Error(`PNG decode: only RGB/RGBA PNGs are supported (${width}x${height})`);

  const raw = inflateSync(Buffer.concat(idatChunks));
  const channels = colorType === 6 ? 4 : 3;
  const stride = width * channels;
  const pixels = Buffer.alloc(width * height * channels);
  let pos = 0;
  for (let row = 0; row < height; row += 1) {
    const filter = raw[pos];
    pos += 1;
    const rowStart = row * stride;
    const prevRowStart = row > 0 ? (row - 1) * stride : 0;
    for (let i = 0; i < stride; i += 1) {
      const rawByte = raw[pos];
      pos += 1;
      let recon;
      if (filter === 0) {
        recon = rawByte;
      } else if (filter === 1) {
        recon = (rawByte + (i >= channels ? pixels[rowStart + i - channels] : 0)) & 0xff;
      } else if (filter === 2) {
        recon = (rawByte + (row > 0 ? pixels[prevRowStart + i] : 0)) & 0xff;
      } else if (filter === 3) {
        const left = i >= channels ? pixels[rowStart + i - channels] : 0;
        const up = row > 0 ? pixels[prevRowStart + i] : 0;
        recon = (rawByte + ((left + up) >>> 1)) & 0xff;
      } else if (filter === 4) {
        const left = i >= channels ? pixels[rowStart + i - channels] : 0;
        const up = row > 0 ? pixels[prevRowStart + i] : 0;
        const upLeft = row > 0 && i >= channels ? pixels[prevRowStart + i - channels] : 0;
        let p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        recon = (rawByte + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft)) & 0xff;
      } else {
        throw new Error(`PNG decode: unsupported filter type ${filter}`);
      }
      pixels[rowStart + i] = recon;
    }
  }
  return { width, height, channels, pixels };
}

function diffPng(captured, reference, tolerance = 8) {
  if (captured.width !== reference.width || captured.height !== reference.height) {
    return {
      sizeMismatch: true,
      captured: { width: captured.width, height: captured.height, channels: captured.channels },
      reference: { width: reference.width, height: reference.height, channels: reference.channels },
    };
  }
  const count = captured.width * captured.height * captured.channels;
  let sumAbs = 0;
  let sumSq = 0;
  let maxDiff = 0;
  let withinTolerance = 0;
  for (let i = 0; i < count; i += 1) {
    const delta = Math.abs(captured.pixels[i] - reference.pixels[i]);
    sumAbs += delta;
    sumSq += delta * delta;
    if (delta > maxDiff) maxDiff = delta;
    if (delta <= tolerance) withinTolerance += 1;
  }
  const meanAbsDiff = sumAbs / count;
  const rmse = Math.sqrt(sumSq / count);
  return {
    sizeMismatch: false,
    width: captured.width,
    height: captured.height,
    channels: captured.channels,
    tolerance,
    meanAbsDiff: Number(meanAbsDiff.toFixed(4)),
    rmse: Number(rmse.toFixed(4)),
    maxDiff,
    withinTolerancePct: Number(((100 * withinTolerance) / count).toFixed(2)),
    verdict: meanAbsDiff < 2 ? "match" : "no-pixel-match",
  };
}

async function main() {
mkdirSync(outputDir, { recursive: true });
const profileDir = mkdtempSync(join(tmpdir(), "yra-visual-evidence-"));

const chrome = spawn(chromePath, [
  "--headless=new",
  "--disable-gpu",
  "--no-sandbox",
  "--hide-scrollbars",
  "--disable-background-networking",
  "--disable-default-apps",
  "--disable-extensions",
  "--disable-sync",
  `--remote-debugging-port=${debuggingPort}`,
  `--user-data-dir=${profileDir}`,
  `${origin}/`,
], { stdio: "ignore", windowsHide: true });

const delay = (milliseconds) => new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));

async function waitForDebugger() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${debuggingPort}/json/list`);
      const pages = await response.json();
      const page = pages.find((item) => item.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome has not finished opening the debugger endpoint yet.
    }
    await delay(125);
  }
  throw new Error("Chrome DevTools endpoint did not become available");
}

class DevToolsSession {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
  }

  async open() {
    await new Promise((resolveOpen, rejectOpen) => {
      this.socket.once("open", resolveOpen);
      this.socket.once("error", rejectOpen);
    });
    this.socket.on("message", (raw) => {
      const message = JSON.parse(raw.toString());
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      this.events.push(message);
    });
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolveSend, rejectSend) => {
      this.pending.set(id, { resolve: resolveSend, reject: rejectSend });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.socket.close();
  }
}

async function waitForDocument(session, expectedPath = null) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const state = await session.send("Runtime.evaluate", {
      expression: expectedPath
        ? `({ readyState: document.readyState, pathname: location.pathname })`
        : "({ readyState: document.readyState })",
      returnByValue: true,
    });
    const value = state.result.value;
    const pathReady = !expectedPath || value.pathname === expectedPath;
    if (value.readyState === "complete" && pathReady) break;
    await delay(100);
  }
  await session.send("Runtime.evaluate", {
    expression: "document.fonts ? document.fonts.ready.then(() => true) : true",
    awaitPromise: true,
    returnByValue: true,
  });
  await delay(500);
}

async function waitForMainContent(session, minimumCharacters = 120) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const probe = await session.send("Runtime.evaluate", {
      expression: `(() => {
        const main = document.querySelector("main");
        return {
          readyState: document.readyState,
          textLength: main?.textContent?.trim().length ?? 0,
        };
      })()`,
      returnByValue: true,
    });
    if (probe.result?.value?.textLength >= minimumCharacters) return;
    await delay(250);
  }
  throw new Error("The application main region never received real content");
}

const report = [];
let session;

try {
  session = new DevToolsSession(await waitForDebugger());
  await session.open();
  await session.send("Page.enable");
  await session.send("Runtime.enable");
  await session.send("Log.enable");
  await session.send("Accessibility.enable");

  await session.send("Page.navigate", { url: `${origin}/` });
  await waitForDocument(session);

  for (const testCase of cases) {
    if (caseFilter && !caseFilter.test(testCase.name)) continue;
    const eventStart = session.events.length;
    await session.send("Emulation.setDeviceMetricsOverride", {
      width: testCase.width,
      height: testCase.height,
      deviceScaleFactor: 1,
      mobile: false,
      screenWidth: testCase.width,
      screenHeight: testCase.height,
    });
    await session.send("Emulation.setEmulatedMedia", {
      media: "screen",
      features: [
        { name: "prefers-reduced-motion", value: "reduce" },
        { name: "prefers-color-scheme", value: testCase.theme },
      ],
    });
    await session.send("Runtime.evaluate", {
      expression: `localStorage.setItem("divine-mode", ${JSON.stringify(testCase.theme === "dark" ? "heaven" : "earth")}); localStorage.setItem("preferred-language", ${JSON.stringify(testCase.language)}); localStorage.setItem("institution-welcome-seen", "true");
      (() => {
        const key = "yra-visual-golden-v1";
        let saved = {};
        try { saved = JSON.parse(localStorage.getItem(key) || "{}"); } catch { saved = {}; }
        localStorage.setItem(key, JSON.stringify({ ...saved, theme: ${JSON.stringify(testCase.theme)}, lang: ${JSON.stringify(
          testCase.language === "en" ? "en" : "ar",
        )} }));
      })();`,
    });
    await session.send("Page.navigate", { url: `${origin}${testCase.path}${testCase.search ?? ""}` });
    await waitForDocument(session, testCase.path === "/home" ? "/" : testCase.path);
    await waitForMainContent(session);

    const clickSequence = testCase.clickSequence ?? (testCase.clickText ? [testCase.clickText] : []);
    for (const clickText of clickSequence) {
      // The action target can mount late (lazy route chunks, the 10 MB library
      // catalog). Poll briefly instead of failing on the first missing frame.
      const clickDeadline = Date.now() + 30_000;
      let clicked = false;
      let lastDetail = "";
      while (Date.now() < clickDeadline) {
        const actionResult = await session.send("Runtime.evaluate", {
          expression: `(() => {
            const candidates = [...document.querySelectorAll("[role=tab]")]
              .concat([...document.querySelectorAll("button")]);
            const target = candidates.find((button) => button.textContent?.includes(${JSON.stringify(clickText)}));
            if (!target) throw new Error(${JSON.stringify(`Visual evidence action target not found: ${clickText}`)});
            target.scrollIntoView({ block: "center", inline: "nearest" });
            target.click();
          })()`,
        });
        if (!actionResult.exceptionDetails) {
          clicked = true;
          break;
        }
        lastDetail = actionResult.exceptionDetails.exception?.description ?? actionResult.exceptionDetails.text;
        await delay(500);
      }
      if (!clicked) {
        throw new Error(`Visual action failed for ${testCase.name} (${clickText}): ${lastDetail}`);
      }
      await delay(testCase.actionDelayMs ?? 1200);
    }
    if (testCase.readySelector) {
      // A 10.7 MB catalog cannot be assumed to be on screen when
      // readyState completes. Without this the Library evidence was a
      // screenshot of the loading spinner.
      const deadline = Date.now() + 120_000;
      let found = false;
      while (Date.now() < deadline) {
        const probe = await session.send("Runtime.evaluate", {
          expression: `Boolean(document.querySelector(${JSON.stringify(testCase.readySelector)}))`,
          returnByValue: true,
        });
        if (probe.result?.value === true) {
          found = true;
          break;
        }
        await delay(500);
      }
      if (!found) throw new Error(`Visual evidence never became ready for ${testCase.name}: ${testCase.readySelector}`);
      await delay(300);
    }
    // WebGL scenes keep building after the DOM is ready (geometry, instancing,
    // first render). A settle delay gives the scene time to be on screen so
    // the evidence is not a blank canvas.
    if (testCase.settleMs) await delay(testCase.settleMs);
    if (testCase.scrollSelector) {
      await session.send("Runtime.evaluate", {
        expression: `document.querySelector(${JSON.stringify(testCase.scrollSelector)})?.scrollIntoView({ block: "start" })`,
      });
      await delay(250);
    }
    if (testCase.scrollOffset) {
      await session.send("Runtime.evaluate", { expression: `window.scrollBy(0, ${testCase.scrollOffset})` });
      await delay(150);
    }

    const diagnostics = await session.send("Runtime.evaluate", {
      expression: `(() => {
        const viewportWidth = window.innerWidth;
        const overflowElements = [...document.querySelectorAll("body *")]
          .map((element) => {
            const rect = element.getBoundingClientRect();
            return { element, rect };
          })
          .filter(({ element, rect }) => {
            const style = getComputedStyle(element);
            return style.display !== "none" && style.visibility !== "hidden" && rect.width > 1 &&
              (rect.left < -1 || rect.right > viewportWidth + 1);
          })
          .slice(0, 12)
          .map(({ element, rect }) => ({
            tag: element.tagName.toLowerCase(),
            id: element.id,
            className: typeof element.className === "string" ? element.className.slice(0, 160) : "",
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
          }));
        return {
          url: location.href,
          title: document.title,
          viewportWidth,
          viewportHeight: window.innerHeight,
          documentWidth: document.documentElement.scrollWidth,
          documentHeight: document.documentElement.scrollHeight,
          bodyWidth: document.body.scrollWidth,
          applicationMounted: Boolean(document.querySelector("#root")?.children.length),
          expectedOrigin: ${JSON.stringify(origin)},
          originMatches: location.origin === ${JSON.stringify(origin)},
          theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
          language: document.documentElement.lang,
          direction: document.documentElement.dir,
          shellLanguage: document.querySelector(".vg-shell")?.getAttribute("data-lang") ?? null,
          contentLanguageNotice: Boolean(document.querySelector('[data-visual="content-language-notice"]')),
      contentLanguageShape: document
        .querySelector('[data-visual="content-language-notice"]')
        ?.getAttribute("data-content-shape") ?? null,
          horizontalOverflow: document.documentElement.scrollWidth > viewportWidth + 1,
          overflowElements,
          visiblyUnnamedInteractive: [...document.querySelectorAll("button, a[href], [role='button'], [role='link']")]
            .filter((element) => {
              const style = getComputedStyle(element);
              if (style.display === "none" || style.visibility === "hidden") return false;
              const label = element.getAttribute("aria-label") || element.getAttribute("title") || element.textContent?.trim();
              const imageLabel = element.querySelector("img")?.getAttribute("alt");
              return !label && !imageLabel;
            })
            .slice(0, 12)
            .map((element) => ({
              tag: element.tagName.toLowerCase(),
              href: element.getAttribute("href"),
              className: typeof element.className === "string" ? element.className.slice(0, 160) : "",
              html: element.outerHTML.slice(0, 260),
            })),
        };
      })()`,
      returnByValue: true,
    });

    const accessibility = await session.send("Accessibility.getFullAXTree");
    const unnamedInteractive = accessibility.nodes.filter((node) => {
      const role = node.role?.value;
      return (role === "button" || role === "link") && !node.name?.value;
    }).length;

    const usePng = Boolean(testCase.reference);
    const screenshot = await session.send("Page.captureScreenshot", {
      format: usePng ? "png" : "jpeg",
      ...(usePng ? {} : { quality: 86 }),
      fromSurface: true,
      captureBeyondViewport: false,
    });
    const screenshotBuffer = Buffer.from(screenshot.data, "base64");
    const screenshotExt = usePng ? ".png" : ".jpg";
    const screenshotPath = join(outputDir, `${testCase.name}${screenshotExt}`);
    writeFileSync(screenshotPath, screenshotBuffer);

    // Reference comparison: deterministic pixel diff against the approved
    // reference PNG(s) when a reference is declared on the case. `reference`
    // may be a single path or an array of paths; one capture is compared
    // against each reference. The verdict is recorded verbatim so a row is
    // never upgraded to visual parity on the strength of route liveness.
    let comparisons = null;
    if (usePng) {
      try {
        const captured = decodePng(screenshotBuffer);
        const references = Array.isArray(testCase.reference) ? testCase.reference : [testCase.reference];
        comparisons = references.map((ref) => {
          try {
            const referenceBuffer = readFileSync(resolve(repositoryRoot, ref));
            const reference = decodePng(referenceBuffer);
            const result = diffPng(captured, reference);
            result.referencePath = ref;
            return result;
          } catch (error) {
            return { referencePath: ref, error: error.message, verdict: "error" };
          }
        });
      } catch (error) {
        comparisons = [{ error: error.message, verdict: "error" }];
      }
    }

    // Structural evidence for WebGL-heavy surfaces: canvas count, dimensions,
    // WebGL context presence, and a sampled centre pixel. Used when a
    // deterministic pixel diff against the reference is not achievable (for
    // example when capture and reference dimensions differ). It confirms the
    // live surface rendered something, not that it matches the reference.
    const canvasEvidence = await session.send("Runtime.evaluate", {
      expression: `(() => {
        const canvases = [...document.querySelectorAll("canvas")];
        return canvases.map((canvas) => {
          const rect = canvas.getBoundingClientRect();
          let webgl = false;
          try { webgl = Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl")); } catch {}
          let sample = null;
          try {
            const ctx2d = canvas.getContext("2d");
            if (ctx2d && canvas.width > 0 && canvas.height > 0) {
              const data = ctx2d.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
              sample = { r: data[0], g: data[1], b: data[2], a: data[3] };
            }
          } catch {}
          return {
            width: canvas.width,
            height: canvas.height,
            rectWidth: Math.round(rect.width),
            rectHeight: Math.round(rect.height),
            webgl,
            sample,
          };
        });
      })()`,
      returnByValue: true,
    });

    const newEvents = session.events.slice(eventStart);
    // Browser log entries (Log.entryAdded) also surface noise from cross-origin
    // third-party frames — e.g. the YouTube player's widgetapi postMessage warnings
    // inside embeds. Those are not app defects, so only same-origin log entries
    // count as runtime errors; the rest are recorded separately as thirdPartyNoise.
    const isAppOrigin = (url) => !url || url.startsWith(origin) || url.startsWith("/");
    const toEntry = (event) => ({
      method: event.method,
      text: event.params?.entry?.text ?? event.params?.exceptionDetails?.text ?? event.params?.type ?? "unknown",
      url: event.params?.entry?.url ?? event.params?.exceptionDetails?.url ?? null,
    });
    const runtimeErrors = newEvents
      .filter((event) => event.method === "Runtime.exceptionThrown" ||
        (event.method === "Log.entryAdded" && ["error", "warning"].includes(event.params.entry.level) && isAppOrigin(event.params.entry.url)) ||
        (event.method === "Runtime.consoleAPICalled" && event.params.type === "error"))
      .map(toEntry);
    const thirdPartyNoise = newEvents
      .filter((event) => event.method === "Log.entryAdded" && ["error", "warning"].includes(event.params.entry.level) && !isAppOrigin(event.params.entry.url))
      .map(toEntry);

    report.push({
      ...testCase,
      screenshot: screenshotPath.replaceAll("\\", "/"),
      comparisons,
      canvasEvidence: canvasEvidence.result?.value ?? null,
      ...diagnostics.result.value,
      unnamedInteractive,
      runtimeErrors,
      thirdPartyNoise,
    });
  }

  const caseByName = new Map(cases.map((item) => [item.name, item]));
  const withExpectations = report.map((item) => {
    const declared = caseByName.get(item.name);
    const expectedLanguage = declared?.language === "en" ? "en" : "ar";
    const expectedDirection = expectedLanguage === "ar" ? "rtl" : "ltr";
    const shellLang = item.shellLanguage ?? null;
    return {
      ...item,
      expectedLanguage,
      expectedDirection,
      shellLanguage: shellLang,
      matchesDeclaredLanguage: shellLang === expectedLanguage,
      matchesDeclaredDirection: item.direction === expectedDirection,
    };
  });
  const mismatched = withExpectations.filter(
    (item) => !item.matchesDeclaredLanguage || !item.matchesDeclaredDirection,
  );
  const reportPath = join(outputDir, "visual-evidence-report.json");
  writeFileSync(
    reportPath,
    `${JSON.stringify({ origin, reducedMotion: true, cases: withExpectations }, null, 2)}\n`,
  );

  const compared = withExpectations.filter((item) => item.comparisons);
  const comparisonReport = {
    origin,
    comparedCount: compared.length,
    cases: compared.map((item) => ({
      name: item.name,
      screenshot: item.screenshot,
      comparisons: item.comparisons,
    })),
  };
  const comparisonPath = join(outputDir, "comparison-report.json");
  writeFileSync(comparisonPath, `${JSON.stringify(comparisonReport, null, 2)}\n`);
  const allComparisons = compared.flatMap((item) => item.comparisons);
  const matchCount = allComparisons.filter((c) => c.verdict === "match").length;
  const mismatchCount = allComparisons.filter((c) => c.verdict === "no-pixel-match").length;
  const sizeMismatchCount = allComparisons.filter((c) => c.sizeMismatch === true).length;
  const errorCount = allComparisons.filter((c) => c.verdict === "error").length;
  console.log(`Reference comparisons: ${compared.length} cases / ${allComparisons.length} comparisons (matches: ${matchCount}, no-pixel-match: ${mismatchCount}, size-mismatch: ${sizeMismatchCount}, errors: ${errorCount}).`);

  const failed = withExpectations.filter((item) => !item.applicationMounted || !item.originMatches || item.horizontalOverflow || item.runtimeErrors.length || item.visiblyUnnamedInteractive.length || !item.matchesDeclaredLanguage || !item.matchesDeclaredDirection);
  console.log(`Visual evidence captured: ${withExpectations.length} cases.`);
  console.log(`Application mount failures: ${withExpectations.filter((item) => !item.applicationMounted || !item.originMatches).length}.`);
  console.log(`Horizontal overflow failures: ${withExpectations.filter((item) => item.horizontalOverflow).length}.`);
  console.log(`Runtime error cases: ${withExpectations.filter((item) => item.runtimeErrors.length).length}.`);
  console.log(`Cases with third-party (cross-origin embed) log noise only: ${withExpectations.filter((item) => !item.runtimeErrors.length && item.thirdPartyNoise?.length).length}.`);
  console.log(`Cases with visible unnamed interactive elements: ${withExpectations.filter((item) => item.visiblyUnnamedInteractive.length).length}.`);
  console.log(`Cases whose rendered language/direction did not match the case name: ${mismatched.length}.`);
  if (failed.length) {
    console.log(`Review required: ${failed.map((item) => item.name).join(", ")}`);
    process.exitCode = 1;
  }
} finally {
  session?.close();
  chrome.kill();
}
}

const invokedDirectly = process.argv[1] === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  await main();
}
