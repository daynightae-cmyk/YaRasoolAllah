import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  enuToThreePosition,
  haversineMeters,
  localEnuToWgs84,
  threePositionToEnu,
  threePositionToWgs84,
  wgs84ToLocalEnu,
  type Wgs84Point,
} from "../client/src/visual-golden/universe/geo";
import {
  SCENE_GEO_ANCHORS,
  getSceneGeoAnchor,
} from "../client/src/visual-golden/universe/scene-geo";
import {
  DEFAULT_ORIGIN_REBASE_THRESHOLD_M,
  FloatingOriginTracker,
} from "../client/src/visual-golden/universe/floating-origin";
import { WorldCore } from "../client/src/visual-golden/universe/world-core";
import { RenderBridge, type RendererLike, type SceneDisposalReport } from "../client/src/visual-golden/universe/render-bridge";
import { disposeSceneGraph } from "../client/src/visual-golden/universe/scene-disposal";
import {
  rewriteWorldNavigation,
  UNIVERSE_ROUTE,
  WORLD_ROUTE,
} from "../client/src/visual-golden/universe/navigation";

const MADINAH: Wgs84Point = { lat: 24.4672, lng: 39.6111 };
const MAKKAH: Wgs84Point = { lat: 21.4225, lng: 39.8262 };

function disposalReport(overrides: Partial<SceneDisposalReport> = {}): SceneDisposalReport {
  return {
    sceneId: "badr-valley",
    trackedResources: 10,
    disposedResources: 10,
    failedDisposals: 0,
    memoryAtStart: { geometries: 0, textures: 0, programs: 0 },
    memoryAtEnd: { geometries: 0, textures: 0, programs: 0 },
    residualGeometries: 0,
    residualTextures: 0,
    framesRendered: 120,
    peakDrawCalls: 80,
    peakTriangles: 90000,
    durationMs: 5000,
    clean: true,
    lastError: null,
    ...overrides,
  };
}

function fakeRenderer(): RendererLike & { info: { memory: { geometries: number; textures: number }; render: { calls: number; triangles: number }; programs: unknown[] } } {
  return {
    info: {
      memory: { geometries: 0, textures: 0 },
      render: { calls: 0, triangles: 0 },
      programs: [],
    },
  };
}

describe("P02 coordinates", () => {
  it("round-trips WGS84 through the local ENU frame at scene scale", () => {
    const points: Wgs84Point[] = [
      { lat: MADINAH.lat + 0.02, lng: MADINAH.lng - 0.02 },
      { lat: MADINAH.lat - 0.05, lng: MADINAH.lng + 0.05 },
      { lat: MADINAH.lat, lng: MADINAH.lng },
    ];
    for (const point of points) {
      const enu = wgs84ToLocalEnu(point, MADINAH);
      const roundTrip = localEnuToWgs84(enu, MADINAH);
      assert.ok(Math.abs(roundTrip.lat - point.lat) < 1e-9, `lat drift at ${point.lat}`);
      assert.ok(Math.abs(roundTrip.lng - point.lng) < 1e-9, `lng drift at ${point.lng}`);
    }
  });

  it("measures a known inter-city distance within the local model", () => {
    const straight = haversineMeters(MADINAH, MAKKAH);
    assert.ok(straight > 330_000 && straight < 350_000, `unexpected Madinah–Makkah distance: ${straight}`);

    const enu = wgs84ToLocalEnu(MAKKAH, MADINAH);
    const planar = Math.hypot(enu.east, enu.north);
    assert.ok(Math.abs(planar - straight) / straight < 0.01, "local tangent plane diverges from great-circle");
  });

  it("keeps the declared Three.js axis convention", () => {
    assert.deepEqual(threePositionToEnu(10, -20), { east: 10, north: 20 });
    assert.deepEqual(enuToThreePosition(10, 20), { x: 10, z: -20 });

    const geo = threePositionToWgs84({ x: 0, z: -1110 }, MADINAH);
    assert.ok(geo.lat > MADINAH.lat, "north (−z) must increase latitude");
    assert.ok(Math.abs(geo.lng - MADINAH.lng) < 1e-6, "due-north move must not drift longitude");
  });

  it("rejects non-finite and out-of-range points", () => {
    assert.throws(() => wgs84ToLocalEnu({ lat: Number.NaN, lng: 0 }, MADINAH));
    assert.throws(() => wgs84ToLocalEnu({ lat: 91, lng: 0 }, MADINAH));
    assert.throws(() => localEnuToWgs84({ east: Number.POSITIVE_INFINITY, north: 0, up: 0 }, MADINAH));
  });

  it("publishes anchors only for known scenes and never leaks prototype keys", () => {
    assert.ok(getSceneGeoAnchor("badr-valley"));
    assert.equal(getSceneGeoAnchor("desert-camp"), null);
    assert.equal(getSceneGeoAnchor("toString"), null);
    assert.ok(Object.keys(SCENE_GEO_ANCHORS).length >= 10);
  });
});

