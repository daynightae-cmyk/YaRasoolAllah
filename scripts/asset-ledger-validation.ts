/**
 * Asset ledger validator (P04, spec §16.8).
 *
 * Loads the ledger, verifies each GLB headlessly (glTF 2.0 container, hashes,
 * triangle/animation/skin parity, allowed extensions), enforces licence and
 * religious-safety gates, checks species and scene compatibility, and
 * cross-checks the existing runtime manifest so the two cannot drift.
 *
 * Returns every error instead of throwing; `scripts/validate-asset-ledger.ts`
 * turns a non-empty error list into a non-zero exit for CI.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";import {
  ANIMAL_SPECIES,
  KNOWN_SPECIES,
  PLANT_SPECIES,
  blockedAssets,
  parseAssetLedger,
  type AssetLedger,
} from "../shared/assets/asset-ledger";
import { buildLicenseIndex, parseLicenseFile, reviewLicense } from "../shared/assets/licensing";
const ALLOWED_GLB_EXTENSIONS = new Set(["EXT_meshopt_compression", "EXT_texture_webp", "KHR_mesh_quantization"]);

export interface AssetValidationOptions {
  repositoryRoot: string;
  sceneIds: ReadonlySet<string>;
  /** Optional scene packages to cross-check living-prop kinds against. */
  scenePackages?: Array<{ sceneId: string; livingPropKinds: string[] }>;
  /** Optional runtime loader manifest path relative to client/public. */
  runtimeManifestPath?: string;
  /** Optional licence snapshot store (spec §17); when provided it is enforced. */
  licenseFile?: unknown;
}

export interface AssetValidationResult {
  errors: string[];
  recordCount: number;
  blocked: string[];
  byLifecycle: Record<string, number>;
}

interface GlbSummary {
  triangles: number;
  animations: number;
  skins: number;
  extensionsRequired: string[];
}

function readGlb(file: string): GlbSummary {
  const buf = readFileSync(file);
  if (buf.subarray(0, 4).toString("latin1") !== "glTF") throw new Error("missing glTF magic");
  if (buf.readUInt32LE(4) !== 2) throw new Error("not glTF version 2");
  const jsonLen = buf.readUInt32LE(12);
  if (buf.subarray(16, 20).toString("latin1") !== "JSON") throw new Error("first chunk is not JSON");
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8")) as {
    meshes?: Array<{ primitives?: Array<{ indices?: number }> }>;
    accessors?: Array<{ count?: number }>;
    animations?: unknown[];
    skins?: unknown[];
    extensionsRequired?: string[];
  };
  let triangles = 0;
  for (const mesh of json.meshes ?? []) {
    for (const primitive of mesh.primitives ?? []) {
      const indices = json.accessors?.[primitive.indices ?? -1];
      if (indices?.count) triangles += Math.floor(indices.count / 3);
    }
  }
  return {
    triangles,
    animations: (json.animations ?? []).length,
    skins: (json.skins ?? []).length,
    extensionsRequired: json.extensionsRequired ?? [],
  };
}

function isLocalServedPath(file: string): boolean {
  if (!file.startsWith("/assets/")) return false;
  if (/^[a-z]:[\\/]/i.test(file) || file.startsWith("http")) return false;
  return true;
}

