/**
 * P05a — crowd-animation benchmark harness + evidence schema tests.
 *
 * Covers: candidate identity, configuration immutability, the evidence schema
 * and statuses, run uniqueness, the five-run minimum, device isolation,
 * capacity-curve integrity, metric aggregation, raw-data preservation,
 * software-renderer rejection, SHA/config provenance, deterministic reporting,
 * CLI exit codes and hardware-runner compatibility.
 *
 * Synthetic fixtures are labelled `synthetic: true` and can never pass the
 * real-hardware acceptance gate.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  BENCHMARK_FIXTURE_LABEL,
  canonicalJson,
  candidateConfigDescriptor,
  getCrowdCandidate,
  listCrowdCandidates,
} from "../shared/seerah/crowd-candidates";
import {
  CROWD_EVIDENCE_SCHEMA_VERSION,
  validateCrowdCampaign,
  validateTechniqueDecision,
  type BenchmarkRun,
  type CrowdCampaign,
  type DeviceProfile,
  type RawSample,
  type TechniqueDecision,
  type Workload,
} from "../shared/seerah/crowd-evidence";
import { generateCrowdReport } from "../shared/seerah/crowd-report";
import { candidateConfigHash, HARNESS_VERSION, sha256Hex } from "./crowd-bench/hashing";
import { stats } from "./crowd-bench/aggregate";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const APP_SHA = "abcdef1234567890";
const CONFIG_HASH = candidateConfigHash("T1");

function hardwareDevice(id = "hw-test-gpu"): DeviceProfile {
  return {
    deviceProfileId: id,
    gpu: { vendor: "NVIDIA Corporation", renderer: "NVIDIA GeForce RTX 4070", vramBytes: null, driver: null },
    browser: { name: "Chromium", version: "120.0" },
    os: { platform: "win32", release: "10.0" },
    cpu: { model: "Test CPU", logicalCores: 8 },
    memoryBytes: 16000000000,
    display: { width: 1280, height: 720, devicePixelRatio: 1 },
    webgl: { version: "WebGL 2.0", isWebgl2: true, maxTextureSize: 16384 },
    webgpu: { available: false },
    buildId: null,
  };
}

function softwareDevice(id = "soft-swiftshader"): DeviceProfile {
  const device = hardwareDevice(id);
  return { ...device, gpu: { vendor: "Google Inc.", renderer: "ANGLE (Google, Vulkan, SwiftShader)", vramBytes: null, driver: null } };
}

function makeSamples(population: number, count = 20, interval = 16): RawSample[] {
  return Array.from({ length: count }, (_, index) => ({
    tMs: index * interval,
    intervalMs: interval + (index % 3),
    drawCalls: 40 + population,
    triangles: 1000 * population,
    geometries: 10,
    textures: 4,
    programs: 3,
    heapBytes: 1000000,
    population,
  }));
}

function makeRun(overrides: Partial<BenchmarkRun> & { runId: string; runNumber: number; population: number; deviceProfileId: string; workloadId: string; kind?: BenchmarkRun["kind"] }): { run: BenchmarkRun; workload: Workload } {
  const workloadId = overrides.workloadId;
  const workload: Workload = {
    workloadId,
    candidateId: "T1",
    configHash: CONFIG_HASH,
    population: overrides.population,
    clips: ["walk"],
    scene: "dense-crowd-mid",
    sampling: { warmupFrames: 30, sampleFrames: 120 },
  };
  const samples = overrides.samples ?? makeSamples(overrides.population);
  const run: BenchmarkRun = {
    runId: overrides.runId,
    campaignId: "campaign-synth",
    candidateId: overrides.candidateId ?? "T1",
    configHash: overrides.configHash ?? CONFIG_HASH,
    deviceProfileId: overrides.deviceProfileId,
    workloadId,
    runNumber: overrides.runNumber,
    kind: overrides.kind ?? "real-gpu",
    appSha: overrides.appSha ?? APP_SHA,
    harnessVersion: HARNESS_VERSION,
    startedAt: "2026-12-15T10:00:00.000Z",
    finishedAt: "2026-12-15T10:00:05.000Z",
    durationMs: 5000,
    outcome: overrides.outcome ?? "ok",
    error: overrides.error ?? null,
    aggregates: {
      frameIntervalMs: stats(samples.map((sample) => sample.intervalMs)),
      fpsFromMedian: 60,
      drawCalls: stats(samples.map((sample) => sample.drawCalls).filter((value): value is number => value !== null)),
      triangles: stats(samples.map((sample) => sample.triangles).filter((value): value is number => value !== null)),
      jsHeapBytes: { start: 1000000, end: 1100000 },
    },
    samples,
    screenshot: null,
  };
  return { run, workload };
}

function makeCampaign(runs: Array<{ run: BenchmarkRun; workload: Workload }>, devices: DeviceProfile[], overrides: Partial<CrowdCampaign> = {}): CrowdCampaign {
  const workloads = new Map(runs.map((entry) => [entry.workload.workloadId, entry.workload]));
  const candidates = new Map(runs.map((entry) => [entry.run.candidateId, candidateConfigHash(entry.run.candidateId)]));
  return {
    schemaVersion: CROWD_EVIDENCE_SCHEMA_VERSION,
    kind: "crowd-animation-benchmark-campaign",
    campaignId: "campaign-synth",
    createdAt: "2026-12-15T10:00:00.000Z",
    harnessVersion: HARNESS_VERSION,
    appSha: APP_SHA,
    gitRef: null,
    fixtures: [BENCHMARK_FIXTURE_LABEL],
    candidates: [...candidates.entries()].map(([candidateId, configHash]) => ({ candidateId: candidateId as BenchmarkRun["candidateId"], configHash, implementationStatus: "IMPLEMENTED" as const })),
    deviceProfiles: devices,
    workloads: [...workloads.values()],
    runs: runs.map((entry) => entry.run),
    capacityCurves: [],
    notes: null,
    ...overrides,
  } as CrowdCampaign;
}

function fiveRuns(device: DeviceProfile, population = 32, kind: BenchmarkRun["kind"] = "real-gpu") {
  const workloadId = `wl-T1-${population}`;
  return Array.from({ length: 5 }, (_, index) =>
    makeRun({ runId: `T1-${population}-${index + 1}`, runNumber: index + 1, population, deviceProfileId: device.deviceProfileId, workloadId, kind }),
  );
}

describe("P05a candidate registry", () => {
  it("registers the five specification candidates with stable identities", () => {
    const candidates = listCrowdCandidates();
    assert.deepEqual(candidates.map((candidate) => candidate.id), ["T1", "T2", "T3", "T4", "T5"]);
    assert.equal(new Set(candidates.map((candidate) => candidate.technique)).size, 5);
    for (const candidate of candidates) {
      assert.equal(candidate.fixture, BENCHMARK_FIXTURE_LABEL);
      assert.ok(candidate.reproducibility.minRuns >= 5);
      assert.ok(candidate.limitations.length > 0);
    }
    assert.equal(getCrowdCandidate("T1")?.implementationStatus, "IMPLEMENTED");
    assert.equal(getCrowdCandidate("T4")?.requires.webgpu, true);
    assert.equal(getCrowdCandidate("nope"), null);
  });

  it("keeps configuration hashes deterministic and immutability-checkable", () => {
    assert.equal(candidateConfigHash("T1"), CONFIG_HASH);
    assert.equal(canonicalJson({ b: 1, a: [{ y: 2, x: 1 }] }), '{"a":[{"x":1,"y":2}],"b":1}');
    const descriptor = candidateConfigDescriptor(getCrowdCandidate("T1")!);
    const mutated = canonicalJson({ ...descriptor, configVersion: "2.0.0" });
    assert.notEqual(sha256Hex(mutated), CONFIG_HASH);
  });

  it("never lets a scene package reference the benchmark fixture", () => {
    const scenesRoot = join(repoRoot, "scene-packages");
    const offenders: string[] = [];
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (readFileSync(path, "utf8").includes(BENCHMARK_FIXTURE_LABEL)) offenders.push(path);
      }
    };
    walk(scenesRoot);
    assert.deepEqual(offenders, []);
  });
});

describe("P05a metric aggregation", () => {
  it("computes deterministic percentiles", () => {
    const result = stats([10, 20, 30, 40, 50]);
    assert.equal(result.count, 5);
    assert.equal(result.p50, 30);
    assert.equal(result.p95, 50);
    assert.equal(result.min, 10);
    assert.equal(result.max, 50);
    assert.deepEqual(stats([]), { count: 0, min: null, p50: null, p95: null, p99: null, max: null, mean: null });
  });
});

describe("P05a evidence validation", () => {
  it("accepts a complete, traceable, real-GPU campaign", () => {
    const device = hardwareDevice();
    const result = validateCrowdCampaign(makeCampaign(fiveRuns(device), [device]));
    assert.equal(result.status, "VALID_EVIDENCE", JSON.stringify(result.findings));
    assert.equal(result.summary.realGpuRunCount, 5);
    assert.equal(result.summary.runCoverage[0].count, 5);
  });

  it("never lets a synthetic fixture reach VALID_EVIDENCE", () => {
    const device = hardwareDevice();
    const campaign = makeCampaign(fiveRuns(device), [device], { synthetic: true });
    const result = validateCrowdCampaign(campaign);
    assert.equal(result.status, "INCOMPLETE_EVIDENCE");
    assert.ok(result.findings.some((finding) => finding.code === "SYNTHETIC_FIXTURE"));
  });

  it("blocks hardware when every run is software-rendered", () => {
    const device = softwareDevice();
    const result = validateCrowdCampaign(makeCampaign(fiveRuns(device, 32, "software-diagnostic"), [device]));
    assert.equal(result.status, "BLOCKED_HARDWARE");
    assert.ok(result.findings.some((finding) => finding.code === "NO_REAL_GPU_EVIDENCE"));
  });

  it("rejects a run that claims real-gpu on a software renderer", () => {
    const device = softwareDevice();
    const runs = Array.from({ length: 5 }, (_, index) => makeRun({ runId: `T1-32-${index + 1}`, runNumber: index + 1, population: 32, deviceProfileId: device.deviceProfileId, workloadId: "wl-T1-32", kind: "real-gpu" }));
    const result = validateCrowdCampaign(makeCampaign(runs, [device]));
    assert.equal(result.status, "INVALID_EVIDENCE");
    assert.ok(result.findings.some((finding) => finding.code === "REAL_GPU_FLAG_ON_SOFTWARE"));
  });

  it("rejects duplicate run ids and duplicate run numbers", () => {
    const device = hardwareDevice();
    const runs = fiveRuns(device);
    runs[1].run.runId = runs[0].run.runId;
    runs[2].run.runNumber = 1;
    const result = validateCrowdCampaign(makeCampaign(runs, [device]));
    assert.equal(result.status, "INVALID_EVIDENCE");
    assert.ok(result.findings.some((finding) => finding.code === "DUPLICATE_RUN_ID"));
    assert.ok(result.findings.some((finding) => finding.code === "DUPLICATE_RUN_NUMBER"));
  });

  it("rejects an app SHA mismatch and a configuration-hash mismatch", () => {
    const device = hardwareDevice();
    const campaign = makeCampaign(fiveRuns(device), [device]);
    assert.equal(validateCrowdCampaign(campaign, { expectedAppSha: "deadbeef" }).status, "INVALID_EVIDENCE");

    const badConfig = makeCampaign(fiveRuns(device), [device]);
    badConfig.runs[0].configHash = "0".repeat(64);
    const configResult = validateCrowdCampaign(badConfig);
    assert.equal(configResult.status, "INVALID_EVIDENCE");
    assert.ok(configResult.findings.some((finding) => finding.code === "CONFIG_HASH_MISMATCH"));
  });

  it("marks fewer than five runs as INCOMPLETE", () => {
    const device = hardwareDevice();
    const result = validateCrowdCampaign(makeCampaign(fiveRuns(device).slice(0, 3), [device]));
    assert.equal(result.status, "INCOMPLETE_EVIDENCE");
    assert.ok(result.findings.some((finding) => finding.code === "MISSING_REQUIRED_RUNS"));
  });

  it("rejects an ok run with no raw samples", () => {
    const device = hardwareDevice();
    const runs = fiveRuns(device);
    runs[0].run.samples = [];
    const result = validateCrowdCampaign(makeCampaign(runs, [device]));
    assert.equal(result.status, "INVALID_EVIDENCE");
    assert.ok(result.findings.some((finding) => finding.code === "INCOMPLETE_RAW_MEASUREMENTS"));
  });

  it("rejects an inconsistent device profile", () => {
    const device = hardwareDevice();
    const evil = { ...device, gpu: { ...device.gpu, renderer: "SOME OTHER GPU" } };
    const result = validateCrowdCampaign(makeCampaign(fiveRuns(device), [device, evil]));
    assert.equal(result.status, "INVALID_EVIDENCE");
    assert.ok(result.findings.some((finding) => finding.code === "INCONSISTENT_DEVICE_PROFILE"));
  });

  it("rejects a capacity curve whose populations are not increasing", () => {
    const device = hardwareDevice();
    const campaign = makeCampaign(fiveRuns(device), [device]);
    campaign.capacityCurves = [
      { curveId: "c1", deviceProfileId: device.deviceProfileId, candidateId: "T1", metric: "frame.p95.ms", points: [
        { population: 32, p50: 16, p95: 20, p99: 24, runCount: 5 },
        { population: 16, p50: 12, p95: 15, p99: 18, runCount: 5 },
      ] },
    ];
    const result = validateCrowdCampaign(campaign);
    assert.equal(result.status, "INVALID_EVIDENCE");
    assert.ok(result.findings.some((finding) => finding.code === "INVALID_CAPACITY_CURVE"));
  });

  it("keeps per-device coverage separate (device isolation)", () => {
    const hw = hardwareDevice("hw-A");
    const sw = softwareDevice("soft-B");
    const runs = [...fiveRuns(hw, 32), ...fiveRuns(sw, 32).map((entry, index) => ({ ...entry, run: { ...entry.run, deviceProfileId: sw.deviceProfileId, runId: `S1-32-${index + 1}` } }))];
    const result = validateCrowdCampaign(makeCampaign(runs, [hw, sw]));
    const deviceIds = new Set(result.summary.runCoverage.map((entry) => entry.deviceProfileId));
    assert.deepEqual([...deviceIds].sort(), ["hw-A", "soft-B"]);
    assert.equal(result.summary.runCoverage.find((entry) => entry.deviceProfileId === "hw-A")?.realGpu, true);
    assert.equal(result.summary.runCoverage.find((entry) => entry.deviceProfileId === "soft-B")?.realGpu, false);
  });
});

describe("P05a technique decision", () => {
  it("stays OPEN by default and requires evidence to be DECIDED", () => {
    assert.equal(validateTechniqueDecision(null).status, "OPEN");
    const openRecord: TechniqueDecision = {
      decisionId: "ADR-P05a-001",
      status: "OPEN",
      decidedAt: null,
      appSha: null,
      perTier: [],
      evidenceCampaignIds: [],
      rejectedAlternatives: [],
      fallbackLadder: ["T4", "T3", "T2"],
      verifiedHardware: [],
      reOpenTriggers: ["engine upgrade"],
      assetExportRequirements: [],
    };
    assert.equal(validateTechniqueDecision(openRecord).status, "OPEN");

    const unsupported = { ...openRecord, status: "DECIDED" as const, decidedAt: "2026-12-15T10:00:00.000Z" };
    assert.equal(validateTechniqueDecision(unsupported).status, "INVALID");

    const complete: TechniqueDecision = {
      ...openRecord,
      status: "DECIDED",
      decidedAt: "2026-12-15T10:00:00.000Z",
      appSha: APP_SHA,
      perTier: [{ tier: "R0", candidateId: "T1", configHash: CONFIG_HASH }],
      evidenceCampaignIds: ["campaign-synth"],
      verifiedHardware: ["NVIDIA GeForce RTX 4070 / Chromium 120"],
    };
    assert.equal(validateTechniqueDecision(complete).status, "VALID");
  });
});

describe("P05a report generation", () => {
  it("is deterministic and never accepts without evidence + decision", () => {
    const device = hardwareDevice();
    const campaign = makeCampaign(fiveRuns(device), [device]);
    const first = generateCrowdReport({ campaign });
    const second = generateCrowdReport({ campaign });
    assert.equal(first.markdown, second.markdown);
    assert.equal(first.summary.acceptance, "NOT_ACCEPTED");
    assert.equal(first.summary.decisionStatus, "OPEN");
  });

  it("surfaces failed and software runs instead of hiding them", () => {
    const device = hardwareDevice();
    const runs = fiveRuns(device);
    runs[0].run.outcome = "error";
    runs[0].run.error = "context lost";
    const report = generateCrowdReport({ campaign: makeCampaign(runs, [device]) });
    assert.match(report.markdown, /context lost/);
    assert.equal(report.summary.runTotals.failed, 1);
  });
});

describe("P05a CLI", () => {
  const run = (args: string[]): { status: number; stdout: string } => {
    const command = `npx tsx "${join(repoRoot, "scripts/crowd-bench/cli.ts")}" ${args.join(" ")}`;
    try {
      const stdout = execSync(command, { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      return { status: 0, stdout };
    } catch (error) {
      const execError = error as { status?: number; stdout?: string };
      return { status: execError.status ?? 1, stdout: execError.stdout ?? "" };
    }
  };

  it("lists candidates and validates the registry", () => {
    const candidates = run(["candidates"]);
    assert.equal(candidates.status, 0);
    assert.match(candidates.stdout, /"id": "T1"/);
    const config = run(["validate-config"]);
    assert.equal(config.status, 0);
    assert.match(config.stdout, /"status": "PASS"/);
  });

  it("exits non-zero on an unknown command", () => {
    assert.equal(run(["nonsense"]).status, 2);
  });
});
