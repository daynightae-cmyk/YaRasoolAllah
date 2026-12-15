#!/usr/bin/env node
/**
 * verify-seerah-universe-tour.mjs — run the P02a tour twice and compare.
 *
 * Contract from the v0.2/v0.4 specs: "Tour runner produces JSON + screenshots
 * reproducibly on 2 runs." Each run is a fresh browser process and a fresh
 * output directory; the comparison only looks at stable fields, never at
 * timestamps, timings or screenshot byte hashes.
 *
 * Environment:
 *   BASE_URL    server origin (default http://127.0.0.1:3200)
 *   OUT_DIR     verification root (default artifacts/seerah-universe-tour)
 *   TOUR_RUNS   number of runs (default 2, minimum 2)
 *   SEERAH_TOUR_GL / CHROME_PATH / TOUR_SETTLE_MS are passed to each run.
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3200 OUT_DIR=artifacts/seerah-universe-tour \
 *     node scripts/verify-seerah-universe-tour.mjs
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { compareTourRuns } from "./seerah-universe-tour-compare.mjs";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT = resolve(process.env.OUT_DIR ?? "artifacts/seerah-universe-tour");
const RUNS = Math.max(2, Number(process.env.TOUR_RUNS ?? 2) || 2);
const SCRIPT = resolve("scripts/seerah-universe-tour.mjs");
const startedAt = new Date().toISOString();
const t0 = Date.now();

mkdirSync(OUT, { recursive: true });

const runs = [];
let failed = false;
for (let index = 1; index <= RUNS; index += 1) {
  const runId = `run-${index}`;
  const runDir = resolve(OUT, runId);
  mkdirSync(runDir, { recursive: true });
  console.log(`\n=== ${runId} ===`);
  const result = spawnSync(process.execPath, [SCRIPT], {
    stdio: "inherit",
    env: {
      ...process.env,
      BASE_URL: BASE,
      OUT_DIR: runDir,
      TOUR_RUN_ID: runId,
    },
  });
  const reportPath = resolve(runDir, "tour.json");
  const report = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, "utf8")) : null;
  runs.push({ runId, dir: runDir, exitCode: result.status, reportPath, report });
  if (result.status !== 0 || !report || report.passed !== true) failed = true;
}

const reports = runs.map((run) => (existsSync(run.reportPath) ? JSON.parse(readFileSync(run.reportPath, "utf8")) : null));
const comparisons = [];
for (let index = 1; index < reports.length; index += 1) {
  comparisons.push({
    pair: [`run-1`, `run-${index + 1}`],
    ...compareTourRuns(reports[0], reports[index]),
  });
}

const verification = {
  schemaVersion: "1.0.0",
  kind: "seerah-universe-tour-verification",
  base: BASE,
  outDir: OUT,
  startedAt,
  generatedAt: new Date().toISOString(),
  durationMs: Date.now() - t0,
  runs: runs.map((run, index) => ({
    runId: run.runId,
    dir: run.dir,
    exitCode: run.exitCode,
    reportPath: run.reportPath,
    passed: reports[index]?.passed ?? false,
    sceneSequence: reports[index]?.steps?.map((step) => step.scene) ?? null,
    consoleErrors: reports[index]?.consoleErrors?.length ?? null,
    failedRequests: reports[index]?.failedRequests?.length ?? null,
  })),
  comparisons,
  ok: !failed && comparisons.length > 0 && comparisons.every((comparison) => comparison.ok),
};
writeFileSync(resolve(OUT, "verification.json"), JSON.stringify(verification, null, 2));

console.log("\n=== REPRODUCIBILITY ===");
for (const comparison of comparisons) {
  console.log(
    `${comparison.ok ? "PASS" : "FAIL"}  ${comparison.pair.join(" vs ")}: ${comparison.differences.length} difference(s)`,
  );
  for (const difference of comparison.differences.slice(0, 10)) {
    console.log(`      ${difference.code} ${difference.path}: ${difference.message}`);
  }
}
console.log(`\nverification: ${resolve(OUT, "verification.json")}`);
console.log(`overall: ${verification.ok ? "PASS" : "FAIL"} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
if (!verification.ok) process.exitCode = 1;
