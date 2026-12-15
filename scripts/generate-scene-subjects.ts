/**
 * Generate the frozen scene-subject index for a scene package (P03a).
 *
 * Usage: npx tsx scripts/generate-scene-subjects.ts
 *
 * Writes `<package>/bindings/subjects.json` — the authoritative list of stable
 * subject IDs the scene publishes. IDs are permanent: rerunning after adding a
 * subject appends it, and `scripts/seerah-p03a-identity.test.ts` rejects any
 * snapshot change that removes or repurposes an existing ID.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { sceneSubjectsFromManifest } from "../client/src/visual-golden/components/seerah/world/subject-index-adapter";
import { parseSceneManifest } from "../shared/seerah/scene-manifest";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const sceneId = process.argv[2] ?? "badr-valley";
const packageDir = join(repoRoot, "scene-packages", sceneId);
const manifest = parseSceneManifest(JSON.parse(readFileSync(join(packageDir, "scene.manifest.json"), "utf8")));

const subjects = sceneSubjectsFromManifest(manifest)
  .map(({ id, category, sceneId: owner, localId, label }) => ({ id, category, sceneId: owner, localId, label }))
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

const output = {
  schemaVersion: "1.0.0",
  sceneId: manifest.id,
  note: "Frozen stable scene-subject index. IDs are permanent: never removed, never recycled (spec §22.4).",
  subjects,
};

const bindingsDir = join(packageDir, "bindings");
mkdirSync(bindingsDir, { recursive: true });
const outPath = join(bindingsDir, "subjects.json");
writeFileSync(outPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");
console.log(`wrote ${subjects.length} subjects to ${outPath}`);
