/**
 * Licensed 3D model ingestion — fail-safe loader.
 *
 * This is the ingestion *path* described by
 * `docs/production-readiness/3D_ASSET_INTEGRATION_CONTRACT.md`. No asset,
 * mesh or license is fabricated here: the governed manifest ships **empty**,
 * and until a licensed pack lands every resolver returns `null` so the
 * procedural worlds stay byte-for-byte unchanged.
 *
 * Honesty / governance rules (inherited, never relaxed):
 * - A pack is usable only when its license metadata is present.
 * - An asset is usable only when `rightsState === "licensed_for_in_app_display"`,
 *   a valid `sha256` is recorded, the subject class is shippable
 *   (`animal` | `cloth` | `prop`) and `depiction === "no_people"`.
 * - Rider/cavalry figures are governance-gated OFF: they have no subject class
 *   here and can never resolve.
 * - A world must OPT IN to specific asset ids; an asset is never applied to a
 *   world implicitly. An unresolved asset keeps the procedural path.
 */
import * as THREE from "three";

/** The governed manifest, served from the client public tree. */
export const MODELS_MANIFEST_URL = "/visual-golden/models/manifest.json";

export type ModelSubjectClass = "animal" | "cloth" | "prop";

/** The only subject classes this loader recognises as shippable. */
export const MODEL_SUBJECT_CLASSES: readonly ModelSubjectClass[] = ["animal", "cloth", "prop"];

export interface ModelAssetEntry {
  assetId: string;
  file: string;
  sha256: string;
  bytes: number;
  subjectClass: ModelSubjectClass;
  clips: string[];
  scaleMeters: number;
  depiction: "no_people";
  rightsState: string;
}

export interface ModelPack {
  packId: string;
  license: string;
  licenseUrl: string;
  attribution: string;
  source: string;
  assets: ModelAssetEntry[];
}

export interface ModelsManifest {
  schemaVersion: 1;
  generatedWith: string;
  packs: ModelPack[];
}

/** The shipped, governed manifest content — empty until a licensed pack lands. */
export const EMPTY_MODELS_MANIFEST: ModelsManifest = {
  schemaVersion: 1,
  generatedWith: "licensed pack ingestion",
  packs: [],
};

const SHA256_HEX = /^[0-9a-f]{64}$/i;
const RIGHTS_STATE_REQUIRED = "licensed_for_in_app_display";

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A pack is valid only when its license metadata is present and non-empty. */
function isValidPack(pack: unknown): pack is ModelPack {
  if (!isRecord(pack)) return false;
  return (
    isNonEmptyString(pack.packId)
    && isNonEmptyString(pack.license)
    && isNonEmptyString(pack.licenseUrl)
    && isNonEmptyString(pack.attribution)
    && isNonEmptyString(pack.source)
    && Array.isArray(pack.assets)
  );
}

/**
 * An asset is valid only when every §5 gate passes. Any other value — a wrong
 * or missing rights state, a missing/invalid `sha256`, an unshippable subject
 * class (e.g. a rider), or a depiction that is not `no_people` — makes it
 * FAIL CLOSED (ignored), never fail open.
 */
function isValidAsset(asset: unknown): asset is ModelAssetEntry {
  if (!isRecord(asset)) return false;
  const subjectClass = asset.subjectClass;
  return (
    isNonEmptyString(asset.assetId)
    && isNonEmptyString(asset.file)
    && isNonEmptyString(asset.sha256)
    && SHA256_HEX.test(asset.sha256)
    && typeof asset.bytes === "number"
    && Number.isFinite(asset.bytes)
    && asset.bytes >= 0
    && typeof subjectClass === "string"
    && (MODEL_SUBJECT_CLASSES as readonly string[]).includes(subjectClass)
    && Array.isArray(asset.clips)
    && asset.clips.every((clip) => typeof clip === "string")
    && typeof asset.scaleMeters === "number"
    && Number.isFinite(asset.scaleMeters)
    && asset.scaleMeters > 0
    && asset.depiction === "no_people"
    && asset.rightsState === RIGHTS_STATE_REQUIRED
  );
}

/**
 * Validate a raw manifest. Returns `null` when the top-level shape is wrong
 * (an invalid manifest); otherwise it returns a manifest containing only the
 * valid packs and, within them, only the valid assets.
 */
