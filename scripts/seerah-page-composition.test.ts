/**
 * Seerah full-page composition — approved reference 07_seerah.png.
 *
 * The reference is a whole page: a plate hero with identity, a service row,
 * two entry CTAs and a ledger; a journey band above the interactive path; a
 * chapter rail with index chips and an "all chapters" gateway; and an
 * explore rail into the governed surfaces. The reference's ambition figures
 * (26 chapters · 180+ events · 350+ media) are not this registry, so every
 * displayed number must be measured from the local editorial structure, and
 * journey paths stay schematic.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { CHAPTERS, CATEGORIES, SEERAH_COUNTS } from "../client/src/visual-golden/services/seerah";
import { SEERAH_JOURNEY_STOPS } from "../client/src/visual-golden/services/seerah-journey";
import { listGhazawatScenes } from "../client/src/visual-golden/services/seerah-ghazawat";
import { ATLAS_COUNTS } from "../client/src/visual-golden/services/atlas";
import { CANONICAL_VISUAL_PATHS } from "../client/src/visual-golden/lib/public-shell";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const page = read("client/src/visual-golden/pages/SeerahPage.tsx");
const css = read("client/src/visual-golden/pages/SeerahPage.module.css");

test("the hero keeps the plate composition with a measured ledger", () => {
  assert.match(page, /data-visual="seerah-hero"/);
  assert.match(page, /styles\.heroPlate/);
  assert.match(page, /\/visual-golden\/art\/worlds\/seerah\.webp/);
  assert.match(page, /\{SEERAH_COUNTS\.chapters\}/);
  assert.match(page, /\{SEERAH_COUNTS\.timelineEvents\}/);
  assert.match(page, /\{SEERAH_JOURNEY_STOPS\.length\}/);
  assert.match(page, /\{SEERAH_COUNTS\.categories\}/);
  assert.match(page, /الأعداد من البنية التحريرية المحلية/);
  assert.match(css, /\.heroPlate/);
  assert.match(css, /\.heroServices/);
  assert.match(css, /\.heroLedger/);
});

test("the hero never prints the reference's ambition figures", () => {
  for (const figure of ["350+", "180+", "26 فصلًا رئيسيًا", "12 مسارًا"]) {
    assert.ok(!page.includes(figure), `page must not print the unmeasurable figure ${figure}`);
  }
});

test("the page keeps a single h1", () => {
  const h1Count = (page.match(/<h1[ >]/g) ?? []).length;
  assert.equal(h1Count, 1, "one page-level h1 in the hero only");
});

test("the service row and CTAs point at real surfaces", () => {
  assert.match(page, /<Link href="\/seerah\/database">/);
  assert.match(page, /<Link href="\/atlas">/);
  assert.match(page, /<Link href="\/sources">/);
  assert.match(page, /<Link href="\/basirah">/);
  assert.match(page, /ابدأ رحلة السيرة/);
  assert.match(page, /نبذة عن الرحلة السينمائية/);
  assert.match(page, /document\.getElementById\("chapter-reading"\)\?\.scrollIntoView/);
  assert.match(page, /document\.getElementById\("seerah-journey-theatre"\)\?\.scrollIntoView/);
  assert.match(css, /\.heroPrimary/);
  assert.match(css, /\.heroGhost/);
});

test("the journey band labels the recorded stops and keeps the theatre intact", () => {
  assert.match(page, /data-visual="seerah-journey-band"/);
  assert.match(page, /\{SEERAH_JOURNEY_STOPS\.length\} محطات رحلة مسجّلة/);
  assert.match(page, /عرض الخريطة التفاعلية/);
  // The real theatre component stays mounted exactly as contracted.
  assert.match(page, /<SeerahJourneyTheatre initialIndex=\{journeyInitialIndex\} \/>/);
  assert.match(page, /id="seerah-journey-theatre"/);
  assert.match(css, /\.journeyBand/);
  assert.match(css, /\.bandCta/);
});

test("the chapter rail keeps index chips and an all-chapters gateway", () => {
  assert.match(page, /data-chapter-id=\{c\.id\}/);
  assert.match(page, /styles\.stageIndex/);
  assert.match(page, /String\(c\.order\)\.padStart\(2, "0"\)/);
  assert.match(page, /className=\{styles\.allChapters\}/);
  assert.match(page, /جميع الفصول/);
  assert.match(page, /\{SEERAH_COUNTS\.timelineEvents\} محطة في القاعدة/);
  assert.match(css, /\.stageIndex/);
  assert.match(css, /\.allChapters/);
});

test("the explore rail routes into canonical governed surfaces only", () => {
  assert.match(page, /data-visual="seerah-explore-rail"/);
  assert.match(page, /المصادر والمراجع/);
  assert.match(page, /الخرائط والمسارات/);
  assert.match(page, /الرحلات والغزوات/);
  assert.match(page, /قاعدة السيرة الزمنية/);
  assert.match(page, /مقالات ودراسات/);
  assert.match(page, /الصوت والتلاوات/);
  assert.match(page, /data-visual="seerah-explore-world"/);
  assert.match(page, /<Link href="\/seerah\/world" className=\{styles\.exploreCard\}/);
  // Measured counts only.
  assert.match(page, /\{ATLAS_COUNTS\.nodes\} موضعًا تخطيطيًا/);
  assert.match(page, /\{SEERAH_COUNTS\.timelineEvents\} محطة مسجّلة/);
  assert.match(page, /\{listGhazawatScenes\(\)\.length\} مشهدًا/);
  // The battles card selects the real recorded chapter — no invented route.
  assert.match(page, /selectChapter\("battles-conquests"\)/);
  assert.match(css, /\.exploreRail/);
  assert.match(css, /\.exploreGrid/);
  assert.match(css, /\.exploreCard/);
});

test("registry totals used by the composition match the governed data exactly", () => {
  assert.equal(CHAPTERS.length, SEERAH_COUNTS.chapters);
  assert.equal(CATEGORIES.length, SEERAH_COUNTS.categories);
  assert.equal(
    SEERAH_COUNTS.timelineEvents,
    CHAPTERS.reduce((sum, chapter) => sum + (chapter.timelineEvents?.length ?? 0), 0),
  );
  assert.equal(SEERAH_JOURNEY_STOPS.length, 10);
  // The atlas must account for every station of the timeline: the schematic
  // pins plus the routes that span several places. A hard-coded pin count
  // would only lock the number, not the coverage.
  assert.equal(
    ATLAS_COUNTS.nodes + ATLAS_COUNTS.compositeRoutes,
    ATLAS_COUNTS.stations,
  );
  assert.equal(listGhazawatScenes().length, 7);
  // Every rail destination is a declared canonical public route.
  for (const path of ["/seerah/database", "/seerah/world", "/seerah/terrain", "/atlas", "/relationships", "/sources", "/basirah", "/audio"]) {
    assert.ok(
      (CANONICAL_VISUAL_PATHS as readonly string[]).includes(path),
      `${path} must stay a canonical route`,
    );
  }
});

test("the composition stays responsive and motion-safe", () => {
  assert.match(css, /@media \(max-width: 1000px\)[\s\S]*?\.exploreGrid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.exploreGrid \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test("the terrain and living-world studios hand the reader back and forth", () => {
  const worldPage = read("client/src/visual-golden/pages/SeerahWorldPage.tsx");
  const terrainPage = read("client/src/visual-golden/pages/SeerahTerrainStudio.tsx");
  assert.match(worldPage, /data-visual="world-to-terrain"/);
  assert.match(worldPage, /\/seerah\/terrain\?event=/);
  assert.match(terrainPage, /data-visual="terrain-to-world"/);
  assert.match(terrainPage, /\/seerah\/world\?scene=/);
  for (const id of ["badr-valley", "uhud-mountain", "khandaq-trench"]) {
    assert.ok(worldPage.includes(id), `world needs a terrain hand-off for ${id}`);
  }
  for (const event of ["badr", "uhud", "khandaq"]) {
    assert.ok(terrainPage.includes(event), `terrain needs a world hand-off for ${event}`);
  }
});

test("the travel passport binds the four seerah gates through the shared ledgers", () => {
  const passport = read("client/src/visual-golden/components/seerah/SeerahTravelPassport.tsx");
  // The passport is mounted on the gateway page.
  assert.match(page, /SeerahTravelPassport/);
  // It reads the persisted visited-scene ledger owned by WorldTravel.
  assert.match(passport, /getVisitedScenes/);
  assert.match(read("client/src/visual-golden/components/seerah/world/WorldTravel.ts"), /seerah\.world\.visited\.v1/);
  // It reads the read-chapters ledger owned by the page.
  assert.match(passport, /seerah-read-chapters-v1/);
  // Continue deep-links to the last visited world scene, not to a generic card.
  assert.match(passport, /\/seerah\/world\?scene=/);
  // Chapter enter links reuse the page selection contract.
  assert.match(passport, /\/seerah\?chapter=/);
  // The eight chapters and fifteen scenes come from the registries, not literals.
  assert.match(passport, /CHAPTERS\.map/);
  assert.match(passport, /WORLD_SCENES\.length/);
  // The band publishes a stable visual hook and carries its own styles.
  assert.match(passport, /data-visual="seerah-travel-passport"/);
  assert.match(css, /\.passport\b/);
});
