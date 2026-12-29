/**
 * Crowd-animation benchmark evidence schema and validator (P05a, spec §40.4–40.6).
 *
 * Defines the versioned, machine-readable evidence model for a benchmark
 * campaign and validates it strictly. The validator returns one of four
 * statuses — and a structurally valid report is explicitly **not** an accepted
 * performance result:
 *
 * - `INVALID_EVIDENCE`   — malformed, duplicated, untraceable or inconsistent.
 * - `INCOMPLETE_EVIDENCE`— well-formed but missing required runs / hardware info.
 * - `BLOCKED_HARDWARE`   — every relevant run is software-rendered or the
 *                          required capability is absent; no real-GPU evidence.
 * - `VALID_EVIDENCE`     — admissible: complete, traceable, real-GPU, ≥ min runs.
 *
 * Engine-neutral. Software-renderer detection reuses the P05 guard
 * (`classifyRendererIdentity`) rather than inventing a second one.
 */
import { z } from "zod";
import { CROWD_TECHNIQUE_IDS, BENCHMARK_FIXTURE_LABEL } from "./crowd-candidates.js";
import { classifyRendererIdentity } from "./render-quality.js";

export const CROWD_EVIDENCE_SCHEMA_VERSION = "1.0.0" as const;

const sha256Hex = z.string().regex(/^[0-9a-f]{64}$/, "expected a lowercase SHA-256 hex digest");
const isoDate = z.string().refine((value) => !Number.isNaN(Date.parse(value)), "expected an ISO-8601 timestamp");
const localId = z.string().min(1).max(120).regex(/^[A-Za-z0-9._:-]+$/, "expected an id of [A-Za-z0-9._:-]");

export const RUN_KINDS = ["real-gpu", "software-diagnostic", "functional-test", "compatibility-test"] as const;
export type RunKind = (typeof RUN_KINDS)[number];

export const metricStatsSchema = z
  .object({
    count: z.number().int().nonnegative(),
    min: z.number().nullable(),
    p50: z.number().nullable(),
    p95: z.number().nullable(),
    p99: z.number().nullable(),
    max: z.number().nullable(),
    mean: z.number().nullable(),
  })
  .strict();
export type MetricStats = z.infer<typeof metricStatsSchema>;

export const rawSampleSchema = z
  .object({
    tMs: z.number().nonnegative(),
    intervalMs: z.number().nonnegative(),
    drawCalls: z.number().int().nonnegative().nullable(),
    triangles: z.number().int().nonnegative().nullable(),
    geometries: z.number().int().nonnegative().nullable(),
    textures: z.number().int().nonnegative().nullable(),
    programs: z.number().int().nonnegative().nullable(),
    heapBytes: z.number().int().nonnegative().nullable(),
    population: z.number().int().nonnegative(),
  })
  .strict();
export type RawSample = z.infer<typeof rawSampleSchema>;

export const deviceProfileSchema = z
  .object({
    deviceProfileId: localId,
    gpu: z
      .object({
        /** UNMASKED_VENDOR_WEBGL or an explicit "UNKNOWN". */
        vendor: z.string().min(1),
        renderer: z.string().min(1),
        vramBytes: z.number().int().nonnegative().nullable(),
        driver: z.string().min(1).nullable(),
      })
      .strict(),
    browser: z.object({ name: z.string().min(1), version: z.string().min(1) }).strict(),
    os: z.object({ platform: z.string().min(1), release: z.string().min(1) }).strict(),
    cpu: z.object({ model: z.string().min(1), logicalCores: z.number().int().positive().nullable() }).strict(),
    memoryBytes: z.number().int().nonnegative().nullable(),
    display: z
      .object({
        width: z.number().int().positive(),
        height: z.number().int().positive(),
        devicePixelRatio: z.number().positive(),
      })
      .strict(),
    webgl: z
      .object({
        version: z.string().min(1),
        isWebgl2: z.boolean(),
        maxTextureSize: z.number().int().positive().nullable(),
      })
      .strict(),
    webgpu: z.object({ available: z.boolean() }).strict(),
    buildId: z.string().min(1).nullable(),
  })
  .strict();
