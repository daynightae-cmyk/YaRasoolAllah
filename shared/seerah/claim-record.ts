/**
 * Claim records (P03a, spec §22.2).
 *
 * A claim is a governed historical statement with an explicit epistemic class,
 * stable references to history subjects (event/person/place/era/source) and
 * citations. Crucially, history data contains **no render references**: a claim
 * never knows that a scene, mesh or anchor exists. The Source Lens joins claims
 * to scene subjects at runtime through the scene-owned binding table (§22.4).
 *
 * This module is history-side and engine-neutral.
 */
import { z } from "zod";
import { makeStableId } from "./stable-id.js";

const localIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "expected a lowercase kebab-case id");

/** §22.2 — the four epistemic classes. */
export const CLAIM_KINDS = [
  "established",
  "scholarly-interpretation",
  "uncertain-narration",
  "artistic-reconstruction",
] as const;
export type ClaimKind = (typeof CLAIM_KINDS)[number];
export const claimKindSchema = z.enum(CLAIM_KINDS);

/** History subject kinds a claim may reference by stable ID. */
export const HISTORY_SUBJECT_KINDS = ["event", "person", "place", "era", "source"] as const;
export type HistorySubjectKind = (typeof HISTORY_SUBJECT_KINDS)[number];
export const historySubjectKindSchema = z.enum(HISTORY_SUBJECT_KINDS);

export const historySubjectRefSchema = z
  .object({
    kind: historySubjectKindSchema,
    id: localIdSchema,
  })
  .strict();
export type HistorySubjectRef = z.infer<typeof historySubjectRefSchema>;

/** `event:badr`, `place:badr`, … — the stable ID for a history subject ref. */
export function historySubjectStableId(ref: HistorySubjectRef): string {
  return makeStableId(ref.kind, ref.id);
}

export const CLAIM_CONFIDENCE = ["high", "medium", "low", "unknown"] as const;
export const claimConfidenceSchema = z.enum(CLAIM_CONFIDENCE);

export const claimReviewSchema = z.enum(["pending", "approved", "flagged"]);

export const claimRecordSchema = z
  .object({
    claimId: localIdSchema,
    kind: claimKindSchema,
    text: z.object({ ar: z.string().min(1), en: z.string().min(1) }).strict(),
    /** Stable history subjects this claim is about. Never scene objects. */
    subjectRefs: z.array(historySubjectRefSchema).min(1),
    sourceIds: z.array(localIdSchema).min(1),
    confidence: claimConfidenceSchema,
    /** Free-form disagreement notes; empty means no recorded dispute. */
    disputes: z.array(z.string().min(1)),
    review: claimReviewSchema,
  })
  .strict();

export type ClaimRecord = z.infer<typeof claimRecordSchema>;

export const CLAIM_RECORD_SCHEMA_VERSION = "1.0.0" as const;

export const claimRecordFileSchema = z
  .object({
    sceneHistoryRecordId: localIdSchema,
    schemaVersion: z.literal(CLAIM_RECORD_SCHEMA_VERSION),
    note: z.string().min(1).optional(),
    claims: z.array(claimRecordSchema),
  })
  .strict();

export type ClaimRecordFile = z.infer<typeof claimRecordFileSchema>;

export function claimStableId(claimId: string): string {
  return makeStableId("claim", claimId);
}

/**
 * Keys that would indicate history data is referencing the render/scene layer.
 * Spec §22.2: "History data contains no render references."
 */
const FORBIDDEN_RENDER_KEYS = new Set([
  "renderbindings",
  "mesh",
  "object3d",
  "material",
  "geometry",
  "position",
  "worldscene",
  "sceneobject",
  "anchorid",
  "groupid",
  "propid",
  "cameraanchorid",
  "bindingtable",
  "three",
  "glb",
  "gltf",
]);

/** Recursively find keys that indicate a render/scene reference. */
export function findRenderReferences(value: unknown, path = "$"): string[] {
  const found: string[] = [];
  if (Array.isArray(value)) {
    value.forEach((entry, index) => found.push(...findRenderReferences(entry, `${path}[${index}]`)));
    return found;
  }
  if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_RENDER_KEYS.has(key.toLowerCase())) {
        found.push(`${path}.${key}`);
      }
      found.push(...findRenderReferences(nested, `${path}.${key}`));
    }
  }
  return found;
}

/** Parse one claim, rejecting render references and malformed fields. */
export function parseClaimRecord(raw: unknown): ClaimRecord {
  const renderRefs = findRenderReferences(raw);
  if (renderRefs.length) {
    throw new Error(`Claim record contains render references (${renderRefs.join(", ")}); history must not reference scene or render`);
  }
  const result = claimRecordSchema.safeParse(raw);
  if (result.success) {
    const ids = result.data.subjectRefs.map(historySubjectStableId);
    if (new Set(ids).size !== ids.length) {
      throw new Error(`Claim "${result.data.claimId}" has duplicate subject references`);
    }
    return result.data;
  }
  const details = result.error.issues
    .slice(0, 12)
    .map((issue) => `${issue.path.join(".") || "<root>"}: ${issue.message}`)
    .join(" | ");
  throw new Error(`Invalid claim record: ${details}`);
}

/** Parse a scene history record file and assert claim IDs are unique. */
export function parseClaimRecordFile(raw: unknown): ClaimRecordFile {
  const renderRefs = findRenderReferences(raw);
  if (renderRefs.length) {
    throw new Error(`History record contains render references (${renderRefs.join(", ")})`);
  }
  const result = claimRecordFileSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .slice(0, 12)
      .map((issue) => `${issue.path.join(".") || "<root>"}: ${issue.message}`)
      .join(" | ");
    throw new Error(`Invalid claim record file: ${details}`);
  }
  const seen = new Set<string>();
  for (const claim of result.data.claims) {
    if (seen.has(claim.claimId)) throw new Error(`Duplicate claim id "${claim.claimId}"`);
    seen.add(claim.claimId);
  }
  return result.data;
}
