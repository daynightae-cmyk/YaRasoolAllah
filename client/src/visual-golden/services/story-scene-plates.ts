/**
 * Children's per-scene artwork — fail-safe resolver.
 *
 * The commission spec
 * (`docs/production-readiness/KIDS_PER_SCENE_ART_COMMISSION.md`) delivers one
 * plate per story scene under the stories art tree and records each one in the
 * governed `art/stories/manifest.json` `scenePlates` array. Nothing is
 * fabricated here: `scenePlates` ships **empty**, and until a licensed/
 * commissioned plate lands every resolver returns `null`, so the reader stays
 * exactly as it is today.
 *
 * Honesty rules (per the spec):
 * - A plate is usable only when it validates: an entry is present, `sha256` is a
 *   valid 64-hex digest, `bytes` and `sceneIndex` are sane, `direction` is a
 *   real art direction and `depiction === "no_people"`.
 * - A plate whose file is missing is ignored (the caller may inject a file
 *   check; the reader's `onError` covers the browser case).
 * - A malformed entry is IGNORED, never fail-open.
 */
import { KIDS_ART_DIRECTIONS, type KidsArtDirection } from "@shared/kids-stories";
import storyManifest from "../../../public/visual-golden/art/stories/manifest.json";

export interface StoryScenePlate {
  artId: string;
  adaptationId: string;
  sceneIndex: number;
  file: string;
  direction: KidsArtDirection;
  altAr: string;
  sceneAr: string;
  sha256: string;
  bytes: number;
  status: string;
  depiction: "no_people";
}

const SHA256_HEX = /^[a-f0-9]{64}$/i;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A single scene-plate entry is valid only when every spec gate passes. */
export function isValidScenePlate(entry: unknown): entry is StoryScenePlate {
  if (!isRecord(entry)) return false;
  return (
    isNonEmptyString(entry.artId)
    && isNonEmptyString(entry.adaptationId)
    && typeof entry.sceneIndex === "number"
    && Number.isInteger(entry.sceneIndex)
    && entry.sceneIndex >= 0
    && isNonEmptyString(entry.file)
    && typeof entry.direction === "string"
    && entry.direction in KIDS_ART_DIRECTIONS
    && isNonEmptyString(entry.altAr)
    && isNonEmptyString(entry.sceneAr)
    && isNonEmptyString(entry.sha256)
    && SHA256_HEX.test(entry.sha256)
    && typeof entry.bytes === "number"
    && Number.isFinite(entry.bytes)
    && entry.bytes >= 0
    && isNonEmptyString(entry.status)
    && entry.depiction === "no_people"
  );
}

/**
 * Validate a raw `scenePlates` array. Invalid entries are dropped (fail-closed);
 * a duplicate `(adaptationId, sceneIndex)` keeps the first valid entry.
 */
export function validateStoryScenePlates(raw: unknown): StoryScenePlate[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const plates: StoryScenePlate[] = [];
  for (const entry of raw) {
    if (!isValidScenePlate(entry)) continue;
    const key = `${entry.adaptationId}#${entry.sceneIndex}`;
    if (seen.has(key)) continue;
    seen.add(key);
    plates.push({
      artId: entry.artId,
      adaptationId: entry.adaptationId,
      sceneIndex: entry.sceneIndex,
      file: entry.file,
      direction: entry.direction,
      altAr: entry.altAr,
      sceneAr: entry.sceneAr,
      sha256: entry.sha256,
      bytes: entry.bytes,
      status: entry.status,
      depiction: "no_people",
    });
  }
  return plates;
}

/** The shipped, validated scene plates (empty until plates are commissioned). */
export const STORY_SCENE_PLATES: StoryScenePlate[] = validateStoryScenePlates(
  (storyManifest as { scenePlates?: unknown }).scenePlates,
);

/** How many valid scene plates ship today. */
export function storyScenePlateCount(plates: StoryScenePlate[] = STORY_SCENE_PLATES): number {
  return plates.length;
}

/**
 * Resolve the plate for one scene, or `null`. Fail-safe: no shipped plate,
 * no matching entry, an invalid entry, or a missing file all return `null`, so
 * the reader keeps its current behaviour.
 */
export function resolveScenePlate(
  adaptationId: string,
  sceneIndex: number,
  plates: StoryScenePlate[] = STORY_SCENE_PLATES,
  fileExists: (file: string) => boolean = () => true,
): StoryScenePlate | null {
  if (!adaptationId || !Number.isInteger(sceneIndex)) return null;
  const plate = plates.find(
    (candidate) => candidate.adaptationId === adaptationId && candidate.sceneIndex === sceneIndex,
  );
  if (!plate) return null;
  if (!fileExists(plate.file)) return null;
  return plate;
}