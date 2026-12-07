#!/usr/bin/env node
/**
 * Emit an artist worklist for the children's per-scene plates, derived from the
 * story library so nothing is hand-maintained.
 *
 *   node scripts/kids-plates-worklist.mjs                # all 45 stories / 234 scenes
 *   node scripts/kids-plates-worklist.mjs <adaptationId> # one story (pilot)
 *
 * Writes artifacts/kids-plates/worklist.md (+ worklist.csv for the full run).
 * The brief for each plate is the scene's own heading + body; `direction` is the
 * story's declared art direction; the output filename is the exact drop path.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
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

function parseStories() {
  const src = CONTENT_FILES.map((f) => readFileSync(join(storiesDir, f), "utf8")).join("\n");
  const stories = [];
  const warnings = [];
  for (const part of src.split(/\badaptationId:\s*"/).slice(1)) {
    const id = part.slice(0, part.indexOf('"'));
    if (!id) continue;
    const direction = part.match(/direction:\s*"([^"]+)"/)?.[1] ?? "unknown";
    const headings = (part.match(/headingAr:/g) || []).length;
    const scenes = [...part.matchAll(/headingAr:\s*"([^"]+)"[\s\S]*?bodyAr:\s*"([^"]+)"/g)].map(
      (m) => ({ headingAr: m[1], bodyAr: m[2] }),
    );
    if (scenes.length !== headings) {
      warnings.push(`${id}: parsed ${scenes.length} scenes but ${headings} headings`);
    }
    stories.push({ id, direction, scenes });
  }
  return { stories, warnings };
}

function renderMarkdown(stories) {
  const lines = ["# Children's per-scene plate worklist", ""];
  const totalScenes = stories.reduce((n, s) => n + s.scenes.length, 0);
  lines.push(`Stories: ${stories.length} · scenes: ${totalScenes}`, "");
  for (const story of stories) {
    lines.push(`## ${story.id} — ${story.scenes.length} plates · ${story.direction}`, "");
    lines.push("| # | File to deliver | Heading (brief) | What the plate must show |", "| ---: | --- | --- | --- |");
    story.scenes.forEach((scene, i) => {
      const file = `scenes/${story.id}/${String(i).padStart(2, "0")}.jpg`;
      const brief = scene.bodyAr.replace(/\|/g, "\\|");
      const heading = scene.headingAr.replace(/\|/g, "\\|");
      lines.push(`| ${i} | \`${file}\` | ${heading} | ${brief} |`);
    });
    lines.push("");
  }
  lines.push(
    "Every plate: **1024×1024 JPEG**, sRGB, no text, **no people** "
      + "(place / light / object / animal / cloth only), in the story's direction.",
  );
  return lines.join("\n") + "\n";
}

function renderCsv(stories) {
  const rows = [["adaptationId", "sceneIndex", "direction", "headingAr", "bodyAr", "outputFile"]];
  for (const story of stories) {
    story.scenes.forEach((scene, i) => {
      const file = `client/public/visual-golden/art/stories/scenes/${story.id}/${String(i).padStart(2, "0")}.jpg`;
      const cell = (v) => `"${String(v).replace(/"/g, '""')}"`;
      rows.push([story.id, i, story.direction, cell(scene.headingAr), cell(scene.bodyAr), file]);
    });
  }
  return rows.map((r) => r.join(",")).join("\n") + "\n";
}

const filter = process.argv[2];
const { stories: all, warnings } = parseStories();
const selected = filter ? all.filter((s) => s.id === filter) : all;

if (filter && selected.length === 0) {
  console.error(`No story with adaptationId="${filter}".`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const suffix = filter ? filter : "all";
writeFileSync(join(outDir, `worklist-${suffix}.md`), renderMarkdown(selected), "utf8");
if (!filter) {
  writeFileSync(join(outDir, "worklist.csv"), renderCsv(selected), "utf8");
}

const scenes = selected.reduce((n, s) => n + s.scenes.length, 0);
console.log(`kids-plates-worklist: ${selected.length} story(ies) · ${scenes} plates`);
console.log(`  wrote ${join(outDir, `worklist-${suffix}.md`)}`);
if (!filter) console.log(`  wrote ${join(outDir, "worklist.csv")}`);
if (warnings.length) {
  console.log("  PARSE WARNINGS:");
  for (const w of warnings) console.log(`    ${w}`);
  process.exit(1);
}
