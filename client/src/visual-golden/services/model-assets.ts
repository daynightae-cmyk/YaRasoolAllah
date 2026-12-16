import * as THREE from "three";

export const MODELS_MANIFEST_URL = "/visual-golden/models/manifest.json";

export type ModelSubjectClass = "human" | "animal" | "cloth" | "prop";
export const MODEL_SUBJECT_CLASSES: readonly ModelSubjectClass[] = ["human", "animal", "cloth", "prop"];

export interface ModelAssetEntry {
  assetId: string;
  file: string;
  sha256: string;
  bytes: number;
  subjectClass: ModelSubjectClass;
  clips: string[];
  scaleMeters: number;
  religiousSafety: "NO_PROPHET_DEPICTION";
  humanIdentity?: "anonymous";
  humanProminence?: "ordinary" | "distant";
}

export interface ModelPack {
  packId: string;
  source: string;
  attribution: string;
  assets: ModelAssetEntry[];
}

export interface ModelsManifest {
  schemaVersion: 1;
  generatedWith: string;
  packs: ModelPack[];
}

export const EMPTY_MODELS_MANIFEST: ModelsManifest = {
  schemaVersion: 1,
  generatedWith: "seerah-world-asset-pipeline",
  packs: [],
};

const SHA256_HEX = /^[0-9a-f]{64}$/i;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidPack(pack: unknown): pack is ModelPack {
  return (
    isRecord(pack) &&
    isNonEmptyString(pack.packId) &&
    isNonEmptyString(pack.source) &&
    typeof pack.attribution === "string" &&
    Array.isArray(pack.assets)
  );
}

function isValidAsset(asset: unknown): asset is ModelAssetEntry {
  if (!isRecord(asset)) return false;

  const subjectClass = asset.subjectClass;
  if (
    !isNonEmptyString(asset.assetId) ||
    !isNonEmptyString(asset.file) ||
    typeof asset.sha256 !== "string" ||
    !SHA256_HEX.test(asset.sha256) ||
    typeof asset.bytes !== "number" ||
    !Number.isSafeInteger(asset.bytes) ||
    asset.bytes <= 0 ||
    typeof subjectClass !== "string" ||
    !(MODEL_SUBJECT_CLASSES as readonly string[]).includes(subjectClass) ||
    !Array.isArray(asset.clips) ||
    !asset.clips.every((clip) => typeof clip === "string") ||
    typeof asset.scaleMeters !== "number" ||
    !Number.isFinite(asset.scaleMeters) ||
    asset.scaleMeters <= 0 ||
    asset.religiousSafety !== "NO_PROPHET_DEPICTION"
  ) {
    return false;
  }

  // Person names or historical identities are never part of the model contract.
  if ("name" in asset || "personName" in asset || "historicalIdentity" in asset) return false;

  if (subjectClass === "human") {
    return (
      asset.humanIdentity === "anonymous" &&
      (asset.humanProminence === "ordinary" || asset.humanProminence === "distant")
    );
  }

  return true;
}

export function validateModelsManifest(raw: unknown): ModelsManifest | null {
  if (!isRecord(raw) || raw.schemaVersion !== 1 || !isNonEmptyString(raw.generatedWith) || !Array.isArray(raw.packs)) {
    return null;
  }

  const packs: ModelPack[] = [];
  for (const candidate of raw.packs) {
    if (!isValidPack(candidate)) continue;
    packs.push({
      packId: candidate.packId,
      source: candidate.source,
      attribution: candidate.attribution,
      assets: candidate.assets.filter(isValidAsset),
    });
  }

  return { schemaVersion: 1, generatedWith: raw.generatedWith, packs };
}

export interface ResolvedModelAsset {
  assetId: string;
  url: string;
  sha256: string;
  bytes: number;
  scaleMeters: number;
  clips: string[];
  subjectClass: ModelSubjectClass;
  packId: string;
  source: string;
  attribution: string;
}

export type WorldModelAssetOptIn = Partial<Record<ModelSubjectClass, readonly string[]>>;

/** Empty by default: each world opts into only the models used by its scenes. */
export const WORLD_MODEL_ASSET_OPT_IN: Record<string, WorldModelAssetOptIn> = {};

export function resolveAsset(
  worldId: string,
  subjectClass: ModelSubjectClass,
  manifest: ModelsManifest | null = loadedManifest,
  optIn: Record<string, WorldModelAssetOptIn> = WORLD_MODEL_ASSET_OPT_IN,
): ResolvedModelAsset | null {
  if (!manifest) return null;

  const accepted = optIn[worldId]?.[subjectClass];
  if (!accepted?.length) return null;
  const acceptedIds = new Set(accepted);

  for (const pack of manifest.packs) {
    for (const asset of pack.assets) {
      if (asset.subjectClass !== subjectClass || !acceptedIds.has(asset.assetId)) continue;

      return {
        assetId: asset.assetId,
        url: asset.file,
        sha256: asset.sha256,
        bytes: asset.bytes,
        scaleMeters: asset.scaleMeters,
        clips: asset.clips,
        subjectClass: asset.subjectClass,
        packId: pack.packId,
        source: pack.source,
        attribution: pack.attribution,
      };
    }
  }

  return null;
}

let loadedManifest: ModelsManifest | null = null;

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

export function setLoadedManifest(manifest: ModelsManifest | null): void {
  loadedManifest = manifest;
}

export interface ModelAssetLoader {
  load(url: string): Promise<THREE.Object3D>;
}

export async function loadAssetPrototype(
  asset: ResolvedModelAsset,
  loader: ModelAssetLoader,
): Promise<THREE.Object3D> {
  const prototype = await loader.load(asset.url);
  prototype.scale.setScalar(asset.scaleMeters > 0 ? asset.scaleMeters : 1);
  return prototype;
}

export function instancePrototype(prototype: THREE.Object3D, count: number): THREE.Object3D[] {
  const total = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const clones: THREE.Object3D[] = [];
  for (let index = 0; index < total; index += 1) clones.push(prototype.clone());
  return clones;
}
