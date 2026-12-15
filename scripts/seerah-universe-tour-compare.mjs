/**
 * seerah-universe-tour-compare.mjs — determinism comparison for P02a tours.
 *
 * Pure functions only (no browser, no filesystem), so the rule that decides
 * whether two tour runs are "reproducible" can be unit-tested without WebGL.
 *
 * Compared (stable): route/flag, scene sequence, World Core phase, disposal
 * account, published coordinates within tolerance, travelled distance within
 * tolerance, screenshot files and dimensions, runtime/ambient states, and the
 * absence of console/page errors or failed requests.
 *
 * Ignored (non-deterministic by nature): timestamps, durations, frame timings,
 * screenshot bytes and screenshot hashes.
 */

export const DEFAULT_COMPARE_OPTIONS = Object.freeze({
  coordinateTolerance: 0.00001, // degrees (~1.1 m at this latitude)
  travelledTolerance: 1.0, // metres
  minScreenshotBytes: 20000,
});

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

function push(differences, code, path, runA, runB, message) {
  differences.push({ code, path, runA, runB, message });
}

function compareValue(differences, path, a, b, message) {
  if (a !== b) push(differences, "VALUE_MISMATCH", path, a, b, message);
}

function compareNumber(differences, path, a, b, tolerance, message) {
  if (a === null && b === null) return;
  if (!isNumber(a) || !isNumber(b) || Math.abs(a - b) > tolerance) {
    push(differences, "NUMBER_OUT_OF_TOLERANCE", path, a, b, message);
  }
}

function compareDisposals(differences, path, a = [], b = []) {
  if (a.length !== b.length) {
    push(differences, "DISPOSAL_COUNT_MISMATCH", `${path}.disposals.length`, a.length, b.length, "Runs unloaded a different number of scenes.");
    return;
  }
  const keys = [
    "sceneId",
    "trackedResources",
    "disposedResources",
    "residualGeometries",
    "residualTextures",
    "clean",
  ];
  for (let index = 0; index < a.length; index += 1) {
    for (const key of keys) {
      compareValue(
        differences,
        `${path}.disposals[${index}].${key}`,
        a[index]?.[key] ?? null,
        b[index]?.[key] ?? null,
        `Disposal ${index} differs on ${key}.`,
      );
    }
  }
}

function compareGeo(differences, path, a = {}, b = {}, options) {
  compareNumber(differences, `${path}.geo.lat`, a.lat ?? null, b.lat ?? null, options.coordinateTolerance, "Published latitude drifted between runs.");
  compareNumber(differences, `${path}.geo.lng`, a.lng ?? null, b.lng ?? null, options.coordinateTolerance, "Published longitude drifted between runs.");
  compareValue(differences, `${path}.geo.precision`, a.precision ?? null, b.precision ?? null, "Coordinate precision label differs.");
}

function compareOrigin(differences, path, a, b, options) {
  if (!a && !b) return;
  if (!a || !b) {
    push(differences, "ORIGIN_PRESENCE_MISMATCH", `${path}.origin`, a, b, "One run published floating-origin telemetry and the other did not.");
    return;
  }
  compareNumber(differences, `${path}.origin.travelledMeters`, a.travelledMeters ?? null, b.travelledMeters ?? null, options.travelledTolerance, "Travelled distance drifted between runs.");
  compareNumber(differences, `${path}.origin.maxDistanceMeters`, a.maxDistanceMeters ?? null, b.maxDistanceMeters ?? null, options.travelledTolerance, "Max displacement drifted between runs.");
  compareValue(differences, `${path}.origin.thresholdMeters`, a.thresholdMeters ?? null, b.thresholdMeters ?? null, "Origin rebase threshold differs.");
  compareValue(differences, `${path}.origin.rebases`, a.rebases ?? null, b.rebases ?? null, "Origin rebase count differs.");
}