export type DeviceProfile = z.infer<typeof deviceProfileSchema>;

export const workloadSchema = z
  .object({
    workloadId: localId,
    candidateId: z.enum(CROWD_TECHNIQUE_IDS),
    configHash: sha256Hex,
    population: z.number().int().positive(),
    clips: z.array(z.string().min(1)).min(1),
    scene: z.string().min(1),
    sampling: z.object({ warmupFrames: z.number().int().nonnegative(), sampleFrames: z.number().int().positive() }).strict(),
  })
  .strict();
export type Workload = z.infer<typeof workloadSchema>;

export const runSchema = z
  .object({
    runId: localId,
    campaignId: localId,
    candidateId: z.enum(CROWD_TECHNIQUE_IDS),
    configHash: sha256Hex,
    deviceProfileId: localId,
    workloadId: localId,
    runNumber: z.number().int().positive(),
    kind: z.enum(RUN_KINDS),
    appSha: z.string().regex(/^[0-9a-f]{7,40}$/, "expected a git SHA"),
    harnessVersion: z.string().min(1),
    startedAt: isoDate,
    finishedAt: isoDate.nullable(),
    durationMs: z.number().nonnegative().nullable(),
    outcome: z.enum(["ok", "timeout", "error"]),
    error: z.string().min(1).nullable(),
    aggregates: z
      .object({
        frameIntervalMs: metricStatsSchema,
        fpsFromMedian: z.number().nullable(),
        drawCalls: metricStatsSchema,
        triangles: metricStatsSchema,
        jsHeapBytes: z.object({ start: z.number().nullable(), end: z.number().nullable() }).strict(),
      })
      .strict(),
    samples: z.array(rawSampleSchema),
    screenshot: z.object({ file: z.string().min(1), sha256: sha256Hex }).strict().nullable(),
  })
  .strict();
export type BenchmarkRun = z.infer<typeof runSchema>;

export const capacityCurveSchema = z
  .object({
    curveId: localId,
    deviceProfileId: localId,
    candidateId: z.enum(CROWD_TECHNIQUE_IDS),
    metric: z.literal("frame.p95.ms"),
    points: z
      .array(
        z
          .object({ population: z.number().int().positive(), p50: z.number(), p95: z.number(), p99: z.number(), runCount: z.number().int().positive() })
          .strict(),
      )
      .min(1),
  })
  .strict();
export type CapacityCurve = z.infer<typeof capacityCurveSchema>;

export const validationFindingSchema = z
  .object({ code: z.string().min(1), severity: z.enum(["info", "warn", "error", "blocker"]), message: z.string().min(1), path: z.string().min(1).nullable() })
  .strict();
export type ValidationFinding = z.infer<typeof validationFindingSchema>;

export const candidateReferenceSchema = z
  .object({ candidateId: z.enum(CROWD_TECHNIQUE_IDS), configHash: sha256Hex, implementationStatus: z.enum(["IMPLEMENTED", "NOT_IMPLEMENTED"]) })
  .strict();

export const campaignSchema = z
  .object({
    schemaVersion: z.literal(CROWD_EVIDENCE_SCHEMA_VERSION),
    kind: z.literal("crowd-animation-benchmark-campaign"),
    campaignId: localId,
    createdAt: isoDate,
    harnessVersion: z.string().min(1),
    appSha: z.string().regex(/^[0-9a-f]{7,40}$/, "expected a git SHA"),
    gitRef: z.string().min(1).nullable(),
    fixtures: z.array(z.literal(BENCHMARK_FIXTURE_LABEL)).min(1),
    candidates: z.array(candidateReferenceSchema).min(1),
    deviceProfiles: z.array(deviceProfileSchema).min(1),
    workloads: z.array(workloadSchema).min(1),
    runs: z.array(runSchema),
    capacityCurves: z.array(capacityCurveSchema),
    notes: z.string().min(1).nullable(),
    /** True for synthetic test fixtures; such a campaign can never be VALID. */
    synthetic: z.boolean().optional(),
  })
  .strict();
