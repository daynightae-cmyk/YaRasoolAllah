/**
 * Eye of the Witness — P02 scene graph disposal.
 *
 * The world's subsystems register their own cleanups, and the render bridge
 * verifies that every registration ran. This traversal is the final backstop:
 * anything still attached to the scene when it is torn down is released here,
 * so a future subsystem that forgets to register a cleanup cannot silently
 * retain GPU buffers for the lifetime of the page.
 *
 * Three.js disposal is idempotent: disposing an already-disposed geometry,
 * material or texture fires no second renderer release.
 */

import * as THREE from "three";

export interface SceneGraphDisposalSummary {
  objects: number;
  geometries: number;
  materials: number;
  textures: number;
}

type Renderable = THREE.Object3D & {
  geometry?: THREE.BufferGeometry;
  material?: THREE.Material | THREE.Material[];
};

function collectTextures(material: THREE.Material, textures: Set<THREE.Texture>): void {
  for (const value of Object.values(material)) {
    if (value instanceof THREE.Texture) textures.add(value);
  }
  const uniforms = (material as THREE.ShaderMaterial).uniforms;
  if (uniforms && typeof uniforms === "object") {
    for (const uniform of Object.values(uniforms)) {
      const value = (uniform as { value?: unknown } | null)?.value;
      if (value instanceof THREE.Texture) textures.add(value);
    }
  }
}

/** Release every geometry, material and attached texture reachable from `root`. */
export function disposeSceneGraph(root: THREE.Object3D): SceneGraphDisposalSummary {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  let objects = 0;

  root.traverse((object) => {
    objects += 1;
    const renderable = object as Renderable;
    if (renderable.geometry) geometries.add(renderable.geometry);
    const material = renderable.material;
    if (Array.isArray(material)) {
      for (const entry of material) if (entry) materials.add(entry);
    } else if (material) {
      materials.add(material);
    }
  });

  for (const material of materials) collectTextures(material, textures);
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
  root.clear();

  return {
    objects,
    geometries: geometries.size,
    materials: materials.size,
    textures: textures.size,
  };
}
