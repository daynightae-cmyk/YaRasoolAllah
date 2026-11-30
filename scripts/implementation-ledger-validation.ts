import { existsSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";

export const IMPLEMENTATION_LEDGER_STATUSES = [
  "VERIFIED",
  "CURRENT_MATCH",
  "PARTIALLY_VERIFIED",
  "NOT_IMPLEMENTED_IN_THIS_HANDOFF",
] as const;

export interface ImplementationLedgerValidation {
  errors: string[];
  recordCount: number;
  canonicalExperienceCount: number;
  aliases: number;
  statusCounts: Record<string, number>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

/** Validate the executable shape and repository links of the 71-record ledger. */
export function validateImplementationLedger(
  value: unknown,
  repositoryRoot: string,
): ImplementationLedgerValidation {
  const errors: string[] = [];
  const records = Array.isArray(value) ? value : [];
  if (!Array.isArray(value)) errors.push("ledger root must be an array");
  if (records.length === 0) errors.push("ledger must contain at least one reference record");

  const ids = new Set<number>();
  const canonicalIds = new Set<number>();
  const statusCounts: Record<string, number> = {};

  for (const [index, candidate] of records.entries()) {
    const label = `record[${index}]`;
    if (!isRecord(candidate)) {
      errors.push(`${label} must be an object`);
      continue;
    }
    const record = candidate;
    const id = record.id;
    const canonicalId = record.canonical_id;
    if (!Number.isSafeInteger(id) || Number(id) <= 0) errors.push(`${label}.id must be a positive integer`);
    else if (ids.has(Number(id))) errors.push(`${label}.id ${id} is duplicated`);
    else ids.add(Number(id));
    if (!Number.isSafeInteger(canonicalId) || Number(canonicalId) <= 0) {
      errors.push(`${label}.canonical_id must be a positive integer`);
    } else canonicalIds.add(Number(canonicalId));

    if (typeof record.route !== "string" || !record.route.trim()) errors.push(`${label}.route is required`);
    if (typeof record.reference !== "string" || !record.reference.trim()) {
      errors.push(`${label}.reference is required`);
    } else {
      const target = resolve(repositoryRoot, record.reference);
      const fromRoot = relative(resolve(repositoryRoot), target);
      if (isAbsolute(record.reference) || fromRoot === ".." || fromRoot.startsWith(`..${sep}`)) {
        errors.push(`${label}.reference must stay inside the repository`);
      } else if (!existsSync(target) || !statSync(target).isFile()) {
        errors.push(`${label}.reference does not resolve to a project file: ${record.reference}`);
      }
    }
    if (typeof record.status !== "string" || !(IMPLEMENTATION_LEDGER_STATUSES as readonly string[]).includes(record.status)) {
      errors.push(`${label}.status is unknown`);
    } else {
      statusCounts[record.status] = (statusCounts[record.status] ?? 0) + 1;
    }
    if (!Array.isArray(record.evidence) || record.evidence.length === 0 ||
        record.evidence.some((entry) => typeof entry !== "string" || !entry.trim())) {
      errors.push(`${label}.evidence must contain non-empty evidence strings`);
    }
    // A row may only cite a value that was actually measured. The literal token
    // "undefined" means a reconciliation read a field that did not exist, so the
    // row is treated as unmeasured rather than silently accepted.
    const evidenceText = Array.isArray(record.evidence) ? record.evidence.join("\n") : "";
    const blockerText = typeof record.blocker === "string" ? record.blocker : "";
    if (/\bundefined\b/.test(evidenceText) || /\bundefined\b/.test(blockerText)) {
      errors.push(`${label} cites an unresolved measurement (literal "undefined"); cite only measured values`);
    }

    const unresolved = record.status === "PARTIALLY_VERIFIED" || record.status === "NOT_IMPLEMENTED_IN_THIS_HANDOFF";
    if (unresolved && (typeof record.blocker !== "string" || !record.blocker.trim())) {
      errors.push(`${label}.blocker is required for unresolved work`);
    }
    if (!unresolved && record.blocker !== null) {
      errors.push(`${label}.blocker must be null for a verified or current-match record`);
    }

  }

  if (ids.size !== records.length) errors.push("record IDs must all be valid and unique");
  for (let id = 1; id <= records.length; id += 1) {
    if (!ids.has(id)) errors.push(`record ID ${id} is missing; IDs must stay contiguous`);
  }
  for (const canonicalId of canonicalIds) {
    if (!ids.has(canonicalId)) errors.push(`canonical_id ${canonicalId} has no primary record`);
  }

  return {
    errors,
    recordCount: records.length,
    canonicalExperienceCount: canonicalIds.size,
    aliases: records.length - canonicalIds.size,
    statusCounts,
  };
}
