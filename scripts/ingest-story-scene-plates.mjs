#!/usr/bin/env node
/**
 * Validate + package a delivered batch of children's per-scene plates.
 *
 *   node scripts/ingest-story-scene-plates.mjs <stagingDir>
 *
 * stagingDir layout (matches KIDS_PER_SCENE_ART_COMMISSION.md §5):
 *   <adaptationId>/00.jpg 01.jpg 02.jpg ...
 *
 * It validates every plate against the story library (correct adaptationId,
 * contiguous 0-based indices, 1024x1024 JPEG), computes sha256 + bytes, and
 * emits the governed `scenePlates` array for the manifest plus a gap report.
 *
 * It NEVER writes the shipped manifest and NEVER fabricates a plate: a missing
 * or invalid file is reported, not invented. Fail-closed.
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
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    ) {
      return { height: buf.readUInt16BE(off + 5), width: buf.readUInt16BE(off + 7) };
    }
    off += 2 + len;
  }
  return null;
}

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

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
    missing: [],
    invalid: [],
  };

  if (!staging || !existsSync(staging) || !statSync(staging).isDirectory()) {
    report.status = "no-input";
    report.reason = "Pass a staging directory that exists.";
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(`ingest-story-scene-plates: no-input — pass a staging directory (expected ${totalScenes} plates).`);
    process.exit(0);
  }

  for (const [adaptationId, meta] of expected) {
    const dir = join(staging, adaptationId);
    for (let i = 0; i < meta.scenes; i += 1) {
      const name = String(i).padStart(2, "0");
      const candidates = [join(dir, `${name}.jpg`), join(dir, `${name}.jpeg`)];
      const file = candidates.find((p) => existsSync(p));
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
          reason: `size ${size.width}x${size.height} != ${REQUIRED_SIZE}x${REQUIRED_SIZE}`,
        });
        continue;
      }
      report.plates.push({
        artId: `scene-${adaptationId}-${i}`,
        adaptationId,
        sceneIndex: i,
        file: `/visual-golden/art/stories/scenes/${adaptationId}/${name}.jpg`,
        direction: meta.direction,
        sha256: sha256(buf),
        bytes: buf.length,
        status: "verified_visual",
        depiction: "no_people",
      });
    }
  }

  report.deliveredScenes = report.plates.length;
  report.status =
    report.plates.length === totalScenes && report.invalid.length === 0
      ? "complete"
      : report.plates.length > 0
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
    `  delivered ${report.deliveredScenes} / ${totalScenes} · invalid ${report.invalid.length} · missing ${report.missing.length}`,
  );
  if (report.deliveredScenes > 0) {
    console.log(`  wrote ${join(outDir, "scene-plates.fragment.json")}`);
  }
  console.log(`  wrote ${join(outDir, "report.json")}`);
  process.exit(report.invalid.length > 0 ? 1 : 0);
}

main();
