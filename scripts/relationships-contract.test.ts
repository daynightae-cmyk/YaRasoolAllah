import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  RELATIONSHIP_GROUPS,
  RELATIONSHIP_PEOPLE,
  RELATIONSHIP_SOURCE_NOTE_AR,
  RELATIONSHIP_SOURCE_NOTE_EN,
} from "../client/src/visual-golden/data/relationships";
import {
  CANONICAL_VISUAL_PATHS,
  isCanonicalVisualPath,
} from "../client/src/visual-golden/lib/public-shell";
import {
  contentShape,
  routeContentDeclaration,
} from "../client/src/visual-golden/services/content-language";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const data = read("client/src/visual-golden/data/relationships.ts");
const page = read("client/src/visual-golden/pages/RelationshipsPage.tsx");
const css = read("client/src/visual-golden/pages/RelationshipsPage.module.css");
const app = read("client/src/App.tsx");
const seerahPage = read("client/src/visual-golden/pages/SeerahPage.tsx");
const workspace = read("client/src/visual-golden/lib/institution/workspace.ts");

/** Every literal route App.tsx declares. */
const declaredRoutes = new Set([...app.matchAll(/path="([^"]+)"/g)].map((match) => match[1]));

const routeOf = (href: string) => href.split("?")[0]!;

const ARABIC_FIELDS = ["nameAr", "relationAr", "noteAr"] as const;
const ENGLISH_FIELDS = ["nameEn", "relationEn", "noteEn"] as const;

test("the relationship map is a real dataset, not a placeholder shell", () => {
  assert.ok(RELATIONSHIP_PEOPLE.length >= 12, "the map must cover a meaningful set of people");
  assert.ok(RELATIONSHIP_GROUPS.length >= 4);

  const ids = RELATIONSHIP_PEOPLE.map((person) => person.id);
  assert.equal(new Set(ids).size, ids.length, "person ids must be unique");

  const groupIds = new Set(RELATIONSHIP_GROUPS.map((group) => group.id));
  assert.equal(groupIds.size, RELATIONSHIP_GROUPS.length, "group ids must be unique");

  for (const group of RELATIONSHIP_GROUPS) {
    assert.ok(
      RELATIONSHIP_PEOPLE.some((person) => person.group === group.id),
      `${group.id} must not be an empty filter`,
    );
    assert.match(group.color, /^#[0-9a-f]{6}$/i, `${group.id} needs a real pigment`);
    assert.ok(group.titleAr.trim().length > 0, `${group.id} needs an Arabic title`);
    assert.ok(group.titleEn.trim().length > 0, `${group.id} needs an English title`);
  }

  for (const person of RELATIONSHIP_PEOPLE) {
    assert.ok(groupIds.has(person.group), `${person.id} belongs to an undeclared group ${person.group}`);
    for (const field of [...ARABIC_FIELDS, ...ENGLISH_FIELDS]) {
      const value = person[field];
      assert.ok(value.trim().length >= 4, `${person.id}.${field} must carry a populated value`);
      assert.doesNotMatch(value, /undefined|TODO|placeholder/i, `${person.id}.${field} leaks an unfinished value`);
    }
    assert.ok(person.links.length >= 1, `${person.id} must route somewhere real`);
    for (const link of person.links) {
      assert.ok(link.labelAr.trim().length > 0, `${person.id} link needs an Arabic label`);
      assert.ok(link.labelEn.trim().length > 0, `${person.id} link needs an English label`);
    }
  }
});

test("every person link resolves to a route this app actually declares", () => {
  for (const person of RELATIONSHIP_PEOPLE) {
    for (const link of person.links) {
      const route = routeOf(link.href);
      assert.ok(
        declaredRoutes.has(route),
        `${person.id} links to ${link.href}, but App.tsx declares no route ${route}`,
      );
    }
  }
});

test("the honourific is never dropped from the Prophet's name", () => {
  const text = [data, page, RELATIONSHIP_SOURCE_NOTE_AR, RELATIONSHIP_SOURCE_NOTE_EN].join("\n");
  const bare = [...text.matchAll(/النبي(?!\s*ﷺ)/g)];
  assert.deepEqual(
    bare.map((match) => match[0]),
    [],
    "the Prophet must be named with ﷺ in Arabic",
  );
  assert.ok(text.includes("محمد ﷺ"), "his name appears as محمد ﷺ");
});

test("the map depicts no one and paints no reference image", () => {
  assert.doesNotMatch(data, /<img|backgroundImage|\.png|\.jpe?g|\.webp/i, "the dataset is text only");
  assert.doesNotMatch(page, /<img|backgroundImage|\.png|\.jpe?g|\.webp/i, "the page renders geometry, not pictures");
  // `url(...)` may only be a same-document SVG paint reference; never a file.
  const urls = [...(page + css).matchAll(/url\(([^)]*)\)/g)].map((match) => match[1].trim());
  for (const url of urls) {
    assert.match(url, /^["']?#/, `the stylesheet or markup paints an external image: ${url}`);
  }
  assert.doesNotMatch(css, /url\(/i, "the stylesheet paints no image");
  assert.doesNotMatch(page, /portrait|likeness/i, "no figurative treatment of people");
});

test("the route is wired into the shell, the map and the Seerah gateway", () => {
  assert.ok(
    (CANONICAL_VISUAL_PATHS as readonly string[]).includes("/relationships"),
    "/relationships must belong to the canonical visual shell",
  );
  assert.equal(isCanonicalVisualPath("/relationships"), true);
  assert.match(app, /<Route path="\/relationships">/);
  assert.match(workspace, /"\/relationships": \{ wing: "seerah"/);
  assert.match(seerahPage, /href="\/relationships"/);
});

test("the route declares both of its content languages honestly", () => {
  const declaration = routeContentDeclaration("/relationships");
  assert.ok(declaration, "/relationships must declare its content language");
  assert.ok(declaration.contentLanguages.includes("ar"));
  assert.ok(declaration.contentLanguages.includes("en"));
  assert.equal(contentShape(declaration), "partly_translated");
  assert.ok(declaration.verifiedIn.includes("client/src/visual-golden/data/relationships.ts"));
  for (const field of ["nameEn", "relationEn", "noteEn"]) {
    assert.ok(
      declaration.servesContent.some((evidence) => evidence.field === field),
      `${field} must be cited as English evidence`,
    );
  }
});

test("the page offers a node control and a mobile fallback for every person", () => {
  assert.equal([...page.matchAll(/<h1\b/g)].length, 1, "the page keeps a single h1");
  assert.match(page, /aria-live="polite"/);
  assert.match(page, /aria-pressed=\{active\}/);
  assert.match(page, /styles\.listView/, "a width-safe list must replace the radial graph on phones");
  assert.match(css, /@container \(max-width: 620px\)/, "the phone fallback must be driven by the page container width, not the viewport");
  assert.match(css, /\.listView\s*\{[^}]*display: block/s);
  assert.doesNotMatch(page, /key=\{index\}/, "keys must be stable ids, not positions");
});