describe("P02 floating origin", () => {
  it("measures displacement without rebasing below the policy threshold", () => {
    const tracker = new FloatingOriginTracker("test", 100);
    const first = tracker.sample({ x: 30, z: 40 });
    assert.equal(first.distanceMeters, 50);
    assert.equal(first.rebase, false);
    assert.equal(tracker.snapshot().rebases, 0);
    assert.equal(tracker.snapshot().maxDistanceMeters, 50);
  });

  it("rebases exactly at the threshold and reports the measured distance", () => {
    const tracker = new FloatingOriginTracker("test", 100);
    tracker.sample({ x: 60, z: 0 });
    const across = tracker.sample({ x: 0, z: 100 });
    assert.equal(across.rebase, true);
    assert.deepEqual(across.shift, { x: 0, z: 100 });
    const snapshot = tracker.snapshot();
    assert.equal(snapshot.rebases, 1);
    assert.equal(snapshot.lastRebaseDistanceMeters, 100);
    assert.deepEqual(snapshot.origin, { x: 0, z: 100 });
    assert.equal(snapshot.maxDistanceMeters, 0, "distance resets around the new origin");

    const after = tracker.sample({ x: 0, z: 160 });
    assert.equal(after.rebase, false);
    assert.equal(after.distanceMeters, 60);
  });

  it("accumulates the real travelled path across samples", () => {
    const tracker = new FloatingOriginTracker("test", 10_000);
    tracker.sample({ x: 0, z: 0 });
    tracker.sample({ x: 3, z: 4 });
    tracker.sample({ x: 3, z: 14 });
    assert.equal(tracker.snapshot().travelledMeters, 15);
    assert.equal(tracker.snapshot().maxDistanceMeters, Math.hypot(3, 14));
  });

  it("refuses an invalid policy or sample", () => {
    assert.throws(() => new FloatingOriginTracker("test", 0));
    assert.throws(() => new FloatingOriginTracker("test", Number.NaN));
    const tracker = new FloatingOriginTracker("test");
    assert.throws(() => tracker.sample({ x: Number.NaN, z: 0 }));
  });

  it("uses the declared 4 km engine policy by default", () => {
    assert.equal(DEFAULT_ORIGIN_REBASE_THRESHOLD_M, 4096);
  });
});

