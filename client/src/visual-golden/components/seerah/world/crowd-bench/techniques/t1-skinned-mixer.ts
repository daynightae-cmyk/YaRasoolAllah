/**
 * T1 — one SkinnedMesh per entity (spec §40.2).
 *
 * Each entity is a real `SkinnedMesh` clone (shared geometry, own Skeleton)
 * driven by its own `AnimationMixer`. This is the reference-fidelity path:
 * full skeletal articulation, per-entity blending, but CPU bone-matrix upload
 * and draw calls that scale linearly with the population.
 */
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { buildFixtureRig, type FixtureKind } from "../fixture-rig";
import { spawnTransform, type CrowdTechnique, type TechniqueContext } from "../technique";

export interface T1Options {
  fixture?: FixtureKind;
  /** Per-entity clip playback rate. */
  timeScale?: number;
  /** Extra mixer time scale variation to defeat lockstep (spec §11.4). */
  phaseJitter?: number;
}

export function createT1SkinnedMixer(options: T1Options = {}): CrowdTechnique {
  const fixtureKind = options.fixture ?? "humanoid";
  const timeScale = options.timeScale ?? 1;
  const phaseJitter = options.phaseJitter ?? 0.25;
  const prototype = buildFixtureRig(fixtureKind);
  const clip = prototype.clip;

  let scene: THREE.Scene | null = null;
  let context: TechniqueContext | null = null;
  const entities: Array<{ node: THREE.Object3D; mixer: THREE.AnimationMixer; action: THREE.AnimationAction }> = [];
  let population = 0;
  let clockMs = 0;

  function clear(): void {
    for (const entity of entities) {
      scene?.remove(entity.node);
      entity.mixer.stopAllAction();
      entity.mixer.uncacheRoot(entity.node);
      entity.node.traverse((child) => {
        if (child instanceof THREE.SkinnedMesh) child.skeleton.dispose();
      });
    }
    entities.length = 0;
    population = 0;
  }

  return {
    id: "T1",
    name: "SkinnedMesh per entity + AnimationMixer",
    init(nextContext) {
      context = nextContext;
      scene = nextContext.scene;
    },
    setPopulation(next) {
      if (!scene || !context) throw new Error("T1.init must run before setPopulation");
      if (next === population) return;
      clear();
      for (let index = 0; index < next; index += 1) {
        const clone = cloneSkinned(prototype.root) as THREE.Group;
        const transform = spawnTransform(context.seed, index, next, context.areaMeters);
        clone.position.set(transform.x, 0, transform.z);
        clone.rotation.y = transform.yaw;
        clone.traverse((child) => {
          if (child instanceof THREE.SkinnedMesh) child.castShadow = true;
        });
        scene.add(clone);
        const mixer = new THREE.AnimationMixer(clone);
        const action = mixer.clipAction(clip);
        action.play();
        action.time = (index * phaseJitter) % Math.max(0.001, clip.duration);
        entities.push({ node: clone, mixer, action });
      }
      population = next;
    },
    update(deltaMs, elapsedMs) {
      for (const entity of entities) entity.mixer.update((deltaMs / 1000) * timeScale);
      clockMs = elapsedMs;
    },
    objectCount() {
      return entities.length;
    },
    diagnostics() {
      return {
        technique: "T1",
        fixture: fixtureKind,
        boneCount: prototype.boneCount,
        vertexCount: prototype.vertexCount,
        clipDurationS: Number(clip.duration.toFixed(3)),
        elapsedMs: Math.round(clockMs),
      };
    },
    dispose() {
      clear();
      prototype.dispose();
    },
  };
}
