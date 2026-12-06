/**
 * Living environment — behavioral contracts for the world that moves.
 *
 * The living world must not be a stage with one frozen light: it has to
 * carry a clock, a wind field, weather events and ground detail that all
 * agree with each other. These tests exercise the real modules (no mocks of
 * the simulation itself) and assert the honest seams:
 *
 * - The authored sun becomes the opening-hour sun, then travels a real arc.
 * - The clock advances, wraps and can be frozen for reduced motion.
 * - Wind carries gusts and is shared with everything that moves.
 * - Weather events actually change the world's light and visibility.
 * - Ground detail is instanced, deterministic and released on dispose.
 */
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { WorldEnvironment } from "../client/src/visual-golden/components/seerah/world/WorldEnvironment";
import { createWorldDetails } from "../client/src/visual-golden/components/seerah/world/WorldDetails";
import { DEFAULT_WORLD_SCENE, WORLD_SCENES } from "../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";
import type { WorldRuntimeContext } from "../client/src/visual-golden/components/seerah/world/world-types";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path: string) => readFileSync(join(repoRoot, path), "utf8");

/** Build a minimal runtime context — the environment never touches a renderer. */
function makeContext(): WorldRuntimeContext {
  const scene = new THREE.Scene();
  return {
    renderer: { info: { render: { calls: 0, triangles: 0 } } },
    host: {} as unknown as HTMLDivElement,
    scene,
    camera: new THREE.PerspectiveCamera(),
    graphicsTier: "balanced",
    shadowsEnabled: false,
    signal: new AbortController().signal,
    invalidate: () => undefined,
    registerDisposable: () => () => undefined,
    playerState: {
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      yaw: 0,
      pitch: 0,
      onGround: true,
      sprinting: false,
      crouching: false,
    },
    deltaTime: 1 / 60,
    elapsedTime: 0,
  } as unknown as WorldRuntimeContext;
}

/** Minimal stand-ins for the atmosphere objects the environment modulates. */
function makeTargets(context: WorldRuntimeContext) {
  const scene = context.scene;
  const skyGeometry = new THREE.SphereGeometry(120, 12, 8);
  const colors = new Float32Array(skyGeometry.attributes.position.count * 3).fill(0.4);
  skyGeometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const skyDome = new THREE.Mesh(
    skyGeometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }),
  );
  scene.add(skyDome);
  scene.fog = new THREE.Fog(new THREE.Color(DEFAULT_WORLD_SCENE.fogColor), DEFAULT_WORLD_SCENE.fogNear, DEFAULT_WORLD_SCENE.fogFar);
  scene.background = new THREE.Color(DEFAULT_WORLD_SCENE.skyColor);

  const sun = new THREE.DirectionalLight(new THREE.Color(DEFAULT_WORLD_SCENE.sunColor), DEFAULT_WORLD_SCENE.sunIntensity);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.9);
  const bounce = new THREE.DirectionalLight(0xffffff, 0.5);
  const sunGlow = new THREE.Group();
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0.9 }));
  core.userData = { glowType: "sun-core" };
  sunGlow.add(core);
  scene.add(sun, hemi, bounce, sunGlow);

  return { scene, sun, hemi, bounce, skyDome, sunGlow };
}

