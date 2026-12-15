/**
 * Deterministic hashing helpers for the P05a harness (node side).
 *
 * The configuration hash is SHA-256 over the canonical JSON of a candidate's
 * config descriptor, so the same candidate always yields the same hash on every
 * machine — the property the evidence validator relies on.
 */
import { createHash } from "node:crypto";
import { candidateConfigDescriptor, canonicalJson, getCrowdCandidate } from "../../shared/seerah/crowd-candidates";

export function sha256Hex(input: string | Buffer): string {
  return createHash("sha256").update(input).digest("hex");
}

/** Canonical JSON byte-source for a candidate's configuration. */
export function candidateConfigJson(candidateId: string): string {
  const candidate = getCrowdCandidate(candidateId);
  if (!candidate) throw new Error(`unknown crowd candidate "${candidateId}"`);
  return canonicalJson(candidateConfigDescriptor(candidate));
}

export function candidateConfigHash(candidateId: string): string {
  return sha256Hex(candidateConfigJson(candidateId));
}

/** A short, stable harness version string used to stamp every run. */
export const HARNESS_VERSION = "crowd-bench/1.0.0";
