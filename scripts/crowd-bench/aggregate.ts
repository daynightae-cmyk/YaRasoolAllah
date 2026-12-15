/**
 * Campaign aggregation for the P05a harness.
 *
 * Assembles raw per-run files (written by `run.ts`) into a validated campaign
 * object: it groups runs, computes per-candidate × per-device capacity curves,
 * and never invents a measurement. `buildCampaign` is pure so it is testable
 * without a browser.
 */
import {
  campaignSchema,
  metricStatsSchema,
  type BenchmarkRun,
  type CapacityCurve,
  type CrowdCampaign,
  type DeviceProfile,
  type MetricStats,
  type Workload,
} from "../../shared/seerah/crowd-evidence";
import { CROWD_EVIDENCE_SCHEMA_VERSION } from "../../shared/seerah/crowd-evidence";
import { candidateConfigHash, HARNESS_VERSION } from "./hashing";

export interface RawRunFile {
  deviceProfile: DeviceProfile;
  workload: Workload;
  run: BenchmarkRun;
}

export interface BuildCampaignInput {
  campaignId: string;
  appSha: string;
  gitRef?: string | null;
  harnessVersion?: string;
  createdAt?: string;
  runs: RawRunFile[];
}

/** Deterministic percentile stats over a numeric list (mirrors the P02a harness). */
export function stats(values: number[]): MetricStats {
  const finite = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (finite.length === 0) return metricStatsSchema.parse({ count: 0, min: null, p50: null, p95: null, p99: null, max: null, mean: null });
  const at = (percentile: number) => finite[Math.min(finite.length - 1, Math.max(0, Math.ceil((percentile / 100) * finite.length) - 1))];
  const round = (value: number) => Number(value.toFixed(3));
  return metricStatsSchema.parse({
    count: finite.length,
    min: round(finite[0]),
    p50: round(at(50)),
    p95: round(at(95)),
    p99: round(at(99)),
    max: round(finite[finite.length - 1]),
    mean: round(finite.reduce((total, value) => total + value, 0) / finite.length),
  });
}

/** Build deterministic capacity curves: one per candidate × device × metric. */
export function buildCapacityCurves(runs: RawRunFile[]): CapacityCurve[] {
  const groups = new Map<string, { candidateId: string; deviceProfileId: string; populations: Map<number, BenchmarkRun[]> }>();
  for (const { run, workload } of runs) {
    if (run.outcome !== "ok") continue;
    if (run.kind !== "real-gpu") continue;
    const key = `${run.candidateId}\0${run.deviceProfileId}`;
    const group = groups.get(key) ?? { candidateId: run.candidateId, deviceProfileId: run.deviceProfileId, populations: new Map() };
    const list = group.populations.get(workload.population) ?? [];
    list.push(run);
    group.populations.set(workload.population, list);
    groups.set(key, group);
  }
  const curves: CapacityCurve[] = [];
  for (const [key, group] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const points = [...group.populations.entries()]
      .sort(([a], [b]) => a - b)
      .map(([population, populationRuns]) => {
        const p50 = mean(populationRuns.map((run) => run.aggregates.frameIntervalMs.p50).filter(isNumber));
        const p95 = mean(populationRuns.map((run) => run.aggregates.frameIntervalMs.p95).filter(isNumber));
        const p99 = mean(populationRuns.map((run) => run.aggregates.frameIntervalMs.p99).filter(isNumber));
        return { population, p50, p95, p99, runCount: populationRuns.length };
      });
    curves.push({
      curveId: `curve-${group.candidateId}-${group.deviceProfileId}`.replace(/[^A-Za-z0-9._:-]/g, "-"),
      deviceProfileId: group.deviceProfileId,
      candidateId: group.candidateId as CapacityCurve["candidateId"],
      metric: "frame.p95.ms",
      points,
    });
    void key;
  }
  return curves;
}

function isNumber(value: number | null): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return Number((values.reduce((total, value) => total + value, 0) / values.length).toFixed(3));
}

/** Assemble a campaign from raw run files, deduplicating device/workload records. */
export function buildCampaign(input: BuildCampaignInput): CrowdCampaign {
  const deviceProfiles = new Map<string, DeviceProfile>();
  const workloads = new Map<string, Workload>();
  const runs: BenchmarkRun[] = [];
  const candidates = new Map<string, number>(); // candidateId -> 1 (presence)

  for (const entry of input.runs) {
    if (!deviceProfiles.has(entry.deviceProfile.deviceProfileId)) deviceProfiles.set(entry.deviceProfile.deviceProfileId, entry.deviceProfile);
    if (!workloads.has(entry.workload.workloadId)) workloads.set(entry.workload.workloadId, entry.workload);
    // Re-stamp traceability fields so every run points at this campaign.
    runs.push({ ...entry.run, campaignId: input.campaignId, appSha: input.appSha, harnessVersion: input.harnessVersion ?? HARNESS_VERSION });
    candidates.set(entry.run.candidateId, 1);
  }

  const candidateRefs = [...candidates.keys()].sort().map((candidateId) => ({
    candidateId: candidateId as BenchmarkRun["candidateId"],
    configHash: candidateConfigHash(candidateId),
    implementationStatus: "IMPLEMENTED" as const,
  }));

  return campaignSchema.parse({
    schemaVersion: CROWD_EVIDENCE_SCHEMA_VERSION,
    kind: "crowd-animation-benchmark-campaign",
    campaignId: input.campaignId,
    createdAt: input.createdAt ?? new Date().toISOString(),
    harnessVersion: input.harnessVersion ?? HARNESS_VERSION,
    appSha: input.appSha,
    gitRef: input.gitRef ?? null,
    fixtures: ["BENCHMARK-FIXTURE"],
    candidates: candidateRefs,
    deviceProfiles: [...deviceProfiles.values()],
    workloads: [...workloads.values()],
    runs,
    capacityCurves: buildCapacityCurves(input.runs),
    notes: null,
  });
}