describe("P02 world core", () => {
  it("runs load → ready → unload with a measured ready latency", () => {
    let clock = 1000;
    const core = new WorldCore({ now: () => clock });
    const token = core.sceneBuildStarted("badr-valley");
    assert.ok(token.length > 0);
    assert.equal(core.snapshot().phase, "loading");

    clock += 250;
    core.sceneReady(token);
    assert.equal(core.snapshot().phase, "ready");
    assert.equal(core.snapshot().readyLatencyMs, 250);

    clock += 5000;
    core.sceneUnloaded(token, disposalReport());
    const snapshot = core.snapshot();
    assert.equal(snapshot.phase, "unloaded");
    assert.equal(snapshot.unloadCount, 1);
    assert.equal(snapshot.lastReport?.clean, true);
  });

  it("ignores a stale build that finishes after the traveller moved on", () => {
    const core = new WorldCore({ now: () => 1 });
    const first = core.sceneBuildStarted("badr-valley");
    const second = core.sceneBuildStarted("uhud-mountain");
    assert.notEqual(first, second);

    core.sceneReady(first);
    assert.equal(core.snapshot().phase, "loading");
    assert.equal(core.snapshot().readyCount, 0);

    core.sceneUnloaded(first, disposalReport({ sceneId: "badr-valley" }));
    assert.equal(core.snapshot().phase, "loading");
    assert.equal(core.snapshot().disposals.length, 1, "late disposal evidence is retained");

    core.sceneReady(second);
    assert.equal(core.snapshot().phase, "ready");
    assert.equal(core.snapshot().sceneId, "uhud-mountain");
  });

  it("records a failure and allows a retry", () => {
    const core = new WorldCore({ now: () => 1 });
    const token = core.sceneBuildStarted("khandaq-trench");
    core.sceneBuildFailed(token, new Error("WebGL context lost"));
    assert.equal(core.snapshot().phase, "error");
    assert.equal(core.snapshot().lastError, "WebGL context lost");
    assert.equal(core.snapshot().errorCount, 1);

    const retry = core.sceneBuildStarted("khandaq-trench");
    core.sceneReady(retry);
    assert.equal(core.snapshot().phase, "ready");
    assert.equal(core.snapshot().loadCount, 2);
  });

  it("records origin samples and emits a rebase event only when one happens", () => {
    const core = new WorldCore({ now: () => 1 });
    const token = core.sceneBuildStarted("badr-valley");
    core.sceneReady(token);
    const events: string[] = [];
    core.subscribe((event) => events.push(event.type));

    const tracker = new FloatingOriginTracker("badr-valley", 100);
    core.originMeasured(token, tracker.sample({ x: 10, z: 0 }).snapshot);
    core.originMeasured(token, tracker.sample({ x: 20, z: 0 }).snapshot);
    core.originMeasured(token, tracker.sample({ x: 0, z: 100 }).snapshot);
    assert.deepEqual(events, ["origin-measured", "origin-rebased"]);
    assert.equal(core.snapshot().origin?.rebases, 1);
  });

  it("is terminal after dispose and isolates listener failures", () => {
    const core = new WorldCore({ now: () => 1 });
    const token = core.sceneBuildStarted("badr-valley");
    core.subscribe(() => { throw new Error("listener exploded"); });
    core.sceneReady(token);
    core.dispose();
    core.sceneReady(token);
    core.sceneBuildStarted("uhud-mountain");
    assert.equal(core.snapshot().phase, "disposed");
    assert.equal(core.snapshot().disposedAt, 1);
  });

  it("retains a bounded history that includes events before subscription", () => {
    const core = new WorldCore({ now: () => 1 });
    const token = core.sceneBuildStarted("badr-valley");
    core.subscribe(() => undefined);
    core.sceneReady(token);
    core.dispose();
    const types = core.events().map((event) => event.type);
    assert.deepEqual(types, ["load-started", "scene-ready", "disposed"]);
  });
});

describe("P02 render bridge", () => {
  it("counts registrations, disposals and renderer memory", () => {
    const renderer = fakeRenderer();
    const bridge = new RenderBridge({ renderer, sceneId: "badr-valley", now: () => 0 });
    const registrations: Array<() => void> = [];
    const register = (dispose: () => void) => {
      registrations.push(dispose);
      return () => undefined;
    };
    const tracked = bridge.wrapRegister(register);

    tracked(() => { renderer.info.memory.geometries -= 1; });
    tracked(() => { renderer.info.memory.textures -= 1; });
    renderer.info.memory.geometries = 1;
    renderer.info.memory.textures = 1;
    renderer.info.render.calls = 55;
    renderer.info.render.triangles = 1234;
    bridge.sampleFrame();

    for (const dispose of registrations.reverse()) dispose();
    const report = bridge.finalize();
    assert.equal(report.trackedResources, 2);
    assert.equal(report.disposedResources, 2);
    assert.equal(report.failedDisposals, 0);
    assert.equal(report.residualGeometries, 0);
    assert.equal(report.residualTextures, 0);
    assert.equal(report.clean, true);
    assert.equal(report.framesRendered, 1);
    assert.equal(report.peakDrawCalls, 55);
    assert.equal(report.peakTriangles, 1234);
  });

  it("reports failures and residuals instead of hiding them", () => {
    const renderer = fakeRenderer();
    const bridge = new RenderBridge({ renderer, sceneId: "badr-valley", now: () => 0 });
    const register = (dispose: () => void) => {
      dispose();
      return () => undefined;
    };
    const tracked = bridge.wrapRegister(register);
    tracked(() => { throw new Error("geometry already gone"); });
    renderer.info.memory.geometries = 1;

    const report = bridge.finalize();
    assert.equal(report.trackedResources, 1);
    assert.equal(report.disposedResources, 0);
    assert.equal(report.failedDisposals, 1);
    assert.equal(report.residualGeometries, 1);
    assert.equal(report.clean, false);
    assert.equal(report.lastError, "geometry already gone");
    assert.equal(bridge.finalize(), report, "finalize is idempotent");
  });
});

