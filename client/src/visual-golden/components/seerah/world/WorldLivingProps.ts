/**
 * WorldLivingProps — static GLB animals and palms inside the living worlds.
 *
 * Seven manifest-verified static meshes from `client/public/assets/3d/living-world`
 * (see that folder's README for provenance and rights). Integration rules from
 * the Living World Asset Contract:
 *
 * - Static props only: the GLBs carry 0 animations and 0 skins, and this module
 *   never creates an AnimationMixer. The only motion is the same shallow
 *   breathing lift WorldImportedProps uses, suppressed under reduced motion.
 * - Loading is lazy, optional and fail-safe: if a file or the meshopt decoder
 *   is unavailable, the procedural world stays exactly as it was.
 * - `?worldProps=off` (query or localStorage) skips the module entirely.
 * - Colliders: none — every placement sits off the walking paths and far from
 *   interaction anchors, so a prop can never trap the first-person controller.
 */
import * as THREE from "three";
import type { WorldCollisionShape, WorldLivingPropConfig } from "./world-types";
import type { WorldProfileTier } from "./world-graphics-profile";
import { sampleTerrainHeight } from "./WorldTerrain";
import {
  loadWorldAssetManifest,
  manifestEntry,
  loadWorldAssetPrototype,
  worldPropsDisabled,
} from "../../../services/world-assets";

// W1 (2026-12-19): the LOD policy itself lives in the dependency-free
// living-prop-lod module so it stays contract-testable without a GPU; this
// module only wires it to the live scene graph.
import {
  LIVING_PROP_LOD_INTERVAL_SECONDS,
  resolveLivingPropLod,
} from "./living-prop-lod";

export { resolveLivingPropLod };
export type { LivingPropLodState } from "./living-prop-lod";

export interface WorldLivingPropsStats {
  requested: number;
  loaded: number;
  failed: number;
}

export interface WorldLivingPropsBuild {
  group: THREE.Group;
  collisionShapes: WorldCollisionShape[];
  stats: WorldLivingPropsStats;
  update(delta: number, elapsed: number): void;
  setReducedMotion(reduced: boolean): void;
  dispose(): void;
}

export interface WorldLivingPropsOptions {
  shadowsEnabled: boolean;
  /**
   * Camera position provider for distance LOD. When absent (tests, headless
   * builds) the LOD pass is skipped and every prop stays visible exactly as
   * before — loading behaviour never depends on the camera.
   */
  getCameraPosition?: () => THREE.Vector3;
  /** World graphics tier that selects the LOD distance thresholds. */
  lodTier?: WorldProfileTier;
  onSettled?: (stats: WorldLivingPropsStats) => void;
}

interface LivingPropLodTarget {
  anchor: THREE.Group;
  /** Set once the prototype clone has been attached to the anchor. */
  instance: THREE.Object3D | null;
}

interface PropMotion {
  anchor: THREE.Group;
  baseY: number;
  phase: number;
}

export function createWorldLivingProps(
  configs: readonly WorldLivingPropConfig[],
  ground: THREE.Mesh,
  options: WorldLivingPropsOptions,
): WorldLivingPropsBuild {
  const group = new THREE.Group();
  group.name = "world-living-props";
  const collisionShapes: WorldCollisionShape[] = [];
  const motions: PropMotion[] = [];
  const lodTargets: LivingPropLodTarget[] = [];
  let lodTimer = LIVING_PROP_LOD_INTERVAL_SECONDS;
  const stats: WorldLivingPropsStats = {
    requested: worldPropsDisabled() ? 0 : configs.length,
    loaded: 0,
    failed: 0,
  };

  let reducedMotion = false;
  let disposed = false;

  if (!worldPropsDisabled() && configs.length > 0) {
    void loadWorldAssetManifest()
      .then((manifest) => {
        if (disposed) return;
        for (const config of configs) {
          const asset = manifestEntry(manifest, config.kind);
          if (!asset || !asset.static || asset.animations !== 0 || asset.skins !== 0) {
            // A manifest without the static marker is a broken manifest: skip
            // rather than risk animating what the contract froze.
            stats.failed += 1;
            options.onSettled?.({ ...stats });
            continue;
          }
          const x = config.position.x;
          const z = config.position.z;
          const baseY = sampleTerrainHeight(ground, x, z);
          const anchor = new THREE.Group();
          anchor.name = `living-prop-${config.id}`;
          anchor.position.set(x, baseY, z);
          anchor.rotation.y = config.yaw ?? 0;
          group.add(anchor);
          motions.push({ anchor, baseY, phase: x * 0.41 + z * 0.13 });
          const lodTarget: LivingPropLodTarget = { anchor, instance: null };
          lodTargets.push(lodTarget);

          loadWorldAssetPrototype(asset)
            .then((prototype) => {
              if (disposed) return;
              const instance = prototype.clone(true);
              // Normalize every model to a real-world height from the manifest.
              const box = new THREE.Box3().setFromObject(instance);
              const height = box.isEmpty() ? 1 : box.max.y - box.min.y;
              const scale = height > 0 ? asset.targetHeight / height : 1;
              instance.scale.setScalar(scale);
              instance.name = `living-${config.id}`;
              instance.traverse((object) => {
                if (object instanceof THREE.Mesh) {
                  object.castShadow = options.shadowsEnabled;
                  object.receiveShadow = true;
                  object.frustumCulled = true;
                }
              });
              anchor.add(instance);
              lodTarget.instance = instance;
              stats.loaded += 1;
              options.onSettled?.({ ...stats });
            })
            .catch((error: unknown) => {
              if (disposed) return;
              anchor.removeFromParent();
              stats.failed += 1;
              options.onSettled?.({ ...stats });
              // A missing prop is never fatal: the procedural scene remains the truth.
              console.warn(`[world] living prop "${config.id}" unavailable`, error);
            });
        }
      })
      .catch((error: unknown) => {
        if (disposed) return;
        console.warn("[world] living-world manifest unavailable", error);
        // The manifest never resolved, so every requested prop failed to
        // load — report that truthfully instead of leaving failed at 0.
        stats.failed = stats.requested;
        options.onSettled?.({ ...stats });
      });
  }

  return {
    group,
    collisionShapes,
    stats,
    update(_delta: number, elapsed: number) {
      if (disposed) return;
      if (!reducedMotion) {
        for (const motion of motions) {
          motion.anchor.position.y = motion.baseY + Math.sin(elapsed * 0.5 + motion.phase) * 0.005;
        }
      }
      // Distance LOD (visibility + shadow tiers). Runs on its own slow clock,
      // independently of reduced motion: culling is a budget policy, not an
      // animation. Without a camera provider nothing is culled.
      lodTimer += _delta;
      const getCameraPosition = options.getCameraPosition;
      if (lodTimer < LIVING_PROP_LOD_INTERVAL_SECONDS || !getCameraPosition || lodTargets.length === 0) return;
      lodTimer = 0;
      const cameraPosition = getCameraPosition();
      const tier = options.lodTier ?? "high";
      for (const target of lodTargets) {
        const state = resolveLivingPropLod(cameraPosition.distanceTo(target.anchor.position), tier);
        target.anchor.visible = state.visible;
        if (target.instance) target.instance.castShadow = state.castShadow && options.shadowsEnabled;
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
    },
  };
}
