/**
 * Kids Worlds K1 (Dawn Thread splash) + K2 (Ink Thread loader) contracts.
 *
 * Static gates from the unit briefs:
 * - splash duration 3.2–4.5s normal, ≤800ms reduced-motion, skip after 600ms,
 *   force-finish at 6s (D10), once per session via `sessionStorage["yra-splash"]`;
 * - kids-only mount (D-AUTO-4): the eight world routes + /kids + /kids/library +
 *   /children-tv get the dawn ceremony, adult routes keep the portal ceremony;
 * - loader: real progress (failed tasks still finish), 8s safety valve (D11),
 *   head positioned by transform (no offset-path), five skins share one path;
 * - motion: transform/opacity + stroke-dashoffset (≤2 SVG paths) only,
 *   fixed overlay so CLS stays 0.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const splash = read("client/src/visual-golden/kids-worlds/splash/DawnThreadSplash.tsx");
const splashCss = read("client/src/visual-golden/kids-worlds/splash/dawn-thread.css");
const loader = read("client/src/visual-golden/kids-worlds/loader/InkThreadLoader.tsx");
const loaderCss = read("client/src/visual-golden/kids-worlds/loader/ink-thread.css");
const realProgress = read("client/src/visual-golden/kids-worlds/loader/useRealProgress.ts");
const shell = read("client/src/visual-golden/components/shell/InstitutionShell.tsx");
const arLocale = JSON.parse(read("client/src/data/locales/ar.json"));
const enLocale = JSON.parse(read("client/src/data/locales/en.json"));

describe("K1 Dawn Thread splash gates", () => {
  it("pins the timing contract (3.2s min, 0.8s reduced, 0.6s skip, 6s force)", () => {
    assert.match(splash, /MIN_MS\s*=\s*3200/);
    assert.match(splash, /REDUCED_MS\s*=\s*800/);
    assert.match(splash, /SKIP_AFTER_MS\s*=\s*600/);
    assert.match(splash, /FORCE_MS\s*=\s*6000/);
    // Normal path: min 3200ms + 700ms leave stays inside the 3.2–4.5s window.
    assert.match(splash, /LEAVE_MS\s*=\s*700/);
  });

  it("uses the shared session key and writes it on finish", () => {
    // T-001: the arrival store reads the shared session key once per page load
    // and the shell consumes that store instead of its own session read.
    const arrival = read("client/src/visual-golden/lib/institution/arrival.ts");
    assert.match(splash, /SPLASH_SESSION_KEY\s*=\s*"yra-splash"/);
    assert.match(splash, /sessionStorage\.setItem\(SPLASH_SESSION_KEY, "1"\)/);
    assert.match(arrival, /SPLASH_SESSION_KEY = "yra-splash"/);
    assert.match(arrival, /sessionStorage\.getItem\(SPLASH_SESSION_KEY\)/);
    assert.match(shell, /useArrival\(\)/);
  });

  it("never finishes before appReady unless the 6s valve fires (D10)", () => {
    assert.match(splash, /if \(!appReady && !forced\) return;/);
    assert.match(splash, /setForced\(true\), FORCE_MS/);
  });

  it("covers exactly the kids routes and no adult route", () => {
    // Import-free structural check of the predicate body.
    assert.match(splash, /path === "\/kids"/);
    assert.match(splash, /path\.startsWith\("\/kids\/"\)/);
    assert.match(splash, /path\.endsWith\("-kids"\)/);
    assert.match(splash, /path === "\/children-tv"/);
    for (const adult of ["/quran\"", "/seerah\"", "/character\"", "/audio\"", "/library\""]) {
      assert.ok(!splash.includes(`=== ${adult}`), `adult route must not trigger the kids ceremony: ${adult}`);
    }
  });

  it("animates only transform/opacity + two stroke-dashoffset paths", () => {
    assert.ok([...splashCss.matchAll(/stroke-dashoffset/g)].length >= 2, "the octagram needs its dash draw");
    // Exactly two drawn SVG paths carry the dash animation.
    const drawnPaths = [...splash.matchAll(/className="kw-splash-draw2?"/g)].map((m) => m[0]);
    assert.equal(new Set(drawnPaths).size, 2, "at most two drawn SVG paths");
    // No forbidden animated properties in the stylesheet.
    for (const banned of ["width:", "height:", "top:", "left:", "background-position"]) {
      for (const kf of splashCss.matchAll(/@keyframes[^{]*\{([\s\S]*?)\n\}/g)) {
        assert.ok(!kf[1].includes(banned), `keyframes must not animate ${banned}`);
      }
    }
  });

  it("is a fixed zero-CLS overlay with a >=56px skip target", () => {
    assert.match(splashCss, /\.kw-splash \{[\s\S]*?position: fixed;[\s\S]*?inset: 0;/);
    assert.match(splashCss, /min-width: var\(--kw-tap, 56px\)/);
    assert.match(splashCss, /min-height: var\(--kw-tap, 56px\)/);
    assert.match(splash, /onClick=\{finish\}/);
  });

  it("guards reduced motion and draws no human figure (R1)", () => {
    assert.match(splashCss, /@media \(prefers-reduced-motion: reduce\)/);
    // Only the JSX markup is scanned; explanatory comments may name the rule.
    const jsx = splash.slice(splash.indexOf("return ("));
    assert.doesNotMatch(jsx, /silhouette|person|face|figure|human/i);
    // The artwork is two geometric octagram paths only.
    assert.equal([...jsx.matchAll(/<path\b/g)].length, 2);
  });

  it("routes its interface text through the kids i18n system (R9)", () => {
    assert.match(splash, /useKidsText\(\)/);
    assert.ok(arLocale.kidsWorlds.splash.skip && arLocale.kidsWorlds.splash.brand && arLocale.kidsWorlds.splash.logoAria);
    assert.ok(enLocale.kidsWorlds.splash.skip && enLocale.kidsWorlds.splash.brand && enLocale.kidsWorlds.splash.logoAria);
  });
});

describe("K1 shell integration (D-AUTO-4)", () => {
  it("mounts the dawn ceremony only on kids routes, mutually exclusive with the portal", () => {
    // T-001: one arrival store decides which single ceremony (if any) plays
    // for this page load. The shell renders exactly one of the two.
    assert.match(shell, /kidsCeremonyActive \? \([\s\S]*?DawnThreadSplash[\s\S]*?\) : adultCeremonyActive \? \([\s\S]*?SplashCeremony/);
    assert.match(shell, /const arrivalCeremony = arrival\.active;/);
    assert.match(shell, /const kidsCeremonyActive = kidsCeremony;/);
    assert.match(shell, /const adultCeremonyActive = arrivalCeremony === "adult";/);
    assert.doesNotMatch(shell, /kidsSplashSettled/, "no second ceremony state may exist in the shell");
    assert.doesNotMatch(shell, /\[splashSettled, setSplashSettled\]/, "no second ceremony state may exist in the shell");
  });

  it("keeps the adult portal ceremony mounted for adult routes", () => {
    // The mihrab rebuild passes the shell's real readiness into the ceremony;
    // the once-only marker contract is unchanged.
    assert.match(shell, /<SplashCeremony onDone=\{closeSplash\} ready=\{portalSplashReady\} reducedMotion=\{reducedMotion\} \/>/);
    // Both ceremonies settle through the same store, which writes the marker.
    assert.match(shell, /const closeSplash = useCallback\(\(\) => \{\s*settleArrival\(\);\s*\}, \[\]\);/);
    const arrival = read("client/src/visual-golden/lib/institution/arrival.ts");
    assert.match(arrival, /localStorage\.setItem\(PORTAL_SEEN_KEY, "1"\)/);
  });
});

describe("K2 Ink Thread loader gates", () => {
  it("positions the head by transform via getPointAtLength (no offset-path)", () => {
    assert.match(loader, /getPointAtLength/);
    assert.match(loader, /head\.style\.transform = `translate\(/);
    assert.doesNotMatch(loader, /offsetPath|offset-path\s*:/);
    assert.doesNotMatch(loaderCss, /offset-path/);
  });

  it("caps a stuck load at 8s (D11) and smooths progress", () => {
    assert.match(loader, /FORCE_MS\s*=\s*8000/);
    assert.match(loader, /SMOOTH\s*=\s*0\.035/);
    assert.match(realProgress, /\.catch\(\(\) => null\)[\s\S]*?\.finally/);
  });

  it("exposes a real progressbar with five skins on one path", () => {
    assert.match(loader, /role="progressbar"/);
    assert.match(loader, /aria-valuenow=\{pct\}/);
    for (const skin of ["leaf", "star", "scroll", "date", "caravan"]) {
      assert.match(loader, new RegExp(`case "${skin}"|${skin}:`), `missing skin ${skin}`);
    }
    // One shared ink path constant, referenced by the ghost and the ink stroke.
    assert.match(loader, /const PATH = "M10 90/);
    assert.equal([...loader.matchAll(/d=\{PATH\}/g)].length, 2, "single shared ink path");
  });

  it("hides the moving head under reduced motion", () => {
    assert.match(loaderCss, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.kw-loader-head \{\s*display: none;/);
  });
});