export function validateAssetLedger(raw: unknown, options: AssetValidationOptions): AssetValidationResult {
  const errors: string[] = [];
  const { repositoryRoot, sceneIds } = options;
  const parsed = parseAssetLedger(raw);
  if (!parsed.ledger) {
    return { errors: parsed.errors, recordCount: 0, blocked: [], byLifecycle: {} };
  }
  const ledger: AssetLedger = parsed.ledger;

  const seen = new Set<string>();
  const byId = new Map<string, AssetLedger["assets"][number]>();
  for (const asset of ledger.assets) {
    if (seen.has(asset.id)) errors.push(`asset id "${asset.id}" is duplicated`);
    seen.add(asset.id);
    byId.set(asset.id, asset);
  }

  const publicRoot = join(repositoryRoot, "client", "public");

  // Licence store (§17). When supplied, every asset's licenceId must resolve,
  // the snapshot file must exist and match its hash, and the terms must allow
  // public web delivery.
  let licenseIndex: ReturnType<typeof buildLicenseIndex> | null = null;
  if (options.licenseFile !== undefined) {
    try {
      const licenseFile = parseLicenseFile(options.licenseFile);
      for (const license of licenseFile.licenses) {
        const snapshotPath = join(repositoryRoot, license.snapshotFile);
        if (!existsSync(snapshotPath)) {
          errors.push(`license "${license.licenseId}": snapshot file missing (${license.snapshotFile})`);
        } else {
          // Hash the canonical LF-normalised bytes so the pin is stable across
          // Windows/macOS/Linux checkouts (see .gitattributes).
          const normalised = readFileSync(snapshotPath).toString("utf8").replace(/\r\n/g, "\n");
          const sha = createHash("sha256").update(Buffer.from(normalised, "utf8")).digest("hex");
          if (sha !== license.snapshotSha256) errors.push(`license "${license.licenseId}": snapshot sha256 mismatch`);
        }
        for (const finding of reviewLicense(license)) {
          errors.push(`license "${license.licenseId}": ${finding.code} — ${finding.detail}`);
        }
      }
      licenseIndex = buildLicenseIndex(licenseFile);
    } catch (error) {
      errors.push((error as Error).message);
    }
  }
  for (const asset of ledger.assets) {
    const where = `asset "${asset.id}"`;

    if (!isLocalServedPath(asset.file)) errors.push(`${where}: file must start with /assets/ and be local`);
    if (/^(K:|http)/i.test(asset.sourceFile)) errors.push(`${where}: sourceFile must be a relative staging path`);

    const diskPath = join(publicRoot, asset.file.replace(/^\//, ""));
    if (!existsSync(diskPath)) {
      errors.push(`${where}: file is missing on disk (${asset.file})`);
    } else {
      const bytes = statSync(diskPath).size;
      if (bytes !== asset.bytes) errors.push(`${where}: byte size drift (manifest ${asset.bytes}, disk ${bytes})`);
      const sha = createHash("sha256").update(readFileSync(diskPath)).digest("hex");
      if (sha !== asset.sha256) errors.push(`${where}: sha256 mismatch`);
      try {
        const glb = readGlb(diskPath);
        if (glb.triangles !== asset.triangles) errors.push(`${where}: triangle drift (ledger ${asset.triangles}, file ${glb.triangles})`);
        if (glb.animations !== asset.animations) errors.push(`${where}: animation count drift`);
        if (glb.skins !== asset.skins) errors.push(`${where}: skin count drift`);
        for (const extension of glb.extensionsRequired) {
          if (!ALLOWED_GLB_EXTENSIONS.has(extension)) errors.push(`${where}: unsupported required extension ${extension}`);
        }
      } catch (error) {
        errors.push(`${where}: invalid GLB (${(error as Error).message})`);
      }
    }

    // Licence + religious-safety gates (§17 / §44).
    if (asset.rights !== "FULLY_CLEARED" && asset.lifecycle !== "rejected") {
      errors.push(`${where}: rights are ${asset.rights}; only FULLY_CLEARED assets may ship`);
    }
    if (asset.assetClass === "human") {
      errors.push(`${where}: human assets must not depict people; the scene policy is no_people`);
    }
    if (asset.religiousSafety !== "CLEAN_NO_DEPICTION" && asset.lifecycle !== "rejected") {
      errors.push(`${where}: religious safety is ${asset.religiousSafety}`);
    }

    // Species compatibility (§9.2).
    if (asset.assetClass === "animal") {
      if (!asset.species) errors.push(`${where}: animal asset must declare a species`);
      else if (!(ANIMAL_SPECIES as readonly string[]).includes(asset.species)) errors.push(`${where}: unknown animal species "${asset.species}"`);
    } else if (asset.assetClass === "vegetation") {
      if (!asset.species) errors.push(`${where}: vegetation asset must declare a species`);
      else if (!(PLANT_SPECIES as readonly string[]).includes(asset.species)) errors.push(`${where}: unknown plant species "${asset.species}"`);
    } else if (asset.species !== null && !KNOWN_SPECIES.includes(asset.species)) {
      errors.push(`${where}: unknown species "${asset.species}"`);
    }

    // Scene compatibility.
    if (asset.scenes.length === 0) errors.push(`${where}: must be used by at least one scene`);
    for (const sceneId of asset.scenes) {
      if (!sceneIds.has(sceneId)) errors.push(`${where}: references unknown scene "${sceneId}"`);
    }

    // Derived-asset provenance (§P.1).
    if (asset.derivedFrom && !byId.has(asset.derivedFrom)) {
      errors.push(`${where}: derivedFrom "${asset.derivedFrom}" does not resolve to a ledger asset`);
    }

    // Licence reference (§17): never inferred, always recorded.
    if (licenseIndex) {
      if (!licenseIndex.get(asset.licenseId)) {
        errors.push(`${where}: licenseId "${asset.licenseId}" does not resolve in the licence store`);
      }
    }

    // Lifecycle gating.
    if (asset.lifecycle === "accepted" && asset.validation.gltf !== "pass") {
      errors.push(`${where}: lifecycle accepted requires a passing glTF validation`);
    }
  }

  // Cross-check the runtime loader manifest so the two cannot drift.
  const runtimeManifestPath = options.runtimeManifestPath ?? "assets/3d/living-world/manifest.json";
  const manifestFile = join(publicRoot, runtimeManifestPath);
  if (existsSync(manifestFile)) {
    const runtime = JSON.parse(readFileSync(manifestFile, "utf8")) as {
      assets: Array<{ id: string; sha256: string; bytes: number; triangles: number; animations: number; skins: number; file: string }>;
    };
    for (const entry of runtime.assets) {
      const ledgerEntry = byId.get(entry.id);
      if (!ledgerEntry) {
        errors.push(`runtime manifest asset "${entry.id}" has no ledger entry`);
        continue;
      }
      if (ledgerEntry.sha256 !== entry.sha256) errors.push(`ledger/runtime drift for "${entry.id}": sha256`);
      if (ledgerEntry.bytes !== entry.bytes) errors.push(`ledger/runtime drift for "${entry.id}": bytes`);
      if (ledgerEntry.triangles !== entry.triangles) errors.push(`ledger/runtime drift for "${entry.id}": triangles`);
      if (ledgerEntry.file !== entry.file) errors.push(`ledger/runtime drift for "${entry.id}": file path`);
    }
  } else {
    errors.push(`runtime manifest not found at ${runtimeManifestPath}`);
  }

  // Scene-package compatibility: on-screen living-prop kinds must be backed.
  for (const scenePackage of options.scenePackages ?? []) {
    for (const kind of scenePackage.livingPropKinds) {
      const backing = ledger.assets.find(
        (asset) => asset.id === kind && asset.scenes.includes(scenePackage.sceneId),
      );
      if (!backing) {
        errors.push(`scene "${scenePackage.sceneId}" living prop "${kind}" is not backed by a ledger asset in that scene`);
      }
    }
  }

  const byLifecycle: Record<string, number> = {};
  for (const asset of ledger.assets) byLifecycle[asset.lifecycle] = (byLifecycle[asset.lifecycle] ?? 0) + 1;

  return {
    errors,
    recordCount: ledger.assets.length,
    blocked: blockedAssets(ledger).map((asset) => asset.id),
    byLifecycle,
  };
}

/** Convenience: read + validate a ledger file. */
export function validateAssetLedgerFile(raw: unknown, options: AssetValidationOptions): AssetValidationResult {
  return validateAssetLedger(raw, options);
}
