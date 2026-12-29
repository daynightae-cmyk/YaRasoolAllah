/**
 * Crowd-animation benchmark report generator (P05a, spec §40.6).
 *
 * Deterministically renders a validated campaign into a Markdown report and a
 * structured summary. It never hides failed or rejected runs, never upgrades an
 * `OPEN` decision, and never declares a technique winner without a VALID
 * evidence-backed decision record.
 *
 * Engine-neutral and pure: given the same input bytes it produces the same
 * output bytes.
 */
import {
  classifyRendererIdentity,
} from "./render-quality.js";
import {
  validateCrowdCampaign,
  validateTechniqueDecision,
  type CrowdCampaign,
  type CrowdEvidenceResult,
  type TechniqueDecision,
} from "./crowd-evidence.js";
import { getCrowdCandidate } from "./crowd-candidates.js";

export interface CrowdReportInput {
  campaign: CrowdCampaign;
  decision?: TechniqueDecision | null;
  /** Pre-computed validation; recomputed when omitted. */
  validation?: CrowdEvidenceResult;
}

export interface CrowdReportSummary {
  campaignId: string;
  appSha: string;
  status: CrowdEvidenceResult["status"];
  decisionStatus: "OPEN" | "VALID" | "INVALID";
  candidateIds: string[];
  deviceProfileIds: string[];
  runTotals: { total: number; ok: number; failed: number; realGpu: number; software: number };
  acceptance: "NOT_ACCEPTED" | "ACCEPTED";
  unresolvedQuestions: string[];
}

export interface CrowdReport {
  summary: CrowdReportSummary;
  markdown: string;
}

function fmt(value: number | null | undefined, digits = 3): string {
  return value === null || value === undefined ? "—" : Number(value).toFixed(digits);
}

