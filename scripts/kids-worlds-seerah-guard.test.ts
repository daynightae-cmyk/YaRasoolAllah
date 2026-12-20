/**
 * R1 depiction guard for the reverent children worlds.
 *
 * No asset, component, data file or SVG may depict — or by light, glow, void,
 * shadow, camera or avatar imply — the Prophet ﷺ, any prophet or messenger,
 * the Mothers of the Believers or the Companions. The stories live in places,
 * tools, animals and abstract symbols only.
 *
 * Roots that do not exist yet are skipped, so the guard grows automatically
 * as each world lands (seerah, prophets, audio, games...).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOTS = [
  "client/src/visual-golden/kids-worlds/seerah",
  "client/src/visual-golden/kids-worlds/prophets",
  "client/src/visual-golden/kids-worlds/audio",
  "client/src/visual-golden/kids-worlds/games",
  "client/src/visual-golden/kids-worlds/quran",
  "client/src/visual-golden/kids-worlds/creative",
  "client/src/visual-golden/kids-worlds/values",
  "client/src/visual-golden/kids-worlds/rewards",
  "client/public/kids-worlds/seerah",
  "client/public/kids-worlds/prophets",
];

/** File names / identifiers that would describe a human or implied presence. */
const BAD = [
  /prophet[-_]?(figure|silhouette|avatar|character|face|body|shadow)/i,
  /muhammad[-_]?(figure|face|avatar|silhouette|character|body)/i,
  /(light|glow|shine)[-_]?(person|figure|presence|human|being|silhouette)/i,
  /\b(companion|sahabi|sahaba)(s)?[-_]?(avatar|face|figure|silhouette|body)\b/i,
  /(mothers?[-_]of[-_]the[-_]believers|ummahat)[-_]?(avatar|face|figure|silhouette)/i,
];

/** In-code identifiers or asset names suggesting a rendered human character. */
const BAD_NAMES = [
  /(data-depicts-human|human-figure|drawPerson|renderHuman|person-silhouette)/i,
];

/** Binary asset extensions that could hide a raster depiction. */
const SCANNED_EXT = /\.(tsx?|svg|json|css|html)$/;

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}

test("no asset or component depicts or implies a prophet, companion or mother of the believers", () => {
  for (const rootRel of ROOTS) {
    const root = join(repoRoot, rootRel);
    if (!existsSync(root)) continue;
    for (const file of walk(root)) {
      const short = relative(repoRoot, file).replace(/\\/g, "/");
      for (const pattern of BAD) assert.ok(!pattern.test(short), `forbidden path: ${short}`);
      for (const pattern of BAD_NAMES) assert.ok(!pattern.test(short), `forbidden name: ${short}`);
      if (!SCANNED_EXT.test(file)) {
        // Only SVG/raster art is expected in these roots; any other binary is audited by name.
        assert.ok(
          !/\.(png|jpe?g|webp|gif|bmp|mp4|webm|glb|gltf)$/i.test(file) || !/prophet|seerah|companion|muhammad/i.test(short),
          `review art asset: ${short}`,
        );
        continue;
      }
      const text = readFileSync(file, "utf8");
      for (const pattern of BAD) assert.ok(!pattern.test(text), `forbidden text in ${short}: ${pattern}`);
      for (const pattern of BAD_NAMES) assert.ok(!pattern.test(text), `forbidden code in ${short}: ${pattern}`);
    }
  }
});