export function validateModelsManifest(raw: unknown): ModelsManifest | null {
  if (!isRecord(raw)) return null;
  if (raw.schemaVersion !== 1) return null;
  if (!isNonEmptyString(raw.generatedWith)) return null;
  if (!Array.isArray(raw.packs)) return null;

  const packs: ModelPack[] = [];
  for (const candidate of raw.packs) {
    if (!isValidPack(candidate)) continue;
    const assets = candidate.assets.filter(isValidAsset);
    packs.push({
      packId: candidate.packId,
      license: candidate.license,
      licenseUrl: candidate.licenseUrl,
      attribution: candidate.attribution,
      source: candidate.source,
      assets,
    });
  }
  return { schemaVersion: 1, generatedWith: raw.generatedWith, packs };
}

/** A resolved, usable asset (the fields a world needs to load + instance it). */
export interface ResolvedModelAsset {
  assetId: string;
  url: string;
  sha256: string;
  scaleMeters: number;
  clips: string[];
  subjectClass: ModelSubjectClass;
  packId: string;
  license: string;
  licenseUrl: string;
  attribution: string;
  source: string;
}

/** A world's opt-in: the asset ids it accepts, per subject class. */
export type WorldModelAssetOptIn = Partial<Record<ModelSubjectClass, readonly string[]>>;

/**
 * The per-world opt-in registry. Empty by default: no world accepts any asset,
 * so the procedural path is used everywhere until a world is deliberately wired.
 */
export const WORLD_MODEL_ASSET_OPT_IN: Record<string, WorldModelAssetOptIn> = {};

/**
 * Resolve the first valid asset a world accepts for a subject class, or `null`.
 * Fail-safe: a null/empty manifest, no opt-in, or no matching valid asset all
 * return `null`, so the caller keeps its procedural behaviour.
 */
export function resolveAsset(
  worldId: string,
  subjectClass: ModelSubjectClass,
  manifest: ModelsManifest | null = loadedManifest,
  optIn: Record<string, WorldModelAssetOptIn> = WORLD_MODEL_ASSET_OPT_IN,
): ResolvedModelAsset | null {
  if (!manifest) return null;
  const accepted = optIn[worldId]?.[subjectClass];
  if (!accepted || accepted.length === 0) return null;
  const acceptedIds = new Set(accepted);
  for (const pack of manifest.packs) {
    for (const asset of pack.assets) {
      if (asset.subjectClass !== subjectClass) continue;
      if (!acceptedIds.has(asset.assetId)) continue;
      return {
        assetId: asset.assetId,
        url: asset.file,
        sha256: asset.sha256,
        scaleMeters: asset.scaleMeters,
        clips: asset.clips,
        subjectClass: asset.subjectClass,
        packId: pack.packId,
        license: pack.license,
        licenseUrl: pack.licenseUrl,
        attribution: pack.attribution,
        source: pack.source,
      };
    }
  }
  return null;
}

let loadedManifest: ModelsManifest | null = null;

/**
 * Read and validate the governed manifest once. Returns the validated manifest
 * (which may legitimately contain zero packs) or `null` when it cannot be read
 * or is malformed. Never throws.
 */
export async function loadModelsManifest(
  fetchImpl: typeof fetch | undefined = typeof fetch === "function" ? fetch : undefined,
): Promise<ModelsManifest | null> {
  if (typeof fetchImpl !== "function") return null;
  try {
    const response = await fetchImpl(MODELS_MANIFEST_URL);
    if (!response.ok) return null;
    loadedManifest = validateModelsManifest(await response.json());
    return loadedManifest;
  } catch {
    loadedManifest = null;
    return null;
  }
}

/** Test seam: set the cached manifest directly. */
export function setLoadedManifest(manifest: ModelsManifest | null): void {
  loadedManifest = manifest;
}

/* ------------------------------ Loading ---------------------------------- */

/** Minimal loader seam so the module never hard-depends on GLTFLoader. */
export interface ModelAssetLoader {
  load(url: string): Promise<THREE.Object3D>;
}

/**
 * Load an asset prototype exactly once and apply its authored scale. The
 * caller instances it with `instancePrototype`, so the URL is fetched a single
 * time and every clone shares the prototype's geometry and materials.
 */
export async function loadAssetPrototype(
  asset: ResolvedModelAsset,
  loader: ModelAssetLoader,
): Promise<THREE.Object3D> {
  const prototype = await loader.load(asset.url);
  prototype.scale.setScalar(asset.scaleMeters > 0 ? asset.scaleMeters : 1);
  return prototype;
}

/** Instance a loaded prototype `count` times (clones share geometry). */
export function instancePrototype(prototype: THREE.Object3D, count: number): THREE.Object3D[] {
  const total = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const clones: THREE.Object3D[] = [];
  for (let index = 0; index < total; index += 1) clones.push(prototype.clone());
  return clones;
}