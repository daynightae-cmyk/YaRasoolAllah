/**
 * WorldImportedProps — owner-supplied 3D props inside the living worlds.
 *
 * Two real, optimized assets are shipped from `client/public/assets/3d/seerah`:
 *
 * - `atlas-table.glb` — a carved wooden relief-map table (1.8 MB, WebP
 *   textures). It stands at the Badr camp as an inspectable living atlas.
 * - `oasis-palace.glb` — the owner-supplied stone palace scan, decimated to
 *   190k triangles, baked with cavity ambient occlusion and sandstone vertex
 *   colour, then Draco-compressed to 0.8 MB. It anchors the Khaybar oasis.
 *
 * Neither asset is a historical claim: the palace is an artistic
 * reconstruction of the kind of architecture the sources describe (never a
 * surveyed plan of a named fort), and the table's relief map is illustrative.
 * No prop depicts a person, a companion or a prophet.
 *
 * Runtime rules:
 * - Every file is fetched at most once per mounted world session; clones share
 *   the prototype's geometry and materials.
 * - A load is always optional. If the network or decoder fails, the procedural
 *   world stays exactly as it was; nothing throws.
 * - The cache is reference-counted: leaving the last world releases the GPU
 *   memory instead of holding two textures for the rest of the session.
 * - Motion is procedural object movement (a breathing sway). The GLBs contain
 *   no skeleton and no animation clips, and this module never claims otherwise.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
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

interface AssetSpec {
  url: string;
  label: string;
  /** Authored model height in metres before `scale` is applied. */
  authoredHeight: number;
  /** Footprint (width × depth) in metres before `scale`. */
  authoredFootprint: [number, number];
  /** Footprint offset of the model centre from the anchor, in metres. */
  anchorOffset?: [number, number];
  draco?: boolean;
}

const ASSETS: Record<ImportedPropKind, AssetSpec> = {
  "atlas-table": {
    url: "/assets/3d/seerah/atlas-table.glb",
    label: "relief map table",
    authoredHeight: 1.04,
    authoredFootprint: [1.9, 1.27],
  },
  "oasis-palace": {
    url: "/assets/3d/seerah/oasis-palace.glb",
    label: "oasis palace",
    authoredHeight: 0.7,
    authoredFootprint: [1.6, 1.89],
    draco: true,
  },
};

interface CacheEntry {
  promise: Promise<THREE.Object3D>;
  object?: THREE.Object3D;
  disposed: boolean;
}

let loader: GLTFLoader | null = null;
let dracoLoader: DRACOLoader | null = null;
const cache = new Map<string, CacheEntry>();
let mountedWorlds = 0;

function getLoader(): GLTFLoader {
  if (loader) return loader;
  loader = new GLTFLoader();
  dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath("/draco/");
  loader.setDRACOLoader(dracoLoader);
  return loader;
}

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
 * Load (or reuse) one prototype and normalize its origin to the ground
 * centre. The normalization happens once, on the shared prototype, so every
 * instance stands on the terrain with no per-clone bounding-box work.
 */