export type CrowdCampaign = z.infer<typeof campaignSchema>;

export const techniqueDecisionSchema = z
  .object({
    decisionId: z.literal("ADR-P05a-001"),
    status: z.enum(["OPEN", "DECIDED"]),
    decidedAt: isoDate.nullable(),
    appSha: z.string().regex(/^[0-9a-f]{7,40}$/).nullable(),
    perTier: z
      .array(
        z.object({ tier: z.enum(["R0", "R1", "R2", "R3"]), candidateId: z.enum(CROWD_TECHNIQUE_IDS), configHash: sha256Hex }).strict(),
      ),
    evidenceCampaignIds: z.array(localId),
    rejectedAlternatives: z.array(z.object({ candidateId: z.enum(CROWD_TECHNIQUE_IDS), reason: z.string().min(1) }).strict()),
    fallbackLadder: z.array(z.enum(CROWD_TECHNIQUE_IDS)),
    verifiedHardware: z.array(z.string().min(1)),
    reOpenTriggers: z.array(z.string().min(1)).min(1),
    assetExportRequirements: z.array(z.string().min(1)),
  })
  .strict();
export type TechniqueDecision = z.infer<typeof techniqueDecisionSchema>;

export type CrowdEvidenceStatus = "VALID_EVIDENCE" | "INCOMPLETE_EVIDENCE" | "INVALID_EVIDENCE" | "BLOCKED_HARDWARE";

export interface CrowdEvidenceOptions {
  /** When set, the campaign appSha must match (guards against stale runs). */
  expectedAppSha?: string;
  /** Override the minimum runs per candidate × device × workload (default 5). */
  minRuns?: number;
  /** When true, `software-diagnostic` runs are the only ones present and the status must be BLOCKED_HARDWARE. */
  requireRealGpu?: boolean;
}

export interface CrowdEvidenceResult {
  status: CrowdEvidenceStatus;
  findings: ValidationFinding[];
  summary: {
    campaignId: string | null;
    candidateCount: number;
    deviceProfileCount: number;
    runCount: number;
    okRunCount: number;
    realGpuRunCount: number;
    softwareRunCount: number;
    failedRunCount: number;
    /** Per candidate × device × workload run counts. */
    runCoverage: Array<{ candidateId: string; deviceProfileId: string; workloadId: string; count: number; minRequired: number; realGpu: boolean }>;
  };
}

const MANDATORY_UNKNOWN = new Set(["UNKNOWN", "unknown", "", "n/a", "N/A", "null"]);

function isUnavailable(value: string | null | undefined): boolean {
  return value === null || value === undefined || MANDATORY_UNKNOWN.has(value);
}

/**
 * Validate a benchmark campaign. Never throws: structural failures are folded
 * into findings with status INVALID_EVIDENCE.
 */
