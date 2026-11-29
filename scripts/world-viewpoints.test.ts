import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getWorldScene, listWorldSceneIds } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import {
  getWorldViewpointIds,
  isWorldViewpointId,
  resolveWorldViewpoint,
} from "../client/src/visual-golden/components/seerah/world/WorldViewpoints";
import { normalizeWorldPaths } from "../client/src/visual-golden/components/seerah/world/world-types";

describe("scene-specific authored viewpoints", () => {
  it("offers the courtyard stop only in a world with real courtyard geometry", () => {
    for (const sceneId of listWorldSceneIds()) {
      const scene = getWorldScene(sceneId)!;
      const hasCourtyard = scene.structures?.some((structure) => structure.courtyard) ?? false;
      assert.equal(getWorldViewpointIds(scene).includes("courtyard"), hasCourtyard, sceneId);
      assert.equal(isWorldViewpointId("courtyard", scene), hasCourtyard, sceneId);
    }
  });

  it("places the Madinah courtyard viewpoint on its authored path and facing its entrance", () => {
    const scene = getWorldScene("madinah-walk")!;
    const courtyard = scene.structures!.find((structure) => structure.courtyard)!;
    const view = resolveWorldViewpoint(scene, "courtyard");
    const distance = Math.hypot(view.position.x - courtyard.x, view.position.z - courtyard.z);
    const forwardX = -Math.sin(view.yaw);
    const forwardZ = -Math.cos(view.yaw);
    const towardX = (courtyard.x - view.position.x) / distance;
    const towardZ = (courtyard.z - view.position.z) / distance;

    assert.equal(view.labelAr, "الفناء");
    assert.ok(distance > 2 && distance < 20, `view must stand near the real doorway, got ${distance.toFixed(2)}m`);
    assert.ok(forwardX * towardX + forwardZ * towardZ > 0.98, "view must face the courtyard entrance");
    const pathDistance = Math.min(...normalizeWorldPaths(scene.paths).flatMap((path) =>
      path.points.slice(0, -1).map(([ax, az], index) => {
        const [bx, bz] = path.points[index + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const lengthSquared = dx * dx + dz * dz;
        const t = lengthSquared === 0
          ? 0
          : Math.max(0, Math.min(1, ((view.position.x - ax) * dx + (view.position.z - az) * dz) / lengthSquared));
        return Math.hypot(view.position.x - (ax + dx * t), view.position.z - (az + dz * t));
      }),
    ));
    assert.ok(pathDistance <= 1, `courtyard stop must be walkable from a road edge, got ${pathDistance.toFixed(2)}m`);
  });
});