function compareScreenshots(differences, path, a = [], b = [], options) {
  const namesA = a.map((shot) => shot.file).sort();
  const namesB = b.map((shot) => shot.file).sort();
  if (namesA.join("|") !== namesB.join("|")) {
    push(differences, "SCREENSHOT_SET_MISMATCH", `${path}.screenshots`, namesA, namesB, "Runs produced different screenshot sets.");
    return;
  }
  for (const shot of a) {
    const other = b.find((candidate) => candidate.file === shot.file);
    compareValue(differences, `${path}.screenshot[${shot.file}].width`, shot.width ?? null, other?.width ?? null, `Screenshot ${shot.file} width differs.`);
    compareValue(differences, `${path}.screenshot[${shot.file}].height`, shot.height ?? null, other?.height ?? null, `Screenshot ${shot.file} height differs.`);
    if (!isNumber(shot.bytes) || shot.bytes < options.minScreenshotBytes) {
      push(differences, "SCREENSHOT_TOO_SMALL", `${path}.screenshot[${shot.file}].bytes.runA`, shot.bytes ?? null, other?.bytes ?? null, `Screenshot ${shot.file} is empty or too small to be evidence (run A).`);
    }
    if (!other || !isNumber(other.bytes) || other.bytes < options.minScreenshotBytes) {
      push(differences, "SCREENSHOT_TOO_SMALL", `${path}.screenshot[${shot.file}].bytes.runB`, shot.bytes ?? null, other?.bytes ?? null, `Screenshot ${shot.file} is empty or too small to be evidence (run B).`);
    }
    if (shot.error) push(differences, "SCREENSHOT_ERROR", `${path}.screenshot[${shot.file}].error.runA`, shot.error, other?.error ?? null, `Screenshot ${shot.file} failed in run A.`);
    if (other?.error) push(differences, "SCREENSHOT_ERROR", `${path}.screenshot[${shot.file}].error.runB`, shot.error ?? null, other.error, `Screenshot ${shot.file} failed in run B.`);
  }
}

function compareErrors(differences, label, run) {
  if ((run.consoleErrors ?? []).length > 0) {
    push(differences, "CONSOLE_ERRORS", `${label}.consoleErrors`, run.consoleErrors, [], "A tour run recorded console/page errors.");
  }
  if ((run.failedRequests ?? []).length > 0) {
    push(differences, "FAILED_REQUESTS", `${label}.failedRequests`, run.failedRequests, [], "A tour run recorded failed requests.");
  }
  if ((run.screenshotErrors ?? []).length > 0) {
    push(differences, "SCREENSHOT_ERRORS", `${label}.screenshotErrors`, run.screenshotErrors, [], "A tour run failed to capture a screenshot.");
  }
}

/**
 * @param {object} runA first tour report
 * @param {object} runB second tour report
 * @param {object} [options]
 * @returns {{ok: boolean, differences: Array<object>, compared: object}}
 */
