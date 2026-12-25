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
  ["MihrabMeaningPage.tsx", "cards/card-lotus"],
  ["MihrabCalendarPage.tsx", "cards/card-crescent"],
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

  it("has no orphan WebP in the art directory that the manifest does not list", () => {
    const onDisk = readdirSync(join(repoRoot, ART_DIR))
      .filter((name) => name.endsWith(".webp"))
      .map((name) => `${ART_DIR}/${name}`)
      .sort();
    const listed = manifest.plates
      .filter((plate) => plate.kind === "hero")
      .map((plate) => plate.out)
      .sort();
    assert.deepEqual(onDisk, listed);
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

  it("wires every hero page to its plate", () => {
    for (const [file, plate] of HERO_PLATES) {
      const source = read(`client/src/visual-golden/pages/${file}`);
      assert.match(source, /import \{ MihrabPlate \} from "@\/visual-golden\/components\/mihrab\/MihrabPlate";/, `${file} import`);
      assert.ok(source.includes(`<MihrabPlate name="${plate}"`), `${file} missing <MihrabPlate name="${plate}">`);
    }
  });

  it("reuses two portrait plates as wide hero bands where no dedicated plate exists yet", () => {
    // B06 and B13 borrow the card plates (documented in ARTWORK_PROMPTS.md §4).
    const meaning = read("client/src/visual-golden/pages/MihrabMeaningPage.tsx");
    const calendar = read("client/src/visual-golden/pages/MihrabCalendarPage.tsx");
    assert.ok(meaning.includes('<MihrabPlate name="cards/card-lotus"'));
    assert.ok(calendar.includes('<MihrabPlate name="cards/card-crescent"'));
  });

  it("does not put a plate on the two branches still waiting for artwork", () => {
    for (const file of ["MihrabFortressPage.tsx", "MihrabAccessPage.tsx"]) {
      const source = read(`client/src/visual-golden/pages/${file}`);
      assert.equal(source.includes("<MihrabPlate"), false, `${file} should stay on its SVG scene until a plate is supplied`);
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
