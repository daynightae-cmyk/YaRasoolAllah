/**
 * P05a crowd-benchmark execution engine (node side, Playwright).
 *
 * Drives the standalone benchmark page (`/crowd-bench.html`) for every
 * candidate × population × run, records the device profile, raw per-frame
 * samples and aggregates, and writes one raw run file per execution plus a
 * device-profile file. It performs no acceptance: it only records, and each run
 * is stamped with the candidate config hash, application SHA and harness
 * version so a report is reproducible from the raw files.
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3200 OUT_DIR=artifacts/crowd-bench/session-1 \
 *     APP_SHA=$(git rev-parse HEAD) npx tsx scripts/crowd-bench/run.ts
 *
 * Env:
 *   BASE_URL        server origin (default http://127.0.0.1:3200)
 *   OUT_DIR         output directory (default artifacts/crowd-bench/session)
 *   CANDIDATES      comma list (default: implemented candidates)
 *   RUNS            runs per candidate × population (default 5; min 5 for evidence)
 *   POPULATIONS     comma list override; default from the candidate ladder
 *   SEERAH_TOUR_GL  "swiftshader" | "hardware" (default swiftshader)
 *   APP_SHA         application git sha (required for evidence runs)
 *   RUN_KIND        "real-gpu" (default) | "software-diagnostic" | "functional-test"
 *   CHROME_PATH     optional Chrome/Chromium executable
 *   CAMPAIGN_ID     campaign id (default crowd-<timestamp>)
 */
import { chromium, type Browser } from "playwright";
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus, platform, release, totalmem } from "node:os";
import { join, resolve } from "node:path";
import { classifyRendererIdentity } from "../../shared/seerah/render-quality";
import { listCrowdCandidates } from "../../shared/seerah/crowd-candidates";
import type { BenchmarkRun, DeviceProfile, RawSample, RunKind, Workload } from "../../shared/seerah/crowd-evidence";
import { stats } from "./aggregate";
import { candidateConfigHash, HARNESS_VERSION } from "./hashing";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3200";
const OUT = resolve(process.env.OUT_DIR ?? "artifacts/crowd-bench/session");
const GL_MODE = process.env.SEERAH_TOUR_GL ?? "swiftshader";
const CHROME_PATH = process.env.CHROME_PATH || undefined;
const RUN_KIND = (process.env.RUN_KIND ?? "real-gpu") as RunKind;
const CAMPAIGN_ID = process.env.CAMPAIGN_ID ?? `crowd-${Date.now()}`;
const VIEWPORT = { width: 1280, height: 720 };

function gitSha(): string {
  if (process.env.APP_SHA) return process.env.APP_SHA;
  try {
    return execSync("git rev-parse HEAD", { encoding: "utf8" }).trim();
  } catch {
    return "0000000";
  }
}
const APP_SHA = gitSha();

const implemented = listCrowdCandidates().filter((candidate) => candidate.implementationStatus === "IMPLEMENTED");
const CANDIDATE_IDS = (process.env.CANDIDATES ?? implemented.map((candidate) => candidate.id).join(",")).split(",").map((s) => s.trim()).filter(Boolean);
const RUNS_PER_JOB = Math.max(1, Number(process.env.RUNS ?? 5));

interface PageInfo {
  userAgent: string;
  hardwareConcurrency: number | null;
  deviceMemory: number | null;
  drawingBuffer: { width: number; height: number };
  pixelRatio: number;
  shadowMapEnabled: boolean;
  gl: { vendor: string; renderer: string; version: string; shadingLanguageVersion: string; isWebgl2: boolean; maxTextureSize: number | null } | null;
  webgpuAvailable: boolean;
  diagnostics: Record<string, unknown>;
}

mkdirSync(OUT, { recursive: true });

const launchArgs = [
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows",
  "--hide-scrollbars",
];
if (process.env.CI) launchArgs.push("--no-sandbox", "--disable-dev-shm-usage");
if (GL_MODE === "swiftshader") launchArgs.push("--use-gl=swiftshader", "--enable-unsafe-swiftshader");

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "unknown";
}

const browser: Browser = await chromium.launch({ executablePath: CHROME_PATH, args: launchArgs });
const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, locale: "ar", timezoneId: "Asia/Riyadh", colorScheme: "dark" });
const page = await context.newPage();
const consoleErrors: string[] = [];
page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text().slice(0, 400)); });
page.on("pageerror", (error) => consoleErrors.push(`pageerror: ${String(error).slice(0, 400)}`));

