/**
 * Animated story engine — pure, deterministic scene planning.
 *
 * The reader is a sequence of "pages": a cover, one page per authored scene,
 * and a closing page carrying the activities and provenance. Nothing here
 * invents story text or religious content: the scene bodies are passed through
 * unchanged, and the stage only builds decorative, non-figurative scenery
 * (dunes, palms, lanterns, tents, hills) that matches each art direction's
 * declared "no people" rule.
 *
 * Everything is deterministic from `(direction, sceneIndex, sceneCount)` so a
 * given scene always looks the same, on every device and every visit.
 */

import type { KidsArtDirection } from "@shared/kids-stories";

export type StoryStageKind =
  | "dune"
  | "palm"
  | "sun"
  | "moon"
  | "star"
  | "cloud"
  | "bird"
  | "tent"
  | "campfire"
  | "mountain"
  | "hill"
  | "tree"
  | "house"
  | "path"
  | "bush"
  | "lantern";

export type StoryStageMotion = "drift" | "sway" | "twinkle" | "flicker" | "float" | "still";

export interface StoryStageLayer {
  id: string;
  kind: StoryStageKind;
  /** 1 = far background, 2 = middle, 3 = foreground. */
  depth: 1 | 2 | 3;
  x: number;
  y: number;
  scale: number;
  motion: StoryStageMotion;
  /** Seconds; keeps repeating animations out of lockstep. */
  delay: number;
}

export interface StoryStageSpec {
  direction: KidsArtDirection;
  /** Stable id used for rendered sign/aria descriptors. */
  id: string;
  sceneIndex: number;
  sceneCount: number;
  sky: [string, string];
  glow: string;
  ink: string;
  layers: StoryStageLayer[];
}

export const STORY_ENGINE_VERSION = "yra-story-engine-v1";
export const STORY_PAGE_KEY = "yra-kids-reader-page-v1";
export const STORY_BOOKMARK_KEY = "yra-kids-bookmark-v1";

/** Cover page index. */
export const STORY_COVER = 0;

export type StoryPageKind = "cover" | "scene" | "finale";

export interface StoryPage {
  page: number;
  kind: StoryPageKind;
  /** Authored scene index for `kind === "scene"`, otherwise -1. */
  sceneIndex: number;
}

export function storyPageCount(sceneCount: number): number {
  return Math.max(0, Math.floor(sceneCount)) + 2;
}

/** Cover = 0, first scene = 1, finale = sceneCount + 1. */
export function storyPageAt(page: number, sceneCount: number): StoryPage {
  const last = storyPageCount(sceneCount) - 1;
  const clamped = Number.isFinite(page) ? Math.min(last, Math.max(STORY_COVER, Math.trunc(page))) : STORY_COVER;
  if (clamped === STORY_COVER) return { page: clamped, kind: "cover", sceneIndex: -1 };
  if (clamped === last) return { page: clamped, kind: "finale", sceneIndex: -1 };
  return { page: clamped, kind: "scene", sceneIndex: clamped - 1 };
}

export function scenePageIndex(sceneIndex: number, sceneCount: number): number {
  const last = storyPageCount(sceneCount) - 2;
  if (!Number.isFinite(sceneIndex)) return 1;
  return Math.min(last, Math.max(1, Math.trunc(sceneIndex) + 1));
}

/** 0 at the cover, 100 at the closing page. */
export function storyProgressPercent(page: number, sceneCount: number): number {
  const last = Math.max(1, storyPageCount(sceneCount) - 1);
  const clamped = Math.min(last, Math.max(0, Number.isFinite(page) ? Math.trunc(page) : 0));
  return Math.round((clamped / last) * 100);
}

export function clampStoryPage(page: number, sceneCount: number): number {
  return storyPageAt(page, sceneCount).page;
}

/** RTL-aware arrow mapping: going "next" in an Arabic book moves left. */
export function storyNextPage(page: number, sceneCount: number): number {
  return clampStoryPage(page + 1, sceneCount);
}

export function storyPreviousPage(page: number, sceneCount: number): number {
  return clampStoryPage(page - 1, sceneCount);
}

