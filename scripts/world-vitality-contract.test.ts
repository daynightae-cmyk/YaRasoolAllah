/**
 * World vitality — the life that answers the environment.
 *
 * The living world must not stop at light and wind: it needs flocks at first
 * light, dust devils at midday, mist before sunrise and the rare meteor. These
 * tests tick the real module (no mocks of the simulation) and assert the
 * honest seams:
 *
 * - dawn brings birds, midday brings devils, dawn brings mist, night meteors;
 * - the same seed and inputs produce the same population;
 * - reduced motion and sandstorms clear the sky;
 * - disposal releases everything, and the module owns no frame loop.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { WorldVitality, type WorldVitalityInput } from "../client/src/visual-golden/components/seerah/world/WorldVitality";
import { WORLD_SCENES } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const sceneConfig = WORLD_SCENES.find((scene) => scene.id === "madinah-walk") ?? WORLD_SCENES[0];

function flatGround(): number {
  return 0;
}

function input(overrides: Partial<WorldVitalityInput> = {}): WorldVitalityInput {
  return {
    hour: 12,
    sunElevationDeg: 55,
    weather: "clear",
    wind: new THREE.Vector3(0.7, 0, 0.3),
    windStrength: 0.7,
    visibility: 420,
    ...overrides,
  };
}

function tick(vitality: WorldVitality, state: WorldVitalityInput, seconds = 10): void {
  const dt = 0.25;
  for (let t = 0; t < seconds; t += dt) {
    vitality.update(dt, t, state);
  }
}

describe("world vitality", () => {
  it("raises a flock at dawn and clears it by noon", () => {
    const scene = new THREE.Scene();
    const vitality = new WorldVitality(sceneConfig, scene, flatGround, "balanced");

    tick(vitality, input({ hour: 6, sunElevationDeg: 4, windStrength: 0.3 }));
    const dawn = vitality.getSnapshot();
    assert.ok(dawn.birds >= 6, `expected a dawn flock, got ${dawn.birds}`);
    assert.match(dawn.labelAr, /\S/);

    tick(vitality, input({ hour: 12, sunElevationDeg: 62 }));
    const noon = vitality.getSnapshot();
    assert.equal(noon.birds, 0, "birds should not circle at noon");
    vitality.dispose();
  });

  it("turns dust devils at midday and rests them at night", () => {
    const scene = new THREE.Scene();
    const vitality = new WorldVitality(sceneConfig, scene, flatGround, "balanced");

    tick(vitality, input({ hour: 13, sunElevationDeg: 60, windStrength: 0.8 }));
    assert.ok(vitality.getSnapshot().dustDevils >= 1, "midday wind should raise a devil");

    tick(vitality, input({ hour: 23, sunElevationDeg: -35, windStrength: 0.1 }));
    assert.equal(vitality.getSnapshot().dustDevils, 0, "devils should settle after dark");
    vitality.dispose();
  });

  it("pools mist before sunrise and burns it off by mid-morning", () => {
    const scene = new THREE.Scene();
    const vitality = new WorldVitality(sceneConfig, scene, flatGround, "balanced");

    tick(vitality, input({ hour: 5.2, sunElevationDeg: 1.5, windStrength: 0.15 }));
    assert.equal(vitality.getSnapshot().mist, 1, "first light should hold mist");

    tick(vitality, input({ hour: 9.5, sunElevationDeg: 34 }));
    assert.equal(vitality.getSnapshot().mist, 0, "the sun should burn the mist away");
    vitality.dispose();
  });

  it("lets a meteor fall on a clear night", () => {
    const scene = new THREE.Scene();
    const vitality = new WorldVitality(sceneConfig, scene, flatGround, "balanced");
    const night = input({ hour: 1, sunElevationDeg: -30, windStrength: 0.05 });
    let seen = false;
    for (let t = 0; t < 60 && !seen; t += 0.25) {
      vitality.update(0.25, t, night);
      seen = vitality.getSnapshot().shootingStar;
    }
    assert.ok(seen, "a clear night should eventually show a meteor");
    vitality.dispose();
  });

  it("keeps the population deterministic for a seed", () => {
    const a = new WorldVitality(sceneConfig, new THREE.Scene(), flatGround, "balanced");
    const b = new WorldVitality(sceneConfig, new THREE.Scene(), flatGround, "balanced");
    tick(a, input({ hour: 6, sunElevationDeg: 4, windStrength: 0.3 }));
    tick(b, input({ hour: 6, sunElevationDeg: 4, windStrength: 0.3 }));
    assert.deepEqual(a.getSnapshot(), b.getSnapshot());
    a.dispose();
    b.dispose();
  });

  it("gives every biome its own vocabulary", () => {
    // The point of the module: the dunes, the wadi, the mountain and the
    // settlement must not all say the same sentence at the same hour.
    const labels = new Map<string, string>();
    for (const scene of WORLD_SCENES) {
      const vitality = new WorldVitality(scene, new THREE.Scene(), flatGround, "balanced");
      tick(vitality, input({ hour: 6, sunElevationDeg: 4, windStrength: 0.3 }));
      labels.set(scene.biome ?? "dunes", vitality.getSnapshot().labelAr);
      vitality.dispose();
    }
    assert.equal(
      new Set(labels.values()).size,
      labels.size,
      `each biome should speak for itself, got ${JSON.stringify([...labels])}`,
    );
  });

  it("clears the sky under reduced motion and in a sandstorm", () => {
    const reduced = new WorldVitality(sceneConfig, new THREE.Scene(), flatGround, "balanced");
    reduced.setReducedMotion(true);
    tick(reduced, input({ hour: 6, sunElevationDeg: 4 }));
    assert.equal(reduced.getSnapshot().birds, 0);
    assert.equal(reduced.getSnapshot().dustDevils, 0);
    assert.equal(reduced.getSnapshot().mist, 0);
    reduced.dispose();

    const storm = new WorldVitality(sceneConfig, new THREE.Scene(), flatGround, "balanced");
    tick(storm, input({ hour: 13, sunElevationDeg: 60, weather: "sandstorm", visibility: 40 }));
    const snapshot = storm.getSnapshot();
    assert.equal(snapshot.birds, 0);
    assert.equal(snapshot.dustDevils, 0);
    assert.equal(snapshot.mist, 0);
    storm.dispose();
  });

  it("removes itself from the scene and survives a late update", () => {
    const scene = new THREE.Scene();
    const vitality = new WorldVitality(sceneConfig, scene, flatGround, "low");
    assert.equal(scene.children.length, 1);
    vitality.dispose();
    assert.equal(scene.children.length, 0);
    assert.doesNotThrow(() => vitality.update(0.1, 1, input()));
  });

  it("owns no frame loop and no renderer", () => {
    const source = readFileSync(
      join(
        repoRoot,
        "client/src/visual-golden/components/seerah/world/WorldVitality.ts",
      ),
      "utf8",
    );
    assert.ok(!source.includes("requestAnimationFrame"), "the runtime ticks vitality, not a private loop");
    assert.ok(!source.includes("new THREE.WebGLRenderer"), "vitality must not own a renderer");
  });
});