describe("living environment (behavioral)", () => {
  let context: WorldRuntimeContext;
  let targets: ReturnType<typeof makeTargets>;

  beforeEach(() => {
    context = makeContext();
    targets = makeTargets(context);
  });

  it("carries a real civil day: sunrise, noon, sunset and a moonlit night", () => {
    const environment = new WorldEnvironment(context, DEFAULT_WORLD_SCENE, targets, {
      startHour: 16.4,
      cycleMinutes: 40,
      climate: "dusty",
    });
    environment.update(1 / 60, 0);
    const opening = environment.getSnapshot();
    assert.equal(opening.phase, "afternoon", "the opening hour reads as late afternoon");
    assert.ok(opening.sunElevationDeg > 0, "the light is above the horizon in the afternoon");

    // The authored sun is the peak of the day: at noon the elevation
    // reproduces the authored elevation.
    const authored = DEFAULT_WORLD_SCENE.sunPosition.clone().normalize();
    const authoredElevation = Math.asin(THREE.MathUtils.clamp(authored.y, -1, 1)) * (180 / Math.PI);
    const noon = new WorldEnvironment(context, DEFAULT_WORLD_SCENE, targets, {
      startHour: 12,
      cycleMinutes: 40,
      climate: "dusty",
    });
    noon.update(1 / 60, 0);
    assert.ok(
      Math.abs(noon.getSnapshot().sunElevationDeg - authoredElevation) < 1.5,
      `noon elevation ${noon.getSnapshot().sunElevationDeg.toFixed(2)} should match the authored ${authoredElevation.toFixed(2)}`,
    );
    assert.equal(noon.getSnapshot().phase, "noon");
    noon.dispose();

    // Two simulated hours later the sun has moved and the light changed.
    const before = targets.sun.position.clone();
    for (let i = 0; i < 60 * 180; i++) environment.update(1 / 60, i / 60);
    const later = environment.getSnapshot();
    assert.ok(Math.abs(later.hour - opening.hour) > 1.5, "the clock advances");
    assert.ok(targets.sun.position.distanceTo(before) > 1, "the sun actually moves");
    environment.dispose();
  });

  it("wraps the clock and can be frozen for reduced motion", () => {
    const environment = new WorldEnvironment(context, DEFAULT_WORLD_SCENE, targets, {
      startHour: 23.5,
      cycleMinutes: 1,
    });
    environment.update(1 / 60, 0);
    for (let i = 0; i < 60 * 90; i++) environment.update(1 / 60, i / 60);
    const wrapped = environment.getSnapshot();
    assert.ok(wrapped.hour >= 0 && wrapped.hour < 24, "the hour stays inside the day");
    assert.ok(wrapped.hour < 23.5, "the clock wrapped past midnight");

    environment.setReducedMotion(true);
    const frozen = environment.getSnapshot().hour;
    for (let i = 0; i < 600; i++) environment.update(1 / 60, i / 60);
    assert.equal(environment.getSnapshot().hour, frozen, "reduced motion freezes the clock");
    environment.dispose();
  });

  it("carries a wind field with gusts that everything can share", () => {
    const environment = new WorldEnvironment(context, DEFAULT_WORLD_SCENE, targets, { climate: "dusty" });
    const speeds: number[] = [];
    const gusts: number[] = [];
    for (let i = 0; i < 600; i++) {
      environment.update(1 / 60, i / 60);
      const snapshot = environment.getSnapshot();
      speeds.push(snapshot.windSpeed);
      gusts.push(snapshot.gust);
    }
    const min = Math.min(...speeds);
    const max = Math.max(...speeds);
    assert.ok(min > 0, "there is always some air moving");
    assert.ok(max - min > 0.5, `the wind gusts (spread ${(max - min).toFixed(2)} m/s)`);
    assert.ok(Math.max(...gusts) - Math.min(...gusts) > 0.2, "gust intensity varies");

    const wind = environment.getWind();
    assert.ok(Math.abs(wind.length() - environment.getSnapshot().windSpeed) < 0.01, "the shared vector matches the readout");
    assert.ok(environment.getWindStrength() > 0, "vegetation receives a usable strength");
    environment.dispose();
  });

  it("runs weather events that visibly change the world's light", () => {
    const clear = new WorldEnvironment(context, DEFAULT_WORLD_SCENE, targets, { weather: "clear" });
    clear.update(1 / 60, 0);
    const clearVisibility = clear.getSnapshot().visibility;
    const clearIntensity = targets.sun.intensity;
    clear.dispose();

    const storm = new WorldEnvironment(context, DEFAULT_WORLD_SCENE, targets, { weather: "sandstorm" });
    for (let i = 0; i < 30; i++) storm.update(1 / 60, i / 60);
    const stormSnapshot = storm.getSnapshot();
    assert.equal(stormSnapshot.weather, "sandstorm");
    assert.ok(stormSnapshot.visibility < clearVisibility, "the storm eats the visibility");
    assert.ok(targets.sun.intensity < clearIntensity, "the storm dims the sun");
    assert.ok(Number.isFinite(stormSnapshot.sandCurtainDistance), "the sand front is placed in the world");
    const frontBefore = stormSnapshot.sandCurtainDistance;
    for (let i = 0; i < 60; i++) storm.update(1 / 60, 1 + i / 60);
    assert.ok(
      storm.getSnapshot().sandCurtainDistance > frontBefore,
      "the sand front advances across the world",
    );
    assert.ok(storm.getWindStrength() > 0.5, "the storm drives the wind hard");
    storm.dispose();
  });

  it("keeps the night readable and brings the stars out", () => {
    const night = new WorldEnvironment(context, DEFAULT_WORLD_SCENE, targets, {
      startHour: 23.5,
      cycleMinutes: 600,
      climate: "clear",
    });
    for (let i = 0; i < 60; i++) night.update(1 / 60, i / 60);
    const snapshot = night.getSnapshot();
    assert.equal(snapshot.phase, "night");
    assert.ok(targets.sun.intensity > 0.05, "moonlight keeps the ground readable");
    assert.ok(targets.hemi.intensity > 0.3, "ambient fill never collapses to black");
    night.dispose();
  });

  it("scatters deterministic ground detail on the real terrain height", () => {
    const sampler = (x: number, z: number) => Math.sin(x * 0.1) * 0.5 + Math.cos(z * 0.1) * 0.25;
    const wind = new THREE.Vector3(1, 0, 0);
    const a = createWorldDetails({ config: DEFAULT_WORLD_SCENE, sampler, graphicsTier: "balanced", wind });
    const b = createWorldDetails({ config: DEFAULT_WORLD_SCENE, sampler, graphicsTier: "balanced", wind });
    assert.equal(a.count, b.count, "the scatter is deterministic");
    assert.ok(a.breakdown.pebbles > 100, "loose stones cover the ground");
    assert.ok(a.breakdown.tufts > 50, "dry grass is present");
    assert.ok(a.breakdown.shrubs > 20, "thorn scrub is present");
    assert.ok(a.group.children.length === 3, "three instanced draw calls");

    // Every instance rests on the sampled ground.
    const pebbles = a.group.children[0] as THREE.InstancedMesh;
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    for (let i = 0; i < 12; i++) {
      pebbles.getMatrixAt(i, matrix);
      position.setFromMatrixPosition(matrix);
      assert.ok(
        Math.abs(position.y - sampler(position.x, position.z)) < 0.2,
        "a pebble sits on the ground",
      );
    }

    // Reduced motion freezes the sway clock.
    a.setReducedMotion(true);
    a.update(1 / 60, 12, wind);
    const tuftMaterial = (a.group.children[1] as THREE.InstancedMesh).material as THREE.MeshStandardMaterial;
    const frozenTime = (tuftMaterial.userData.swayUniforms as { uTime: { value: number } }).uTime.value;
    a.update(1 / 60, 40, wind);
    assert.equal(
      (tuftMaterial.userData.swayUniforms as { uTime: { value: number } }).uTime.value,
      frozenTime,
      "reduced motion freezes the grass",
    );

    a.dispose();
    b.dispose();
  });
});

