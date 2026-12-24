/**
 * Kids reference surface - owner reference YRA 08 "Islamic Kids World",
 * committed as REF-05 (the two files are pixel-identical; see
 * layout.json.ownerAuthority for both hashes).
 *
 * The approved reference is a whole page: a 66px top bar, a 175px kids
 * sidebar, a painted hero with a live journey card, eight arcade portals,
 * four feature cards, one 5-item dock and a decorative floor. The rebuild is
 * live DOM over clean art tiles - never the reference screenshot as a
 * background - and every progress figure is measured from the governed
 * registry plus this device's real local storage.
 *
 * The stage borrows the ONE app shell: the reference's own top bar and 175px
 * sidebar are retired in favour of the shared institution header and sidebar,
 * and the kids sections become a tactile in-page toolbar directly under the
 * shared header. The section is viewport-sized and a deeper world opens in a
 * panel that owns its own scroll.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { KIDS_COUNTS, KIDS_STORIES } from "../client/src/visual-golden/services/kids";
import { PARENT_DISCOVERY_SOURCES } from "../shared/kids-media-governance";
import { mediaAssetRegistry, childrenAdaptationRegistry } from "../shared/knowledge-registry";
import { CANONICAL_VISUAL_PATHS } from "../client/src/visual-golden/lib/public-shell";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const page = read("client/src/visual-golden/pages/KidsPage.tsx");
const css = read("client/src/visual-golden/pages/KidsPage.module.css");
const scene = read("client/src/visual-golden/components/reference/kids/KidsWorldScene.tsx");
const sceneCss = read("client/src/visual-golden/components/reference/kids/KidsWorldScene.module.css");
const layout = JSON.parse(
  read("client/src/visual-golden/components/reference/kids/layout.json"),
) as {
  reference: { path: string; sha256: string; width: number; height: number };
  ownerAuthority: { id: string; sha256: string; width: number; height: number };
  canvas: { topbarPx: number; sidebarPx: number };
  slots: Record<string, { cards?: number; items?: number; widthPct?: number }>;
  artTiles: Record<string, { file?: string; files?: string[] }>;
};
const referenceHash = createHash("sha256")
  .update(readFileSync(join(repoRoot, layout.reference.path)))
  .digest("hex");

test("the dashboard is the approved YRA 08 / REF-05 reference and pins its hash", () => {
  assert.equal(layout.reference.sha256, referenceHash, "the measured reference must be the committed file");
  assert.equal(layout.reference.width, 1672);
  assert.equal(layout.reference.height, 941);
  assert.equal(layout.ownerAuthority.id, "YRA 08");
  assert.equal(layout.ownerAuthority.sha256, "d4a335439e23b26f24b83219d67ea4feed7ee6e289a732260c459ad4dce259df");
  assert.equal(layout.ownerAuthority.width, 1672);
  assert.equal(layout.ownerAuthority.height, 941);
  assert.match(scene, /data-kids-reference="REF-05"/);
  assert.match(page, /<KidsWorldScene/);
});

test("the section fits the viewport and opens deeper worlds in a scrolling panel", () => {
  assert.match(scene, /data-kids-panel="deep"/);
  assert.match(scene, /hidden=\{!deepOpen\}/);
  assert.match(sceneCss, /\.deep \{[\s\S]*?overflow-y: auto/);
  assert.match(sceneCss, /\.deep\[hidden\] \{\s*display: none/);
  assert.match(sceneCss, /\.mainCol\[data-panel="open"\]::after/);
  assert.match(
    sceneCss,
    /@media \(max-width: 1100px\)[\s\S]*?\.deep \{[\s\S]*?position: fixed[\s\S]*?bottom: calc\(66px \+ var\(--kids-mobile-nav\)\)/,
    "a narrower viewport opens a sheet between the shared header and dock",
  );
  // The page never scrolls the document; deep links move the panel only.
  assert.doesNotMatch(page, /scrollIntoView/, "no world may scroll the document or an ancestor");
  assert.match(page, /\[data-kids-panel="deep"\]/);
  assert.match(page, /panel\.scrollTop/);
});

test("the reference is rebuilt from clean art tiles and live DOM, not a screenshot", () => {
  // The reference screenshot must never ship as a page background or <img>.
  assert.ok(!scene.includes("REF-05-islamic-kids-world.png"));
  assert.ok(!sceneCss.includes("url("), "the scene paints no reference background");
  assert.ok(!sceneCss.includes(".png"), "the scene CSS references no raster page");
  for (const key of [
    "hero",
    "rightRail",
    "sideBloom",
    "floor",
    "journeyAvatar",
  ]) {
    assert.ok(layout.artTiles[key], `${key} must be a declared clean art tile`);
    assert.match(scene, new RegExp(key), `${key} must be mounted`);
  }
  // Icons are live Lucide components over imported art, never a cropped raster.
  assert.match(scene, /layout\.artTiles\.arcadeIcons\.files/);
});

test("the dashboard keeps the measured reference geometry", () => {
  assert.equal(layout.canvas.topbarPx, 66, "reference measurement kept for provenance");
  assert.equal(layout.canvas.sidebarPx, 175, "reference measurement kept for provenance");
  assert.equal(layout.canvas.contentWidthPx, 1497);
  assert.equal(layout.slots.arcadeRow.cards, 8);
  assert.equal(layout.slots.bottomRow.cards, 4);
  assert.equal(layout.slots.dock.items, 5);
  assert.ok(
    Math.abs((layout.slots.hero.widthPct ?? 0) + (layout.slots.rightRail.widthPct ?? 0) - 100) < 0.2,
    "hero + right rail must fill the content width",
  );
  // The hero begins after the 175px sidebar, so it takes 1139/1497 of the
  // remaining column - not the whole viewport.
  assert.ok(Math.abs((layout.slots.hero.widthPct ?? 0) - 76.09) < 0.02);
  // The stage no longer re-canvases the reference's top bar or 175px sidebar:
  // those stay a reference measurement, and the live stage fills the shared
  // shell's content column instead.
  assert.doesNotMatch(
    sceneCss,
    /grid-template-columns:\s*175px minmax\(0, 1fr\)/,
    "the kids stage never re-canvases its own 175px sidebar grid",
  );
  assert.match(
    sceneCss,
    /height: calc\(100svh - var\(--header-height, 68px\)/,
    "the canvas is measured from the shared header height",
  );
  assert.match(sceneCss, /width:\s*76\.09%/);
  assert.match(sceneCss, /left:\s*76\.09%/);
  assert.match(sceneCss, /left:\s*5\.54%/);
  assert.match(sceneCss, /left:\s*22\.04%/);
  assert.match(sceneCss, /top:\s*83\.89%/);
});

test("eight portals and four feature cards all open a real surface", () => {
  const arcadeStart = scene.indexOf("const arcade");
  const arcadeEnd = scene.indexOf("const renderSection");
  assert.ok(arcadeStart > 0 && arcadeEnd > arcadeStart, "the eight portals must exist");
  const arcade = scene.slice(arcadeStart, arcadeEnd);
  assert.equal((arcade.match(/id: "/g) ?? []).length, 8, "exactly eight arcade portals");
  for (const id of ["quran", "prophets", "seerah", "games", "craft", "values", "nasheed", "challenge"]) {
    assert.match(arcade, new RegExp(`id: "${id}"`), `${id} must be a real portal`);
  }
  assert.match(arcade, /href: "\/kids\/library"/);
  assert.match(arcade, /run: onGames/);
  for (const card of ["adventure", "activity", "video", "weekly"]) {
    assert.match(scene, new RegExp(`data-kids-card="${card}"`), `${card} card must exist`);
  }
  assert.equal((scene.match(/data-kids-dock="/g) ?? []).length, 5, "the dock keeps five items");
  assert.match(scene, /data-kids-anees="true"/);
  // The page wires the dashboard to the real handlers, not decorative buttons.
  assert.match(page, /onStart=\{revealStories\}/);
  assert.match(page, /onGuide=\{openFamilyGuide\}/);
  assert.match(page, /onQuiz=\{\(\) => setQuizOpen\(true\)\}/);
  assert.match(page, /onGames=\{openActivities\}/);
  assert.match(page, /const openActivities = useCallback\(\(\) => \{\s*setWorld\("games"\);\s*scrollPanelTo\("kids-activities"\);/);
  assert.match(page, /onTool=\{\(tool\) => setActiveLocalTool\(tool\)\}/);
  assert.match(page, /onAchievements=\{\(\) => openWorld\("achievements"\)\}/);
  assert.match(page, /onTv=\{openTvRoom\}/);
});

test("progress is earned from measured state, never the painted 72%", () => {
  assert.doesNotMatch(scene, /72\s*%/, "the painted reference figure must never be printed");
  assert.doesNotMatch(sceneCss, /(?:width|--journey)\s*:\s*72%/, "no stylesheet may hard-code 72%");
  assert.match(scene, /Math\.round\(\(metrics\.opened \/ total\) \* 100\)/);
  for (const metric of ["opened", "quizSessions", "craftDone", "challengeStreak"]) {
    assert.match(scene, new RegExp(`metrics\\.${metric}`), `${metric} must drive the surface`);
  }
  assert.match(page, /kidsCraftDoneCount\(\)/);
  assert.match(page, /kidsChallengeStreak\(\)/);
});

test("the sections are one in-page toolbar that never duplicates the shell", () => {
  assert.match(scene, /<nav className=\{styles\.sectionBar\}/);
  assert.match(scene, /styles\.sectionLink/);
  assert.match(sceneCss, /\.sectionBar \{[\s\S]*?overflow-x: auto/);
  assert.match(sceneCss, /\.sectionLink \{[\s\S]*?flex: 0 0 auto/);
  assert.match(sceneCss, /\.sectionActive \{/);
});

test("the live surface keeps one h1, real landmarks and reduced motion", () => {
  assert.equal((scene.match(/<h1[ >]/g) ?? []).length, 1, "one page-level h1");
  assert.equal((page.match(/<h1[ >]/g) ?? []).length, 0, "the scene owns the only h1");
  assert.match(
    scene,
    /<nav className=\{styles\.sectionBar\}/,
    "the kids sections are an in-page toolbar, not a second sidebar",
  );
  assert.doesNotMatch(scene, /<aside/, "no kids-owned sidebar may duplicate the shared shell sidebar");
  assert.doesNotMatch(scene, /styles\.topbar/, "no kids-owned top bar may duplicate the shared header");
  assert.match(scene, /aria-current=\{item\.active \? "page" : undefined\}/);
  assert.match(scene, /data-kids-reference/);
  assert.match(sceneCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(sceneCss, /@media \(max-width: 1100px\)/);
  assert.match(sceneCss, /@media \(max-width: 640px\)/);
});

test("declared commitments stay commitments, never a certificate", () => {
  assert.match(page, /بلا تجسيد للنبي صلى الله عليه وسلم ولا للصحابة/);
  assert.match(page, /لا إعلانات ولا تتبّع داخل مسرح الأطفال/);
  assert.match(page, /أفلام السيرة من إنتاج المنصة، والفيديوهات الخارجية باسم قناتها/);
  assert.match(page, /هذه التزامات تصميمية معلنة، وليست شهادة سلامة محتوى/);
  assert.doesNotMatch(page, /شهادة سلامة معتمدة/);
  assert.doesNotMatch(page, /معتمد علميًا/);
  assert.match(css, /\.safetyBand/);
  assert.match(css, /\.safetyList/);
});

test("the hero never prints the reference's ambition figures", () => {
  for (const figure of ["1,200", "1200", "+780", "780+", "+340", "340+", "+90", "90+"]) {
    assert.ok(!page.includes(figure), `page must not print the unmeasurable figure ${figure}`);
    assert.ok(!scene.includes(figure), `scene must not print the unmeasurable figure ${figure}`);
  }
});

test("the governed shelf, age filter and topic rail still work under the dashboard", () => {
  assert.match(page, /id="kids-adapt-grid"/);
  assert.match(page, /سلسلة تكييفات الأطفال/);
  assert.match(page, /KIDS_COUNTS\.adaptations\} recorded/);
  assert.match(page, /id="kids-adaptation-select"/);
  assert.match(page, /data-visual="kids-age-filter"/);
  assert.match(page, /aria-pressed=\{ageFilter === band\}/);
  assert.match(page, /data-visual="kids-topic-rail"/);
  assert.match(page, /KIDS_TOPICS\.map/);
  // Every former in-page chip target still exists as a real section id.
  for (const anchor of ["kids-adapt-grid", "kids-tv-room", "parent-sources-title", "kids-activities"]) {
    assert.match(page, new RegExp(`id="${anchor}"`), `${anchor} must exist`);
  }
});

test("the explore rail routes into children's worlds only (T-004)", () => {
  assert.match(page, /data-visual="kids-explore-rail"/);
  assert.match(page, /const KIDS_EXPLORE_LINKS/);
  // The eight world gateways are derived from the children's registry.
  assert.match(page, /WORLD_LIST\.map\(/);
  const railStart = page.indexOf('data-visual="kids-explore-rail"');
  assert.ok(railStart > 0, "the explore rail must exist");
  const rail = page.slice(railStart, page.indexOf("</section>", railStart) + 10);
  assert.match(rail, /href="\/kids\/library"/);
  for (const adult of ["/hadith", "/daily", "/audio", "/sources", "/seerah/world"]) {
    assert.ok(!rail.includes(`href="${adult}"`), `adult route ${adult} leaked into the kids explore rail`);
  }
  assert.match(page, /كل رابط يفتح عالمًا من عوالم الأطفال/);
  assert.match(css, /\.exploreGrid/);
  assert.match(css, /\.exploreCard/);
});

test("the children's scene uses children's destinations only (T-004)", () => {
  assert.match(scene, /data-kids-anees="true"/);
  assert.match(scene, /href="\/kids\/library"[\s\S]{0,160}className=\{styles\.aneesOrb\}/);
  assert.match(scene, /href="\/seerah-kids"/);
  assert.ok(!scene.includes('href="/seerah/world?scene=badr-valley&view=landmark"'));
});

test("registry totals used by the composition match the governed data exactly", () => {
  assert.equal(KIDS_COUNTS.adaptations, childrenAdaptationRegistry.length);
  assert.equal(KIDS_COUNTS.clearedMedia, mediaAssetRegistry.length);
  assert.equal(KIDS_COUNTS.clearedMedia, 0, "no adaptation is a cleared video");
  assert.equal(KIDS_STORIES.length, childrenAdaptationRegistry.length);
  assert.ok(PARENT_DISCOVERY_SOURCES.length > 0);
});

test("the activities and parent tools are real, working local tools (never dead 'قيد الإعداد')", () => {
  const tools = read("client/src/visual-golden/components/unique/KidsLocalTools.tsx");
  const toolsCss = read("client/src/visual-golden/components/unique/unique.module.css");
  assert.match(page, /from "@\/visual-golden\/components\/unique\/KidsLocalTools"/);
  assert.match(page, /<KidsLocalTool tool=\{activeLocalTool\}/);
  assert.doesNotMatch(page, /disabled title="[^"]*(قيد الإعداد|غير متوفرة بعد)/);
  assert.doesNotMatch(page, /قيد الإعداد/);
  assert.doesNotMatch(page, /غير متوفرة بعد/);
  for (const anchor of ["kids-craft-open", "kids-challenge-open", "kids-tips-open", "kids-family-open", "kids-templates-open"]) {
    assert.match(page, new RegExp(`data-visual="${anchor}"`), `${anchor} must be a working tool entry`);
  }
  assert.match(tools, /role="dialog"/);
  assert.match(tools, /aria-modal="true"/);
  assert.match(tools, /useDialogFocus|handleKeyDown/);
  assert.match(tools, /localStorage/);
  assert.match(toolsCss, /\.toolBoard/);
  assert.match(toolsCss, /\.challengeCard/);
});

test("the hub is exactly one viewport block at every size - it never scrolls", () => {
  // Compact stages are pinned to the live top bar and dock, and clip (never
  // scroll) any overflow: the reference is one in-viewport block.
  const compact = sceneCss.slice(sceneCss.indexOf("@media (max-width: 1100px)"));
  const ruleBody = (text: string, selector: string) => {
    const start = text.indexOf(`${selector} {`);
    assert.ok(start >= 0, `${selector} must exist in the compact stage`);
    const open = text.indexOf("{", start);
    const close = text.indexOf("}", open);
    return text.slice(open + 1, close);
  };
  const canvas = ruleBody(compact, ".canvas");
  assert.match(
    canvas,
    /height: calc\(100svh - var\(--header-height, 68px\) - 1px - 54px - 66px - var\(--kids-mobile-nav\)\)/,
    "the compact hub fills the gap between the shared header, section toolbar and dock",
  );
  assert.match(canvas, /overflow: hidden/, "the compact hub clips overflow instead of scrolling");
  assert.doesNotMatch(canvas, /height: auto/, "the compact canvas never grows past the viewport");
  const hero = ruleBody(compact, ".hero");
  assert.match(hero, /flex: 1 1 auto/, "the hero absorbs the remaining height instead of forcing a scroll");
  assert.match(hero, /min-height: 96px/);
  const arcade = ruleBody(compact, ".arcadeRow");
  assert.match(arcade, /height: clamp\(150px, 22vh, 190px\)/, "the eight portals stay a fixed-height grid");
  assert.match(arcade, /grid-template-rows: repeat\(2, minmax\(0, 1fr\)\)/, "the eight portals stay a 4x2 grid");
  const bottom = ruleBody(compact, ".bottomRow");
  assert.match(bottom, /height: 96px/, "the four feature cards stay a fixed-height row");
  assert.match(bottom, /grid-template-rows: 1fr/);
  const dock = ruleBody(compact, ".dock");
  assert.match(dock, /position: fixed/, "the dock stays live and fixed");
  assert.match(dock, /bottom: var\(--kids-mobile-nav\)/, "the dock floats above the shared mobile nav");
  assert.match(dock, /height: 66px/);
  assert.match(
    sceneCss,
    /@media \(max-width: 1100px\), \(max-height: 760px\)/,
    "short laptops and narrow screens use the same one-block stage",
  );
  assert.match(
    sceneCss,
    /@media \(max-height: 560px\) and \(min-width: 640px\)[\s\S]*?\.canvas \{[\s\S]*?display: grid[\s\S]*?height: calc\(100svh - var\(--header-height, 68px\) - 1px - 54px - 66px - var\(--kids-mobile-nav\)\)/,
    "landscape phones use a two-column stage that still fills exactly one viewport",
  );
});

test("the composition stays responsive and motion-safe", () => {
  assert.match(sceneCss, /@media \(max-width: 1100px\)[\s\S]*?\.arcadeRow \{[\s\S]*?grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(sceneCss, /@media \(max-width: 640px\)[\s\S]*?\.arcadeRow \{[\s\S]*?grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(sceneCss, /@media \(max-width: 720px\)[\s\S]*?\.bottomRow \{[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/, "phones read the four cards as a 2x2, not a third row");
  assert.match(css, /@media \(max-width: 1000px\)[\s\S]*?\.exploreGrid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
  assert.match(css, /@media \(max-width: 700px\)[\s\S]*?\.exploreGrid \{ grid-template-columns: 1fr; \}/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});
