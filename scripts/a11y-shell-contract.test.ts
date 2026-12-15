/**
 * Accessibility shell contract (G-10).
 *
 * The suite has no axe-core/browser dependency, so this is a static contract:
 * the keyboard-entry affordances an audit checks for must exist in the source.
 * Behavioural checks (focus order, screen-reader output) still need a real
 * browser and are tracked separately.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p: string) => readFileSync(join(repoRoot, p), "utf8");

test("a skip link targets the main landmark", () => {
  const app = read("client/src/App.tsx");
  assert.match(app, /href="#main-content"/, "App must render a skip link to #main-content");
  assert.match(app, /تخطَّ إلى المحتوى الرئيسي|Skip to main/i, "skip link needs an accessible label");
});

test("the routed content is wrapped in a main landmark with the skip-link id", () => {
  const shells = [
    "client/src/visual-golden/components/shell/InstitutionShell.tsx",
    "client/src/components/Institution/InstitutionShell.tsx",
    "client/src/components/Layout/AppLayout.tsx",
  ];
  const withLandmark = shells.filter((shell) => /<main[^>]*id="main-content"/.test(read(shell)));
  assert.ok(withLandmark.length >= 1, "at least one shell must expose <main id=\"main-content\">");
});

test("keyboard focus is visible (no bare outline:none)", () => {
  const css = read("client/src/index.css");
  assert.match(css, /:focus-visible/, "a :focus-visible rule must exist");
  // A global outline kill without a replacement is a known a11y regression.
  assert.doesNotMatch(css, /(^|\})\s*\*\s*\{[^}]*outline:\s*none[^}]*\}/m, "do not kill outlines on *");
});

test("the document declares language and direction", () => {
  const html = read("client/index.html");
  assert.match(html, /<html[^>]*lang="ar"/, "html must declare lang=ar");
  assert.match(html, /<html[^>]*dir="rtl"/, "html must declare dir=rtl");
});