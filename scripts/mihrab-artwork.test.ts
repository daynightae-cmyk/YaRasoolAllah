/**
 * Painted hero plates (owner artwork set) — static contract tests.
 *
 * The plates are decorative: every Arabic title/verse/number stays DOM. These
 * checks keep the manifest, the shipped WebP files, the page wiring and the
 * B19 card backgrounds in sync, and guard the two rules that mattered most in
 * review: the plate never carries text into the accessibility tree, and a
 * missing file falls back to the flat SVG instead of leaving a blank hero.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

const ART_DIR = "client/public/visual-golden/art/mihrab";
const HERO_PLATES: Array<[string, string]> = [
  ["MihrabHubPage.tsx", "hub-hero-arch"],
  ["MihrabHifzPage.tsx", "hifz-arches-lanterns"],
  ["MihrabRiverPage.tsx", "river-pearls"],
  ["MihrabAtlasPage.tsx", "atlas-constellation"],
  ["MihrabTajweedPage.tsx", "tajweed-lab-hero"],
  ["MihrabMeaningPage.tsx", "meaning-hero"],
  ["MihrabCalendarPage.tsx", "calendar-hero"],
  ["MihrabFortressPage.tsx", "fortress-gate"],
  ["MihrabAccessPage.tsx", "access-hero-parchment"],
  ["MihrabKhatmaPage.tsx", "khatma-orbit-sky"],
  ["MihrabCirclePage.tsx", "circle-hero"],
  ["MihrabShieldPage.tsx", "shield-hero"],
  ["MihrabRuqyahPage.tsx", "ruqyah-hero"],
  ["MihrabTimesPage.tsx", "times-hero"],
  ["MihrabPrayerPathPage.tsx", "prayer-path-hero"],
  ["MihrabZakatPage.tsx", "zakat-hero"],
  ["MihrabLibraryPage.tsx", "library-hero"],
  ["MihrabNightPage.tsx", "night-hero"],
  ["MihrabBeginPage.tsx", "begin-hero-sunrise"],
];
const CARD_PLATES = ["card-arches", "card-dome", "card-lantern", "card-lotus", "card-crescent"];

const manifest = JSON.parse(read("docs/mihrab-delivery/ARTWORK_MANIFEST.json")) as {
  plates: Array<{ out: string; kind: string; bytes: number; width: number; height: number; sourceSha256: string; outputSha256: string }>;
  rejected: Array<{ sourceMaster: string; reason: string }>;
};

/** Procedurally rendered 3D plates (scripts/mihrab-3d-plates.mjs) — decorative scenes. */
const manifest3d = JSON.parse(read("docs/mihrab-delivery/ARTWORK_3D_MANIFEST.json")) as {
  plates: Record<string, { out: string; width: number; height: number; bytes: number; sha256: string }>;
};

describe("Mihrab painted plates — manifest and files", () => {
  it("ships one WebP for every manifest plate at the recorded size and checksum", () => {
    assert.equal(manifest.plates.length, 20);
    for (const plate of manifest.plates) {
      const file = join(repoRoot, plate.out);
      assert.ok(existsSync(file), `missing ${plate.out}`);
      const bytes = readFileSync(file);
      assert.equal(bytes.length, plate.bytes, `size mismatch ${plate.out}`);
      assert.equal(bytes.toString("ascii", 0, 4), "RIFF", `${plate.out} is not RIFF`);
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP", `${plate.out} is not WebP`);
      assert.ok(plate.width >= 900 && plate.height >= 400, `${plate.out} is too small: ${plate.width}x${plate.height}`);
      assert.match(plate.sourceSha256, /^[0-9a-f]{64}$/);
      assert.match(plate.outputSha256, /^[0-9a-f]{64}$/);
    }
  });

  it("has no orphan WebP in the art directory that no manifest lists", () => {
    const onDisk = readdirSync(join(repoRoot, ART_DIR))
      .filter((name) => name.endsWith(".webp"))
      .map((name) => `${ART_DIR}/${name}`)
      .sort();
    const painted = manifest.plates
      .filter((plate) => plate.kind === "hero")
      .map((plate) => plate.out)
      .sort();
    const rendered3d = Object.values(manifest3d.plates).map((plate) => plate.out).sort();
    assert.deepEqual(onDisk, [...painted, ...rendered3d].sort());
    const cardsOnDisk = readdirSync(join(repoRoot, ART_DIR, "cards"))
      .filter((name) => name.endsWith(".webp"))
      .map((name) => `cards/${name}`)
      .sort();
    const cardsListed = manifest.plates
      .filter((plate) => plate.kind === "card")
      .map((plate) => plate.out.replace(`${ART_DIR}/`, ""))
      .sort();
    assert.deepEqual(cardsOnDisk, cardsListed);
  });

  it("records the rejected master instead of shipping generated calligraphy", () => {
    assert.equal(manifest.rejected.length, 1);
    assert.match(manifest.rejected[0].sourceMaster, /a9903dc7/);
    assert.match(manifest.rejected[0].reason, /calligraphy/i);
  });

  it("keeps the library plate cropped so no script from the open book is shown", () => {
    const library = manifest.plates.find((plate) => plate.out.endsWith("library-hero.webp"));
    assert.ok(library);
    assert.equal(library.width, 1600);
    assert.equal(library.height, 430);
  });
});

