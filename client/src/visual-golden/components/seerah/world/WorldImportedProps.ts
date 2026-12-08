/**
 * WorldImportedProps — owner-supplied 3D props inside the living worlds.
 *
 * Two real, optimized assets are shipped from `client/public/assets/3d/seerah`:
 * the camel guide and the carved relief-map table. They are authored props,
 * not historical claims: the camel is a friendly environmental guide, and the
 * table carries an illustrative relief map — never a surveyed cartographic
 * dataset. No people, no prophetic depiction, no invented inscription.
 *
 * Runtime rules:
 * - Every file is fetched at most once per mounted world session; clones share
 *   the prototype's geometry and materials.
 * - A load is always optional. If the network or decoder fails, the procedural
 *   world stays exactly as it was; nothing throws.
 * - The cache is reference-counted: leaving the last world releases the GPU
 *   memory instead of holding two textures for the rest of the session.
 * - Motion is procedural object movement (a breathing sway and a slow head-turn
 *   of the whole body). The GLBs contain no skeleton and no animation clips, and
 *   this module never claims otherwise.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type {
  ImportedPropKind,
  WorldCollisionShape,
  WorldImportedPropConfig,
} from "./world-types";
import { sampleTerrainHeight } from "./WorldTerrain";

export type { ImportedPropKind, WorldImportedPropConfig };

export interface WorldImportedPropsStats {
  requested: number;
  loaded: number;
  failed: number;
}

export interface WorldImportedPropsBuild {
  group: THREE.Group;
  collisionShapes: WorldCollisionShape[];
  stats: WorldImportedPropsStats;
  update(delta: number, elapsed: number): void;
  setReducedMotion(reduced: boolean): void;
  dispose(): void;
}

const ASSETS: Record<ImportedPropKind, { url: string; label: string }> = {
  camel: {
    url: "/assets/3d/seerah/guide-camel.glb",
    label: "camel guide",
  },
  "atlas-table": {
    url: "/assets/3d/seerah/atlas-table.glb",
    label: "relief map table",
  },
};

interface CacheEntry {
  promise: Promise<THREE.Object3D>;
  object?: THREE.Object3D;
  disposed: boolean;
}

const loader = new GLTFLoader();
const cache = new Map<string, CacheEntry>();
let mountedWorlds = 0;

function disposeObject(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      // Textures are owned by the material; dispose every map exactly once.
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

/**
 * Load (or reuse) one prototype and normalize its origin to the ground centre.
 * The normalization happens once, on the shared prototype, so every instance
 * stands on the terrain with no per-clone bounding-box work.
 */
function loadPrototype(url: string): Promise<THREE.Object3D> {
  const existing = cache.get(url);
  if (existing) return existing.promise;

  const entry: CacheEntry = {
    promise: Promise.resolve(new THREE.Object3D()),
    disposed: false,
  };

  entry.promise = loader
    .loadAsync(url)
    .then((gltf) => {
      const root = gltf.scene;
      root.name = `imported-${url.split("/").pop() ?? "asset"}`;
      root.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.castShadow = true;
        object.receiveShadow = true;
        object.frustumCulled = true;
      });

      const box = new THREE.Box3().setFromObject(root);
      if (!box.isEmpty()) {
        const centre = box.getCenter(new THREE.Vector3());
        root.position.x -= centre.x;
        root.position.z -= centre.z;
        root.position.y -= box.min.y;
      }

      entry.object = root;
      if (entry.disposed) disposeObject(root);
      return root;
    })
    .catch((error: unknown) => {
      cache.delete(url);
      throw error;
    });

  cache.set(url, entry);
  return entry.promise;
}

/** Release the cache once the last world that used it has been disposed. */
function releaseCache(): void {
  mountedWorlds = Math.max(0, mountedWorlds - 1);
  if (mountedWorlds > 0) return;
  for (const entry of cache.values()) {
    entry.disposed = true;
    if (entry.object) disposeObject(entry.object);
  }
  cache.clear();
}

interface CamelMotion {
  anchor: THREE.Group;
  baseY: number;
  baseYaw: number;
  phase: number;
}

