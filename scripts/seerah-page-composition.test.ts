/**
 * Seerah hub + live stops - approved reference 07_seerah.png and the ten
 * immersive plates (03_IMMERSIVE_SEERAH).
 *
 * Composition contract for `/seerah`: one fixed viewport, five regions
 * (hero, chapter rail, journey band, chapter detail, explore rail). Dense
 * secondary material opens in real dialogs and every dense region scrolls
 * internally; the page itself never becomes a long document.
 *
 * The reference's ambition figures (26 chapters · 180+ events · 350+ media)
 * are not this registry, so every displayed number is measured from the
 * local editorial structure, and journey paths stay schematic.
 *
 * Stage contract for `/seerah/world?stop=`: the ten canonical journey stops
 * open real, existing living-world scenes at authored vantage points. No
 * second engine, no invented scene ids, no historical dramatisation.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { CHAPTERS, CATEGORIES, SEERAH_COUNTS } from "../client/src/visual-golden/services/seerah";
import { SEERAH_JOURNEY_STOPS } from "../client/src/visual-golden/services/seerah-journey";
import { SEERAH_LIVE_STAGES } from "../client/src/visual-golden/services/seerah-live";
import { getWorldScene } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import { resolveWorldViewpoint } from "../client/src/visual-golden/components/seerah/world/WorldViewpoints";
import { listGhazawatScenes } from "../client/src/visual-golden/services/seerah-ghazawat";
import { ATLAS_COUNTS } from "../client/src/visual-golden/services/atlas";
import { CANONICAL_VISUAL_PATHS } from "../client/src/visual-golden/lib/public-shell";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const page = read("client/src/visual-golden/pages/SeerahPage.tsx");
const css = read("client/src/visual-golden/pages/SeerahPage.module.css");
const stageHost = read("client/src/visual-golden/components/seerah/SeerahStopStage.tsx");
const stageCss = read("client/src/visual-golden/components/seerah/SeerahStopStage.module.css");
const worldPage = read("client/src/visual-golden/pages/SeerahWorldPage.tsx");

test("the hub is one fixed viewport with five designated regions", () => {
  assert.match(css, /height: calc\(100dvh - var\(--hub-header-h, 68px\)\)/);
  assert.match(css, /\.page \{[^}]*overflow: hidden;/s);
  assert.match(css, /grid-template-rows:/);
  assert.match(page, /data-visual="seerah-hero"/);
  assert.match(page, /data-visual="seerah-journey-band"/);
  assert.match(page, /data-visual="seerah-chapter-detail"/);
  assert.match(page, /data-visual="seerah-explore-rail"/);
  // Dense secondary material is a real dialog, not more page height.
  assert.match(page, /role="dialog"/);
  assert.match(page, /aria-modal="true"/);
  assert.match(page, /createPortal\(/);
});

test("the hero keeps the plate composition with a measured ledger", () => {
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
  assert.match(css, /\.heroPrimary/);
  assert.match(css, /\.heroGhost/);
});

test("the journey band labels the recorded stops and opens the real theatre", () => {
  assert.match(page, /data-visual="seerah-journey-band"/);
  assert.match(page, /\{SEERAH_JOURNEY_STOPS\.length\} محطات رحلة مسجّلة/);
  assert.match(page, /عرض الخريطة التفاعلية/);
  // Every stop node resolves through the live stage registry.
  assert.match(page, /SEERAH_LIVE_STAGES\.map/);
  assert.match(page, /liveStageHref\(stage\)/);
  // The real theatre component stays mounted exactly as contracted.
  assert.match(page, /<SeerahJourneyTheatre initialIndex=\{journeyInitialIndex\} \/>/);
  assert.match(page, /"seerah-journey-theatre"/);
  assert.match(css, /\.journeyBand/);
  assert.match(css, /\.bandCta/);
  assert.match(css, /\.pathNode/);
});

test("the chapter rail keeps index chips and an all-chapters gateway", () => {
  assert.match(page, /data-chapter-id=\{item\.id\}/);
  assert.match(page, /styles\.stageIndex/);
  assert.match(page, /String\(item\.order\)\.padStart\(2, "0"\)/);
  assert.match(page, /className=\{styles\.allChapters\}/);
  assert.match(page, /جميع الفصول/);
  assert.match(page, /\{SEERAH_COUNTS\.timelineEvents\} محطة في القاعدة/);
  assert.match(css, /\.stageIndex/);
  assert.match(css, /\.allChapters/);
  // Selecting a chapter stays a canonical query on the same route.
  assert.match(page, /navigate\(`\/seerah\?chapter=\$\{encodeURIComponent\(chapterId\)\}`\)/);
});

test("the chapter detail keeps four real columns and its measured reader", () => {
  assert.match(css, /\.chapterDetail \{[^}]*grid-template-columns:/s);
  assert.match(page, /events\.slice\(0, 5\)/);
  assert.match(page, /openChapter\(eventIndex\)/);
  assert.match(page, /chapterPlate/);
  assert.match(page, /mediaPlay/);
  assert.match(page, /chapter\.keywords\.slice\(0, 5\)/);
  assert.match(page, /chapter\.details\.split\("\\n\\n"\)\[0\]/);
  assert.match(css, /\.stationPanel/);
  assert.match(css, /\.chapterMedia/);
  assert.match(css, /\.chapterInfo/);
  assert.match(css, /\.chapterSide/);
});

test("the explore rail routes into canonical governed surfaces only", () => {
  assert.match(page, /data-visual="seerah-explore-rail"/);
  assert.match(page, /المصادر والمراجع/);
  assert.match(page, /الخرائط والمسارات/);
  assert.match(page, /الرحلات والغزوات/);
  assert.match(page, /قاعدة السيرة الزمنية/);
  assert.match(page, /مقالات ودراسات/);
  assert.match(page, /الصوت والتلاوات/);
  assert.match(page, /visual: "seerah-explore-world"/);
  assert.match(page, /data-visual=\{card\.visual\}/);
  assert.match(page, /href: "\/seerah\/world"/);
  // Measured counts only.
  assert.match(page, /\{ATLAS_COUNTS\.nodes\} موضعًا تخطيطيًا/);
  assert.match(page, /\{SEERAH_COUNTS\.timelineEvents\} محطة مسجّلة/);
  assert.match(page, /\{listGhazawatScenes\(\)\.length\} مشهدًا/);
  assert.match(page, /\{SEERAH_LIVE_STAGES\.length\} محطات حية/);
  assert.match(css, /\.exploreRail/);
  assert.match(css, /\.exploreGrid/);
  assert.match(css, /\.exploreCard/);
});

test("every live stop resolves to an existing scene, viewpoint and governed link", () => {
  assert.equal(SEERAH_LIVE_STAGES.length, 10);
  assert.equal(SEERAH_LIVE_STAGES.length, SEERAH_JOURNEY_STOPS.length);
  const chapterById = new Map(CHAPTERS.map((chapter) => [chapter.id, chapter]));
  const seenScenes = new Map<string, string[]>();

  for (const stage of SEERAH_LIVE_STAGES) {
    const scene = getWorldScene(stage.sceneId);
    assert.ok(scene, `${stage.stop.id}: scene ${stage.sceneId} must exist in the registry`);
    const pose = resolveWorldViewpoint(scene, stage.view);
    assert.equal(pose.id, stage.view, `${stage.stop.id}: viewpoint ${stage.view} must resolve as authored`);
    // The clock is frozen so a night stage stays night while walking.
    assert.equal(stage.presentation.environment?.frozen, true, `${stage.stop.id}: stage clock must be frozen`);
    assert.ok(
      typeof stage.presentation.exposure === "number",
      `${stage.stop.id}: a stage exposure keeps the grade stable`,
    );
    // Deep links close over canonical ids that exist in the editorial data.
    const chapter = chapterById.get(stage.stop.chapterId);
    assert.ok(chapter, `${stage.stop.id}: chapter ${stage.stop.chapterId} must exist`);
    if (stage.stop.eventId) {
      const event = chapter.timelineEvents?.find((item) => item.id === stage.stop.eventId);
      assert.ok(event, `${stage.stop.id}: event ${stage.stop.eventId} must exist inside its chapter`);
    }
    seenScenes.set(stage.sceneId, [...(seenScenes.get(stage.sceneId) ?? []), stage.stop.id]);
  }

  // Reused scenes must be visually distinct stages, and renamed reuse must
  // carry its own disclosure. This is the honesty boundary, tested.
  for (const [sceneId, stops] of seenScenes) {
    if (stops.length < 2) continue;
    const variants = new Set(
      stops.map((stopId) => {
        const stage = SEERAH_LIVE_STAGES.find((item) => item.stop.id === stopId)!;
        return `${stage.view}@${stage.presentation.environment?.startHour}`;
      }),
    );
    assert.equal(
      variants.size,
      stops.length,
      `${sceneId}: reused scene stops need distinct viewpoint/hour pairs`,
    );
  }
  const thawr = SEERAH_LIVE_STAGES.find((stage) => stage.stop.id === "hijrah-thawr")!;
  assert.equal(thawr.sceneId, "hira-cave");
  assert.ok(thawr.presentation.disclosureAr, "reused cave geometry must state its reconstruction");
  assert.ok(thawr.presentation.nameAr, "renamed reuse must publish its own stage name");
});

test("the world route branches into the live stop stage without a second engine", () => {
  assert.match(worldPage, /liveStageById\(new URLSearchParams\(search\)\.get\("stop"\)\)/);
  assert.match(worldPage, /<SeerahStopStage stage=\{stage\} \/>/);
  assert.match(stageHost, /<LivingSeerahWorld/);
  assert.match(stageHost, /sceneId=\{scene\.id\}/);
  assert.match(stageHost, /presentation=\{stage\.presentation\}/);
  assert.match(stageHost, /resolveWorldViewpoint\(scene, stage\.view\)/);
  assert.match(stageHost, /data-stop=\{stage\.stop\.id\}/);
  // Ten rail destinations, real arrows, canonical reading link and disclosure.
  assert.match(stageHost, /SEERAH_LIVE_STAGES\.map/);
  assert.match(stageHost, /liveStageReadingHref\(stage\)/);
  assert.match(stageHost, /data-visual="seerah-stage-disclosure"/);
  assert.match(stageHost, /requestFullscreen/);
  assert.match(stageCss, /@media \(prefers-reduced-motion: reduce\)/);
  // No sacred figures are introduced by the stage chrome. Environmental
  // WebP plates in the stop deck are allowed; figurative actors are not.
  for (const forbidden of ["figure", "npc", "companion", "prophet"]) {
    assert.ok(!stageHost.toLowerCase().includes(forbidden), `stage chrome must not introduce ${forbidden}`);
  }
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

test("a chapter switch reveals the detail columns once and honours reduced motion", () => {
  assert.match(page, /<section key=\{chapter\.id\} className=\{styles\.chapterDetail\}/);
  assert.match(css, /@keyframes chapterReveal/);
  assert.match(css, /animation: chapterReveal 420ms cubic-bezier/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.chapterDetail \{\s*animation: none;/);
});

test("selected-station detail switches the hub to a scrolling column instead of overlapping", () => {
  // The inline event detail spans the chapter grid and is taller than one
  // viewport; the one-viewport hub must relax in that mode only.
  assert.match(page, /selectedEvent \? styles\.pageScroll : ""/);
  assert.match(css, /\.page\.pageScroll \{[^}]*height: auto;/s);
  assert.match(css, /\.page\.pageScroll \{[^}]*overflow: visible;/s);
  assert.match(css, /\.page\.pageScroll \{[^}]*grid-template-rows: none;/s);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.page\.pageScroll \{\s*grid-template-rows: none;/);
});

test("the composition stays responsive and motion-safe", () => {
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?height: calc\(100dvh - var\(--hub-header-h, 56px\)\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.pathDash \{\s*animation: none;/s);
});

test("the terrain and living-world studios hand the reader back and forth", () => {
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
  // The passport is mounted on the gateway page (inside the passport dialog).
  assert.match(page, /SeerahTravelPassport/);
  assert.match(page, /overlay\.kind === "passport"/);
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
