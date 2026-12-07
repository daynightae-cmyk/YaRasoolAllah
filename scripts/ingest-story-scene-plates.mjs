#!/usr/bin/env node
/**
 * Validate + package a delivered batch of children's per-scene plates.
 *
 *   node scripts/ingest-story-scene-plates.mjs <stagingDir>
 *
 * stagingDir layout (matches KIDS_PER_SCENE_ART_COMMISSION.md §5):
 *   <adaptationId>/00.jpg 01.jpg 02.jpg ...
 *   scene-meta.csv                 # optional but REQUIRED for emission, see below
 *
 * `scene-meta.csv` (UTF-8, header row) supplies the per-plate human text:
 *   adaptationId,sceneIndex,altAr,sceneAr
 * `altAr` describes the delivered image (accessibility); `sceneAr` is the visual
 * checklist ("what the plate must show"). Both are required by the shipped
 * resolver (`isValidScenePlate`), so a plate without them is NOT emitted — it is
 * listed under `needsMeta` (fail-closed, never fail-open).
 *
 * It validates every plate against the story library (correct adaptationId,
 * contiguous 0-based indices, 1024x1024 JPEG), hashes it, and emits a
 * manifest-ready `scenePlates` fragment + a gap report. It NEVER writes the
 * shipped manifest and NEVER fabricates a plate or its text.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const storiesDir = join(repoRoot, "shared", "kids-stories");
const outDir = join(repoRoot, "artifacts", "kids-plates");
const CONTENT_FILES = [
  "life-and-worship.ts",
  "quran-and-letters.ts",
  "seerah-madinah.ts",
  "seerah-makkah.ts",
  "seerah-revelation.ts",
];
const REQUIRED_SIZE = 1024;

function expectedStories() {
  const src = CONTENT_FILES.map((f) => readFileSync(join(storiesDir, f), "utf8")).join("\n");
  const map = new Map();
  for (const part of src.split(/\badaptationId:\s*"/).slice(1)) {
    const id = part.slice(0, part.indexOf('"'));
    if (!id) continue;
    const scenes = (part.match(/headingAr:/g) || []).length;
    const direction = part.match(/direction:\s*"([^"]+)"/)?.[1] ?? null;
    map.set(id, { scenes, direction });
  }
  return map;
}

/** Minimal CSV reader for the sidecar (no quoted-comma support needed here). */
function readCsv(path) {
  if (!existsSync(path)) return new Map();
  const text = readFileSync(path, "utf8").replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return new Map();
  const header = lines[0].split(",").map((h) => h.trim());
  const idx = (name) => header.indexOf(name);
  const map = new Map();
  for (const line of lines.slice(1)) {
    const cols = line.split(",");
    const adaptationId = cols[idx("adaptationId")]?.trim();
    const sceneIndex = Number(cols[idx("sceneIndex")]);
    if (!adaptationId || !Number.isInteger(sceneIndex)) continue;
    map.set(`${adaptationId}#${sceneIndex}`, {
      altAr: cols[idx("altAr")]?.trim() ?? "",
      sceneAr: cols[idx("sceneAr")]?.trim() ?? "",
    });
  }
  return map;
}

function jpegSize(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let off = 2;
  while (off + 4 < buf.length) {
    if (buf[off] !== 0xff) {
      off += 1;
      continue;
    }
    const marker = buf[off + 1];
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      off += 2;
      continue;
    }
    const len = buf.readUInt16BE(off + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(off + 5), width: buf.readUInt16BE(off + 7) };
    }
    off += 2 + len;
  }
  return null;
}

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

function main() {
  const staging = process.argv[2];
  const expected = expectedStories();
  const totalScenes = [...expected.values()].reduce((n, s) => n + s.scenes, 0);

  const report = {
    stagingDir: staging ?? null,
    expectedStories: expected.size,
    expectedScenes: totalScenes,
    status: "unknown",
    plates: [],
    needsMeta: [],
    missing: [],
    invalid: [],
    unknown: [],
  };

  const finish = (code) => {
    report.deliveredScenes = report.plates.length;
    report.status =
      report.deliveredScenes === totalScenes && report.invalid.length === 0
        ? "complete"
        : report.deliveredScenes > 0 || report.missing.length < totalScenes
          ? "partial"
          : "empty";
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    if (report.plates.length > 0) {
      writeFileSync(
        join(outDir, "scene-plates.fragment.json"),
        `${JSON.stringify({ scenePlates: report.plates }, null, 2)}\n`,
        "utf8",
      );
    }
    console.log(`ingest-story-scene-plates: ${report.status}`);
    console.log(
      `  emitted ${report.deliveredScenes} / ${totalScenes} · needs-meta ${report.needsMeta.length}` +
        ` · invalid ${report.invalid.length} · missing ${report.missing.length} · unknown ${report.unknown.length}`,
    );
    console.log(`  wrote ${join(outDir, "report.json")}`);
    process.exit(code);
  };

  if (!staging || !existsSync(staging) || !statSync(staging).isDirectory()) {
    report.status = "no-input";
    report.reason = "Pass a staging directory that exists.";
    return finish(0);
  }

  const meta = readCsv(join(staging, "scene-meta.csv"));

  for (const [adaptationId, info] of expected) {
    const dir = join(staging, adaptationId);
    for (let i = 0; i < info.scenes; i += 1) {
      const name = String(i).padStart(2, "0");
      const file = [join(dir, `${name}.jpg`), join(dir, `${name}.jpeg`)].find((p) => existsSync(p));
      if (!file) {
        report.missing.push(`${adaptationId}/${name}.jpg`);
        continue;
      }
      const buf = readFileSync(file);
      const size = jpegSize(buf);
      if (!size) {
        report.invalid.push({ file: `${adaptationId}/${name}`, reason: "not a JPEG" });
        continue;
      }
      if (size.width !== REQUIRED_SIZE || size.height !== REQUIRED_SIZE) {
        report.invalid.push({
          file: `${adaptationId}/${name}`,
          reason: `${size.width}x${size.height} != ${REQUIRED_SIZE}x${REQUIRED_SIZE}`,
        });
        continue;
      }
      const text = meta.get(`${adaptationId}#${i}`);
      if (!text || !text.altAr || !text.sceneAr) {
        report.needsMeta.push({ file: `${adaptationId}/${name}.jpg`, missing: !text ? "row" : "altAr/sceneAr" });
        continue;
      }
      report.plates.push({
        artId: `scene-${adaptationId}-${i}`,
        adaptationId,
        sceneIndex: i,
        file: `/visual-golden/art/stories/scenes/${adaptationId}/${name}.jpg`,
        direction: info.direction,
        altAr: text.altAr,
        sceneAr: text.sceneAr,
        sha256: sha256(buf),
        bytes: buf.length,
        status: "verified_visual",
        depiction: "no_people",
      });
    }
  }

  // Anything in the staging tree that is not an expected plate folder is unknown.
  for (const entry of readdirSync(staging)) {
    const full = join(staging, entry);
    if (entry === "scene-meta.csv") continue;
    if (statSync(full).isFile()) {
      report.unknown.push(`file:${entry}`);
      continue;
    }
    if (!expected.has(entry)) {
      report.unknown.push(`dir:${entry}`);
    }
  }

  const blocking = report.invalid.length + report.unknown.length + report.needsMeta.length;
  return finish(blocking > 0 ? 1 : 0);
}

main();