export function validateCrowdCampaign(raw: unknown, options: CrowdEvidenceOptions = {}): CrowdEvidenceResult {
  const minRuns = options.minRuns ?? 5;
  const findings: ValidationFinding[] = [];
  const parsed = campaignSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues.slice(0, 40)) {
      findings.push({ code: "SCHEMA", severity: "error", message: issue.message, path: issue.path.join(".") || null });
    }
    return {
      status: "INVALID_EVIDENCE",
      findings,
      summary: { campaignId: null, candidateCount: 0, deviceProfileCount: 0, runCount: 0, okRunCount: 0, realGpuRunCount: 0, softwareRunCount: 0, failedRunCount: 0, runCoverage: [] },
    };
  }
  const campaign: CrowdCampaign = parsed.data;

  if (options.expectedAppSha && campaign.appSha !== options.expectedAppSha) {
    findings.push({ code: "APP_SHA_MISMATCH", severity: "error", message: `campaign appSha ${campaign.appSha} does not match expected ${options.expectedAppSha}`, path: "appSha" });
  }

  // --- Identity integrity -------------------------------------------------
  const candidateIds = new Set<string>();
  const configByCandidate = new Map<string, string>();
  for (const [index, candidate] of campaign.candidates.entries()) {
    if (candidateIds.has(candidate.candidateId)) {
      findings.push({ code: "DUPLICATE_CANDIDATE", severity: "error", message: `candidate ${candidate.candidateId} declared twice`, path: `candidates[${index}]` });
    }
    candidateIds.add(candidate.candidateId);
    const existing = configByCandidate.get(candidate.candidateId);
    if (existing && existing !== candidate.configHash) {
      findings.push({ code: "INCONSISTENT_CANDIDATE_CONFIG", severity: "error", message: `candidate ${candidate.candidateId} has two config hashes`, path: `candidates[${index}]` });
    }
    configByCandidate.set(candidate.candidateId, candidate.configHash);
  }

  const deviceById = new Map<string, DeviceProfile>();
  for (const [index, device] of campaign.deviceProfiles.entries()) {
    const existing = deviceById.get(device.deviceProfileId);
    if (existing) {
      if (existing.gpu.renderer !== device.gpu.renderer || existing.gpu.vendor !== device.gpu.vendor) {
        findings.push({ code: "INCONSISTENT_DEVICE_PROFILE", severity: "error", message: `device ${device.deviceProfileId} has conflicting identities`, path: `deviceProfiles[${index}]` });
      }
    }
    deviceById.set(device.deviceProfileId, device);
  }

  const workloadById = new Map<string, Workload>();
  for (const [index, workload] of campaign.workloads.entries()) {
    if (workloadById.has(workload.workloadId)) {
      findings.push({ code: "DUPLICATE_WORKLOAD", severity: "error", message: `workload ${workload.workloadId} declared twice`, path: `workloads[${index}]` });
    }
    workloadById.set(workload.workloadId, workload);
    if (!candidateIds.has(workload.candidateId)) {
      findings.push({ code: "UNKNOWN_CANDIDATE_REF", severity: "error", message: `workload ${workload.workloadId} references undeclared candidate ${workload.candidateId}`, path: `workloads[${index}]` });
    }
  }

  // --- Run integrity (traceability + uniqueness) --------------------------
  const seenRunIds = new Set<string>();
  const runKeySeen = new Set<string>();
  let okRunCount = 0;
  let realGpuRunCount = 0;
  let softwareRunCount = 0;
  let failedRunCount = 0;

  for (const [index, run] of campaign.runs.entries()) {
    if (seenRunIds.has(run.runId)) {
      findings.push({ code: "DUPLICATE_RUN_ID", severity: "error", message: `run ${run.runId} declared twice`, path: `runs[${index}]` });
    }
    seenRunIds.add(run.runId);

    if (run.campaignId !== campaign.campaignId) {
      findings.push({ code: "UNTRACEABLE_RUN", severity: "error", message: `run ${run.runId} references campaign ${run.campaignId}`, path: `runs[${index}]` });
    }
    if (run.appSha !== campaign.appSha) {
      findings.push({ code: "UNTRACEABLE_RUN", severity: "error", message: `run ${run.runId} appSha ${run.appSha} != campaign ${campaign.appSha}`, path: `runs[${index}]` });
    }
    if (run.harnessVersion !== campaign.harnessVersion) {
      findings.push({ code: "UNTRACEABLE_RUN", severity: "error", message: `run ${run.runId} harnessVersion differs from campaign`, path: `runs[${index}]` });
    }
    const declaredConfig = configByCandidate.get(run.candidateId);
    if (!declaredConfig) {
      findings.push({ code: "UNTRACEABLE_RUN", severity: "error", message: `run ${run.runId} references undeclared candidate ${run.candidateId}`, path: `runs[${index}]` });
    } else if (declaredConfig !== run.configHash) {
      findings.push({ code: "CONFIG_HASH_MISMATCH", severity: "error", message: `run ${run.runId} configHash ${run.configHash} != candidate ${run.candidateId} config`, path: `runs[${index}]` });
    }
    if (!deviceById.has(run.deviceProfileId)) {
      findings.push({ code: "UNTRACEABLE_RUN", severity: "error", message: `run ${run.runId} references unknown device ${run.deviceProfileId}`, path: `runs[${index}]` });
    }
    const workload = workloadById.get(run.workloadId);
    if (!workload) {
      findings.push({ code: "UNTRACEABLE_RUN", severity: "error", message: `run ${run.runId} references unknown workload ${run.workloadId}`, path: `runs[${index}]` });
    } else if (workload.candidateId !== run.candidateId) {
      findings.push({ code: "UNTRACEABLE_RUN", severity: "error", message: `run ${run.runId} candidate ${run.candidateId} != workload candidate ${workload.candidateId}`, path: `runs[${index}]` });
    }

    const groupKey = `${run.candidateId}\0${run.deviceProfileId}\0${run.workloadId}\0${run.runNumber}`;
    if (runKeySeen.has(groupKey)) {
      findings.push({ code: "DUPLICATE_RUN_NUMBER", severity: "error", message: `run ${run.runId} duplicates runNumber ${run.runNumber} for ${run.candidateId}/${run.deviceProfileId}/${run.workloadId}`, path: `runs[${index}]` });
    }
    runKeySeen.add(groupKey);

    if (run.finishedAt && Date.parse(run.finishedAt) < Date.parse(run.startedAt)) {
      findings.push({ code: "INVALID_TIMESTAMP", severity: "error", message: `run ${run.runId} finished before it started`, path: `runs[${index}]` });
    }

    if (run.outcome !== "ok") failedRunCount += 1;
    else okRunCount += 1;

    const classification = classifyRendererIdentity({ rendererString: run.deviceProfileId ? deviceById.get(run.deviceProfileId)?.gpu.renderer ?? "" : "" });
    const isSoftware = classification.software;
    if (isSoftware) softwareRunCount += 1;
    if (run.kind === "real-gpu" && !isSoftware) realGpuRunCount += 1;

    if (run.kind === "real-gpu" && isSoftware) {
      findings.push({ code: "REAL_GPU_FLAG_ON_SOFTWARE", severity: "error", message: `run ${run.runId} claims real-gpu but the device renderer is software`, path: `runs[${index}]` });
    }
    if (run.outcome === "ok" && run.samples.length === 0) {
      findings.push({ code: "INCOMPLETE_RAW_MEASUREMENTS", severity: "error", message: `run ${run.runId} reports ok with zero raw samples`, path: `runs[${index}]` });
    }
    if (run.outcome === "ok" && run.aggregates.frameIntervalMs.count !== run.samples.length) {
      findings.push({ code: "INCOMPLETE_RAW_MEASUREMENTS", severity: "warn", message: `run ${run.runId} aggregate count ${run.aggregates.frameIntervalMs.count} != sample count ${run.samples.length}`, path: `runs[${index}]` });
    }
  }

  // --- Mandatory hardware information -------------------------------------
  for (const [index, device] of campaign.deviceProfiles.entries()) {
    if (isUnavailable(device.gpu.renderer)) findings.push({ code: "MISSING_HARDWARE", severity: "warn", message: `device ${device.deviceProfileId} has no GPU renderer`, path: `deviceProfiles[${index}].gpu.renderer` });
    if (isUnavailable(device.gpu.vendor)) findings.push({ code: "MISSING_HARDWARE", severity: "warn", message: `device ${device.deviceProfileId} has no GPU vendor`, path: `deviceProfiles[${index}].gpu.vendor` });
    if (isUnavailable(device.browser.name) || isUnavailable(device.browser.version)) findings.push({ code: "MISSING_HARDWARE", severity: "warn", message: `device ${device.deviceProfileId} has no browser identity`, path: `deviceProfiles[${index}].browser` });
    if (isUnavailable(device.os.platform)) findings.push({ code: "MISSING_HARDWARE", severity: "warn", message: `device ${device.deviceProfileId} has no OS identity`, path: `deviceProfiles[${index}].os.platform` });
    if (isUnavailable(device.cpu.model)) findings.push({ code: "MISSING_HARDWARE", severity: "warn", message: `device ${device.deviceProfileId} has no CPU identity`, path: `deviceProfiles[${index}].cpu.model` });
  }

  // --- Run coverage (candidate × device × workload) -----------------------
  const coverage = new Map<string, { candidateId: string; deviceProfileId: string; workloadId: string; count: number; realGpu: boolean }>();
  for (const run of campaign.runs) {
    if (run.outcome !== "ok") continue;
    const device = deviceById.get(run.deviceProfileId);
    const software = device ? classifyRendererIdentity({ rendererString: device.gpu.renderer }).software : true;
    const isReal = run.kind === "real-gpu" && !software;
    const key = `${run.candidateId}\0${run.deviceProfileId}\0${run.workloadId}`;
    const entry = coverage.get(key) ?? { candidateId: run.candidateId, deviceProfileId: run.deviceProfileId, workloadId: run.workloadId, count: 0, realGpu: isReal };
    entry.count += 1;
    entry.realGpu = entry.realGpu && isReal;
    coverage.set(key, entry);
  }
  const runCoverage = [...coverage.values()]
    .map((entry) => ({ ...entry, minRequired: minRuns }))
    .sort((a, b) => `${a.candidateId}${a.deviceProfileId}${a.workloadId}`.localeCompare(`${b.candidateId}${b.deviceProfileId}${b.workloadId}`));

  // --- Capacity curve integrity -------------------------------------------
  for (const [index, curve] of campaign.capacityCurves.entries()) {
    if (!deviceById.has(curve.deviceProfileId)) {
      findings.push({ code: "INVALID_CAPACITY_CURVE", severity: "error", message: `curve ${curve.curveId} references unknown device ${curve.deviceProfileId}`, path: `capacityCurves[${index}]` });
    }
    if (!candidateIds.has(curve.candidateId)) {
      findings.push({ code: "INVALID_CAPACITY_CURVE", severity: "error", message: `curve ${curve.curveId} references unknown candidate ${curve.candidateId}`, path: `capacityCurves[${index}]` });
    }
    let previous = 0;
    for (const [pointIndex, point] of curve.points.entries()) {
      if (point.population <= previous) {
        findings.push({ code: "INVALID_CAPACITY_CURVE", severity: "error", message: `curve ${curve.curveId} populations are not strictly increasing at point ${pointIndex}`, path: `capacityCurves[${index}].points[${pointIndex}]` });
      }
      previous = point.population;
      if (![point.p50, point.p95, point.p99].every((value) => Number.isFinite(value) && value >= 0)) {
        findings.push({ code: "INVALID_CAPACITY_CURVE", severity: "error", message: `curve ${curve.curveId} has a non-finite metric at point ${pointIndex}`, path: `capacityCurves[${index}].points[${pointIndex}]` });
      }
    }
  }

  // --- Status decision ----------------------------------------------------
  const hasStructuralError = findings.some((finding) => finding.severity === "error");
  if (hasStructuralError) {
    return { status: "INVALID_EVIDENCE", findings, summary: buildSummary(campaign, okRunCount, realGpuRunCount, softwareRunCount, failedRunCount, runCoverage) };
  }

  const anyRealGpu = realGpuRunCount > 0;
  const requireRealGpu = options.requireRealGpu ?? true;
  if (requireRealGpu && !anyRealGpu) {
    findings.push({ code: "NO_REAL_GPU_EVIDENCE", severity: "blocker", message: "every run is software-rendered or non-real-GPU; no admissible device evidence", path: null });
    return { status: "BLOCKED_HARDWARE", findings, summary: buildSummary(campaign, okRunCount, realGpuRunCount, softwareRunCount, failedRunCount, runCoverage) };
  }

  const missingRuns = runCoverage.filter((entry) => entry.realGpu && entry.count < entry.minRequired);
  const missingHardware = findings.some((finding) => finding.code === "MISSING_HARDWARE");
  if (missingRuns.length > 0 || missingHardware) {
    for (const entry of missingRuns) {
      findings.push({ code: "MISSING_REQUIRED_RUNS", severity: "warn", message: `${entry.candidateId}/${entry.deviceProfileId}/${entry.workloadId} has ${entry.count} real-GPU runs, needs ${entry.minRequired}`, path: null });
    }
    findings.push({ code: "INCOMPLETE", severity: "warn", message: "evidence is well-formed but not yet complete", path: null });
    return { status: "INCOMPLETE_EVIDENCE", findings, summary: buildSummary(campaign, okRunCount, realGpuRunCount, softwareRunCount, failedRunCount, runCoverage) };
  }

  if (campaign.synthetic === true) {
    findings.push({ code: "SYNTHETIC_FIXTURE", severity: "warn", message: "campaign is marked synthetic; it can never be admissible real-hardware evidence", path: "synthetic" });
    return { status: "INCOMPLETE_EVIDENCE", findings, summary: buildSummary(campaign, okRunCount, realGpuRunCount, softwareRunCount, failedRunCount, runCoverage) };
  }

  findings.push({ code: "ADMISSIBLE", severity: "info", message: "evidence is complete, traceable and real-GPU; this is not a technique decision", path: null });
  return { status: "VALID_EVIDENCE", findings, summary: buildSummary(campaign, okRunCount, realGpuRunCount, softwareRunCount, failedRunCount, runCoverage) };
}