const startedAt = new Date().toISOString();
let fatal: string | null = null;
let deviceProfile: DeviceProfile | null = null;

try {
  await page.goto(`${BASE}/crowd-bench.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => Boolean((window as unknown as Record<string, unknown>).__seerahCrowdBench), null, { timeout: 60000 });

  // One warm page load captures the device identity and compiles shaders. The
  // device info is read in the SAME evaluate as the first render because a
  // headless page that goes idle can have its WebGL context reclaimed; keeping
  // capture and render in one round-trip avoids that.
  const pageInfo = (await page.evaluate(
    async ({ candidateId, warmup, sample }) => {
      const api = (window as unknown as Record<string, unknown>).__seerahCrowdBench as {
        init: (o: unknown) => { ok: boolean; error?: string };
        warmup: (n: number) => Promise<unknown>;
        measure: (n: number) => Promise<{ info: PageInfo }>;
      };
      const init = api.init({ candidateId, population: 4, seed: 1, areaMeters: 24 });
      if (!init.ok) throw new Error(init.error ?? "warm init failed");
      await api.warmup(warmup);
      const result = await api.measure(sample);
      return result.info;
    },
    { candidateId: "T1", warmup: 10, sample: 1 },
  )) as PageInfo;

  const classification = classifyRendererIdentity({ rendererString: pageInfo.gl?.renderer ?? "", vendor: pageInfo.gl?.vendor ?? "" });
  const browserName = "Chromium";
  const deviceProfileId = slug(`${classification.software ? "soft" : "hw"}-${pageInfo.gl?.renderer ?? "unknown"}-${browserName}-${browser.version()}`);
  deviceProfile = {
    deviceProfileId,
    gpu: { vendor: pageInfo.gl?.vendor ?? "UNKNOWN", renderer: pageInfo.gl?.renderer ?? "UNKNOWN", vramBytes: null, driver: null },
    browser: { name: browserName, version: browser.version() },
    os: { platform: platform(), release: release() },
    cpu: { model: cpus()[0]?.model ?? "UNKNOWN", logicalCores: cpus().length },
    memoryBytes: totalmem(),
    display: { width: VIEWPORT.width, height: VIEWPORT.height, devicePixelRatio: 1 },
    webgl: { version: pageInfo.gl?.version ?? "UNKNOWN", isWebgl2: pageInfo.gl?.isWebgl2 ?? false, maxTextureSize: pageInfo.gl?.maxTextureSize ?? null },
    webgpu: { available: pageInfo.webgpuAvailable },
    buildId: null,
  };
  writeFileSync(join(OUT, "device-profile.json"), `${JSON.stringify(deviceProfile, null, 2)}\n`, "utf8");

  console.log(
    JSON.stringify(
      {
        phase: "device",
        deviceProfileId,
        software: classification.software,
        renderer: deviceProfile.gpu.renderer,
        reason: classification.reason,
      },
      null,
      2,
    ),
  );

  for (const candidateId of CANDIDATE_IDS) {
    const candidate = listCrowdCandidates().find((entry) => entry.id === candidateId);
    if (!candidate) {
      console.log(JSON.stringify({ phase: "skip", candidateId, reason: "unknown candidate" }, null, 2));
      continue;
    }
    if (candidate.implementationStatus !== "IMPLEMENTED") {
      console.log(JSON.stringify({ phase: "skip", candidateId, reason: "candidate is not implemented" }, null, 2));
      continue;
    }
    const configHash = candidateConfigHash(candidateId);
    const populations = (process.env.POPULATIONS ?? candidate.workload.populationLadder.join(",")).split(",").map((value) => Number(value.trim())).filter((value) => Number.isFinite(value) && value > 0);

    for (const population of populations) {
      const workloadId = `wl-${candidateId}-${population}`;
      const workload: Workload = {
        workloadId,
        candidateId: candidateId as Workload["candidateId"],
        configHash,
        population,
        clips: candidate.workload.clips,
        scene: candidate.workload.scene,
        sampling: { warmupFrames: candidate.reproducibility.warmupFrames, sampleFrames: candidate.reproducibility.sampleFrames },
      };
      for (let runNumber = 1; runNumber <= RUNS_PER_JOB; runNumber += 1) {
        const runId = `${candidateId}-${population}-${runNumber}`.replace(/[^A-Za-z0-9._:-]/g, "-");
        const runStartedAt = new Date().toISOString();
        let outcome: BenchmarkRun["outcome"] = "ok";
        let error: string | null = null;
        let samples: RawSample[] = [];
        let screenshot: BenchmarkRun["screenshot"] = null;
        const t0 = Date.now();
        try {
          const result = await page.evaluate(
            async ({ candidateId: id, population: pop, warmup, sample }) => {
              const api = (window as unknown as Record<string, unknown>).__seerahCrowdBench as {
                init: (o: unknown) => { ok: boolean; error?: string };
                warmup: (n: number) => Promise<unknown>;
                measure: (n: number) => Promise<{ samples: RawSample[] }>;
              };
              const init = api.init({ candidateId: id, population: pop, seed: 1234, areaMeters: 24 });
              if (!init.ok) return { error: init.error ?? "init failed", samples: [] };
              await api.warmup(warmup);
              const measured = await api.measure(sample);
              return { error: null, samples: measured.samples };
            },
            { candidateId, population, warmup: candidate.reproducibility.warmupFrames, sample: candidate.reproducibility.sampleFrames },
          );
          if (result.error) { outcome = "error"; error = result.error; }
          else samples = result.samples as RawSample[];

          const { data } = await context.newCDPSession(page).then((session) => session.send("Page.captureScreenshot", { format: "png" }));
          const buffer = Buffer.from(data, "base64");
          const file = `shot-${runId}.png`;
          writeFileSync(resolve(OUT, file), buffer);
          screenshot = { file, sha256: (await import("node:crypto")).createHash("sha256").update(buffer).digest("hex") };
        } catch (caught) {
          outcome = "error";
          error = (caught as Error).message;
        }

        const intervals = samples.map((sample) => sample.intervalMs).filter((value) => Number.isFinite(value));
        const heapValues = samples.map((sample) => sample.heapBytes).filter((value): value is number => typeof value === "number");
        const run: BenchmarkRun = {
          runId,
          campaignId: CAMPAIGN_ID,
          candidateId: candidateId as BenchmarkRun["candidateId"],
          configHash,
          deviceProfileId,
          workloadId,
          runNumber,
          kind: RUN_KIND,
          appSha: APP_SHA,
          harnessVersion: HARNESS_VERSION,
          startedAt: runStartedAt,
          finishedAt: new Date().toISOString(),
          durationMs: Date.now() - t0,
          outcome,
          error,
          aggregates: {
            frameIntervalMs: stats(intervals),
            fpsFromMedian: intervals.length ? Number((1000 / (stats(intervals).p50 ?? 0)).toFixed(2)) : null,
            drawCalls: stats(samples.map((sample) => sample.drawCalls).filter((value): value is number => typeof value === "number")),
            triangles: stats(samples.map((sample) => sample.triangles).filter((value): value is number => typeof value === "number")),
            jsHeapBytes: { start: heapValues[0] ?? null, end: heapValues[heapValues.length - 1] ?? null },
          },
          samples,
          screenshot,
        };
        writeFileSync(join(OUT, `run-${runId}.json`), `${JSON.stringify({ deviceProfile, workload, run }, null, 2)}\n`, "utf8");
        console.log(JSON.stringify({ phase: "run", runId, candidateId, population, runNumber, outcome, samples: samples.length, p95: run.aggregates.frameIntervalMs.p95 }, null, 2));
      }
    }
  }
} catch (caught) {
  fatal = (caught as Error).message;
} finally {
  await browser.close();
}

const manifest = {
  schemaVersion: "1.0.0",
  kind: "crowd-bench-raw-session",
  campaignId: CAMPAIGN_ID,
  appSha: APP_SHA,
  harnessVersion: HARNESS_VERSION,
  startedAt,
  finishedAt: new Date().toISOString(),
  glMode: GL_MODE,
  runKind: RUN_KIND,
  deviceProfileId: deviceProfile?.deviceProfileId ?? null,
  candidates: CANDIDATE_IDS,
  runsPerJob: RUNS_PER_JOB,
  consoleErrors,
  fatal,
};
writeFileSync(join(OUT, "session-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ phase: "session", ...manifest }, null, 2));
if (fatal) process.exitCode = 1;
