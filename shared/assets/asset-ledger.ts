/**
 * Asset ledger schema (P04, spec §16.3/§16.7/§16.8).
 *
 * The ledger is the canonical machine-readable registry for every shipped
 * asset: canonical identity, file and source hashes, provenance, validation
 * report, scene-safety state, lifecycle and the
 * scenes that use it. It is engine-neutral and may be imported by the client
 * (e.g. the asset source-notes view), so this module never touches the filesystem or
 * the renderer.
 *
 * This extends — it does not replace — the existing runtime loader manifest at
 * `client/public/assets/3d/living-world/manifest.json`; the validator
 * (`scripts/asset-ledger-validation.ts`) cross-checks the two.
 */
import { z } from "zod";

export const ASSET_LEDGER_SCHEMA_VERSION = "1.0.0" as const;

/** §16.3 asset classes with an owner and a spec template. */
export const ASSET_CLASSES = [
  "human",
  "animal",
  "vegetation",
  "terrain-material",
  "architecture",
  "prop",
  "equipment",
  "effect",
  "animation-clip",
] as const;
export type AssetClass = (typeof ASSET_CLASSES)[number];
export const assetClassSchema = z.enum(ASSET_CLASSES);

/** §16.7 lifecycle states. */
export const ASSET_LIFECYCLE_STATES = ["draft", "candidate", "accepted", "deprecated", "rejected"] as const;
export type AssetLifecycle = (typeof ASSET_LIFECYCLE_STATES)[number];
export const assetLifecycleSchema = z.enum(ASSET_LIFECYCLE_STATES);

/** Scene-safety state: anonymous ordinary people are allowed; prophets and sacred figures are never depicted. */
export const RELIGIOUS_SAFETY_STATES = ["NO_PROPHET_DEPICTION", "REVIEW_REQUIRED", "PROHIBITED_SACRED_DEPICTION"] as const;
export const religiousSafetySchema = z.enum(RELIGIOUS_SAFETY_STATES);

export const ASSET_FORMATS = ["glb", "gltf", "ktx2", "hdr", "exr", "wav", "ogg", "mp3", "png", "webp"] as const;
export const assetFormatSchema = z.enum(ASSET_FORMATS);

/**
 * Known biological species, per §9.2 starting taxonomy. Species are declared on
 * living assets; the validator rejects an unknown species so inventories cannot
 * drift into invented creatures.
 */
export const ANIMAL_SPECIES = [
  "arabian-horse",
  "horse",
  "camel-dromedary",
  "donkey",
  "goat",
  "sheep",
  "cattle",
] as const;
export const PLANT_SPECIES = ["date-palm", "acacia", "tamarisk", "sidr"] as const;
export const KNOWN_SPECIES: readonly string[] = [...ANIMAL_SPECIES, ...PLANT_SPECIES];

const localIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "expected a lowercase kebab-case id");

const hex64 = z.string().regex(/^[0-9a-f]{64}$/, "expected a lowercase SHA-256 hex digest");

export const assetProvenanceSchema = z
  .object({
    /** Tool or supplier: a DCC, a marketplace author, or a generative provider. */
    provider: z.string().min(1),
    /** Model or product version, when the provider is generative. */
    model: z.string().min(1).nullable(),
    /** Real generation/task id where applicable; null when not recorded. */
    taskId: z.string().min(1).nullable(),
    /** Original URL the asset was obtained from; null when not applicable. */
    sourceUrl: z.string().min(1).nullable(),
    /** ISO date of acquisition, or null when not recorded. */
    acquiredAt: z.string().min(1).nullable(),
    toolVersions: z.record(z.string(), z.string().min(1)),
  })
  .strict();

export type AssetProvenance = z.infer<typeof assetProvenanceSchema>;

export const assetValidationReportSchema = z
  .object({
    gltf: z.enum(["pass", "fail", "unchecked"]),
    checkedAt: z.string().min(1).nullable(),
    notes: z.string().min(1),
  })
  .strict();

export const assetLedgerEntrySchema = z
  .object({
    id: localIdSchema,
    assetClass: assetClassSchema,
    lifecycle: assetLifecycleSchema,
    format: assetFormatSchema,
    /** Deployed, served path (local to the site). */
    file: z.string().min(1),
    /** Authoring/staging source relative path. */
    sourceFile: z.string().min(1),
    sha256: hex64,
    sourceSha256: hex64,
    bytes: z.number().int().nonnegative(),
    sourceBytes: z.number().int().nonnegative(),
    triangles: z.number().int().nonnegative(),
    animations: z.number().int().nonnegative(),
    skins: z.number().int().nonnegative(),
    static: z.boolean(),
    targetHeight: z.number().positive(),
    unitScale: z.literal("meters"),
    religiousSafety: religiousSafetySchema,
    /** Human models must be anonymous and never visually dominant. */
    humanIdentity: z.enum(["anonymous"]).optional(),
    humanProminence: z.enum(["ordinary", "distant", "prominent"]).optional(),
    attribution: z.string().min(1),
    /** Declared biological species for living assets; null otherwise. */
    species: z.string().min(1).nullable(),
    provenance: assetProvenanceSchema,
    /** Id of the structured source asset this was baked/derived from. */
    derivedFrom: z.string().min(1).nullable(),
    collider: z.object({ type: z.string().min(1) }).strict(),
    lod: z.array(z.string().min(1)),
    scenes: z.array(localIdSchema),
    validation: assetValidationReportSchema,
  })
  .strict();

export type AssetLedgerEntry = z.infer<typeof assetLedgerEntrySchema>;

export const assetLedgerSchema = z
  .object({
    schemaVersion: z.literal(ASSET_LEDGER_SCHEMA_VERSION),
    generatedAt: z.string().min(1),
    note: z.string().min(1).optional(),
    assets: z.array(assetLedgerEntrySchema),
  })
  .strict();

export type AssetLedger = z.infer<typeof assetLedgerSchema>;

export interface ParsedAssetLedger {
  ledger: AssetLedger | null;
  errors: string[];
}

/** Parse a raw ledger, returning every schema error (never throwing). */
export function parseAssetLedger(raw: unknown): ParsedAssetLedger {
  const result = assetLedgerSchema.safeParse(raw);
  if (result.success) return { ledger: result.data, errors: [] };
  const errors = result.error.issues.map((issue) => `${issue.path.join(".") || "<root>"}: ${issue.message}`);
  return { ledger: null, errors };
}

/** Assets blocked by technical validation, scene-safety review or lifecycle. */
export function blockedAssets(ledger: AssetLedger): AssetLedgerEntry[] {
  return ledger.assets.filter(
    (asset) =>
      asset.religiousSafety !== "NO_PROPHET_DEPICTION" ||
      asset.lifecycle === "rejected" ||
      asset.lifecycle === "deprecated" ||
      asset.validation.gltf !== "pass" ||
      (asset.assetClass === "human" &&
        (asset.humanIdentity !== "anonymous" ||
          (asset.humanProminence !== "ordinary" && asset.humanProminence !== "distant"))),
  );
}

/** True when an asset is technically validated and respects scene-safety rules. */
export function isShippable(asset: AssetLedgerEntry): boolean {
  return (
    (asset.lifecycle === "accepted" || asset.lifecycle === "candidate") &&
    asset.religiousSafety === "NO_PROPHET_DEPICTION" &&
    asset.validation.gltf === "pass" &&
    (asset.assetClass !== "human" ||
      (asset.humanIdentity === "anonymous" &&
        (asset.humanProminence === "ordinary" || asset.humanProminence === "distant")))
  );
}