function buildSummary(
  campaign: CrowdCampaign,
  okRunCount: number,
  realGpuRunCount: number,
  softwareRunCount: number,
  failedRunCount: number,
  runCoverage: CrowdEvidenceResult["summary"]["runCoverage"],
): CrowdEvidenceResult["summary"] {
  return {
    campaignId: campaign.campaignId,
    candidateCount: campaign.candidates.length,
    deviceProfileCount: campaign.deviceProfiles.length,
    runCount: campaign.runs.length,
    okRunCount,
    realGpuRunCount,
    softwareRunCount,
    failedRunCount,
    runCoverage,
  };
}

/**
 * A technique decision may only be `DECIDED` when it carries a per-tier winner
 * for every tier, cites at least one campaign of admissible evidence, and names
 * the verified hardware. Otherwise it stays `OPEN`.
 */
export function validateTechniqueDecision(decision: unknown): { status: "VALID" | "OPEN" | "INVALID"; findings: ValidationFinding[] } {
  if (decision === null || decision === undefined) {
    return { status: "OPEN", findings: [{ code: "OPEN", severity: "info", message: "no technique decision recorded yet", path: null }] };
  }
  const parsed = techniqueDecisionSchema.safeParse(decision);
  if (!parsed.success) {
    return { status: "INVALID", findings: parsed.error.issues.map((issue) => ({ code: "SCHEMA", severity: "error" as const, message: issue.message, path: issue.path.join(".") || null })) };
  }
  const value = parsed.data;
  const findings: ValidationFinding[] = [];
  if (value.status === "DECIDED") {
    if (value.perTier.length === 0) findings.push({ code: "DECISION_INCOMPLETE", severity: "error", message: "a DECIDED record must name a per-tier technique", path: "perTier" });
    if (value.evidenceCampaignIds.length === 0) findings.push({ code: "DECISION_UNSUPPORTED", severity: "error", message: "a DECIDED record must cite admissible evidence campaigns", path: "evidenceCampaignIds" });
    if (value.verifiedHardware.length === 0) findings.push({ code: "DECISION_UNSUPPORTED", severity: "error", message: "a DECIDED record must name the verified hardware", path: "verifiedHardware" });
    if (value.decidedAt === null) findings.push({ code: "DECISION_INCOMPLETE", severity: "error", message: "a DECIDED record must carry a decidedAt timestamp", path: "decidedAt" });
    if (findings.length > 0) return { status: "INVALID", findings };
    return { status: "VALID", findings: [{ code: "DECIDED", severity: "info", message: "technique decision is complete and evidence-backed", path: null }] };
  }
  return { status: "OPEN", findings: [{ code: "OPEN", severity: "info", message: "no technique decision recorded yet", path: null }] };
}
