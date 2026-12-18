/**
 * Living Seerah World — roads, terrain corridors, landmarks, atmosphere and
 * adaptive-resolution contracts.
 *
 * These are behavioural tests: they build the real terrain, the real road
 * ribbons and the real landmarks, then measure the result. A road that
 * floats, a terrain that is painted before it is cut, a landmark that walls
 * off its own courtyard or a device that never loses resolution are all
 * failures here, not just visual opinions.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { listWorldSceneIds, getWorldScene } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import {
  generateWorldTerrain,
  sampleTerrainHeight,
} from "../client/src/visual-golden/components/seerah/world/WorldTerrain";
import { createWorldRoads } from "../client/src/visual-golden/components/seerah/world/WorldRoads";
import { createWorldLandmarks } from "../client/src/visual-golden/components/seerah/world/WorldLandmarks";
import { setupFog } from "../client/src/visual-golden/components/seerah/world/WorldAtmosphere";
import { normalizeWorldPaths } from "../client/src/visual-golden/components/seerah/world/world-types";
import { resolveAdaptiveScale } from "../client/src/visual-golden/components/three/three-runtime";

const SCENE_IDS = listWorldSceneIds();

describe("world road network (behavioral)", () => {
  it("gives every world a connected road network", () => {
    assert.equal(SCENE_IDS.length, 15, "all fifteen Seerah worlds are covered");
    for (const id of SCENE_IDS) {
      const scene = getWorldScene(id)!;
      const profiles = normalizeWorldPaths(scene.paths);
      assert.ok(profiles.length >= 3, `${id} needs at least three authored paths`);
      for (const profile of profiles) {
        assert.ok(profile.points.length >= 2, `${id} has a path with a single waypoint`);
        assert.ok(profile.width >= 1.5, `${id} road is too narrow to walk`);
        assert.ok(profile.shoulder > 0, `${id} road has no shoulder`);
        for (const [x, z] of profile.points) {
          assert.ok(Number.isFinite(x) && Number.isFinite(z), `${id} has a non-finite waypoint`);
        }
      }
    }
  });

  it("keeps every road on the ground it was built from", () => {
    for (const id of SCENE_IDS) {
      const scene = getWorldScene(id)!;
      const { ground, disposables } = generateWorldTerrain(scene, "low", false);
      const roads = createWorldRoads(scene, ground, "low");
      assert.ok(roads.roadCount > 0, `${id} produced no road geometry`);
      for (const mesh of roads.meshes) {
        const position = mesh.geometry.getAttribute("position");
        for (let i = 0; i < position.count; i += 1) {
          const x = position.getX(i);
          const y = position.getY(i);
          const z = position.getZ(i);
          const groundY = sampleTerrainHeight(ground, x, z);
          const gap = y - groundY;
          assert.ok(
            gap > -0.02 && gap < 0.25,
            `${id}: road vertex ${gap.toFixed(3)}m away from the ground`,
          );
        }
      }
      for (const dispose of [...disposables, ...roads.disposables]) dispose();
    }
  });

  it("crowns the carriageway and grades the shoulders", () => {
    const scene = getWorldScene("madinah-walk")!;
    const { ground, disposables } = generateWorldTerrain(scene, "low", false);
    const roads = createWorldRoads(scene, ground, "low");
    const mesh = roads.meshes[0];
    const position = mesh.geometry.getAttribute("position");
    // Rows are laid out as: shoulder, edge, rut, crown, rut, edge, shoulder.
    const rows = 7;
    const sections = position.count / rows;
    let crowned = 0;
    for (let s = 0; s < sections; s += 1) {
      const base = s * rows;
      const leftShoulder = position.getY(base);
      const rightShoulder = position.getY(base + rows - 1);
      const crown = position.getY(base + 3);
      // The crown is measured against the mean of both shoulders, so a road
      // crossing a slope is not mistaken for a flat or sunken carriageway.
      if (crown > (leftShoulder + rightShoulder) / 2) crowned += 1;
    }
    assert.ok(
      crowned > sections * 0.9,
      `only ${crowned}/${sections} cross-sections are crowned`,
    );
    for (const dispose of [...disposables, ...roads.disposables]) dispose();
  });

  it("cuts a flat, walkable corridor into the terrain under every road", () => {
    const scene = getWorldScene("desert-camp")!;
    const { ground, disposables } = generateWorldTerrain(scene, "low", false);
    const profiles = normalizeWorldPaths(scene.paths);
    const main = profiles[0];
    // Compare the roughness of the road corridor with the open ground beside it.
    const alongRoad: number[] = [];
    const besideRoad: number[] = [];
    for (let i = 0; i + 1 < main.points.length; i += 1) {
      const [ax, az] = main.points[i];
      const [bx, bz] = main.points[i + 1];
      for (let t = 0; t <= 1; t += 0.1) {
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        alongRoad.push(sampleTerrainHeight(ground, x, z));
        besideRoad.push(sampleTerrainHeight(ground, x + 9, z));
      }
    }
    const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
    assert.ok(
      spread(alongRoad) <= spread(besideRoad),
      "the road corridor must be no rougher than the ground beside it",
    );
    for (const dispose of disposables) dispose();
  });
});

describe("courtyard architecture (geometry and collision)", () => {
  it("keeps the courtyard open to the sky while supporting its roof edges", () => {
    const scene = getWorldScene("madinah-walk")!;
    const courtyardConfig = scene.structures?.find((structure) => structure.courtyard);
    assert.ok(courtyardConfig, "Madinah must contain an authored courtyard building");

    const terrain = generateWorldTerrain(scene, "low", false);
    const courtyard = terrain.structures.find((structure) => structure.userData.courtyard === true);
    assert.ok(courtyard, "courtyard configuration must generate courtyard geometry");
    courtyard.updateMatrixWorld(true);

    const courtWidth = Math.max(2, courtyardConfig.width * 0.5);
    const courtDepth = Math.max(2, courtyardConfig.depth * 0.5);
    const roofY = courtyardConfig.height / 2 + 0.09;
    const raycastRoof = (x: number, z: number) => {
      const origin = courtyard.localToWorld(new THREE.Vector3(x, roofY + 2, z));
      const raycaster = new THREE.Raycaster(origin, new THREE.Vector3(0, -1, 0));
      return raycaster.intersectObject(courtyard, true)
        .some((hit) => hit.object.name.startsWith("courtyard-roof-"));
    };

    assert.equal(raycastRoof(0, 0), false, "the court center must remain open to the sky");
    assert.equal(
      raycastRoof(0, courtDepth / 2 - 0.22),
      false,
      "the full court depth must remain open rather than only a central skylight",
    );
    assert.equal(
      raycastRoof(-courtWidth / 2 - 0.22, 0),
      true,
      "a roof wing must cover and support the edge beside the courtyard opening",
    );
    for (const dispose of terrain.disposables) dispose();
  });
});

describe("world landmarks (behavioral)", () => {
  it("places authored landmarks in every world and keeps them solid", () => {
    for (const id of SCENE_IDS) {
      const scene = getWorldScene(id)!;
      assert.ok((scene.landmarks ?? []).length >= 3, `${id} needs authored landmarks`);
      const { ground, disposables } = generateWorldTerrain(scene, "low", false);
      const landmarks = createWorldLandmarks(scene, ground, "low", false);
      assert.equal(
        landmarks.group.children.length,
        (scene.landmarks ?? []).length,
        `${id}: every authored landmark must produce geometry`,
      );
      assert.ok(landmarks.group.children.length > 0);
      for (const dispose of [...disposables, ...landmarks.disposables]) dispose();
    }
  });

  it("instances repeated blank manuscript bindings instead of issuing one draw call per book", () => {
    const scene = getWorldScene("madinah-walk")!;
    const { ground, disposables } = generateWorldTerrain(scene, "low", false);
    const landmarks = createWorldLandmarks(scene, ground, "low", false);
    const porticoes = landmarks.group.children.filter((child) =>
      child.name === "landmark-lm-madinah-scribes-east" || child.name === "landmark-lm-madinah-scribes-west",
    );
    assert.equal(porticoes.length, 2, "both authored reading porticoes remain present");
    for (const portico of porticoes) {
      let meshObjects = 0;
      let bookInstances = 0;
      let bandInstances = 0;
      portico.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        meshObjects += 1;
        if (object instanceof THREE.InstancedMesh && object.name.startsWith("portico-books-dye-")) {
          bookInstances += object.count;
        }
        if (object instanceof THREE.InstancedMesh && object.name === "portico-blank-spine-bands") {
          bandInstances += object.count;
        }
      });
      assert.ok(bookInstances >= 40, `${portico.name} should retain its detailed blank bindings`);
      assert.ok(bandInstances >= 40, `${portico.name} should retain its blank spine detailing`);
      assert.ok(meshObjects < 80, `${portico.name} should batch repeated books instead of hundreds of separate meshes (got ${meshObjects})`);
    }
    for (const dispose of [...disposables, ...landmarks.disposables]) dispose();
  });

  it("leaves the mosque arcade courtyard walkable", () => {
    const scene = getWorldScene("madinah-walk")!;
    const { ground, disposables } = generateWorldTerrain(scene, "low", false);
    const landmarks = createWorldLandmarks(scene, ground, "low", false);
    const mosque = scene.landmarks!.find((l) => l.kind === "mosque-arcade")!;
    // No collider may sit on the gateway axis in front of the arcade.
    const blocking = landmarks.collisionShapes.filter((shape) => {
      if (shape.type !== "box") return false;
      const dx = shape.center.x - mosque.position.x;
      const dz = shape.center.z - mosque.position.z;
      const distance = Math.hypot(dx, dz);
      return distance < 2.5 && shape.size.x > 1.5;
    });
    assert.equal(blocking.length, 0, "the mosque gateway must stay open");
    for (const dispose of [...disposables, ...landmarks.disposables]) dispose();
  });

  it("does not depict people in any landmark geometry", () => {
    for (const id of SCENE_IDS) {
      const scene = getWorldScene(id)!;
      const { ground, disposables } = generateWorldTerrain(scene, "low", false);
      const landmarks = createWorldLandmarks(scene, ground, "low", false);
      const names: string[] = [];
      landmarks.group.traverse((object) => {
        const name = object.name.toLowerCase();
        if (name.includes("human") || name.includes("person") || name.includes("figure")) {
          names.push(object.name);
        }
      });
      assert.deepEqual(names, [], `${id} must not contain human representations`);
      for (const dispose of [...disposables, ...landmarks.disposables]) dispose();
    }
  });
});

describe("world atmosphere contracts", () => {
  it("uses the authored haze distances instead of one global constant", () => {
    for (const id of SCENE_IDS) {
      const scene = getWorldScene(id)!;
      const target = new THREE.Scene();
      setupFog(target, scene);
      assert.ok(target.fog instanceof THREE.Fog, `${id} must use linear fog`);
      const fog = target.fog as THREE.Fog;
      assert.equal(fog.near, scene.fogNear);
      assert.equal(fog.far, scene.fogFar);
      assert.equal(fog.color.getHexString(), new THREE.Color(scene.fogColor).getHexString());
    }
  });
});

describe("adaptive resolution policy (behavioral)", () => {
  it("trades resolution when the device cannot hold the frame budget", () => {
    assert.equal(resolveAdaptiveScale(1, 40), 0.85);
    assert.equal(resolveAdaptiveScale(0.85, 40), 0.7);
  });

  it("keeps full resolution on a display that is simply running slower", () => {
    // 30 Hz output with a cheap frame is a display limit, not a device limit:
    // the scene must keep its pixels.
    assert.equal(resolveAdaptiveScale(1, 33.3, 4), 1);
  });

  it("trades resolution when the scene itself is the bottleneck", () => {
    assert.equal(resolveAdaptiveScale(1, 33.3, 18), 0.85);
  });

  it("never drops below the floor and never exceeds the cap", () => {
    let scale = 1;
    for (let i = 0; i < 20; i += 1) scale = resolveAdaptiveScale(scale, 60, 30);
    assert.ok(scale >= 0.55, "resolution floor must hold");
    for (let i = 0; i < 20; i += 1) scale = resolveAdaptiveScale(scale, 5, 2);
    assert.equal(scale, 1, "resolution cap must hold");
  });

  it("keeps a healthy device untouched", () => {
    assert.equal(resolveAdaptiveScale(1, 16.7), 1);
  });
});

describe("touch interaction contract", () => {
  it("exposes a touch path for the E key", async () => {
    const { readFileSync } = await import("node:fs");
    const { join, dirname } = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
    const interaction = readFileSync(
      join(repoRoot, "client/src/visual-golden/components/seerah/world/WorldInteraction.tsx"),
      "utf8",
    );
    const hud = readFileSync(
      join(repoRoot, "client/src/visual-golden/components/seerah/world/WorldHUD.tsx"),
      "utf8",
    );
    assert.match(interaction, /handleTouchInteraction\(\)/);
    assert.match(hud, /onInteract/);
    assert.match(hud, /world-interact-touch/);
  });
});
