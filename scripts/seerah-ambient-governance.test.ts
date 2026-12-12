import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { WORLD_SCENES } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import {
  AMBIENT_SCENE_PRESETS,
  applySeerahNoPeoplePolicy,
  createAmbientPresetDefinitions,
} from "../client/src/visual-golden/components/seerah/world/ambient/AmbientPresetRegistry";

describe("Seerah no_people ambient governance", () => {
  it("filters human figures from every registered Seerah ambient preset while retaining non-human life", () => {
    const scenes = new Map(WORLD_SCENES.map((scene) => [scene.id, scene]));
    let presetCount = 0;

    for (const [sceneId, presets] of Object.entries(AMBIENT_SCENE_PRESETS)) {
      const scene = scenes.get(sceneId);
      assert.ok(scene, `ambient scene preset must reference a registered world: ${sceneId}`);

      for (const preset of presets) {
        presetCount += 1;
        const authored = createAmbientPresetDefinitions(scene, preset, "high");
        const governed = applySeerahNoPeoplePolicy(authored);

        assert.ok(authored.length > 0, `${sceneId}/${preset} must author environmental entities`);
        assert.equal(
          governed.some((entity) => entity.kind === "human"),
          false,
          `${sceneId}/${preset} must not instantiate human figures`,
        );
        assert.ok(
          governed.length > 0,
          `${sceneId}/${preset} must retain animals or other non-human environmental life`,
        );
        assert.equal(
          governed.length,
          authored.filter((entity) => entity.kind !== "human").length,
          `${sceneId}/${preset} must preserve every authored non-human entity`,
        );
      }
    }

    assert.ok(presetCount >= 8, "all registered Seerah ambient presets must be covered");
  });
});
