/**
 * Stable identity rules (P03a).
 *
 * Spec §7.2 / §22.4: scene packages, history and the renderer never share live
 * object references. Every scene anchor/group/prop/camera subject and every
 * history subject (event, person, place, era, source) is named by an immutable
 * stable ID of the form `<category>:<segment>[:<segment>...]`.
 *
 * Rules this module enforces:
 * - IDs are permanent: an ID that has been issued is never recycled, repurposed
 *   or removed. Deprecation is allowed; deletion is not.
 * - An ID carries exactly one category; the category is part of the ID, so a
 *   `prop:` ID can never accidentally be read as an `anchor:`.
 * - Registration is idempotent for identical metadata and fails loudly for any
 *   reuse of an ID with different metadata.
 *
 * This module is history-side and engine-neutral: it imports nothing from the
 * scene or render layers (see `scripts/seerah-p03a-identity.test.ts`).
 */
import { z } from "zod";

export const STABLE_ID_CATEGORIES = [
  // scene-owned subject categories (scene package scope)
  "scene",
  "anchor",
  "group",
  "prop",
  "camera",
  // history-side subject categories
  "event",
  "person",
  "place",
  "era",
  "source",
  "claim",
  "record",
  "subject",
] as const;

export type StableIdCategory = (typeof STABLE_ID_CATEGORIES)[number];

const CATEGORY_ALTERNATION = STABLE_ID_CATEGORIES.join("|");
const SEGMENT = "[a-z0-9]+(?:-[a-z0-9]+)*";
export const STABLE_ID_PATTERN = new RegExp(`^(?:${CATEGORY_ALTERNATION}):${SEGMENT}(?::${SEGMENT})*$`);

export const stableIdSchema = z
  .string()
  .min(3)
  .max(160)
  .regex(STABLE_ID_PATTERN, "expected a stable ID of the form <category>:<segment>[:<segment>]");

export interface StableIdParts {
  category: StableIdCategory;
  segments: string[];
  /** Everything after the category, joined by `:`. */
  slug: string;
}

export class StableIdError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StableIdError";
  }
}

function assertSegment(segment: string, label: string): void {
  if (!new RegExp(`^${SEGMENT}$`).test(segment)) {
    throw new StableIdError(`${label} "${segment}" must be lowercase kebab-case [a-z0-9-]`);
  }
}

/** Compose a stable ID. Throws on malformed segments rather than emitting junk. */
export function makeStableId(category: StableIdCategory, ...segments: string[]): string {
  if (!STABLE_ID_CATEGORIES.includes(category)) {
    throw new StableIdError(`unknown stable ID category "${category}"`);
  }
  if (segments.length === 0) {
    throw new StableIdError("a stable ID needs at least one segment after the category");
  }
  for (const segment of segments) assertSegment(segment, "stable ID segment");
  return `${category}:${segments.join(":")}`;
}

export function isStableId(value: unknown): value is string {
  return typeof value === "string" && STABLE_ID_PATTERN.test(value);
}

/** Parse a stable ID into its category and segments. Throws on malformed input. */
export function parseStableId(value: string): StableIdParts {
  if (typeof value !== "string" || !STABLE_ID_PATTERN.test(value)) {
    throw new StableIdError(`"${String(value)}" is not a stable ID`);
  }
  const [category, ...rest] = value.split(":");
  for (const segment of rest) assertSegment(segment, "stable ID segment");
  return { category: category as StableIdCategory, segments: rest, slug: rest.join(":") };
}

/** Throws unless the ID is a stable ID in the expected category. */
export function assertStableIdCategory(value: string, category: StableIdCategory): StableIdParts {
  const parts = parseStableId(value);
  if (parts.category !== category) {
    throw new StableIdError(`expected a ${category}: ID but received "${value}"`);
  }
  return parts;
}

export interface StableIdRegistration {
  /** Human-readable purpose, recorded for audit. */
  label: string;
  /** Scene package that owns the ID, or null for history-side IDs. */
  sceneId?: string | null;
}

export interface RegisteredStableId {
  id: string;
  category: StableIdCategory;
  sceneId: string | null;
  label: string;
  deprecated: boolean;
}

/**
 * In-memory registry that enforces the permanence rule. Callers build it from a
 * frozen baseline and the current source; any reuse or removal is rejected.
 */
export class StableIdRegistry {
  private readonly entries = new Map<string, RegisteredStableId>();

  register(id: string, registration: StableIdRegistration): RegisteredStableId {
    const { category } = parseStableId(id);
    const sceneId = registration.sceneId ?? null;
    if (typeof registration.label !== "string" || registration.label.length === 0) {
      throw new StableIdError(`stable ID "${id}" requires a non-empty label`);
    }
    const existing = this.entries.get(id);
    if (existing) {
      const sameIdentity =
        existing.category === category &&
        existing.sceneId === sceneId &&
        existing.label === registration.label;
      if (!sameIdentity) {
        throw new StableIdError(
          `stable ID "${id}" is already registered with different metadata; IDs are permanent and must never be recycled`,
        );
      }
      return existing;
    }
    const entry: RegisteredStableId = { id, category, sceneId, label: registration.label, deprecated: false };
    this.entries.set(id, entry);
    return entry;
  }

  /** Marks an ID deprecated without freeing it for reuse. */
  deprecate(id: string): void {
    const entry = this.entries.get(id);
    if (!entry) throw new StableIdError(`cannot deprecate unknown stable ID "${id}"`);
    entry.deprecated = true;
  }

  has(id: string): boolean {
    return this.entries.has(id);
  }

  get(id: string): RegisteredStableId | undefined {
    return this.entries.get(id);
  }

  size(): number {
    return this.entries.size;
  }

  /** Deterministically ordered snapshot (sorted by ID) for diffing across versions. */
  snapshot(): RegisteredStableId[] {
    return [...this.entries.values()]
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .map((entry) => ({ ...entry }));
  }

  /**
   * Compare against a previously frozen snapshot. Identical IDs with identical
   * metadata pass; a missing ID (removal) or a changed category/scene (reuse)
   * fails.
   */
  assertPermitsBaseline(baseline: readonly RegisteredStableId[]): void {
    for (const prior of baseline) {
      const current = this.entries.get(prior.id);
      if (!current) {
        throw new StableIdError(`stable ID "${prior.id}" was removed; IDs are permanent across versions`);
      }
      if (current.category !== prior.category || current.sceneId !== prior.sceneId) {
        throw new StableIdError(`stable ID "${prior.id}" changed category or owner; IDs must never be repurposed`);
      }
    }
  }
}
