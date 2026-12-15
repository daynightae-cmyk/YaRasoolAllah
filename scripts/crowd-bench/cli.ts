/**
 * P05a crowd-benchmark CLI.
 *
 * Commands:
 *   candidates                     list registered candidates + config hashes
 *   validate-config                validate the candidate registry (fail closed)
 *   prepare  --device <id>         write a campaign plan for a GPU session
 *   collect  --runs <dir>          assemble raw run files into a campaign file
 *   validate --campaign <file>     validate a campaign (exit 1 when INVALID)
 *   report   --campaign <file>     generate a deterministic report
 *   missing  --campaign <file>     list missing acceptance requirements
 *
 * Run with: npx tsx scripts/crowd-bench/cli.ts <command> [options]
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { listCrowdCandidates, candidateConfigDescriptor, canonicalJson } from "../../shared/seerah/crowd-candidates";
import {
  CROWD_EVIDENCE_SCHEMA_VERSION,
  validateCrowdCampaign,
  validateTechniqueDecision,
  type CrowdCampaign,
  type TechniqueDecision,
} from "../../shared/seerah/crowd-evidence";
import { generateCrowdReport } from "../../shared/seerah/crowd-report";
import { buildCampaign, type RawRunFile } from "./aggregate";
import { candidateConfigHash, HARNESS_VERSION } from "./hashing";

interface Args {
  command: string;
  flags: Record<string, string>;
}

function parseArgs(argv: string[]): Args {
  const [command = "", ...rest] = argv;
  const flags: Record<string, string> = {};
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const value = rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[++i] : "true";
      flags[key] = value;
    }
  }
  return { command, flags };
}

function requireFlag(args: Args, name: string): string {
  const value = args.flags[name];
  if (!value || value === "true") throw new Error(`--${name} is required for "${args.command}"`);
  return value;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(resolve(path), "utf8")) as T;
}

function commandCandidates(): void {
  const rows = listCrowdCandidates().map((candidate) => ({
    id: candidate.id,
    technique: candidate.technique,
    tiers: candidate.tiers,
    implementationStatus: candidate.implementationStatus,
    configVersion: candidate.configVersion,
    minRuns: candidate.reproducibility.minRuns,
    configHash: candidateConfigHash(candidate.id),
  }));
  console.log(JSON.stringify({ harnessVersion: HARNESS_VERSION, candidates: rows }, null, 2));
}

function commandValidateConfig(): void {
  const candidates = listCrowdCandidates();
  const findings: string[] = [];
  const seen = new Set<string>();
  for (const candidate of candidates) {
    if (seen.has(candidate.id)) findings.push(`duplicate candidate id ${candidate.id}`);
    seen.add(candidate.id);
    if (candidate.reproducibility.minRuns < 5) findings.push(`${candidate.id} minRuns < 5`);
    if (candidate.fixture !== "BENCHMARK-FIXTURE") findings.push(`${candidate.id} is not a BENCHMARK-FIXTURE`);
  }
  const output = {
    status: findings.length === 0 ? "PASS" : "FAILED",
    candidateCount: candidates.length,
    implemented: candidates.filter((candidate) => candidate.implementationStatus === "IMPLEMENTED").map((candidate) => candidate.id),
    notImplemented: candidates.filter((candidate) => candidate.implementationStatus === "NOT_IMPLEMENTED").map((candidate) => candidate.id),
    findings,
  };
  console.log(JSON.stringify(output, null, 2));
  if (findings.length > 0) process.exitCode = 1;
}

function commandPrepare(args: Args): void {
  const device = args.flags.device ?? "UNSET";
  const out = resolve(args.flags.out ?? "artifacts/crowd-bench/campaign-plan.json");
  const implemented = listCrowdCandidates().filter((candidate) => candidate.implementationStatus === "IMPLEMENTED");
  const plan = {
    schemaVersion: CROWD_EVIDENCE_SCHEMA_VERSION,
    kind: "crowd-animation-campaign-plan",
    harnessVersion: HARNESS_VERSION,
    deviceProfileId: device,
    minRuns: 5,
    note:
      "A plan lists what a session must record. It is not evidence. Replace deviceProfileId with the real captured profile when collecting.",
    jobs: implemented.flatMap((candidate) =>
      candidate.workload.populationLadder.flatMap((population) =>
        Array.from({ length: candidate.reproducibility.minRuns }, (_, index) => ({
          candidateId: candidate.id,
          configHash: candidateConfigHash(candidate.id),
          population,
          runNumber: index + 1,
          warmupFrames: candidate.reproducibility.warmupFrames,
          sampleFrames: candidate.reproducibility.sampleFrames,
          scene: candidate.workload.scene,
        })),
      ),
    ),
  };
  mkdirSync(join(out, ".."), { recursive: true });
  writeFileSync(out, `${JSON.stringify(plan, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ status: "PREPARED", out, jobCount: plan.jobs.length }, null, 2));
}

function commandCollect(args: Args): void {
  const runsDir = resolve(requireFlag(args, "runs"));
  const device = requireFlag(args, "device");
  const appSha = requireFlag(args, "app-sha");
  const campaignId = args.flags.id ?? `campaign-${Date.now()}`;
  const out = resolve(args.flags.out ?? join(runsDir, "campaign.json"));
  const files = readdirSync(runsDir).filter((name) => /^run-.*\.json$/.test(name));
  const runs = files.map((name) => {
    const entry = readJson<RawRunFile>(join(runsDir, name));
    return entry;
  });
  const campaign = buildCampaign({ campaignId, appSha, runs });
  writeFileSync(out, `${JSON.stringify(campaign, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ status: "COLLECTED", campaignId, device, runs: runs.length, out }, null, 2));
}

function commandValidate(args: Args): void {
  const campaign = readJson<CrowdCampaign>(requireFlag(args, "campaign"));
  const result = validateCrowdCampaign(campaign, { expectedAppSha: args.flags["expect-sha"] });
  console.log(JSON.stringify({ status: result.status, summary: result.summary, findings: result.findings }, null, 2));
  if (result.status === "INVALID_EVIDENCE") process.exitCode = 1;
}

function commandReport(args: Args): void {
  const campaign = readJson<CrowdCampaign>(requireFlag(args, "campaign"));
  const decision = args.flags.decision ? readJson<TechniqueDecision>(args.flags.decision) : null;
  const report = generateCrowdReport({ campaign, decision });
  const outMd = resolve(args.flags.out ?? "docs/seerah-universe/evidence/P05a/campaign-report.md");
  const outJson = outMd.replace(/\.md$/, ".json");
  mkdirSync(join(outMd, ".."), { recursive: true });
  writeFileSync(outMd, report.markdown, "utf8");
  writeFileSync(outJson, `${JSON.stringify(report.summary, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ status: report.summary.acceptance, report: outMd, summary: report.summary }, null, 2));
}

function commandMissing(args: Args): void {
  const campaign = readJson<CrowdCampaign>(requireFlag(args, "campaign"));
  const decision = args.flags.decision ? readJson<TechniqueDecision>(args.flags.decision) : null;
  const result = validateCrowdCampaign(campaign, { expectedAppSha: args.flags["expect-sha"] });
  const decisionCheck = validateTechniqueDecision(decision);
  const missing: string[] = [];
  if (result.status !== "VALID_EVIDENCE") missing.push(`evidence status ${result.status}`);
  for (const entry of result.summary.runCoverage) {
    if (entry.realGpu && entry.count < entry.minRequired) missing.push(`${entry.candidateId}/${entry.deviceProfileId}/${entry.workloadId}: ${entry.count}/${entry.minRequired} real-GPU runs`);
  }
  for (const finding of result.findings) {
    if (finding.code === "MISSING_HARDWARE") missing.push(`hardware: ${finding.message}`);
  }
  if (decisionCheck.status !== "VALID") missing.push(`technique decision: ${decisionCheck.status}`);
  console.log(JSON.stringify({ status: missing.length === 0 ? "COMPLETE" : "MISSING_REQUIREMENTS", missing }, null, 2));
  if (missing.length > 0) process.exitCode = 1;
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  switch (args.command) {
    case "candidates":
      return commandCandidates();
    case "validate-config":
      return commandValidateConfig();
    case "prepare":
      return commandPrepare(args);
    case "collect":
      return commandCollect(args);
    case "validate":
      return commandValidate(args);
    case "report":
      return commandReport(args);
    case "missing":
      return commandMissing(args);
    default:
      console.error(
        JSON.stringify({
          status: "USAGE",
          commands: ["candidates", "validate-config", "prepare", "collect", "validate", "report", "missing"],
          example: "npx tsx scripts/crowd-bench/cli.ts candidates",
        }, null, 2),
      );
      process.exitCode = 2;
  }
}

// `canonicalJson` is re-exported for tests that assert the hash byte-source.
void canonicalJson;
void candidateConfigDescriptor;

main();
