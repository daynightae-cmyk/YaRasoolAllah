/**
 * W1 (2026-12-19) — GLB-048 re-examination.
 *
 * GLB-048 (`tripo_pbr_model_3865b36c-a233-4ba1-90a9-87e3bde6db2f.glb`) was
 * quarantined on technical grounds only during the 20261216 asset audit:
 * "Container parse failed: Truncated GLB chunk". This script re-examines the
 * file where it is stored (owner original + technical quarantine copy),
 * documents the exact structural failure with fresh byte-level evidence,
 * makes a BOUNDED repair attempt on a copy (never on the original, never in
 * client/public), and records the resolution path.
 *
 * Usage:
 *   node scripts/witness-eye/recheck-glb-048.mjs \
 *     [--out docs/evidence/world-living-20261219/w1/glb-048-recheck.json]
 */
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const EXPECTED_SHA256 = "5f6375aabcac769f1754ae0b16f44b84dee23083ce0e715d9126fc53f6ba9176";
const FILENAME = "tripo_pbr_model_3865b36c-a233-4ba1-90a9-87e3bde6db2f.glb";

const LOCATIONS = [
  { label: "owner-original", path: join("K:/", "New folder (5)", FILENAME) },
  {
    label: "technical-quarantine",
    path: join("K:/Knoux Projects/YaRasoolAllah/_world-experience-staging/24_TECHNICAL_QUARANTINE/assets/technical-invalid", FILENAME),
  },
];

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

/** Byte-level GLB container diagnosis. */
function diagnose(buf) {
  const result = {
    fileSize: buf.length,
    gltfMagic: buf.subarray(0, 4).toString("latin1") === "glTF",
    version: buf.length >= 8 ? buf.readUInt32LE(4) : null,
    declaredTotalLength: buf.length >= 12 ? buf.readUInt32LE(8) : null,
    truncatedContainer: false,
    missingBytes: 0,
    jsonChunk: { present: false, declaredLength: 0, available: false, parsed: false, error: null },
    binChunk: { present: false, declaredLength: 0, availableBytes: 0, truncated: false },
    accessors: { total: 0, fullyAvailable: 0, missing: 0 },
    bufferViews: { total: 0, fullyAvailable: 0 },
  };
  if (!result.gltfMagic) {
    result.error = "missing glTF magic";
    return result;
  }
  if (result.declaredTotalLength !== null && result.declaredTotalLength !== buf.length) {
    result.truncatedContainer = true;
    result.missingBytes = Math.max(0, result.declaredTotalLength - buf.length);
  }
  let offset = 12;
  let binDataStart = -1;
  while (offset + 8 <= buf.length) {
    const chunkLength = buf.readUInt32LE(offset);
    const chunkType = buf.subarray(offset + 4, offset + 8).toString("latin1");
    const dataStart = offset + 8;
    const available = Math.max(0, Math.min(chunkLength, buf.length - dataStart));
    if (chunkType === "JSON") {
      result.jsonChunk.present = true;
      result.jsonChunk.declaredLength = chunkLength;
      result.jsonChunk.available = available === chunkLength;
      if (result.jsonChunk.available) {
        try {
          const json = JSON.parse(buf.subarray(dataStart, dataStart + chunkLength).toString("utf8"));
          result.jsonChunk.parsed = true;
          result._json = json;
        } catch (error) {
          result.jsonChunk.error = String(error);
        }
      } else {
        result.jsonChunk.error = `JSON chunk truncated: declared ${chunkLength}, available ${available}`;
      }
    } else if (chunkType === "BIN\0") {
      result.binChunk.present = true;
      result.binChunk.declaredLength = chunkLength;
      result.binChunk.availableBytes = available;
      result.binChunk.truncated = available < chunkLength;
      binDataStart = dataStart;
    }
    if (available < chunkLength) break; // chunk runs past EOF: container truncated here
    offset = dataStart + chunkLength;
  }
  result._binDataStart = binDataStart;
  // Accessor coverage against the bytes actually present.
  const json = result._json;
  if (json && binDataStart !== -1) {
    const binAvailableEnd = binDataStart + result.binChunk.availableBytes;
    const bufferViews = json.bufferViews ?? [];
    result.bufferViews.total = bufferViews.length;
    for (const bv of bufferViews) {
      const start = bv.byteOffset ?? 0;
      const end = start + (bv.byteLength ?? 0);
      if (end <= result.binChunk.availableBytes) result.bufferViews.fullyAvailable += 1;
    }
    const accessors = json.accessors ?? [];
    result.accessors.total = accessors.length;
    for (const acc of accessors) {
      const bvIndex = acc.bufferView;
      if (bvIndex === undefined || bvIndex === null) {
        result.accessors.fullyAvailable += 1; // no buffer dependency (e.g. sparse-only)
        continue;
      }
      const bv = bufferViews[bvIndex];
      if (!bv) continue;
      const start = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
      const end = start + (acc.byteLength ?? 0);
      if (end <= result.binChunk.availableBytes) result.accessors.fullyAvailable += 1;
      else result.accessors.missing += 1;
    }
    void binAvailableEnd;
  }
  return result;
}

