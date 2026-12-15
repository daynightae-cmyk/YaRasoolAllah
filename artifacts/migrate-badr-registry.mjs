import { readFileSync, writeFileSync } from "node:fs";

const path = "client/src/visual-golden/components/seerah/world/WorldSceneRegistry.ts";
const text = readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const startMarker = "/* ============================================================\n * SCENE 2: Badr Valley (Campaign Environment)\n * ============================================================ */\nexport const SCENE_BADR_VALLEY: WorldSceneConfig = {";
const start = text.indexOf(startMarker);
if (start < 0) throw new Error("Badr start marker not found");
const endMarker = "\n};\n\n/* ============================================================\n * SCENE 3: Uhud Mountain";
const end = text.indexOf(endMarker, start);
if (end < 0) throw new Error("Badr end marker not found");

const replacement = `/* ============================================================
 * SCENE 2: Badr Valley (Campaign Environment)
 * Authored in scene-packages/badr-valley/scene.manifest.json (P03).
 * The manifest is the source; this export is the validated runtime view.
 * ============================================================ */
export const SCENE_BADR_VALLEY: WorldSceneConfig = sceneManifestToWorldScene(badrValleyManifest);`;

const next = `${text.slice(0, start)}${replacement}${text.slice(end + 2)}`;

const imports = `import * as THREE from "three";
import type { WorldSceneConfig, WorldInteractionPoint, WorldAudioZone, WorldParticleSystemConfig } from "./world-types";
import { getTerrainScene } from "@/visual-golden/services/seerah-terrain";
import { getGhazawatScene } from "@/visual-golden/services/seerah-ghazawat";`;
const newImports = `import * as THREE from "three";
import type { WorldSceneConfig, WorldInteractionPoint, WorldAudioZone, WorldParticleSystemConfig } from "./world-types";
import { getTerrainScene } from "@/visual-golden/services/seerah-terrain";
import { getGhazawatScene } from "@/visual-golden/services/seerah-ghazawat";
import badrValleyManifest from "../../../../../../scene-packages/badr-valley/scene.manifest.json";
import { sceneManifestToWorldScene } from "./scene-manifest-adapter";`;
if (!next.includes(imports)) throw new Error("import block not found");
writeFileSync(path, next.replace(imports, newImports), "utf8");
console.log("registry migrated");
