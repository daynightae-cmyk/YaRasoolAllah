/**
 * CI entry point for the P04 asset ledger validator.
 *
 * Usage: npx tsx scripts/validate-asset-ledger.ts
 *
 * Fails (exit 1) on any missing, duplicate, unlicensed, mis-species or
 * scene-incompatible asset. Prints a summary either way.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WORLD_SCENES } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import { validateAssetLedger } from "./asset-ledger-validation";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

const badrManifest = JSON.parse(
  readFileSync(join(repoRoot, "scene-packages/badr-valley/scene.manifest.json"), "utf8"),
) as { id: string; runtime: { three: { livingProps: Array<{ kind: string }> } } };

const result = validateAssetLedger(JSON.parse(readFileSync(join(repoRoot, "assets/ledger.json"), "utf8")), {
  repositoryRoot: repoRoot,
  sceneIds: new Set(WORLD_SCENES.map((scene) => scene.id)),
  scenePackages: [
    { sceneId: badrManifest.id, livingPropKinds: badrManifest.runtime.three.livingProps.map((prop) => prop.kind) },
  ],
  licenseFile: JSON.parse(readFileSync(join(repoRoot, "assets/licenses/licenses.json"), "utf8")),
});

console.log(
  JSON.stringify(
    {
      status: result.errors.length === 0 ? "PASS" : "FAILED",
      recordCount: result.recordCount,
      byLifecycle: result.byLifecycle,
      blocked: result.blocked,
      errors: result.errors,
    },
    null,
    2,
  ),
);

if (result.errors.length > 0) process.exitCode = 1;
