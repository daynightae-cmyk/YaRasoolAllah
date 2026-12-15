import test from "node:test";
import assert from "node:assert/strict";
import { compareTourRuns, DEFAULT_COMPARE_OPTIONS } from "./seerah-universe-tour-compare.mjs";

const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);

function shot(file, bytes = 120000) {
  return { file, width: 1440, height: 900, bytes, sha256: HASH_A };
}

function baseRun() {
  return {
    schemaVersion: "1.0.0",
    kind: "seerah-universe-tour",
    environment: {
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      glMode: "swiftshader",
    },
    steps: [
      {
        id: "badr-entry",
        pathname: "/seerah/universe",
        universe: "1",
        scene: "badr-valley",
        screenshot: shot("00-badr-entry.png"),
        stable: {
          phase: "ready",
          sceneId: "badr-valley",
          loadCount: 1,
          readyCount: 1,
          unloadCount: 0,
          runtimeState: "running",
          ambientState: "ready",
          origin: { travelledMeters: 0, maxDistanceMeters: 0, thresholdMeters: 4096, rebases: 0 },
          disposals: [],
          geo: { lat: 23.78, lng: 38.79, precision: "anchor" },
        },
      },
      {
        id: "badr-teleport",
        pathname: "/seerah/universe",
        universe: "1",
        scene: "badr-valley",
        screenshot: shot("01-badr-teleport.png"),
        stable: {
          phase: "ready",
          sceneId: "badr-valley",
          loadCount: 1,
          readyCount: 1,
          unloadCount: 0,
          runtimeState: "running",
          ambientState: "ready",
          origin: { travelledMeters: 80.271, maxDistanceMeters: 80.271, thresholdMeters: 4096, rebases: 0 },
          disposals: [],
          geo: { lat: 23.77928, lng: 38.78901, precision: "anchor" },
        },
      },
      {
        id: "desert-camp",
        pathname: "/seerah/universe",
        universe: "1",
        scene: "desert-camp",
        screenshot: shot("02-desert-camp.png"),
        stable: {
          phase: "ready",
          sceneId: "desert-camp",
          loadCount: 2,
          readyCount: 2,
          unloadCount: 1,
          runtimeState: "running",
          ambientState: "ready",
          origin: { travelledMeters: 80.271, maxDistanceMeters: 80.271, thresholdMeters: 4096, rebases: 0 },
          disposals: [
            {
              sceneId: "badr-valley",
              trackedResources: 10,
              disposedResources: 10,
              residualGeometries: 0,
              residualTextures: 0,
              clean: true,
            },
          ],
          geo: { lat: null, lng: null, precision: null },
        },
      },
      {
        id: "uhud-mountain",
        pathname: "/seerah/universe",
        universe: "1",
        scene: "uhud-mountain",
        screenshot: shot("03-uhud-mountain.png"),
        stable: {
          phase: "ready",
          sceneId: "uhud-mountain",
          loadCount: 3,
          readyCount: 3,
          unloadCount: 2,
          runtimeState: "running",
          ambientState: "ready",
          origin: { travelledMeters: 80.271, maxDistanceMeters: 80.271, thresholdMeters: 4096, rebases: 0 },
          disposals: [
            {
              sceneId: "badr-valley",
              trackedResources: 10,
              disposedResources: 10,
              residualGeometries: 0,
              residualTextures: 0,
              clean: true,
            },
            {
              sceneId: "desert-camp",
              trackedResources: 8,
              disposedResources: 8,
              residualGeometries: 0,
              residualTextures: 0,
              clean: true,
            },
          ],
          geo: { lat: null, lng: null, precision: null },
        },
      },
    ],
    final: {
      phase: "disposed",
      loadCount: 3,
      unloadCount: 3,
      diagnosticsRemoved: true,
      screenshot: shot("04-after-exit.png"),
    },
    consoleErrors: [],
    failedRequests: [],
    screenshotErrors: [],
    durationMs: 1000,
  };
}

test("identical stable runs are reproducible", () => {
  const result = compareTourRuns(baseRun(), baseRun());
  assert.equal(result.ok, true, JSON.stringify(result.differences));
  assert.equal(result.compared.steps, 4);
  assert.equal(result.compared.screenshots, 5);
});