/**
 * Parse the persisted page map. Fail-closed: only non-negative integers are
 * kept, and unknown shapes are ignored rather than throwing in the reader.
 */
export function parseStoryPages(raw: string | null): Record<string, number> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === "number" && Number.isInteger(value) && value >= 0) result[key] = value;
    }
    return result;
  } catch {
    return {};
  }
}

export function parseStoryBookmark(raw: string | null): { page: number; at: number } | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const { page, at } = parsed as { page?: unknown; at?: unknown };
    if (typeof page !== "number" || !Number.isInteger(page) || page < 0) return null;
    if (typeof at !== "number" || !Number.isFinite(at)) return null;
    return { page, at };
  } catch {
    return null;
  }
}

function hashText(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

interface Palette {
  sky: [string, string];
  glow: string;
  ink: string;
}

const PALETTES: Record<KidsArtDirection, Palette> = {
  // Warm cut-paper daylight: sand, turquoise, muted gold.
  "paper-diorama": { sky: ["#f6e6bd", "#cfae74"], glow: "#f6c667", ink: "#3f4a3a" },
  // Deep night with a single gold light source.
  "night-gouache": { sky: ["#0a1a33", "#14505a"], glow: "#f2c96b", ink: "#081220" },
  // Soft clay cream and sage.
  "story-clay": { sky: ["#f4ead4", "#d8c9a8"], glow: "#e9b97a", ink: "#5d5b48" },
};

function layer(
  kind: StoryStageKind,
  depth: 1 | 2 | 3,
  x: number,
  y: number,
  scale: number,
  motion: StoryStageMotion,
  delay: number,
  id: string,
): StoryStageLayer {
  return { id, kind, depth, x, y, scale, motion, delay };
}

/**
 * Build the decorative stage for a scene. Guarantees:
 * - the same inputs always return the same layer list;
 * - the background arches with scene progress inside each art direction;
 * - only scenery is emitted, never a person or a prophetic depiction.
 */
export function storyStageFor(
  direction: KidsArtDirection,
  sceneIndex: number,
  sceneCount: number,
): StoryStageSpec {
  const safeCount = Math.max(1, Math.floor(sceneCount) || 1);
  const safeIndex = Math.min(safeCount - 1, Math.max(0, Math.floor(sceneIndex) || 0));
  const phase = safeCount <= 1 ? 0.5 : safeIndex / (safeCount - 1);
  const palette = PALETTES[direction];
  const rand = seeded(hashText(`${direction}:${safeIndex}:${safeCount}`));
  const jitter = (spread: number) => (rand() - 0.5) * spread;
  const layers: StoryStageLayer[] = [];

  if (direction === "paper-diorama") {
    layers.push(layer("sun", 1, 16 + phase * 68, 20 + Math.abs(phase - 0.5) * 8, 1, "still", 0, "sun"));
    layers.push(layer("cloud", 1, 24 + jitter(8), 24 + jitter(5), 0.9, "drift", 0, "cloud-a"));
    layers.push(layer("cloud", 1, 70 + jitter(8), 16 + jitter(4), 0.7, "drift", 3.5, "cloud-b"));
    layers.push(layer("dune", 1, 50, 70, 1, "still", 0, "dune-far"));
    layers.push(layer("bird", 2, 40 + phase * 22, 26 + jitter(4), 1, "float", 0.4, "bird-a"));
    layers.push(layer("bird", 2, 52 + phase * 22, 32 + jitter(4), 0.8, "float", 1.1, "bird-b"));
    layers.push(layer("palm", 2, 16 + jitter(5), 62, 1, "sway", 0, "palm-a"));
    layers.push(layer("palm", 2, 82 + jitter(5), 66, 0.86, "sway", 0.9, "palm-b"));
    layers.push(layer("dune", 3, 50, 86, 1, "still", 0, "dune-near"));
    layers.push(layer("bush", 3, 30 + jitter(6), 82, 1, "still", 0, "bush-a"));
    layers.push(layer("bush", 3, 68 + jitter(6), 84, 0.9, "still", 0, "bush-b"));
    if (safeIndex > 0) {
      layers.push(layer("lantern", 3, 10 + jitter(2), 46, 1, "flicker", 0.2, "lantern"));
    }
    return { direction, id: `${direction}-${safeIndex}`, sceneIndex: safeIndex, sceneCount: safeCount, ...palette, layers };
  }

  if (direction === "night-gouache") {
    layers.push(layer("star", 1, 12, 14, 1, "twinkle", 0, "star-a"));
    layers.push(layer("star", 1, 26, 24, 0.8, "twinkle", 0.6, "star-b"));
    layers.push(layer("star", 1, 40, 12, 0.9, "twinkle", 1.2, "star-c"));
    layers.push(layer("star", 1, 58, 20, 1, "twinkle", 1.8, "star-d"));
    layers.push(layer("star", 1, 74, 12, 0.7, "twinkle", 2.4, "star-e"));
    layers.push(layer("star", 1, 88, 22, 0.9, "twinkle", 3, "star-f"));
    layers.push(layer("moon", 1, 72 + phase * 8, 18, 1, "still", 0, "moon"));
    layers.push(layer("mountain", 1, 50, 64, 1, "still", 0, "mountain-far"));
    layers.push(layer("mountain", 2, 30 + jitter(8), 72, 0.9, "still", 0, "mountain-mid"));
    layers.push(layer("tent", 2, 34 + phase * 16, 70, 1, "still", 0, "tent"));
    layers.push(layer("campfire", 3, 48 + phase * 10, 82, 1, "flicker", 0, "campfire"));
    layers.push(layer("palm", 3, 78 + jitter(4), 76, 0.9, "sway", 0, "palm-silhouette"));
    layers.push(layer("bird", 2, 56 + jitter(4), 30, 0.7, "float", 0.8, "night-bird"));
    return { direction, id: `${direction}-${safeIndex}`, sceneIndex: safeIndex, sceneCount: safeCount, ...palette, layers };
  }

  layers.push(layer("sun", 1, 24 + phase * 52, 22 + jitter(3), 0.9, "still", 0, "sun"));
  layers.push(layer("cloud", 1, 34 + jitter(6), 18, 0.8, "drift", 0, "cloud-a"));
  layers.push(layer("cloud", 1, 70 + jitter(6), 26, 0.65, "drift", 4, "cloud-b"));
  layers.push(layer("hill", 1, 50, 68, 1, "still", 0, "hill-far"));
  layers.push(layer("house", 2, 30 + phase * 14, 66, 1, "still", 0, "house"));
  layers.push(layer("tree", 2, 70 + jitter(5), 66, 1, "sway", 0, "tree"));
  layers.push(layer("hill", 3, 50, 88, 1, "still", 0, "hill-near"));
  layers.push(layer("path", 3, 46, 100, 1, "still", 0, "path"));
  layers.push(layer("bush", 3, 18 + jitter(4), 84, 0.9, "still", 0, "bush-a"));
  layers.push(layer("bush", 3, 84 + jitter(4), 86, 0.8, "still", 0, "bush-b"));
  layers.push(layer("bird", 2, 44 + phase * 18, 34, 0.9, "float", 0.5, "bird"));
  if (safeIndex > 0) {
    layers.push(layer("lantern", 3, 56 + jitter(4), 56, 0.8, "flicker", 0.3, "lantern"));
  }
  return { direction, id: `${direction}-${safeIndex}`, sceneIndex: safeIndex, sceneCount: safeCount, ...palette, layers };
}

/** Human-readable stage descriptor used only for assistive hints. */
export function storyStageLabel(spec: StoryStageSpec): string {
  const anchors: Record<KidsArtDirection, string> = {
    "paper-diorama": "كثبان ورقية ونخيل وفانوس",
    "night-gouache": "ليل عميق ونجوم وخيمة ونار هادئة",
    "story-clay": "تلال طينية وبيت وشجرة ودرب",
  };
  return `${anchors[spec.direction]} — مشهد زخرفي بلا أشخاص (${spec.sceneIndex + 1} من ${spec.sceneCount})`;
}
