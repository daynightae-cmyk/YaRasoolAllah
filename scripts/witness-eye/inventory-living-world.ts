/**
 * W1 (2026-12-19) — living-world GLB inventory.
 *
 * Produces the authoritative inventory for `client/public/assets/3d/living-world`:
 *
 * 1. every GLB on disk is hashed (SHA-256) and parsed as a glTF 2.0 container
 *    (triangles, animations, skins, meshes, materials, images, extensions,
 *    vertical bounds);
 * 2. the runtime manifest, the canonical ledger and the disk are cross-checked
 *    three ways (hash, bytes, file path, scene assignments);
 * 3. TECH_VALID (structural/technical verdict) and VISUAL_FIT (visual review
 *    verdict from the dated audit evidence) are reported as SEPARATE fields —
 *    a technically valid model is not automatically visually fitted, and a
 *    manifest entry is never counted as usage;
 * 4. the placement matrix maps every declared (asset, scene) pair to
 *    placed / awaiting <unit> / skipped <reason> using the real registry;
 * 5. GLB-048 (the truncated, quarantined model) is confirmed absent from the
 *    shipped inventory; its recheck evidence is produced separately by
 *    scripts/witness-eye/recheck-glb-048.mjs.
 *
 * Usage:
 *   npx tsx scripts/witness-eye/inventory-living-world.ts \
 *     [--out docs/evidence/world-living-20261219/w1/inventory.json]
 */
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { WORLD_SCENES } from "../../client/src/visual-golden/components/seerah/world/WorldSceneRegistry";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LIVING_WORLD_DIR = join(repoRoot, "client", "public", "assets", "3d", "living-world");
const MANIFEST_PATH = join(LIVING_WORLD_DIR, "manifest.json");
const LEDGER_PATH = join(repoRoot, "assets", "ledger.json");
const VISUAL_AUDIT_PATH = join(repoRoot, "docs/evidence/witness-eye-20261216/asset-audit/visual.json");
const KAABA_BUILD_EVIDENCE = join(repoRoot, "docs/evidence/witness-eye-20261218/kaaba/kaaba-derivative-build.json");
const P0_08_CONTRACT = join(repoRoot, "artifacts/production-audit-20261210/07_LIVING_WORLD_ASSET_CONTRACT.md");
const GLB_048_SHA = "5f6375aabcac769f1754ae0b16f44b84dee23083ce0e715d9126fc53f6ba9176";

/** The seven P0-08 staging props (NVIDIA TRELLIS generated, pre-import-audit). */
const STAGING_IDS = new Set(["arabian-horse", "horse-foal", "camel-dromedary", "donkey", "goat", "sheep", "date-palm"]);

interface GlbStructure {
  ok: boolean;
  error?: string;
  version?: number;
  /** declared GLB totalLength minus the actual file size (0 = consistent). */
  headerLengthDelta?: number;
  /** Exact replay of the three.js GLTFBinaryExtension chunk walk (W1). */
  containerWalkOk?: boolean;
  containerWalkError?: string;
  triangles?: number;
  animations?: number;
  skins?: number;
  meshes?: number;
  materials?: number;
  images?: number;
  extensionsRequired?: string[];
  boundsMinY?: number;
  boundsMaxY?: number;
}

/**
 * Exact simulation of the three.js GLTFBinaryExtension GLB walk
 * (GLTFLoader.js: chunkContentsLength = header.length - 12; the loop reads
 * chunk headers until chunkIndex >= chunkContentsLength and constructs the
 * JSON chunk with `new Uint8Array(data, 12 + chunkIndex, chunkLength)`).
 * A header that over-declares the file overruns the DataView at runtime and
 * throws RangeError — the horse-trot defect (W1, 2026-12-19).
 */
