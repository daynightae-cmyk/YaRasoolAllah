/**
 * T-004 regression gate — children's shell separation (SHL-01/02/06, KID-03).
 *
 * Every `/kids*`, `/*-kids` and `/children-tv` route renders inside KidsShell,
 * which mounts no adult sidebar/header/footer/mobile nav, no language notice
 * and no floating assistant. The children's pages themselves link only to
 * children's destinations. A static contract keeps the separation from
 * regressing when the shared shell is touched again.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isKidsShellPath, isKidsWorldPath } from "../client/src/visual-golden/components/shell/kids-paths";
import { WORLD_LIST } from "../client/src/visual-golden/kids-worlds/core/worlds.config";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const app = read("client/src/App.tsx");
const shell = read("client/src/visual-golden/components/shell/KidsShell.tsx");
const shellCss = read("client/src/visual-golden/components/shell/KidsShell.module.css");
const paths = read("client/src/visual-golden/components/shell/kids-paths.ts");
const worldShell = read("client/src/visual-golden/kids-worlds/core/WorldShell.tsx");
const kidsScene = read("client/src/visual-golden/components/reference/kids/KidsWorldScene.tsx");
const kidsPage = read("client/src/visual-golden/pages/KidsPage.tsx");

const KIDS_ROUTES = [
  "/kids",
  "/kids/library",
  ...WORLD_LIST.map((world) => world.route),
  "/children-tv",
];

describe("T-004 kids routes use a separate shell", () => {
  it("classifies every kids route and no adult route", () => {
    for (const route of KIDS_ROUTES) {
      assert.equal(isKidsShellPath(route), true, route);
    }
    for (const route of ["/", "/quran", "/mihrab", "/mihrab/hifz/river", "/seerah/world", "/hadith", "/daily", "/library"]) {
      assert.equal(isKidsShellPath(route), false, route);
    }
    assert.equal(isKidsWorldPath("/quran-kids"), "quran");
    assert.equal(isKidsWorldPath("/kids"), null);
  });

  it("VisualRoute branches to KidsShell for children's routes", () => {
    assert.match(app, /import \{ KidsShell \} from "@\/visual-golden\/components\/shell\/KidsShell";/);
    assert.match(app, /if \(isKidsShellPath\(location\)\) \{/);
    assert.match(app, /<KidsShell pathname=\{location\}>/);
  });

  it("KidsShell mounts no adult chrome and no floating assistant", () => {
    for (const adult of [
      "InstitutionSidebar",
      "InstitutionHeader",
      "InstitutionFooter",
      "MobileNav",
      "PlatformAssistant",
      "AneesCompanion",
      "ContentLanguageNotice",
      "DiscoveryPalette",
      "InstitutionShell",
    ]) {
      assert.ok(!shell.includes(adult), `KidsShell must not import or mount ${adult}`);
    }
    assert.doesNotMatch(shellCss, /\.sidebar\b/, "KidsShell owns no desktop sidebar");
    assert.doesNotMatch(shellCss, /\.mobileNav\b/, "KidsShell owns no adult mobile nav");
    assert.doesNotMatch(shellCss, /\.siteFooter\b/, "KidsShell owns no adult footer");
  });

  it("KidsShell owns a children's worlds sidebar drawn from the kids registry", () => {
    assert.match(shell, /data-kids-sidebar="true"/);
    assert.match(shell, /WORLD_LIST\.map\(/);
    assert.match(shell, /styles\.kidsSidebar/);
    assert.match(shell, /data-kids-sidebar[\s\S]*href="\/kids\/library"[\s\S]*href="\/children-tv"/);
    assert.match(shellCss, /@media \(min-width: 1180px\)[\s\S]*\.kidsSidebar\s*\{[\s\S]*visibility:\s*visible/);
  });

  it("KidsShell owns the single main landmark and the parent-gated exit", () => {
    assert.match(shell, /<main ref=\{contentRef\} id="main-content" className=\{styles\.main\}>/);
    assert.match(shell, /href="#main-content"/);
    assert.match(shell, /<ParentGate onCancel=\{\(\) => setExitOpen\(false\)\} onPass=\{exitToGateway\} \/>/);
    assert.match(shell, /navigate\("\/"\)/);
    assert.match(shell, /<DawnThreadSplash appReady=\{kidsAppReady\} onDone=\{closeSplash\} \/>/);
    assert.match(shell, /settleArrival\(\)/);
  });

  it("WorldShell emits no nested main landmark inside the kids shell", () => {
    assert.doesNotMatch(worldShell, /<main\b/, "WorldShell must not nest a second main landmark");
    assert.match(worldShell, /<section className=\{styles\.main\}/);
  });

  it("the children's scene links to children's worlds only", () => {
    assert.match(kidsScene, /href="\/kids\/library"/);
    assert.match(kidsScene, /href="\/seerah-kids"/);
    assert.ok(!kidsScene.includes("/seerah/world"), "the adult Seerah world must not be linked from the kids scene");
    assert.ok(!kidsScene.includes("yra:assistant-open"), "the kids scene must not open the floating assistant");
    // The explore rail is derived from the children's registry only.
    assert.match(kidsPage, /WORLD_LIST\.map\(/);
    const railStart = kidsPage.indexOf('data-visual="kids-explore-rail"');
    const rail = kidsPage.slice(railStart, kidsPage.indexOf("</section>", railStart) + 10);
    for (const adult of ["/hadith", "/daily", "/audio", "/sources", "/seerah/world", "/mihrab", "/quran\"", "/sunnah", "/basirah"]) {
      assert.ok(!rail.includes(`href="${adult}"`), `adult link ${adult} must not appear in the kids explore rail`);
    }
  });

  it("the kids routes list in Arrival is kept in sync via the shared path helper", () => {
    assert.match(paths, /path === "\/kids"/);
    assert.match(paths, /path\.startsWith\("\/kids\/"\)/);
    assert.match(paths, /path\.endsWith\("-kids"\)/);
    assert.match(paths, /path === "\/children-tv"/);
    assert.match(paths, /WORLD_LIST\.find/);
  });
});