test("timings, timestamps and screenshot bytes/hashes are ignored", () => {
  const a = baseRun();
  const b = baseRun();
  b.durationMs = 999999;
  b.steps[0].capturedAt = "2030-01-01T00:00:00.000Z";
  for (const step of b.steps) {
    step.screenshot.sha256 = HASH_B;
    step.screenshot.bytes += 5000;
  }
  b.final.screenshot.sha256 = HASH_B;
  b.final.screenshot.bytes += 5000;
  const result = compareTourRuns(a, b);
  assert.equal(result.ok, true, JSON.stringify(result.differences));
});

test("a scene mismatch is a difference", () => {
  const b = baseRun();
  b.steps[2].scene = "uhud-mountain";
  const result = compareTourRuns(baseRun(), b);
  assert.equal(result.ok, false);
  assert.ok(result.differences.some((difference) => difference.path === "$.steps[2].scene"));
});

test("coordinates inside tolerance pass and outside tolerance fail", () => {
  const inside = baseRun();
  inside.steps[1].stable.geo.lat += DEFAULT_COMPARE_OPTIONS.coordinateTolerance / 2;
  assert.equal(compareTourRuns(baseRun(), inside).ok, true);

  const outside = baseRun();
  outside.steps[1].stable.geo.lat += 0.001;
  const result = compareTourRuns(baseRun(), outside);
  assert.equal(result.ok, false);
  assert.ok(result.differences.some((difference) => difference.path === "$.steps[1].stable.geo.lat"));
});

test("travelled distance inside tolerance passes and outside tolerance fails", () => {
  const inside = baseRun();
  inside.steps[1].stable.origin.travelledMeters += 0.5;
  assert.equal(compareTourRuns(baseRun(), inside).ok, true);

  const outside = baseRun();
  outside.steps[1].stable.origin.travelledMeters += 2;
  const result = compareTourRuns(baseRun(), outside);
  assert.equal(result.ok, false);
  assert.ok(result.differences.some((difference) => difference.path === "$.steps[1].stable.origin.travelledMeters"));
});

test("a disposal account mismatch is a difference", () => {
  const b = baseRun();
  b.steps[2].stable.disposals[0].disposedResources = 9;
  const result = compareTourRuns(baseRun(), b);
  assert.equal(result.ok, false);
  assert.ok(result.differences.some((difference) => difference.path.includes("disposals[0].disposedResources")));
});

test("a missing disposal report is a difference", () => {
  const b = baseRun();
  b.steps[3].stable.disposals.pop();
  const result = compareTourRuns(baseRun(), b);
  assert.equal(result.ok, false);
  assert.ok(result.differences.some((difference) => difference.code === "DISPOSAL_COUNT_MISMATCH"));
});

test("console errors and failed requests fail the comparison", () => {
  const withConsole = baseRun();
  withConsole.consoleErrors.push("Uncaught Error: boom");
  assert.ok(compareTourRuns(baseRun(), withConsole).differences.some((difference) => difference.code === "CONSOLE_ERRORS"));

  const withRequest = baseRun();
  withRequest.failedRequests.push("500 http://127.0.0.1:3200/api/health");
  assert.ok(compareTourRuns(baseRun(), withRequest).differences.some((difference) => difference.code === "FAILED_REQUESTS"));
});

test("a different screenshot set is a difference", () => {
  const b = baseRun();
  b.steps[0].screenshot.file = "00-renamed.png";
  const result = compareTourRuns(baseRun(), b);
  assert.equal(result.ok, false);
  assert.ok(result.differences.some((difference) => difference.code === "SCREENSHOT_SET_MISMATCH"));
});

test("an empty screenshot is not evidence", () => {
  const b = baseRun();
  b.steps[0].screenshot.bytes = 200;
  const result = compareTourRuns(baseRun(), b);
  assert.equal(result.ok, false);
  assert.ok(result.differences.some((difference) => difference.code === "SCREENSHOT_TOO_SMALL"));
});

test("a different final state is a difference", () => {
  const b = baseRun();
  b.final.phase = "ready";
  const result = compareTourRuns(baseRun(), b);
  assert.equal(result.ok, false);
  assert.ok(result.differences.some((difference) => difference.path === "$.final.phase"));
});

test("missing reports are rejected", () => {
  const result = compareTourRuns(null, baseRun());
  assert.equal(result.ok, false);
  assert.equal(result.differences[0].code, "MISSING_REPORT");
});