export interface WorldImportedPropsOptions {
  shadowsEnabled: boolean;
  /** Called once per settled asset so the host can publish evidence. */
  onSettled?: (stats: WorldImportedPropsStats) => void;
}

export function createWorldImportedProps(
  configs: readonly WorldImportedPropConfig[],
  ground: THREE.Mesh,
  options: WorldImportedPropsOptions,
): WorldImportedPropsBuild {
  mountedWorlds += 1;

  const group = new THREE.Group();
  group.name = "world-imported-props";
  const collisionShapes: WorldCollisionShape[] = [];
  const camels: CamelMotion[] = [];
  const stats: WorldImportedPropsStats = {
    requested: configs.length,
    loaded: 0,
    failed: 0,
  };

  let reducedMotion = false;
  let disposed = false;

  for (const config of configs) {
    const asset = ASSETS[config.kind];
    if (!asset) continue;

    const x = config.position.x;
    const z = config.position.z;
    const baseY = sampleTerrainHeight(ground, x, z);
    const yaw = config.yaw ?? 0;

    const anchor = new THREE.Group();
    anchor.name = `imported-prop-${config.id}`;
    anchor.position.set(x, baseY, z);
    anchor.rotation.y = yaw;
    group.add(anchor);

    if (config.kind === "camel") {
      camels.push({ anchor, baseY, baseYaw: yaw, phase: x * 0.37 + z * 0.11 });
      collisionShapes.push({
        type: "cylinder",
        center: new THREE.Vector3(x, baseY + 0.9, z),
        radiusTop: 0.62,
        radiusBottom: 0.72,
        height: 1.8,
      });
    } else {
      collisionShapes.push({
        type: "box",
        center: new THREE.Vector3(x, baseY + 0.55, z),
        size: new THREE.Vector3(2.05, 1.1, 1.45),
        rotation: new THREE.Euler(0, yaw, 0),
      });
    }

    loadPrototype(asset.url)
      .then((prototype) => {
        if (disposed) return;
        const instance = prototype.clone(true);
        const scale = config.scale ?? 1;
        instance.scale.setScalar(scale);
        instance.name = `imported-${config.id}`;
        anchor.add(instance);
        stats.loaded += 1;
        options.onSettled?.({ ...stats });
        if (config.kind === "camel") {
          const box = new THREE.Box3().setFromObject(instance);
          console.info(
            `[world] ${asset.label} "${config.id}" loaded (${box.max.y.toFixed(2)}m tall)`,
          );
        }
      })
      .catch((error: unknown) => {
        if (disposed) return;
        stats.failed += 1;
        options.onSettled?.({ ...stats });
        // A missing prop is never fatal: the procedural scene remains the truth.
        console.warn(`[world] ${asset.label} unavailable`, error);
      });
  }

  const shadowEnabled = options.shadowsEnabled;

  return {
    group,
    collisionShapes,
    stats,
    update(_delta: number, elapsed: number) {
      if (disposed || reducedMotion || camels.length === 0) return;
      for (const camel of camels) {
        // Procedural idle: a shallow breath lift and a slow, small head sweep.
        // No skeletal clip exists in this asset, and none is claimed.
        camel.anchor.position.y = camel.baseY + Math.sin(elapsed * 1.05 + camel.phase) * 0.012;
        camel.anchor.rotation.y = camel.baseYaw + Math.sin(elapsed * 0.31 + camel.phase) * 0.018;
        camel.anchor.rotation.z = Math.sin(elapsed * 0.83 + camel.phase) * 0.0035;
      }
    },
    setReducedMotion(reduced: boolean) {
      reducedMotion = reduced;
      if (!reduced) return;
      for (const camel of camels) {
        camel.anchor.position.y = camel.baseY;
        camel.anchor.rotation.y = camel.baseYaw;
        camel.anchor.rotation.z = 0;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        // Geometry and materials are owned by the shared prototype cache.
        object.castShadow = Boolean(shadowEnabled);
      });
      group.removeFromParent();
      group.clear();
      releaseCache();
    },
  };
}