export function compareTourRuns(runA, runB, options = {}) {
  const settings = { ...DEFAULT_COMPARE_OPTIONS, ...options };
  const differences = [];

  if (!runA || !runB) {
    return { ok: false, differences: [{ code: "MISSING_REPORT", path: "$", runA: Boolean(runA), runB: Boolean(runB), message: "Both tour reports are required." }], compared: settings };
  }

  compareValue(differences, "$.kind", runA.kind ?? null, runB.kind ?? null, "Tour report kind differs.");
  compareValue(differences, "$.schemaVersion", runA.schemaVersion ?? null, runB.schemaVersion ?? null, "Tour schema version differs.");
  compareErrors(differences, "runA", runA);
  compareErrors(differences, "runB", runB);

  compareValue(differences, "$.environment.viewport.width", runA.environment?.viewport?.width ?? null, runB.environment?.viewport?.width ?? null, "Viewport width differs.");
  compareValue(differences, "$.environment.viewport.height", runA.environment?.viewport?.height ?? null, runB.environment?.viewport?.height ?? null, "Viewport height differs.");
  compareValue(differences, "$.environment.deviceScaleFactor", runA.environment?.deviceScaleFactor ?? null, runB.environment?.deviceScaleFactor ?? null, "Device scale factor differs.");
  compareValue(differences, "$.environment.glMode", runA.environment?.glMode ?? null, runB.environment?.glMode ?? null, "GL mode differs.");

  const stepsA = runA.steps ?? [];
  const stepsB = runB.steps ?? [];
  if (stepsA.length !== stepsB.length) {
    push(differences, "STEP_COUNT_MISMATCH", "$.steps.length", stepsA.length, stepsB.length, "Runs captured a different number of tour steps.");
  }
  const length = Math.min(stepsA.length, stepsB.length);
  for (let index = 0; index < length; index += 1) {
    const a = stepsA[index];
    const b = stepsB[index];
    const path = `$.steps[${index}]`;
    compareValue(differences, `${path}.id`, a.id ?? null, b.id ?? null, "Step id/order differs.");
    compareValue(differences, `${path}.pathname`, a.pathname ?? null, b.pathname ?? null, "Route differs at the same tour step.");
    compareValue(differences, `${path}.universe`, a.universe ?? null, b.universe ?? null, "Universe flag differs at the same tour step.");
    compareValue(differences, `${path}.scene`, a.scene ?? null, b.scene ?? null, "Rendered scene differs at the same tour step.");
    compareValue(differences, `${path}.stable.phase`, a.stable?.phase ?? null, b.stable?.phase ?? null, "World Core phase differs.");
    compareValue(differences, `${path}.stable.sceneId`, a.stable?.sceneId ?? null, b.stable?.sceneId ?? null, "World Core scene id differs.");
    compareValue(differences, `${path}.stable.loadCount`, a.stable?.loadCount ?? null, b.stable?.loadCount ?? null, "Load count differs.");
    compareValue(differences, `${path}.stable.readyCount`, a.stable?.readyCount ?? null, b.stable?.readyCount ?? null, "Ready count differs.");
    compareValue(differences, `${path}.stable.unloadCount`, a.stable?.unloadCount ?? null, b.stable?.unloadCount ?? null, "Unload count differs.");
    compareValue(differences, `${path}.stable.runtimeState`, a.stable?.runtimeState ?? null, b.stable?.runtimeState ?? null, "Three runtime state differs.");
    compareValue(differences, `${path}.stable.ambientState`, a.stable?.ambientState ?? null, b.stable?.ambientState ?? null, "Ambient state differs.");
    compareOrigin(differences, `${path}.stable`, a.stable?.origin ?? null, b.stable?.origin ?? null, settings);
    compareDisposals(differences, `${path}.stable`, a.stable?.disposals ?? [], b.stable?.disposals ?? []);
    compareGeo(differences, `${path}.stable`, a.stable?.geo ?? {}, b.stable?.geo ?? {}, settings);
  }

  const finalA = runA.final ?? null;
  const finalB = runB.final ?? null;
  if (!finalA || !finalB) {
    push(differences, "FINAL_STATE_MISSING", "$.final", finalA, finalB, "A run did not record the post-exit final state.");
  } else {
    compareValue(differences, "$.final.phase", finalA.phase ?? null, finalB.phase ?? null, "Final World Core phase differs.");
    compareValue(differences, "$.final.loadCount", finalA.loadCount ?? null, finalB.loadCount ?? null, "Final load count differs.");
    compareValue(differences, "$.final.unloadCount", finalA.unloadCount ?? null, finalB.unloadCount ?? null, "Final unload count differs.");
    compareValue(differences, "$.final.diagnosticsRemoved", finalA.diagnosticsRemoved ?? null, finalB.diagnosticsRemoved ?? null, "Diagnostics removal differs.");
  }

  const shotsA = [...(stepsA.map((step) => step.screenshot).filter(Boolean)), ...(finalA?.screenshot ? [finalA.screenshot] : [])];
  const shotsB = [...(stepsB.map((step) => step.screenshot).filter(Boolean)), ...(finalB?.screenshot ? [finalB.screenshot] : [])];
  compareScreenshots(differences, "$.screenshots", shotsA, shotsB, settings);

  return {
    ok: differences.length === 0,
    differences,
    compared: {
      ...settings,
      steps: length,
      screenshots: shotsA.length,
    },
  };
}