describe("P02 scene graph disposal", () => {
  it("releases geometries, material arrays and attached textures", () => {
    const root = new THREE.Scene();
    const texture = new THREE.Texture();
    const shared = new THREE.MeshBasicMaterial({ map: texture });
    const second = new THREE.MeshBasicMaterial();
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const mesh = new THREE.Mesh(geometry, [shared, second]);
    const pointsGeometry = new THREE.BufferGeometry();
    const points = new THREE.Points(pointsGeometry, new THREE.PointsMaterial());
    const group = new THREE.Group();
    group.add(mesh);
    root.add(group, points);

    let geometryDisposals = 0;
    let textureDisposals = 0;
    geometry.addEventListener("dispose", () => { geometryDisposals += 1; });
    pointsGeometry.addEventListener("dispose", () => { geometryDisposals += 1; });
    texture.addEventListener("dispose", () => { textureDisposals += 1; });

    const summary = disposeSceneGraph(root);
    assert.equal(geometryDisposals, 2);
    assert.equal(textureDisposals, 1);
    assert.equal(summary.objects, 4);
    assert.equal(summary.geometries, 2);
    assert.equal(summary.materials, 3);
    assert.equal(summary.textures, 1);
    assert.equal(root.children.length, 0);

    const again = disposeSceneGraph(root);
    assert.equal(again.geometries, 0);
    assert.equal(geometryDisposals, 2, "second pass must not double-dispose");
  });

  it("collects shader-uniform textures", () => {
    const root = new THREE.Scene();
    const texture = new THREE.Texture();
    const material = new THREE.ShaderMaterial({ uniforms: { map: { value: texture } } });
    root.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material));
    let disposed = false;
    texture.addEventListener("dispose", () => { disposed = true; });
    const summary = disposeSceneGraph(root);
    assert.equal(summary.textures, 1);
    assert.equal(disposed, true);
  });
});

describe("P02 navigation continuity", () => {
  const universe = { basePath: UNIVERSE_ROUTE, universeShell: true };

  it("keeps authored world travel inside the universe shell", () => {
    const rewritten = rewriteWorldNavigation("/seerah/world?scene=desert-camp&from=badr-valley", universe);
    const url = new URL(rewritten, "http://local.invalid");
    assert.equal(url.pathname, UNIVERSE_ROUTE);
    assert.equal(url.searchParams.get("scene"), "desert-camp");
    assert.equal(url.searchParams.get("from"), "badr-valley");
    assert.equal(url.searchParams.get("universe"), "1");
  });

  it("adds the flag when a universe URL is missing it and preserves hashes", () => {
    const rewritten = rewriteWorldNavigation("/seerah/universe?scene=uhud-mountain#record", universe);
    assert.equal(rewritten, "/seerah/universe?scene=uhud-mountain&universe=1#record");
  });

  it("honours an explicit opt-out and leaves governed content alone", () => {
    assert.equal(
      rewriteWorldNavigation("/seerah/world?scene=badr-valley&universe=0", universe),
      "/seerah/world?scene=badr-valley&universe=0",
    );
    assert.equal(rewriteWorldNavigation("/seerah?chapter=hijra-to-madinah", universe), "/seerah?chapter=hijra-to-madinah");
    assert.equal(rewriteWorldNavigation("https://example.org/x", universe), "https://example.org/x");
  });

  it("does not rewrite the legacy route when the shell is off", () => {
    assert.equal(
      rewriteWorldNavigation("/seerah/world?scene=badr-valley", { basePath: WORLD_ROUTE, universeShell: false }),
      "/seerah/world?scene=badr-valley",
    );
  });
});