/** Deterministic report from validated evidence. */
export function generateCrowdReport(input: CrowdReportInput): CrowdReport {
  const { campaign } = input;
  const validation = input.validation ?? validateCrowdCampaign(campaign);
  const decisionCheck = validateTechniqueDecision(input.decision ?? null);

  const deviceById = new Map(campaign.deviceProfiles.map((device) => [device.deviceProfileId, device]));
  const candidateById = new Map(campaign.candidates.map((candidate) => [candidate.candidateId, candidate]));

  const runsByCandidate = new Map<string, typeof campaign.runs>();
  for (const run of campaign.runs) {
    const list = runsByCandidate.get(run.candidateId) ?? [];
    list.push(run);
    runsByCandidate.set(run.candidateId, list);
  }

  const failedRuns = campaign.runs.filter((run) => run.outcome !== "ok");
  const softwareRuns = campaign.runs.filter((run) => classifyRendererIdentity({ rendererString: deviceById.get(run.deviceProfileId)?.gpu.renderer ?? "" }).software);

  const unresolvedQuestions: string[] = [];
  if (validation.status !== "VALID_EVIDENCE") {
    unresolvedQuestions.push(`Evidence status is ${validation.status}; the PoC cannot be accepted yet.`);
  }
  if (decisionCheck.status !== "VALID") {
    unresolvedQuestions.push(`Technique decision ADR-P05a-001 is ${decisionCheck.status}; no tier winner is recorded.`);
  }
  for (const candidate of campaign.candidates) {
    if (candidate.implementationStatus === "NOT_IMPLEMENTED") {
      unresolvedQuestions.push(`Candidate ${candidate.candidateId} is registered but not implemented; no evidence possible.`);
    }
  }
  if (softwareRuns.length > 0) {
    unresolvedQuestions.push(`${softwareRuns.length} run(s) are software-rendered (diagnostic only) and excluded from acceptance.`);
  }

  const acceptance: CrowdReportSummary["acceptance"] =
    validation.status === "VALID_EVIDENCE" && decisionCheck.status === "VALID" ? "ACCEPTED" : "NOT_ACCEPTED";

  const summary: CrowdReportSummary = {
    campaignId: campaign.campaignId,
    appSha: campaign.appSha,
    status: validation.status,
    decisionStatus: decisionCheck.status,
    candidateIds: [...candidateById.keys()].sort(),
    deviceProfileIds: [...deviceById.keys()].sort(),
    runTotals: {
      total: campaign.runs.length,
      ok: validation.summary.okRunCount,
      failed: validation.summary.failedRunCount,
      realGpu: validation.summary.realGpuRunCount,
      software: validation.summary.softwareRunCount,
    },
    acceptance,
    unresolvedQuestions,
  };

  const lines: string[] = [];
  lines.push(`# P05a crowd-animation benchmark report`);
  lines.push("");
  lines.push(`- Campaign: \`${campaign.campaignId}\``);
  lines.push(`- Application SHA: \`${campaign.appSha}\``);
  lines.push(`- Harness version: \`${campaign.harnessVersion}\``);
  lines.push(`- Created: ${campaign.createdAt}`);
  lines.push(`- Evidence status: **${validation.status}**`);
  lines.push(`- Technique decision: **${decisionCheck.status}**`);
  lines.push(`- Acceptance: **${acceptance}**`);
  lines.push("");

  lines.push("## Hardware profiles");
  lines.push("");
  lines.push("| Device | GPU vendor | GPU renderer | Software | Browser | OS | CPU |");
  lines.push("| --- | --- | --- | --- | --- | --- | --- |");
  for (const id of [...deviceById.keys()].sort()) {
    const device = deviceById.get(id)!;
    const software = classifyRendererIdentity({ rendererString: device.gpu.renderer }).software;
    lines.push(`| ${id} | ${device.gpu.vendor} | ${device.gpu.renderer} | ${software ? "yes" : "no"} | ${device.browser.name} ${device.browser.version} | ${device.os.platform} ${device.os.release} | ${device.cpu.model} |`);
  }
  lines.push("");

  lines.push("## Candidate comparison");
  lines.push("");
  lines.push("| Candidate | Technique | Config | Implemented | Runs (ok/total) | Real-GPU runs |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const id of [...candidateById.keys()].sort()) {
    const reference = candidateById.get(id)!;
    const registry = getCrowdCandidate(id);
    const runs = runsByCandidate.get(id) ?? [];
    const ok = runs.filter((run) => run.outcome === "ok").length;
    const realGpu = validation.summary.runCoverage.filter((entry) => entry.candidateId === id && entry.realGpu).reduce((total, entry) => total + entry.count, 0);
    lines.push(`| ${id} | ${registry?.technique ?? "unknown"} | ${reference.configHash.slice(0, 12)}… | ${reference.implementationStatus} | ${ok}/${runs.length} | ${realGpu} |`);
  }
  lines.push("");

  lines.push("## Run coverage (per candidate × device × workload)");
  lines.push("");
  if (validation.summary.runCoverage.length === 0) lines.push("_No runs recorded._");
  else {
    lines.push("| Candidate | Device | Workload | Runs | Required | Real-GPU |");
    lines.push("| --- | --- | --- | --- | --- | --- |");
    for (const entry of validation.summary.runCoverage) {
      lines.push(`| ${entry.candidateId} | ${entry.deviceProfileId} | ${entry.workloadId} | ${entry.count} | ${entry.minRequired} | ${entry.realGpu ? "yes" : "no"} |`);
    }
  }
  lines.push("");

  lines.push("## Capacity curves");
  lines.push("");
  if (campaign.capacityCurves.length === 0) lines.push("_No capacity curves recorded._");
  else {
    for (const curve of [...campaign.capacityCurves].sort((a, b) => a.curveId.localeCompare(b.curveId))) {
      lines.push(`### ${curve.curveId} — ${curve.candidateId} on ${curve.deviceProfileId} (${curve.metric})`);
      lines.push("");
      lines.push("| Population | p50 | p95 | p99 | Runs |");
      lines.push("| --- | --- | --- | --- | --- |");
      for (const point of curve.points) {
        lines.push(`| ${point.population} | ${fmt(point.p50)} | ${fmt(point.p95)} | ${fmt(point.p99)} | ${point.runCount} |`);
      }
      lines.push("");
    }
  }

  lines.push("## Failed and rejected runs");
  lines.push("");
  if (failedRuns.length === 0 && softwareRuns.length === 0) lines.push("_None._");
  else {
    lines.push("| Run | Candidate | Outcome | Kind | Reason |");
    lines.push("| --- | --- | --- | --- | --- |");
    for (const run of failedRuns) lines.push(`| ${run.runId} | ${run.candidateId} | ${run.outcome} | ${run.kind} | ${run.error ?? "—"} |`);
    for (const run of softwareRuns) lines.push(`| ${run.runId} | ${run.candidateId} | ${run.outcome} | ${run.kind} | software renderer (diagnostic only) |`);
  }
  lines.push("");

  lines.push("## Reproducibility information");
  lines.push("");
  for (const reference of [...candidateById.values()].sort((a, b) => a.candidateId.localeCompare(b.candidateId))) {
    const workload = campaign.workloads.find((entry) => entry.candidateId === reference.candidateId);
    const registry = getCrowdCandidate(reference.candidateId);
    lines.push(`- **${reference.candidateId}** configHash \`${reference.configHash}\`; sampling ${registry?.reproducibility.sampling ?? "unknown"}; warmup ${workload?.sampling.warmupFrames ?? "—"} frames; sample ${workload?.sampling.sampleFrames ?? "—"} frames; minRuns ${registry?.reproducibility.minRuns ?? "—"}.`);
  }
  lines.push("");

  lines.push("## Validation findings");
  lines.push("");
  if (validation.findings.length === 0) lines.push("_None._");
  else {
    lines.push("| Severity | Code | Message | Path |");
    lines.push("| --- | --- | --- | --- |");
    for (const finding of validation.findings) {
      lines.push(`| ${finding.severity} | ${finding.code} | ${finding.message.replace(/\|/g, "\\|")} | ${finding.path ?? "—"} |`);
    }
  }
  lines.push("");
  lines.push("## Technique decision (ADR-P05a-001)");
  lines.push("");
  if (decisionCheck.status === "VALID" && input.decision) {
    for (const tier of input.decision.perTier) lines.push(`- ${tier.tier} → ${tier.candidateId} (config ${tier.configHash.slice(0, 12)}…)`);
  } else {
    lines.push("_No accepted technique decision recorded. No winner is declared._");
  }
  lines.push("");

  lines.push("## Unresolved questions");
  lines.push("");
  if (unresolvedQuestions.length === 0) lines.push("_None._");
  else for (const question of unresolvedQuestions) lines.push(`- ${question}`);
  lines.push("");

  return { summary, markdown: `${lines.join("\n")}` };
}
