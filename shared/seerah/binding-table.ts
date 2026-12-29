/**
 * Scene-owned claim binding tables (P03a, spec §22.4).
 *
 * `scene-packages/<id>/bindings/claims.json` maps `claimId -> [subjectId...]`,
 * where each subjectId is a stable scene subject ID (`anchor:`/`group:`/`prop:`/
 * `camera:`). The history side never stores this mapping; the Source Lens joins
 * claims to scene subjects through it at runtime. This is the v0.2 fix for the
 * v0.1 circularity where `ClaimRecord.renderBindings` pointed history at scene
 * objects.
 *
 * This module is engine-neutral and imports no scene or renderer code.
 */
import { z } from "zod";
import { claimRecordSchema, type ClaimRecord, historySubjectStableId } from "./claim-record.js";
import { isSceneSubjectOf, type SceneSubject } from "./subject-index.js";

const localIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "expected a lowercase kebab-case id");

const sceneSubjectIdSchema = z.string().min(3).max(160);

export const CLAIM_BINDING_TABLE_SCHEMA_VERSION = "1.0.0" as const;

export const claimBindingTableSchema = z
  .object({
    sceneId: localIdSchema,
    schemaVersion: z.literal(CLAIM_BINDING_TABLE_SCHEMA_VERSION),
    note: z.string().min(1).optional(),
    bindings: z.record(localIdSchema, z.array(sceneSubjectIdSchema)),
  })
  .strict();

export type ClaimBindingTable = z.infer<typeof claimBindingTableSchema>;

export function parseClaimBindingTable(raw: unknown): ClaimBindingTable {
  const result = claimBindingTableSchema.safeParse(raw);
  if (result.success) return result.data;
  const details = result.error.issues
    .slice(0, 12)
    .map((issue) => `${issue.path.join(".") || "<root>"}: ${issue.message}`)
    .join(" | ");
  throw new Error(`Invalid claim binding table: ${details}`);
}

export type BindingFindingCode =
  | "claim-without-binding"
  | "binding-for-unknown-claim"
  | "unknown-subject"
  | "subject-wrong-scene"
  | "unbound-subject"
  | "unsupported-reference"
  | "empty-binding";

export interface BindingFinding {
  code: BindingFindingCode;
  claimId: string | null;
  subjectId: string | null;
  detail: string;
}

export interface ResolvedClaimBinding {
  claimId: string;
  kind: ClaimRecord["kind"];
  subjectIds: string[];
  resolved: boolean;
}

export interface BindingResolution {
  sceneId: string;
  bindings: ResolvedClaimBinding[];
  /** Scene subjects referenced by no claim; auto-labelled artistic-reconstruction (§22.5). */
  unboundSubjects: string[];
  informational: BindingFinding[];
  findings: BindingFinding[];
  ok: boolean;
}

export interface BindingResolutionInput {
  sceneId: string;
  claims: readonly ClaimRecord[];
  subjects: readonly SceneSubject[];
  table: ClaimBindingTable;
  /**
   * Whether a history subject ref resolves in the governed history database.
   * When omitted, every history subject ref is treated as resolvable.
   */
  resolveHistorySubject?: (stableId: string) => boolean;
}

/**
 * Join claims, scene subjects and the scene-owned binding table. Every reviewed
 * claim either resolves to real scene subjects or produces an explicit finding;
 * nothing is silently dropped.
 */
export function resolveClaimBindings(input: BindingResolutionInput): BindingResolution {
  const { sceneId, claims, subjects, table } = input;
  if (table.sceneId !== sceneId) {
    throw new Error(`Binding table scene "${table.sceneId}" does not match requested scene "${sceneId}"`);
  }

  const findings: BindingFinding[] = [];
  const informational: BindingFinding[] = [];
  const resolvedBindings: ResolvedClaimBinding[] = [];

  const claimIds = new Set<string>();
  for (const claim of claims) {
    // Fail closed on malformed claims passed in programmatically.
    claimRecordSchema.parse(claim);
    if (claimIds.has(claim.claimId)) {
      throw new Error(`Duplicate claim id "${claim.claimId}" in resolution input`);
    }
    claimIds.add(claim.claimId);
  }

  const subjectIds = new Set(subjects.map((subject) => subject.id));

  // Every claim must be bound, and each bound subject must exist in this scene.
  for (const claim of claims) {
    const bound = table.bindings[claim.claimId];
    if (!bound || bound.length === 0) {
      findings.push({
        code: bound ? "empty-binding" : "claim-without-binding",
        claimId: claim.claimId,
        subjectId: null,
        detail: bound
          ? `claim "${claim.claimId}" is mapped to an empty subject list`
          : `claim "${claim.claimId}" has no scene binding`,
      });
      resolvedBindings.push({ claimId: claim.claimId, kind: claim.kind, subjectIds: [], resolved: false });
      continue;
    }
    let resolved = true;
    for (const subjectId of bound) {
      if (!subjectIds.has(subjectId)) {
        findings.push({
          code: isSceneSubjectOf(subjectId, sceneId) ? "unknown-subject" : "subject-wrong-scene",
          claimId: claim.claimId,
          subjectId,
          detail: `claim "${claim.claimId}" binds unknown subject "${subjectId}"`,
        });
        resolved = false;
      }
    }
    resolvedBindings.push({ claimId: claim.claimId, kind: claim.kind, subjectIds: [...bound].sort(), resolved });
  }

  // A binding for a claim that is not in the scene's history record is a drift.
  for (const claimId of Object.keys(table.bindings)) {
    if (!claimIds.has(claimId)) {
      findings.push({
        code: "binding-for-unknown-claim",
        claimId,
        subjectId: null,
        detail: `binding table references claim "${claimId}" absent from the history record`,
      });
    }
  }

  // History subject refs must resolve in the governed history database.
  const resolveHistorySubject = input.resolveHistorySubject ?? (() => true);
  for (const claim of claims) {
    const refs = claim.subjectRefs.map(historySubjectStableId);
    for (const stableId of refs) {
      if (!resolveHistorySubject(stableId)) {
        findings.push({
          code: "unsupported-reference",
          claimId: claim.claimId,
          subjectId: stableId,
          detail: `claim "${claim.claimId}" references history subject "${stableId}" which does not resolve`,
        });
      }
    }
  }

  // Scene subjects with no claim binding are informational, not errors: §22.5
  // auto-labels them artistic-reconstruction / generic-environment.
  const boundSubjectIds = new Set<string>();
  for (const claim of claims) {
    for (const subjectId of table.bindings[claim.claimId] ?? []) boundSubjectIds.add(subjectId);
  }
  const unboundSubjects = subjects
    .map((subject) => subject.id)
    .filter((id) => !boundSubjectIds.has(id))
    .sort();
  for (const subjectId of unboundSubjects) {
    informational.push({
      code: "unbound-subject",
      claimId: null,
      subjectId,
      detail: `scene subject "${subjectId}" has no claim binding; auto-label artistic-reconstruction (§22.5)`,
    });
  }

  bindings_sort(resolvedBindings);
  return {
    sceneId,
    bindings: resolvedBindings,
    unboundSubjects,
    informational,
    findings,
    ok: findings.length === 0,
  };
}

function bindings_sort(bindings: ResolvedClaimBinding[]): void {
  bindings.sort((a, b) => (a.claimId < b.claimId ? -1 : a.claimId > b.claimId ? 1 : 0));
}