function loadPrototype(url: string): Promise<THREE.Object3D> {
  const existing = cache.get(url);
  if (existing) return existing.promise;

  const entry: CacheEntry = {
    promise: Promise.resolve(new THREE.Object3D()),
    disposed: false,
  };

  const activeLoader = getLoader();
  entry.promise = activeLoader
    .loadAsync(url)
    .then((gltf) => {
      const root = gltf.scene;
      root.name = `imported-${url.split("/").pop() ?? "asset"}`;
      root.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.castShadow = true;
        object.receiveShadow = true;
        object.frustumCulled = true;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (!(material instanceof THREE.MeshStandardMaterial)) continue;
          // The scans carry their sandstone in vertex colours; keep them and
          // let the scene light do the rest.
          material.vertexColors = true;
          material.roughness = Math.max(0.7, material.roughness);
          material.metalness = 0;
          material.needsUpdate = true;
        }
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

interface PropMotion {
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

/**
 * Brand adaptation for the scanned compound: two emerald standards with a
 * gold band, hung on the gate facade.
 *
 * Sizes are real metres and the placement is derived from the *scaled*
 * footprint, so the cloth always sits against the gate wall instead of
 * floating above the compound. The owner's geometry is never touched.
 */
function addGateBanners(anchor: THREE.Group, scale: number, footprint: [number, number]): void {
  const bannerGroup = new THREE.Group();
  bannerGroup.name = "oasis-palace-banners";
  const cloth = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#0f5b4a"),
    roughness: 0.85,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#e8c547"),
    roughness: 0.42,
    metalness: 0.55,
  });

  const width = footprint[0] * scale;
  const depth = footprint[1] * scale;
  // The gate bay is the middle of the front (deepest) side. Two banners hang
  // either side of the opening, their feet just above the courtyard floor.
  const bannerWidth = Math.max(0.5, width * 0.075);
  const bannerHeight = Math.max(1.1, Math.min(3.4, depth * 0.22));
  const top = bannerHeight + 0.5;
  const z = depth / 2 + 0.04;
  for (const sign of [-1, 1]) {
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(bannerWidth, bannerHeight), cloth);
    banner.position.set(sign * width * 0.11, bannerHeight / 2 + 0.25, z);
    banner.rotation.y = sign * 0.05;
    banner.castShadow = true;
    bannerGroup.add(banner);

    const band = new THREE.Mesh(new THREE.PlaneGeometry(bannerWidth, bannerHeight * 0.12), trim);
    band.position.set(sign * width * 0.11, top - bannerHeight * 0.12, z + 0.01);
    band.rotation.y = sign * 0.05;
    bannerGroup.add(band);
  }
  anchor.add(bannerGroup);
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
  const motions: PropMotion[] = [];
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
    // The authored models are normalised to a real-world height: the palace
    // becomes a 9 m courtyard complex, the table a waist-high map desk.
    const scale = config.scale ?? (config.kind === "atlas-table" ? 1 : 9 / asset.authoredHeight);

    const anchor = new THREE.Group();
    anchor.name = `imported-prop-${config.id}`;
    anchor.position.set(x, baseY, z);
    anchor.rotation.y = yaw;
    group.add(anchor);

    if (config.kind === "atlas-table") {
      collisionShapes.push({
        type: "box",
        center: new THREE.Vector3(x, baseY + 0.55 * scale, z),
        size: new THREE.Vector3(1.9 * scale, 1.1 * scale, 1.27 * scale),
        rotation: new THREE.Euler(0, yaw, 0),
      });
    } else {
      // The palace walls block the visitor; the courtyard floor stays open.
      const [width, depth] = asset.authoredFootprint;
      const halfWidth = (width * scale) / 2;
      const halfDepth = (depth * scale) / 2;
      const wall = 1.1;
      // The asset is normalised to a 9 m compound; the collider must use that
      // same real-world height, not the authored unit height.
      const wallHeight = asset.authoredHeight * scale * 0.9;
      const walls: Array<[number, number, number, number]> = [
        [0, halfDepth - wall / 2, width * scale, wall],
        [0, -halfDepth + wall / 2, width * scale, wall],
        [halfWidth - wall / 2, 0, wall, depth * scale],
        [-halfWidth + wall / 2, 0, wall, depth * scale],
      ];
      for (const [lx, lz, sx, sz] of walls) {
        const cos = Math.cos(yaw);
        const sin = Math.sin(yaw);
        // `sx`/`sz` are already in metres (the authored footprint has been
        // multiplied by `scale` once). Multiplying by `scale` again produced
        // 260 m walls that ejected the player from the whole oasis.
        collisionShapes.push({
          type: "box",
          center: new THREE.Vector3(x + lx * cos + lz * sin, baseY + wallHeight / 2, z - lx * sin + lz * cos),
          size: new THREE.Vector3(sx, wallHeight, sz),
          rotation: new THREE.Euler(0, yaw, 0),
        });
      }
    }

    motions.push({ anchor, baseY, baseYaw: yaw, phase: x * 0.37 + z * 0.11 });

    loadPrototype(asset.url)
      .then((prototype) => {
        if (disposed) return;
        const instance = prototype.clone(true);
        instance.scale.setScalar(scale);
        instance.name = `imported-${config.id}`;
        anchor.add(instance);
        if (config.kind === "oasis-palace") {
          addGateBanners(anchor, scale, asset.authoredFootprint);
        }
        stats.loaded += 1;
        options.onSettled?.({ ...stats });
        console.info(`[world] ${asset.label} "${config.id}" loaded`);
      })
      .catch((error: unknown) => {
        if (disposed) return;
        stats.failed += 1;
        options.onSettled?.({ ...stats });
        // A missing prop is never fatal: the procedural scene remains the truth.
        console.warn(`[world] ${asset.label} unavailable`, error);
      });
  }

  return {
    group,
    collisionShapes,
    stats,
    update(_delta: number, elapsed: number) {
      if (disposed || reducedMotion) return;
      for (const motion of motions) {
        // A shallow breathing lift keeps the imported props alive without
        // pretending they are animated characters.
        motion.anchor.position.y = motion.baseY + Math.sin(elapsed * 0.55 + motion.phase) * 0.006;
      }
    },
    setReducedMotion(reduced: boolean) {
      reducedMotion = reduced;
      if (!reduced) return;
      for (const motion of motions) {
        motion.anchor.position.y = motion.baseY;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      group.clear();
      releaseCache();
    },
  };
}
