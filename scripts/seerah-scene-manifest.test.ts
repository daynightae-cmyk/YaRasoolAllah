import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { parseSceneManifest } from "../shared/seerah/scene-manifest";
import { sceneManifestToWorldScene } from "../client/src/visual-golden/components/seerah/world/scene-manifest-adapter";

const manifestPath = fileURLToPath(new URL("../scene-packages/badr-valley/scene.manifest.json", import.meta.url));
const sourceManifest: unknown = JSON.parse(readFileSync(manifestPath, "utf8"));

describe("P03 Badr scene manifest", () => {
  it("validates the governed identity, review state and no-figures policy", () => {
    const manifest = parseSceneManifest(sourceManifest);

    assert.equal(manifest.id, "badr-valley");
    assert.equal(manifest.schemaVersion, "1.0.0");
    assert.equal(manifest.status, "draft");
    assert.equal(manifest.historyRecordId, "badr");
    assert.deepEqual(manifest.populations, []);
    assert.ok(manifest.reconstructionFlags.includes("no-figures"));
    assert.deepEqual(manifest.reviews, { historical: "pending", visual: "pending" });
  });

  it("rejects a one-waypoint shorthand path", () => {
    const invalid = structuredClone(sourceManifest) as {
      runtime: { three: { paths: unknown[] } };
    };
    invalid.runtime.three.paths = [[0, 48]];

    assert.throws(() => parseSceneManifest(invalid), /Invalid scene manifest/);
  });

  it("requires governance audio zones to match runtime audio zones", () => {
    const invalid = structuredClone(sourceManifest) as {
      runtime: { three: { audioZones: unknown[] } };
    };
    invalid.runtime.three.audioZones.pop();

    assert.throws(() => parseSceneManifest(invalid), /audioZones must match runtime/);
  });

  it("adapts the authored manifest to the existing Three.js world contract", () => {
    const scene = sceneManifestToWorldScene(sourceManifest);

    assert.equal(scene.id, "badr-valley");
    assert.equal(scene.nameAr, "وادي بدر");
    assert.equal(scene.seed, 20261123);
    assert.ok(scene.sunPosition instanceof THREE.Vector3);
    assert.equal(scene.audioZones.length, 2);
    assert.ok(scene.audioZones[0].bounds instanceof THREE.Box3);
    assert.equal(scene.exits.length, 2);
    assert.equal(scene.interactions.length, 4);
    assert.equal(scene.paths.length, 4);
    assert.deepEqual(scene.paths[0], {
      points: [[0, 48], [0, 20], [3, 0], [8, -15], [0, -40], [-35, -58], [-70, -66]],
      width: 4.4,
    });
    assert.deepEqual(scene.manifest, { id: "badr-valley", schemaVersion: "1.0.0" });
  });

  it("maps compact multi-waypoint paths as waypoint arrays, not single points", () => {
    const compact = structuredClone(sourceManifest) as {
      runtime: { three: { paths: unknown[] } };
    };
    compact.runtime.three.paths = [[[0, 48], [0, 20], [3, 0]]];

    const scene = sceneManifestToWorldScene(compact);
    assert.deepEqual(scene.paths[0], [[0, 48], [0, 20], [3, 0]]);
  });
});
