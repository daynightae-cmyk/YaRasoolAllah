/**
 * world-assets — lazy loader for the living-world GLB props.
 *
 * The seven static animal/nature models under
 * `/assets/3d/living-world/` are described by `manifest.json` (SHA-256
 * verified in `scripts/world-assets.test.ts`). This service:
 *
 * - loads the manifest at most once per session,
 * - imports `GLTFLoader` and `MeshoptDecoder` dynamically so neither the
 *   Three.js engine nor the meshopt decoder ever enters the entry bundle,
 * - limits concurrent GLB downloads to two,
 * - caches a decoded prototype per asset id and returns clones,
 * - honours `?worldProps=off` and an AbortSignal for unmounts.
 */

export interface WorldAssetManifestEntry {
  id: string;
  file: string;
  sourceFile: string;
  sourceSha256: string;
  sha256: string;
  bytes: number;
  sourceBytes: number;
  triangles: number;
  animations: number;
  skins: number;
  static: boolean;
  targetHeight: number;
  rights: string;
  religiousSafety: string;
  license: string;
  attribution: string;
  collider: { type: string };
  scenes: string[];
  lod: string[];
}

export interface WorldAssetManifest {
  version: number;
  generatedAt: string;
  source: string;
  pipeline: string;
  assets: WorldAssetManifestEntry[];
}

export const WORLD_PROPS_DISABLED_KEY = "worldProps";

export function worldPropsDisabled(search: string = typeof window === "undefined" ? "" : window.location.search): boolean {
  const query = new URLSearchParams(search);
  if (query.get(WORLD_PROPS_DISABLED_KEY) === "off") return true;
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage?.getItem(WORLD_PROPS_DISABLED_KEY) === "off";
  } catch {
    return false;
  }
}

let manifestPromise: Promise<WorldAssetManifest> | null = null;

export function loadWorldAssetManifest(): Promise<WorldAssetManifest> {
  if (!manifestPromise) {
    manifestPromise = fetch("/assets/3d/living-world/manifest.json")
      .then((response) => {
        if (!response.ok) throw new Error(`living-world manifest HTTP ${response.status}`);
        return response.json() as Promise<WorldAssetManifest>;
      })
      .catch((error: unknown) => {
        manifestPromise = null;
        throw error;
      });
  }
  return manifestPromise;
}

export function manifestEntry(manifest: WorldAssetManifest, id: string): WorldAssetManifestEntry | undefined {
  return manifest.assets.find((asset) => asset.id === id);
}

type MeshoptDecoderModule = typeof import("three/examples/jsm/libs/meshopt_decoder.module.js");
type MeshoptDecoder = MeshoptDecoderModule extends { MeshoptDecoder: infer D } ? D : never;

type Loaders = {
  GLTFLoader: typeof import("three/examples/jsm/loaders/GLTFLoader.js").GLTFLoader;
  meshoptDecoder: MeshoptDecoder;
};

let loadersPromise: Promise<Loaders> | null = null;

async function getLoaders(): Promise<Loaders> {
  if (!loadersPromise) {
    loadersPromise = Promise.all([
      import("three/examples/jsm/loaders/GLTFLoader.js"),
      import("three/examples/jsm/libs/meshopt_decoder.module.js"),
    ]).then(([gltfModule, meshoptModule]) => ({
      GLTFLoader: gltfModule.GLTFLoader,
      meshoptDecoder: meshoptModule.MeshoptDecoder,
    }));
  }
  return loadersPromise;
}

/**
 * Single shared GLTFLoader entry point for every GLB in the living world
 * (world-assets prototypes + the optional ambient loader). One decoder
 * (Meshopt), one dynamic import path — no competing loader stack.
 */
export async function loadWorldGltf(url: string): Promise<{
  scene: import("three").Group;
  animations: import("three").AnimationClip[];
}> {
  const { GLTFLoader, meshoptDecoder } = await getLoaders();
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(meshoptDecoder);
  return loader.loadAsync(url);
}

const prototypeCache = new Map<string, Promise<import("three").Object3D>>();
const inFlight = new Set<Promise<unknown>>();
export const MAX_CONCURRENT_LOADS = 2;

/**
 * Concurrency gate for living-world GLB downloads.
 *
 * W1 (2026-12-19) fix: waiting slots must NOT inherit a sibling's rejection.
 * The previous `Promise.race(inFlight)` let one failing asset (e.g. the
 * runtime-invalid horse-trot container) throw its error into unrelated queued
 * loads, which then "failed" without ever hitting the network. Settled
 * shadows keep the slot accounting exact while isolating failures.
 * Exported for the isolation contract test (scripts/world-asset-inventory.test.ts).
 */
export async function gateConcurrent<T>(task: () => Promise<T>): Promise<T> {
  while (inFlight.size >= MAX_CONCURRENT_LOADS) {
    await Promise.race([...inFlight].map((pending) => pending.then(() => undefined, () => undefined)));
  }
  const promise = task();
  inFlight.add(promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(promise);
  }
}

export async function loadWorldAssetPrototype(
  entry: WorldAssetManifestEntry,
  signal?: AbortSignal,
): Promise<import("three").Object3D> {
  const cached = prototypeCache.get(entry.id);
  if (cached) return cached;

  const promise = gateConcurrent(async () => {
    if (signal?.aborted) throw new DOMException("aborted", "AbortError");
    const gltf = await loadWorldGltf(entry.file);
    // Detach the scene graph root: callers own the clone lifecycle.
    return gltf.scene;
  }).then((scene) => {
    if (signal?.aborted) {
      throw new DOMException("aborted", "AbortError");
    }
    return scene;
  });

  prototypeCache.set(entry.id, promise);
  promise.catch(() => {
    // A failed download must not poison the cache entry forever.
    if (prototypeCache.get(entry.id) === promise) prototypeCache.delete(entry.id);
  });
  return promise;
}

export function releaseWorldAssetCaches(): void {
  prototypeCache.clear();
}
