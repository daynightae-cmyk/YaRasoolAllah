/**
 * Scene-owned subject index (P03a).
 *
 * A scene package publishes a set of stable subjects — anchors (stations,
 * landmarks, interactions, life entities, audio zones), population groups,
 * props and camera anchors. The subject index is the authoritative, immutable
 * list of those IDs for one scene.
 *
 * This module is deliberately structural: it does not import the scene manifest
 * schema or any renderer type. The scene layer adapts a `SceneManifest` into
 * `SceneSubjectDescriptor[]` (see
 * `client/src/visual-golden/components/seerah/world/subject-index-adapter.ts`) so
 * the dependency direction stays `scene -> history`, never the reverse.
 */
import {
  makeStableId,
  parseStableId,
  StableIdError,
  StableIdRegistry,
  type RegisteredStableId,
} from "./stable-id.js";

export const SCENE_SUBJECT_CATEGORIES = ["anchor", "group", "prop", "camera"] as const;
export type SceneSubjectCategory = (typeof SCENE_SUBJECT_CATEGORIES)[number];

export interface SceneSubjectDescriptor {
  category: SceneSubjectCategory;
  sceneId: string;
  /** Stable local id inside the scene package (kebab-case). */
  localId: string;
  /** Human-readable purpose, recorded for audit. */
  label: string;
}

export interface SceneSubject extends SceneSubjectDescriptor {
  /** `category:sceneId:localId`. */
  id: string;
}

/** Canonical scene subject ID: `category:sceneId:localId`. */
export function sceneSubjectId(category: SceneSubjectCategory, sceneId: string, localId: string): string {
  return makeStableId(category, sceneId, localId);
}

function toSubject(descriptor: SceneSubjectDescriptor): SceneSubject {
  if (!SCENE_SUBJECT_CATEGORIES.includes(descriptor.category)) {
    throw new StableIdError(`unknown scene subject category "${descriptor.category}"`);
  }
  return { ...descriptor, id: sceneSubjectId(descriptor.category, descriptor.sceneId, descriptor.localId) };
}

/**
 * Immutable, category-aware index of one scene's subjects. Construction rejects
 * duplicate IDs and normalises each entry to its canonical stable ID.
 */
export class SceneSubjectIndex {
  private readonly byId = new Map<string, SceneSubject>();

  constructor(readonly sceneId: string, descriptors: readonly SceneSubjectDescriptor[]) {
    for (const descriptor of descriptors) {
      if (descriptor.sceneId !== sceneId) {
        throw new StableIdError(
          `subject "${descriptor.localId}" declares scene "${descriptor.sceneId}" but belongs to index "${sceneId}"`,
        );
      }
      const subject = toSubject(descriptor);
      if (this.byId.has(subject.id)) {
        throw new StableIdError(`duplicate scene subject ID "${subject.id}"`);
      }
      this.byId.set(subject.id, subject);
    }
  }

  get size(): number {
    return this.byId.size;
  }

  has(id: string): boolean {
    return this.byId.has(id);
  }

  get(id: string): SceneSubject | undefined {
    return this.byId.get(id);
  }

  ids(): string[] {
    return [...this.byId.keys()].sort();
  }

  subjects(): SceneSubject[] {
    return this.ids().map((id) => this.byId.get(id)!);
  }

  byCategory(category: SceneSubjectCategory): SceneSubject[] {
    return this.subjects().filter((subject) => subject.category === category);
  }

  /** Resolve a subject by category + local id (used to build bindings safely). */
  resolve(category: SceneSubjectCategory, localId: string): SceneSubject {
    const id = sceneSubjectId(category, this.sceneId, localId);
    const subject = this.byId.get(id);
    if (!subject) throw new StableIdError(`scene "${this.sceneId}" has no ${category} subject "${localId}"`);
    return subject;
  }

  /** Register every subject in a registry so permanence can be asserted. */
  registerInto(registry: StableIdRegistry): void {
    for (const subject of this.subjects()) {
      registry.register(subject.id, { label: subject.label, sceneId: this.sceneId });
    }
  }
}

/** Verify a stable ID is a scene subject of the expected scene. */
export function isSceneSubjectOf(id: string, sceneId: string): boolean {
  try {
    const parts = parseStableId(id);
    if (!SCENE_SUBJECT_CATEGORIES.includes(parts.category as SceneSubjectCategory)) return false;
    return parts.segments[0] === sceneId;
  } catch {
    return false;
  }
}

export type { RegisteredStableId };