function simulateThreeJsContainerWalk(buf: Buffer): { ok: boolean; error?: string } {
  try {
    const headerView = new DataView(buf.buffer, buf.byteOffset, 12);
    const declared = headerView.getUint32(8, true);
    const dv = new DataView(buf.buffer, buf.byteOffset + 12, buf.byteLength - 12);
    const chunkContentsLength = declared - 12;
    let chunkIndex = 0;
    let jsonFound = false;
    while (chunkIndex < chunkContentsLength) {
      const chunkLength = dv.getUint32(chunkIndex, true);
      chunkIndex += 4;
      const chunkType = dv.getUint32(chunkIndex, true);
      chunkIndex += 4;
      if (chunkType === 0x4e4f534a) {
        // Mirrors `new Uint8Array(data, 12 + chunkIndex, chunkLength)` — the
        // constructor throws RangeError exactly like the runtime did.
        void new Uint8Array(buf.buffer, buf.byteOffset + 12 + chunkIndex, chunkLength);
        jsonFound = true;
      }
      chunkIndex += chunkLength;
    }
    return jsonFound ? { ok: true } : { ok: false, error: "JSON content not found" };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export interface InventoryFileRecord {
  path: string;
  bytes: number;
  sha256: string;
  classification: "shipped" | "staging-copy" | "unknown";
  structure: GlbStructure;
}

export interface InventoryAssetRecord {
  id: string;
  file: string;
  recordedSha256: string;
  actualSha256: string | null;
  hashMatch: boolean;
  bytesRecorded: number;
  bytesActual: number | null;
  bytesMatch: boolean;
  ledgerPresent: boolean;
  ledgerSync: boolean;
  tech: {
    valid: boolean;
    checks: Record<string, boolean>;
    notes: string[];
  };
  techValid: "TECH_VALID" | "TECH_INVALID";
  /** TECH_INVALID assets are runtime-quarantined: zero placements allowed. */
  quarantined: boolean;
  visualFit: {
    status: "PASS" | "FAIL" | "NOT_REVIEWED";
    basis: string;
    evidence: string[];
    notes: string;
  };
  visualFitVerdict: "VISUAL_FIT" | "VISUAL_NOT_FIT" | "VISUAL_NOT_REVIEWED";
  declaredScenes: string[];
  placedScenes: string[];
  lod: string[];
  targetHeight: number;
}

export interface InventoryPairRecord {
  scene: string;
  status: "placed" | "awaiting" | "skipped" | "quarantined";
  owner?: string;
  reason?: string;
  /** Registry placements for this pair (present when status = "placed"). */
  placements?: Array<{ propId: string; position: [number, number]; yaw?: number }>;
}

export interface LivingWorldInventory {
  capturedAt: string;
  sourceSha: string;
  manifestVersion: number;
  totals: {
    glbFilesOnDisk: number;
    shippedAssets: number;
    stagingCopies: number;
    unknownFiles: number;
    techValid: number;
    techInvalid: number;
    visualFitPass: number;
    visualNotReviewed: number;
    placementsRegistered: number;
    declaredPairs: number;
    placedPairs: number;
  };
  files: InventoryFileRecord[];
  assets: InventoryAssetRecord[];
  placementMatrix: Array<{
    id: string;
    declaredScenes: string[];
    placedScenes: string[];
    pairs: InventoryPairRecord[];
  }>;
  anomalies: {
    unknownFiles: string[];
    missingFiles: string[];
    hashDrift: string[];
    bytesDrift: string[];
    ledgerDrift: string[];
    techInvalid: string[];
    visualNotReviewed: string[];
    unplacedAssets: string[];
    undeclaredPlacements: string[];
    /** TECH_INVALID assets that must have zero placements. */
    quarantined: string[];
    quarantinedButPlaced: string[];
  };
}

function walkGlb(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkGlb(full));
    else if (entry.name.toLowerCase().endsWith(".glb")) out.push(full);
  }
  return out;
}