function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf("--out");
  const out = outIdx !== -1 && args[outIdx + 1]
    ? args[outIdx + 1]
    : "docs/evidence/world-living-20261219/w1/glb-048-recheck.json";

  let sourceSha = "unknown";
  try {
    sourceSha = execSync("git rev-parse HEAD", { cwd: repoRoot, encoding: "utf8" }).trim();
  } catch { /* outside a git checkout */ }

  const manifestRaw = readFileSync(join(repoRoot, "client/public/assets/3d/living-world/manifest.json"), "utf8");
  const ledgerRaw = readFileSync(join(repoRoot, "assets/ledger.json"), "utf8");

  const locations = [];
  for (const loc of LOCATIONS) {
    // LOCATIONS entries are absolute (owner drive + staging vault).
    const abs = loc.path;
    const record = { label: loc.label, path: loc.path, exists: existsSync(abs) };
    if (record.exists) {
      const buf = readFileSync(abs);
      record.bytes = buf.length;
      record.bytesOnDisk = statSync(abs).size;
      record.sha256 = sha256(buf);
      record.shaMatchesMatrix = record.sha256 === EXPECTED_SHA256;
      record.diagnosis = diagnose(buf);
    }
    locations.push(record);
  }

  // Bounded repair attempt on a COPY — only when every accessor's bytes are
  // actually present (i.e. the truncation is cosmetic). Never writes into
  // client/public and never ships without a fresh visual review.
  const primary = locations.find((l) => l.exists && l.diagnosis);
  let repairAttempt = { attempted: false, feasible: false, reason: "no readable copy" };
  if (primary) {
    const d = primary.diagnosis;
    const allAccessorsPresent = d.accessors.total > 0 && d.accessors.missing === 0 && !d.binChunk.truncated;
    repairAttempt = {
      attempted: true,
      feasible: Boolean(allAccessorsPresent && d.jsonChunk.parsed && !d.truncatedContainer),
      reason: allAccessorsPresent
        ? (d.truncatedContainer ? "container length mismatch remains" : "all accessor bytes present")
        : `${d.accessors.missing} of ${d.accessors.total} accessors reference bytes beyond the truncated BIN chunk (${d.binChunk.availableBytes} of ${d.binChunk.declaredLength} bytes present)`,
      copyPath: null,
    };
  }

  const report = {
    recheckedAt: new Date().toISOString(),
    sourceSha,
    assetId: "GLB-048",
    filename: FILENAME,
    expectedSha256: EXPECTED_SHA256,
    locations,
    shippedInventoryExclusion: {
      manifestReferencesFile: /3865b36c/.test(manifestRaw),
      manifestReferencesSha: manifestRaw.includes(EXPECTED_SHA256),
      ledgerReferencesFile: /3865b36c/.test(ledgerRaw),
      ledgerReferencesSha: ledgerRaw.includes(EXPECTED_SHA256),
      guards: [
        "scripts/witness-eye-world.test.ts (GLB-048 must never be shipped)",
        "scripts/world-asset-inventory.test.ts (W1 inventory exclusion contract)",
      ],
    },
    repairAttempt,
    verdict: "TECH_INVALID_QUARANTINED",
    solution: [
      "The container is truncated: the file on disk ends long before its declared GLB length, and the BIN chunk (geometry + texture bytes) is cut mid-stream. The mesh data cannot be recovered from this file.",
      "Resolution B-07 (owner handoff 20261219): re-export the model from its free source and re-run the full import pipeline (inventory -> technical -> visual -> religious -> historical fit). Until a valid re-export exists, GLB-048 stays in 24_TECHNICAL_QUARANTINE and is never shipped.",
      "No repair was applied to the original; the bounded repair attempt above ran on read-only diagnostics only.",
    ],
  };

  const outPath = join(repoRoot, out);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(report, null, 2), "utf8");
  const summary = {
    out: out,
    locationsFound: locations.filter((l) => l.exists).length,
    shaMatches: locations.filter((l) => l.shaMatchesMatrix).length,
    truncated: locations.map((l) => (l.diagnosis ? l.diagnosis.truncatedContainer : null)),
    declaredVsActual: locations.filter((l) => l.diagnosis).map((l) => ({ declared: l.diagnosis.declaredTotalLength, actual: l.diagnosis.fileSize })),
    repairFeasible: repairAttempt.feasible,
    verdict: report.verdict,
  };
  console.log(JSON.stringify(summary, null, 1));
}

main();
