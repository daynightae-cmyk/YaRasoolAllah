/**
 * Phase 8 — builds the 75-row landmark ledger (one row per registered
 * landmark) with its honest runtime state: the interaction id that serves it,
 * whether the landmark is a generated or authored interaction point, the
 * religious disclosure text of its scene, and the evidence screenshot.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

const facts = JSON.parse(readFileSync("docs/evidence/witness-eye-20261216/forensic/registry-facts.json", "utf8"));
// The generated bible is a TypeScript module; read it as text and extract the
// JSON entries it embeds so this script stays a plain .mjs tool.
const bibleSource = readFileSync(
  "client/src/visual-golden/components/seerah/world/population/landmarkBible.generated.ts",
  "utf8",
);
const bibleEntries = JSON.parse(
  `[${bibleSource.slice(bibleSource.indexOf("[{"), bibleSource.lastIndexOf("]") + 1)}]`,
);
const bibleById = new Map(bibleEntries.map((b) => [b.id, b]));
const runtimePath = "docs/evidence/witness-eye-20261216/performance/runtime-summary.json";
const runtime = existsSync(runtimePath) ? JSON.parse(readFileSync(runtimePath, "utf8")) : { results: [] };
const runtimeByScene = new Map(runtime.results.map((r) => [r.sceneId, r]));

const csvEscape = (value) => {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const header = [
  "row", "scene_id", "scene_name_ar", "landmark_id", "landmark_kind", "landmark_name_ar",
  "x", "z", "radius_m", "authored_interaction", "generated_interaction",
  "population_zone", "distant_gathering", "bible_human_target", "bible_animal_target", "bible_sound_layers",
  "bible_quiet", "disclosure_scope", "evidence_screenshot", "status",
];

const rows = [];
let n = 0;
for (const scene of facts.scenes) {
  const rt = runtimeByScene.get(scene.id);
  const stats = rt?.diag?.stats ?? null;
  const interactionIds = rt?.diag?.landmarkInteractions ?? 0;
  for (const lm of scene.landmarks) {
    n += 1;
    const bible = bibleById.get(lm.id);
    const isGenerated = !scene.interactions.some((i) => i.id.includes(lm.id));
    const shot = `docs/evidence/witness-eye-20261216/screenshots/${scene.id}-landmark.png`;
    const status = rt && rt.ok && existsSync(shot) ? "VERIFIED" : rt && rt.ok ? "IMPLEMENTED" : "OPEN";
    rows.push([
      n, scene.id, scene.nameAr, lm.id, lm.kind, bible?.nameAr ?? lm.nameAr ?? lm.id,
      lm.position[0], lm.position[2], lm.radius ?? "",
      scene.interactions.some((i) => i.id.includes(lm.id)) ? "yes" : "no",
      isGenerated ? "yes" : "no",
      stats?.policy ?? "n/a",
      stats?.distantGatheringSilhouettes ? `yes (${stats.distantGatheringSilhouettes} @ ${stats.distantGatheringId})` : "no",
      bible ? `high=${bible.human.high} balanced=${bible.human.balanced} low=${bible.human.low} roles=${bible.human.roles.join("|")}` : "",
      bible ? `high=${bible.animal.high} balanced=${bible.animal.balanced} low=${bible.animal.low} species=${bible.animal.species.join("|")}` : "",
      bible ? bible.sound.layers.join("|") : "",
      bible?.quiet ?? "",
      "anonymous_contextual_presence; no prophet depiction/animation/simile/shadow/light/aura; no individual identity; far gatherings only in badr/uhud/khandaq/fath/arafat",
      shot,
      status,
    ]);
  }
}

const outCsv = "docs/evidence/witness-eye-20261216/landmark-ledger-75.csv";
writeFileSync(outCsv, [header.map(csvEscape).join(","), ...rows.map((r) => r.map(csvEscape).join(","))].join("\n") + "\n", "utf8");
const md = [
  "# Phase 8 — Landmark Ledger (75 landmarks, 15 scenes)",
  "",
  `Generated: ${new Date().toISOString()}`,
  "",
  `Rows: **${rows.length}** — every registered landmark of all 15 worlds.`,
  `Machine-readable CSV: \`docs/evidence/witness-eye-20261216/landmark-ledger-75.csv\``,
  "",
  "Status vocabulary: VERIFIED = runtime screenshot + diagnostics captured; IMPLEMENTED = code path present, runtime capture pending; OPEN = not yet proven.",
  "",
  "| # | Scene | Landmark | Kind | Interaction | Gathering | Status |",
  "|---|-------|----------|------|-------------|-----------|--------|",
  ...rows.map((r) => `| ${r[0]} | ${r[1]} | ${r[5]} | ${r[4]} | ${r[10] === "yes" ? "generated" : "authored"} | ${r[12] === "no" ? "—" : r[12]} | ${r[19]} |`),
  "",
].join("\n");
mkdirSync("docs/evidence/witness-eye-20261216/deliverables-updated", { recursive: true });
writeFileSync("docs/evidence/witness-eye-20261216/deliverables-updated/LANDMARK_LEDGER_75.md", md, "utf8");
console.log(`rows=${rows.length} verified=${rows.filter((r) => r[19] === "VERIFIED").length} implemented=${rows.filter((r) => r[19] === "IMPLEMENTED").length} open=${rows.filter((r) => r[19] === "OPEN").length}`);
console.log(outCsv);
