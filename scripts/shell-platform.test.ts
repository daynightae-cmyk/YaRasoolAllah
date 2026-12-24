/**
 * T-006 regression gate — the shell adapts to the device, not to a fork.
 *
 * The institution shell must stay ONE shell for web, tablet, packaged desktop
 * (exe webview) and mobile:
 *  - a capability-driven platform detector (never user-agent driven) decides
 *    between the desktop command rail and the touch bottom dock;
 *  - the command rail mounts only on mid-width fine-pointer screens (the band
 *    where the fixed sidebar collapses into a drawer) and never duplicates the
 *    sidebar at ≥1280px;
 *  - the bottom dock keeps six essential wings plus favorites, every label at
 *    the 14px floor, and never overflows a 390px phone;
 *  - the rail/dock are the only navigation surfaces that change with the
 *    platform; the sidebar, header and main landmark never fork.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isDesktopCommandPlatform, isStandaloneDisplay, readShellPlatform } from "../client/src/visual-golden/lib/institution/shell-platform";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const shell = read("client/src/visual-golden/components/shell/InstitutionShell.tsx");
const rail = read("client/src/visual-golden/components/shell/ShellCommandRail.tsx");
const dock = read("client/src/visual-golden/components/shell/MobileNav.tsx");
const header = read("client/src/visual-golden/components/shell/InstitutionHeader.tsx");
const shellCss = read("client/src/visual-golden/components/shell/shell.module.css");
const platform = read("client/src/visual-golden/lib/institution/shell-platform.ts");

describe("T-006 platform detection", () => {
  it("is capability-driven and SSR-safe", () => {
    assert.match(platform, /matchMedia/);
    assert.match(platform, /\(pointer: fine\)/);
    assert.match(platform, /\(hover: hover\)/);
    assert.match(platform, /\(pointer: coarse\)/);
    assert.match(platform, /display-mode: standalone/);
    assert.doesNotMatch(platform, /userAgent/i, "detection must never key off the user agent");
    // No window access before the guard.
    assert.match(platform, /typeof window === "undefined"/);
  });

  it("gates the rail to the mid-width band where the sidebar is a drawer", () => {
    assert.match(platform, /window\.innerWidth >= 1025 && window\.innerWidth < 1280/);
  });

  it("degrades to the web baseline without a DOM", () => {
    assert.equal(isDesktopCommandPlatform(), false);
    assert.equal(isStandaloneDisplay(), false);
    const state = readShellPlatform();
    assert.equal(state.desktop, false);
    assert.equal(state.standalone, false);
  });
});

describe("T-006 one shell, capability-driven surfaces", () => {
  it("mounts the rail only on the desktop platform and marks the shell", () => {
    assert.match(shell, /useShellPlatform\(\)/);
    assert.match(shell, /\{platform\.desktop \? <ShellCommandRail \/> : null\}/);
    assert.match(shell, /data-platform=\{platform\.desktop \? "desktop" : "touch"\}/);
    assert.match(shell, /data-standalone=\{platform\.standalone \? "true" : "false"\}/);
  });

  it("keeps the sidebar, header and main landmark un-forked", () => {
    assert.match(shell, /<InstitutionSidebar\b/);
    assert.match(shell, /<InstitutionHeader\b/);
    assert.match(shell, /<main\b[\s\S]*?id="main-content"/);
    assert.doesNotMatch(shell, /userAgent/, "the shell never forks on the user agent");
  });

  it("the rail exposes every navigation wing plus the personal shelf", () => {
    assert.match(rail, /INSTITUTION_NAVIGATION_WINGS\.map/);
    assert.match(rail, /data-shell-rail="true"/);
    for (const panel of ['setPanel("favorites")', 'setPanel("notes")', 'setPanel("journey")']) {
      assert.ok(rail.includes(panel), `rail must reach ${panel}`);
    }
  });

  it("the dock keeps six essential wings plus favorites at 14px labels", () => {
    assert.match(dock, /data-shell-dock="true"/);
    const items = [...dock.matchAll(/\{ wing: "(\w+)", icon:/g)].map((m) => m[1]);
    assert.deepEqual(items, ["home", "mihrab", "quran", "seerah", "kids", "daily"]);
    assert.match(dock, /setPanel\("favorites"\)/);
    assert.match(shellCss, /\.mobileNavItem span \{[\s\S]*?font-size: 0\.875rem/);
  });

  it("the header seal returns to the gateway and shows the real session", () => {
    assert.match(header, /className=\{styles\.wingHomeLink\}/);
    assert.match(header, /href="\/"/);
    assert.match(header, /useAuth\(\)/);
  });

  it("the rail hides itself wherever the sidebar or dock owns navigation", () => {
    // Mid-width band: rail visible. >=1280px: sidebar owns nav, rail stands down.
    assert.match(shellCss, /@media \(max-width: 1024px\) \{\s*\.commandRail \{\s*display: none;/);
    assert.match(shellCss, /@media \(min-width: 1280px\) \{\s*\.commandRail \{\s*display: none;/);
    assert.match(shellCss, /\.shell\[data-platform="desktop"\] \.commandRail \{\s*display: flex;/);
  });

  it("keeps touch targets and reduced-motion inside the rail and dock", () => {
    assert.match(shellCss, /@media \(pointer: coarse\) \{[\s\S]*?\.railItem,[\s\S]*?min-height: 48px/);
    assert.match(shellCss, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.railActive::before/);
  });
});