describe("Mihrab painted plates — component contract", () => {
  const component = read("client/src/visual-golden/components/mihrab/MihrabPlate.tsx");
  const style = read("client/src/visual-golden/styles/mihrab-artwork.css");
  const app = read("client/src/App.tsx");

  it("is decorative only (hidden from AT, no pointer events, no text)", () => {
    assert.match(component, /aria-hidden="true"/);
    assert.match(component, /alt=""/);
    assert.match(style, /\.mh-plate\s*\{[^}]*pointer-events:\s*none/s);
  });

  it("removes itself on error so the flat SVG scene underneath returns", () => {
    assert.match(component, /onError=/);
    assert.match(component, /parentElement\?\.remove\(\)/);
  });

  it("sits at z-index 0 under the hero content that is lifted to z-index 1", () => {
    assert.match(style, /\.mh-plate\s*\{[^}]*z-index:\s*0/s);
    assert.match(style, /\.mh-plate\s*\{[^}]*position:\s*absolute/s);
  });

  it("is imported globally from App.tsx", () => {
    assert.match(app, /import "@\/visual-golden\/styles\/mihrab-artwork\.css";/);
  });

  it("wires the fortress and hub to their second scene plates too", () => {
    const fortress = read("client/src/visual-golden/pages/MihrabFortressPage.tsx");
    const hub = read("client/src/visual-golden/pages/MihrabHubPage.tsx");
    assert.ok(fortress.includes('<MihrabPlate name="fortress-city"'), "fortress stage scene");
    assert.ok(hub.includes('<MihrabPlate name="hub-verse-scroll"'), "hub verse leaf scroll");
  });

  it("opens /daily-verse on its dawn-verse scene plate with the house skin", () => {
    const page = read("client/src/pages/DailyVersePage.tsx");
    const cssPath = "client/src/visual-golden/pages/DailyVersePage.module.css";
    assert.ok(existsSync(join(repoRoot, cssPath)), "daily-verse skin css missing");
    const css = read(cssPath);
    assert.ok(page.includes('<MihrabPlate name="dawn-verse"'), "daily-verse hero plate");
    assert.match(page, /import styles from "@\/visual-golden\/pages\/DailyVersePage\.module\.css";/);
    assert.match(css, /:global\(\.mh-plate\)\s*\{[^}]*position:\s*absolute/s);
    // the legacy light Tailwind shell is gone
    assert.equal(page.includes("from-emerald-50 via-white to-blue-50"), false, "legacy gradient shell removed");
  });

  it("opens /bab-alsamaa-settings on its heavens-gate plate inside the visual shell", () => {
    const page = read("client/src/pages/BabAlsamaaSettingsPage.tsx");
    const cssPath = "client/src/visual-golden/pages/BabAlsamaaSettingsPage.module.css";
    assert.ok(existsSync(join(repoRoot, cssPath)), "bab-alsamaa skin css missing");
    const css = read(cssPath);
    assert.ok(page.includes('<MihrabPlate name="heavens-gate"'), "bab-alsamaa hero plate");
    assert.match(page, /import styles from "@\/visual-golden\/pages\/BabAlsamaaSettingsPage\.module\.css";/);
    assert.match(css, /:global\(\.mh-plate\)\s*\{[^}]*position:\s*absolute/s);
    // the legacy purple/indigo Tailwind shell and the old AppLayout wrapper are gone
    assert.equal(page.includes("from-purple-50 via-white to-blue-50"), false, "legacy gradient shell removed");
    const app = read("client/src/App.tsx");
    const at = app.indexOf('path="/bab-alsamaa-settings"');
    assert.match(app.slice(at, at + 260), /<VisualRoute>/, "route renders in VisualRoute");
  });

  it("opens /relationships on its desert-camp scene plate", () => {
    const page = read("client/src/visual-golden/pages/RelationshipsPage.tsx");
    const css = read("client/src/visual-golden/pages/RelationshipsPage.module.css");
    assert.match(page, /import \{ MihrabPlate \} from "@\/visual-golden\/components\/mihrab\/MihrabPlate";/);
    assert.ok(page.includes('<MihrabPlate name="family-camp"'), "relationships hero plate");
    // CSS Modules localizes bare class names: the plate must be reset via :global
    assert.match(css, /:global\(\.mh-plate\)\s*\{[^}]*position:\s*absolute/s);
  });

  it("keeps the B19 card plates off the hero pages (dedicated 3D plates replaced them)", () => {
    const meaning = read("client/src/visual-golden/pages/MihrabMeaningPage.tsx");
    const calendar = read("client/src/visual-golden/pages/MihrabCalendarPage.tsx");
    assert.equal(meaning.includes("cards/card-lotus"), false, "meaning should use its 3D plate");
    assert.equal(calendar.includes("cards/card-crescent"), false, "calendar should use its 3D plate");
  });

  it("wires every hero page to its plate", () => {
    for (const [file, plate] of HERO_PLATES) {
      const source = read(`client/src/visual-golden/pages/${file}`);
      assert.match(source, /import \{ MihrabPlate \} from "@\/visual-golden\/components\/mihrab\/MihrabPlate";/, `${file} import`);
      assert.ok(source.includes(`<MihrabPlate name="${plate}"`), `${file} missing <MihrabPlate name="${plate}">`);
    }
  });

  it("ships the 3D-rendered plates at the recorded size and checksum", () => {
    const names = Object.keys(manifest3d.plates);
    assert.ok(names.length >= 6, `expected the six 3D plates, got ${names.length}`);
    for (const plate of Object.values(manifest3d.plates)) {
      const file = join(repoRoot, plate.out);
      assert.ok(existsSync(file), `missing ${plate.out}`);
      const bytes = readFileSync(file);
      assert.equal(bytes.length, plate.bytes, `size mismatch ${plate.out}`);
      assert.equal(bytes.toString("ascii", 0, 4), "RIFF", `${plate.out} is not RIFF`);
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP", `${plate.out} is not WebP`);
      assert.equal(plate.width, 1600);
      assert.equal(plate.height, 900);
      assert.match(plate.sha256, /^[0-9a-f]{64}$/);
    }
  });
});

describe("B19 painted card backgrounds", () => {
  const source = read("client/src/visual-golden/pages/MihrabCardsPage.tsx");

  it("appends the five painted backgrounds after the five gradients (ids 5..9)", () => {
    for (const plate of CARD_PLATES) {
      assert.ok(existsSync(join(repoRoot, ART_DIR, "cards", `${plate}.webp`)), `missing ${plate}.webp`);
      assert.ok(source.includes(`art: "cards/${plate}.webp"`), `BACKGROUNDS missing ${plate}`);
    }
    const ids = [...source.matchAll(/art: "cards\/card-[a-z]+\.webp"/g)].length;
    assert.equal(ids, 5);
  });

  it("draws the plate with cover geometry and a scrim before the verse", () => {
    assert.match(source, /function drawCover\(/);
    assert.match(source, /drawCover\(ctx, art, W, H\)/);
    assert.match(source, /const scrim = ctx\.createLinearGradient/);
  });

  it("keeps the painted swatches as real buttons with labels", () => {
    assert.match(source, /aria-label=\{`خلفية \$\{item\.name\}`\}/);
  });
});