describe("living environment integration contracts", () => {
  const world = read("client/src/visual-golden/components/seerah/world/LivingSeerahWorld.tsx");
  const environment = read("client/src/visual-golden/components/seerah/world/WorldEnvironment.ts");
  const details = read("client/src/visual-golden/components/seerah/world/WorldDetails.ts");
  const hud = read("client/src/visual-golden/components/seerah/world/WorldHUD.tsx");
  const life = read("client/src/visual-golden/components/seerah/world/WorldLife.ts");

  it("wires the environment into the single runtime frame loop", () => {
    assert.match(world, /new WorldEnvironment\(/);
    assert.match(world, /createWorldDetails\(/);
    assert.match(world, /environment\.update\(delta, elapsed\)/);
    assert.match(world, /details\.update\(delta, elapsed, wind\)/);
    assert.match(world, /life\.setWind\(/);
    assert.match(world, /audio\.setWindIntensity\(/);
    assert.match(world, /environment\.setReducedMotion\(reduced\)/);
    assert.doesNotMatch(world, /new THREE\.WebGLRenderer/);
    assert.doesNotMatch(world, /requestAnimationFrame/);
  });

  it("never owns a competing renderer or scheduler", () => {
    for (const source of [environment, details]) {
      assert.doesNotMatch(source, /new THREE\.WebGLRenderer/);
      assert.doesNotMatch(source, /requestAnimationFrame/);
    }
  });

  it("shows the place's own pulse in the HUD", () => {
    assert.match(hud, /environment\?: WorldEnvironmentSnapshot \| null/);
    assert.match(hud, /data-visual="world-environment"/);
    assert.match(hud, /حسّ المكان/);
  });

  it("feeds the live wind into cloth, fronds and vegetation", () => {
    assert.match(life, /setWind\(/);
    assert.match(life, /waterSurface/);
  });

  it("authors an environment for every registered scene", () => {
    assert.equal(WORLD_SCENES.length, 11);
    for (const scene of WORLD_SCENES) {
      assert.ok(scene.environment, `${scene.id} needs an authored environment`);
      assert.ok(
        scene.environment!.startHour !== undefined && scene.environment!.startHour >= 0 && scene.environment!.startHour < 24,
        `${scene.id} needs a valid opening hour`,
      );
      assert.ok(scene.environment!.cycleMinutes && scene.environment!.cycleMinutes > 0, `${scene.id} needs a running clock`);
    }
  });
});