function sha256File(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

/** Structural glTF 2.0 parse — same reader contract as scripts/world-assets.test.ts. */
export function parseGlbStructure(file: string): GlbStructure {
  try {
    const buf = readFileSync(file);
    if (buf.subarray(0, 4).toString("latin1") !== "glTF") return { ok: false, error: "missing glTF magic" };
    const version = buf.readUInt32LE(4);
    if (version !== 2) return { ok: false, error: `glTF version ${version} (expected 2)` };
    // NOTE: the header totalLength is recorded but NOT a hard gate. Some
    // pipeline outputs (gltf-transform meshopt fallback batches) declare a
    // total length a few hundred bytes over the written file; the functional
    // question is whether the JSON chunk parses and the BIN chunk is complete
    // (checked below) and whether the asset loads at runtime (W1 load probe).
    const totalLength = buf.readUInt32LE(8);
    let offset = 12;
    let binChunkSeen = false;
    let json: {
      meshes?: Array<{ primitives?: Array<{ indices?: number; attributes?: { POSITION?: number } }> }>;
      accessors?: Array<{ count?: number; min?: number[]; max?: number[] }>;
      animations?: unknown[];
      skins?: unknown[];
      meshesList?: unknown;
      materials?: unknown[];
      images?: unknown[];
      extensionsRequired?: string[];
    } | null = null;
    while (offset + 8 <= buf.length) {
      const chunkLength = buf.readUInt32LE(offset);
      const chunkType = buf.subarray(offset + 4, offset + 8).toString("latin1");
      if (chunkType === "JSON") {
        json = JSON.parse(buf.subarray(offset + 8, offset + 8 + chunkLength).toString("utf8"));
      }
      if (chunkType === "BIN\0") {
        // The BIN chunk must be physically complete: a truncated BIN is the
        // GLB-048 failure mode and must never pass as TECH_VALID.
        binChunkSeen = true;
        const available = Math.min(chunkLength, buf.length - (offset + 8));
        if (available < chunkLength) {
          return { ok: false, error: `BIN chunk truncated: declared ${chunkLength}, available ${available}` };
        }
      }
      offset += 8 + chunkLength;
      if (offset > buf.length) return { ok: false, error: "chunk overruns container" };
    }
    if (!json) return { ok: false, error: "no JSON chunk" };
    if (!binChunkSeen) return { ok: false, error: "no BIN chunk" };
    let triangles = 0;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const mesh of json.meshes ?? []) {
      for (const prim of mesh.primitives ?? []) {
        const indices = json.accessors?.[prim.indices ?? -1];
        if (indices?.count) triangles += Math.floor(indices.count / 3);
        const position = json.accessors?.[prim.attributes?.POSITION ?? -1];
        if (position?.min && position?.max) {
          minY = Math.min(minY, position.min[1] ?? 0);
          maxY = Math.max(maxY, position.max[1] ?? 0);
        }
      }
    }
    const containerWalk = simulateThreeJsContainerWalk(buf);
    return {
      ok: true,
      version,
      headerLengthDelta: totalLength - buf.length,
      containerWalkOk: containerWalk.ok,
      containerWalkError: containerWalk.error,
      triangles,
      animations: (json.animations ?? []).length,
      skins: (json.skins ?? []).length,
      meshes: (json.meshes ?? []).length,
      materials: (json.materials ?? []).length,
      images: (json.images ?? []).length,
      extensionsRequired: json.extensionsRequired ?? [],
      boundsMinY: Number.isFinite(minY) ? minY : undefined,
      boundsMaxY: Number.isFinite(maxY) ? maxY : undefined,
    };
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}

const ALLOWED_EXTENSIONS = new Set(["EXT_meshopt_compression", "EXT_texture_webp", "KHR_mesh_quantization"]);

function pairStatus(assetId: string, sceneId: string): InventoryPairRecord {
  // W3 (2026-12-19) delivered: mud-house-arab and mud-house-square are now
  // placed in makkah-dwellings and makkah-lanes (connected neighborhoods).
  // W4–W10 (2026-12-19) delivered every remaining awaiting pair:
  //   makkah-fath (horse-brown-standing), desert-camp (camel-single),
  //   uhud-mountain (mud-house-arab + mud-house-square — grove farmstead),
  //   madinah-walk (mud-house-arab + mud-house-square),
  //   madinah-closing (mud-house-square + residential lane),
  //   khandaq-trench (mud-house-arab + mud-house-square + city-side quarter),
  //   badr-valley (camel-single + 4 horses, authored in the governed scene
  //   manifest; the shared livingPropSchema enum now covers them).
  //   badr-valley × mountain-terrain is skipped below: the GLB is a 175 m ×
  //   173 m terrain slab (targetHeight 26 m) — as wide as the entire 180 m
  //   scene bounds; placing it on the valley roofed the playable wadi. Badr's
  //   own authoredMountains already define its terrain.
  // Placed pairs never reach pairStatus. Only the documented skips remain
  // below; quarantined pairs are produced by the inventory loop itself.
  if (sceneId === "badr-valley" && assetId === "mountain-terrain") {
    return { scene: sceneId, status: "skipped", owner: "W8", reason: "the GLB is a 175 m × 173 m terrain slab (26 m high) on a 180 m scene; a runtime placement roofed the whole wadi. Badr's authoredMountains already define the terrain; W8 evidence shows the occluding placement and its removal." };
  }
  if (sceneId === "uhud-mountain" && (assetId === "mountain-terrain" || assetId === "rugged-mountain")) {
    return { scene: sceneId, status: "skipped", owner: "W8", reason: "the procedural Uhud massif (authoredMountains, 78 m) is the scene's identity; a GLB mountain would clash. W8 decides." };
  }
  if (sceneId === "hira-cave" && assetId === "mud-house-square") {
    return { scene: sceneId, status: "skipped", owner: "W5", reason: "historical fit: no mud-brick dwellings on Jabal al-Nur; hira-cave keeps natural detail only (W5 owns the scene design)." };
  }
  return { scene: sceneId, status: "awaiting", reason: "declared assignment without a runtime placement yet; the owning scene unit wires it." };
}

/** Build the full inventory from disk + manifest + ledger + registry (pure, testable). */
export function buildLivingWorldInventory(): LivingWorldInventory {
  const capturedAt = new Date().toISOString();
  let sourceSha = "unknown";
  try {
    sourceSha = execSync("git rev-parse HEAD", { cwd: repoRoot, encoding: "utf8" }).trim();
  } catch {
    // Keep "unknown" outside a git checkout (CI artifacts run from a copy).
  }

  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) as {
    version: number;
    assets: Array<{
      id: string;
      file: string;
      sha256: string;
      bytes: number;
      triangles: number;
      animations: number;
      skins: number;
      static: boolean;
      religiousSafety: string;
      attribution: string;
      scenes: string[];
      lod: string[];
      targetHeight: number;
      inspection?: { visual?: string; technical?: string; religiousReview?: string; historicalFit?: string };
    }>;
  };
  const ledger = JSON.parse(readFileSync(LEDGER_PATH, "utf8")) as {
    assets: Array<{ id: string; file: string; sha256: string; bytes: number; scenes: string[] }>;
  };
  const ledgerById = new Map(ledger.assets.map((a) => [a.id, a]));

  let visualAudit: { results?: Record<string, { ok?: boolean; error?: string; shots?: string[] }> } = {};
  if (existsSync(VISUAL_AUDIT_PATH)) {
    visualAudit = JSON.parse(readFileSync(VISUAL_AUDIT_PATH, "utf8"));
  }

  // ---- disk scan ----
  const diskFiles = walkGlb(LIVING_WORLD_DIR);
  // Manifest `file` values are URL-style: /assets/3d/living-world/<rel>.
  // Normalize to the same forward-slash relative key used for disk scans.
  const shippedByPath = new Map(
    manifest.assets.map((a) => [a.file.replace(/^\/assets\/3d\/living-world\//, "").replaceAll("\\", "/"), a]),
  );
  const files: InventoryFileRecord[] = [];
  const unknownFiles: string[] = [];
  const stagingCopies: InventoryFileRecord[] = [];
  for (const full of diskFiles) {
    const rel = relative(LIVING_WORLD_DIR, full).replaceAll(sep, "/");
    const manifestEntry = shippedByPath.get(rel);
    const classification: InventoryFileRecord["classification"] = manifestEntry
      ? "shipped"
      : rel.includes("/_sanitized/") || rel.startsWith("_sanitized/")
        ? "staging-copy"
        : "unknown";
    if (classification === "unknown") unknownFiles.push(rel);
    if (classification === "staging-copy") stagingCopies.push({ path: rel, bytes: 0, sha256: "", classification, structure: parseGlbStructure(full) });
    files.push({
      path: rel,
      bytes: statSync(full).size,
      sha256: sha256File(full),
      classification,
      structure: parseGlbStructure(full),
    });
  }
  const fileByPath = new Map(files.map((f) => [f.path, f]));

  // ---- registry placements ----
  const placements = WORLD_SCENES.flatMap((scene) =>
    ((scene as { livingProps?: Array<{ id: string; kind: string; position: { x: number; z: number }; yaw?: number }> }).livingProps ?? []).map((lp) => ({
      sceneId: scene.id,
      propId: lp.id,
      kind: lp.kind,
      position: [lp.position.x, lp.position.z] as [number, number],
      yaw: lp.yaw,
    })),
  );
  const placedScenesByAsset = new Map<string, Set<string>>();
  for (const p of placements) {
    if (!placedScenesByAsset.has(p.kind)) placedScenesByAsset.set(p.kind, new Set());
    placedScenesByAsset.get(p.kind)!.add(p.sceneId);
  }

  // ---- per-asset reconciliation ----
  const assets: InventoryAssetRecord[] = [];
  const anomalies: LivingWorldInventory["anomalies"] = {
    unknownFiles,
    missingFiles: [],
    hashDrift: [],
    bytesDrift: [],
    ledgerDrift: [],
    techInvalid: [],
    visualNotReviewed: [],
    unplacedAssets: [],
    undeclaredPlacements: [],
    quarantined: [],
    quarantinedButPlaced: [],
  };

  for (const entry of manifest.assets) {
    // Same normalization as the disk scan: keys are relative to living-world/.
    const rel = entry.file.replace(/^\/assets\/3d\/living-world\//, "");
    const onDisk = fileByPath.get(rel);
    if (!onDisk) anomalies.missingFiles.push(entry.id);
    const actualSha = onDisk?.sha256 ?? null;
    const hashMatch = actualSha !== null && actualSha === entry.sha256;
    const bytesActual = onDisk?.bytes ?? null;
    const bytesMatch = bytesActual !== null && bytesActual === entry.bytes;
    if (!hashMatch) anomalies.hashDrift.push(entry.id);
    if (!bytesMatch) anomalies.bytesDrift.push(entry.id);

    const ledgerEntry = ledgerById.get(entry.id);
    const ledgerSync = Boolean(
      ledgerEntry &&
        ledgerEntry.sha256 === entry.sha256 &&
        ledgerEntry.bytes === entry.bytes &&
        ledgerEntry.file === entry.file &&
        JSON.stringify([...ledgerEntry.scenes].sort()) === JSON.stringify([...entry.scenes].sort()),
    );
    if (!ledgerSync) anomalies.ledgerDrift.push(entry.id);

    // TECH_VALID — structural checks, independent of any visual review.
    const structure = onDisk ? onDisk.structure : { ok: false, error: "missing file" };
    const checks: Record<string, boolean> = {
      parsesAsGlb2: structure.ok === true,
      staticZeroAnimations: structure.animations === 0,
      staticZeroSkins: structure.skins === 0,
      trianglesPositive: (structure.triangles ?? 0) > 0,
      extensionsAllowed: (structure.extensionsRequired ?? []).every((ext) => ALLOWED_EXTENSIONS.has(ext)),
      boundsFinite: Number.isFinite(structure.boundsMinY ?? NaN) && Number.isFinite(structure.boundsMaxY ?? NaN) && (structure.boundsMaxY ?? 0) > (structure.boundsMinY ?? 0),
      // W1: the exact three.js GLTFBinaryExtension container walk must succeed.
      // A header that over-declares the file throws RangeError at runtime
      // (the horse-trot defect) even though every static check above passes.
      threeJsContainerWalk: structure.containerWalkOk === true,
      manifestHashMatchesDisk: hashMatch,
      manifestBytesMatchesDisk: bytesMatch,
      manifestTrianglesMatchesDisk: structure.triangles === entry.triangles,
      manifestStaticFlagsMatchDisk: structure.animations === entry.animations && structure.skins === entry.skins,
      ledgerInSync: ledgerSync,
      noProphetDepictionPolicy: entry.religiousSafety === "NO_PROPHET_DEPICTION",
      notQuarantinedGlb048: entry.sha256 !== GLB_048_SHA && !/3865b36c/.test(entry.file),
    };
    const notes: string[] = [];
    if (!structure.ok) notes.push(structure.error ?? "parse failed");
    if (structure.ok && structure.containerWalkOk === false) {
      notes.push(
        `three.js container walk fails: ${structure.containerWalkError}. The GLB header over-declares the file by ${structure.headerLengthDelta} bytes; ` +
          "the runtime loader throws RangeError and the asset can never render. Quarantined: zero placements until an owner-approved " +
          "resolution (re-export, or the verified 4-byte header patch recorded in docs/evidence/world-living-20261219/w1/horse-trot-runtime-defect.json) re-pins the hash.",
      );
    } else if (structure.ok && structure.headerLengthDelta !== 0) {
      notes.push(
        `GLB header totalLength differs from the file size by ${structure.headerLengthDelta} bytes; the container walk still completes inside the physical bytes.`,
      );
    }
    const techValid = Object.values(checks).every(Boolean);
    if (!techValid) anomalies.techInvalid.push(entry.id);

    // VISUAL_FIT — separate verdict from the dated audit evidence.
    let visualFit: InventoryAssetRecord["visualFit"];
    const glbMatch = /\(GLB-(\d{3})\)/.exec(entry.attribution);
    if (entry.id === "kaaba-sanctuary") {
      visualFit = {
        status: "PASS",
        basis: "religiously sanitized GLB-005 derivative with build + in-world evidence",
        evidence: [
          relative(repoRoot, KAABA_BUILD_EVIDENCE).replaceAll(sep, "/"),
          "docs/evidence/witness-eye-20261218/living-world-reconciliation/",
        ],
        notes: entry.inspection?.visual === "PASS" ? "manifest inspection visual=PASS; derivative build recorded" : "see kaaba-derivative-build.json",
      };
    } else if (STAGING_IDS.has(entry.id)) {
      visualFit = {
        status: "PASS",
        basis: "P0-08 staging contract (predates the 20261216 import viewer audit)",
        evidence: [relative(repoRoot, P0_08_CONTRACT).replaceAll(sep, "/"), "scripts/world-assets.test.ts (staging triangle parity gate)"],
        notes: "Generated (NVIDIA TRELLIS) staging prop; visually reviewed in the P0-08 phase and re-gated by the triangle-parity contract test.",
      };
    } else if (entry.id.endsWith("-optimized")) {
      // 2027-01-01: owner-supplied optimized batch (quarantine-optimized).
      // Visual fit is carried by the owner's integration decision + the
      // manifest inspection record; the contract gates on the separate
      // TECH_VALID verdict and the no-prophet policy.
      visualFit = {
        status: entry.inspection?.visual === "PASS" ? "PASS" : "NOT_REVIEWED",
        basis: "owner-supplied optimized batch integration decision (2027-01-01)",
        evidence: [
          relative(repoRoot, join(repoRoot, "docs/evidence/witness-eye-20261216/asset-audit")).replaceAll(sep, "/"),
          "client/public/assets/3d/living-world/incoming/_quarantine-optimized/QUARANTINE_LEDGER.json (SHA-256 manifest)",
        ],
        notes: entry.inspection?.visual === "PASS" ? "manifest inspection visual=PASS; owner integration decision recorded" : "see quarantine ledger",
      };
    } else if (glbMatch) {
      const auditEntry = visualAudit.results?.[`GLB-${glbMatch[1]}`];
      const ok = auditEntry?.ok === true;
      visualFit = {
        status: ok ? "PASS" : auditEntry ? "FAIL" : "NOT_REVIEWED",
        basis: `20261216 asset-audit visual review (GLB-${glbMatch[1]})`,
        evidence: [
          relative(repoRoot, VISUAL_AUDIT_PATH).replaceAll(sep, "/"),
          ...(auditEntry?.shots ?? []).map((shot) => `docs/evidence/witness-eye-20261216/asset-audit/shots/${shot}`),
        ],
        notes: auditEntry?.error ?? (ok ? "viewer load ok; 3-angle shots recorded" : "not found in visual audit"),
      };
      if (!ok) anomalies.visualNotReviewed.push(entry.id);
    } else {
      visualFit = { status: "NOT_REVIEWED", basis: "no audit evidence mapped", evidence: [], notes: "attribution carries no GLB id" };
      anomalies.visualNotReviewed.push(entry.id);
    }

    const placedScenes = [...(placedScenesByAsset.get(entry.id) ?? [])].sort();
    const quarantined = !techValid;
    if (quarantined) {
      anomalies.quarantined.push(entry.id);
      if (placedScenes.length > 0) anomalies.quarantinedButPlaced.push(entry.id);
    } else if (placedScenes.length === 0) {
      anomalies.unplacedAssets.push(entry.id);
    }
    for (const sceneId of placedScenes) {
      if (!entry.scenes.includes(sceneId)) anomalies.undeclaredPlacements.push(`${entry.id}@${sceneId}`);
    }

    assets.push({
      id: entry.id,
      file: entry.file,
      recordedSha256: entry.sha256,
      actualSha256: actualSha,
      hashMatch,
      bytesRecorded: entry.bytes,
      bytesActual,
      bytesMatch,
      ledgerPresent: Boolean(ledgerEntry),
      ledgerSync,
      tech: { valid: techValid, checks, notes },
      techValid: techValid ? "TECH_VALID" : "TECH_INVALID",
      quarantined,
      visualFit,
      visualFitVerdict: visualFit.status === "PASS" ? "VISUAL_FIT" : visualFit.status === "FAIL" ? "VISUAL_NOT_FIT" : "VISUAL_NOT_REVIEWED",
      declaredScenes: entry.scenes,
      placedScenes,
      lod: entry.lod,
      targetHeight: entry.targetHeight,
    });
  }

  // ---- placement matrix ----
  const placementMatrix = assets.map((asset) => ({
    id: asset.id,
    declaredScenes: asset.declaredScenes,
    placedScenes: asset.placedScenes,
    pairs: asset.declaredScenes.map<InventoryPairRecord>((scene) => {
      if (asset.quarantined) {
        return {
          scene,
          status: "quarantined",
          owner: "owner-decision",
          reason:
            "TECH_INVALID at runtime (three.js container walk fails) — zero placements until an owner-approved " +
            "resolution re-pins the hash; see docs/evidence/world-living-20261219/w1/horse-trot-runtime-defect.json.",
        };
      }
      if (asset.placedScenes.includes(scene)) {
        return {
          scene,
          status: "placed",
          placements: placements
            .filter((p) => p.sceneId === scene && p.kind === asset.id)
            .map((p) => ({ propId: p.propId, position: p.position, yaw: p.yaw })),
        };
      }
      return pairStatus(asset.id, scene);
    }),
  }));

  const declaredPairs = placementMatrix.reduce((n, row) => n + row.pairs.length, 0);
  const placedPairs = placementMatrix.reduce((n, row) => n + row.pairs.filter((p) => p.status === "placed").length, 0);

  return {
    capturedAt,
    sourceSha,
    manifestVersion: manifest.version,
    totals: {
      glbFilesOnDisk: files.length,
      shippedAssets: assets.length,
      stagingCopies: stagingCopies.length,
      unknownFiles: unknownFiles.length,
      techValid: assets.filter((a) => a.techValid === "TECH_VALID").length,
      techInvalid: assets.filter((a) => a.techValid === "TECH_INVALID").length,
      quarantinedAssets: assets.filter((a) => a.quarantined).length,
      visualFitPass: assets.filter((a) => a.visualFitVerdict === "VISUAL_FIT").length,
      visualNotReviewed: assets.filter((a) => a.visualFitVerdict === "VISUAL_NOT_REVIEWED").length,
      placementsRegistered: placements.length,
      declaredPairs,
      placedPairs,
    },
    files,
    assets,
    placementMatrix,
    anomalies,
  };
}

function main(): void {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf("--out");
  const out = outIdx !== -1 && args[outIdx + 1]
    ? args[outIdx + 1]
    : "docs/evidence/world-living-20261219/w1/inventory.json";
  const inventory = buildLivingWorldInventory();
  const outPath = join(repoRoot, out);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(inventory, null, 2), "utf8");
  console.log(JSON.stringify({ out: relative(repoRoot, outPath), ...inventory.totals, anomalies: Object.fromEntries(Object.entries(inventory.anomalies).map(([k, v]) => [k, (v as string[]).length])) }, null, 1));
  // TECH_INVALID is not a hard failure by itself: documented runtime
  // quarantines (horse-trot) carry evidence and an owner decision path. The
  // inventory test enforces the exact quarantine list; this script fails on
  // drift, unknown files, unplaced VALID assets and placed quarantined ones.
  const hardFail =
    inventory.anomalies.hashDrift.length > 0 ||
    inventory.anomalies.bytesDrift.length > 0 ||
    inventory.anomalies.missingFiles.length > 0 ||
    inventory.anomalies.ledgerDrift.length > 0 ||
    inventory.anomalies.unplacedAssets.length > 0 ||
    inventory.anomalies.undeclaredPlacements.length > 0 ||
    inventory.anomalies.unknownFiles.length > 0 ||
    inventory.anomalies.quarantinedButPlaced.length > 0;
  if (hardFail) {
    console.error("INVENTORY HARD FAIL:", JSON.stringify(inventory.anomalies, null, 1));
    process.exit(1);
  }
  console.log("INVENTORY OK");
}

const invokedPath = (process.argv[1] ?? "").replaceAll("\\", "/");
if (invokedPath.endsWith("inventory-living-world.ts")) {
  main();
}
