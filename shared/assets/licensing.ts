/**
 * Asset licensing + credits (P04a, spec §17, §16.9).
 *
 * A licence record is an explicit, hash-pinned snapshot of the terms under
 * which an asset may be used and redistributed. Licences are never inferred
 * from a marketplace label: the record must state, in the repository, whether
 * redistribution and public web delivery are allowed, and it must be backed by
 * a snapshot file whose SHA-256 is recorded.
 *
 * Deny-list (§17): ripped game assets, unknown-licence downloads, CC-NC,
 * CC-ND-where-modification-needed, and "free for personal use".
 *
 * Engine-neutral: no filesystem, no renderer.
 */
import { z } from "zod";

export const LICENSE_RECORD_SCHEMA_VERSION = "1.0.0" as const;

const localIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "expected a lowercase kebab-case id");
const hex64 = z.string().regex(/^[0-9a-f]{64}$/, "expected a lowercase SHA-256 hex digest");

export const licenseRecordSchema = z
  .object({
    licenseId: localIdSchema,
    /** Display name shown in Credits. */
    name: z.string().min(1),
    /** Public URL of the terms, or null when unavailable. */
    url: z.string().min(1).nullable(),
    /** Snapshot file relative to the repository root. */
    snapshotFile: z.string().min(1),
    /** SHA-256 of the snapshot file bytes. */
    snapshotSha256: hex64,
    snapshotKind: z.enum(["vendor-license-text", "project-clearance-record"]),
    /** Whether the exact upstream vendor licence text is available in-repo. */
    upstreamLicenseTextAvailable: z.boolean(),
    commercialUse: z.boolean(),
    allowsRedistribution: z.boolean(),
    /** Public web delivery of the asset in derivative form (spec §17). */
    allowsPublicWebDelivery: z.boolean(),
    attributionRequired: z.boolean(),
    attributionText: z.string().min(1),
    acquiredAt: z.string().min(1).nullable(),
    /** Where the clearance/terms decision is recorded, for audit. */
    basis: z.string().min(1),
    notes: z.string().min(1),
  })
  .strict();

export type LicenseRecord = z.infer<typeof licenseRecordSchema>;

export const licenseFileSchema = z
  .object({
    schemaVersion: z.literal(LICENSE_RECORD_SCHEMA_VERSION),
    note: z.string().min(1).optional(),
    licenses: z.array(licenseRecordSchema),
  })
  .strict();

export type LicenseFile = z.infer<typeof licenseFileSchema>;

export function parseLicenseFile(raw: unknown): LicenseFile {
  const result = licenseFileSchema.safeParse(raw);
  if (result.success) {
    const seen = new Set<string>();
    for (const license of result.data.licenses) {
      if (seen.has(license.licenseId)) throw new Error(`Duplicate license id "${license.licenseId}"`);
      seen.add(license.licenseId);
    }
    return result.data;
  }
  const details = result.error.issues
    .slice(0, 12)
    .map((issue) => `${issue.path.join(".") || "<root>"}: ${issue.message}`)
    .join(" | ");
  throw new Error(`Invalid license file: ${details}`);
}

/** Denied licence signals. Matching is case-insensitive over name/url/notes. */
const DENY_PATTERNS: RegExp[] = [
  /cc-?nc\b/i,
  /non-?commercial/i,
  /cc-?nd\b/i,
  /no-?derivatives?/i,
  /free for personal use/i,
  /personal use only/i,
  /unknown licen[cs]e/i,
  /ripped/i,
];

export interface LicenseIndex {
  get(licenseId: string): LicenseRecord | undefined;
  ids(): string[];
}

export function buildLicenseIndex(file: LicenseFile): LicenseIndex {
  const byId = new Map(file.licenses.map((license) => [license.licenseId, license]));
  return {
    get: (id) => byId.get(id),
    ids: () => [...byId.keys()].sort(),
  };
}

export interface LicenseFinding {
  code: "unknown-license" | "denied-terms" | "no-web-delivery" | "attribution-missing";
  licenseId: string;
  detail: string;
}

/** Findings that make a licence unusable for shipping an asset. */
export function reviewLicense(license: LicenseRecord): LicenseFinding[] {
  const findings: LicenseFinding[] = [];
  const haystack = [license.name, license.url ?? "", license.notes, license.basis].join(" ");
  for (const pattern of DENY_PATTERNS) {
    if (pattern.test(haystack)) {
      findings.push({ code: "denied-terms", licenseId: license.licenseId, detail: `licence matches denied pattern ${pattern}` });
    }
  }
  if (!license.allowsRedistribution) {
    findings.push({ code: "denied-terms", licenseId: license.licenseId, detail: "redistribution is not allowed" });
  }
  if (!license.allowsPublicWebDelivery) {
    findings.push({ code: "no-web-delivery", licenseId: license.licenseId, detail: "public web delivery is not allowed" });
  }
  if (license.attributionRequired && license.attributionText.trim().length === 0) {
    findings.push({ code: "attribution-missing", licenseId: license.licenseId, detail: "attribution is required but no text is recorded" });
  }
  return findings;
}

export interface CreditLine {
  licenseId: string;
  attributionText: string;
  assetIds: string[];
}

/**
 * Generate the Credits view content from the ledger + licence store (§17:
 * "Attribution surfaces in an in-app Credits view generated from the ledger").
 * Assets are grouped by licence and listed by id, deterministically.
 */
export function generateCredits(
  assets: ReadonlyArray<{ id: string; licenseId: string; attribution: string }>,
  index: LicenseIndex,
): CreditLine[] {
  const byLicense = new Map<string, CreditLine>();
  for (const asset of [...assets].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const record = index.get(asset.licenseId);
    const text = record ? record.attributionText : asset.attribution;
    const line = byLicense.get(asset.licenseId) ?? { licenseId: asset.licenseId, attributionText: text, assetIds: [] };
    line.assetIds.push(asset.id);
    byLicense.set(asset.licenseId, line);
  }
  return [...byLicense.values()].sort((a, b) => (a.licenseId < b.licenseId ? -1 : a.licenseId > b.licenseId ? 1 : 0));
}
