/**
 * Parses Document B (Scene Production Bible) into structured per-scene and
 * per-landmark data. Read-only source: WITNESS_EYE_SCENE_PRODUCTION_BIBLE_20261216.md
 * Output: docs/evidence/witness-eye-20261216/forensic/bible-parsed.json
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const SRC = "K:/Knoux Projects/YaRasoolAllah/WITNESS_EYE_DELIVERABLES_20261216/WITNESS_EYE_SCENE_PRODUCTION_BIBLE_20261216.md";
const md = readFileSync(SRC, "utf8");
const lines = md.split(/\r?\n/);

const sceneRe = /^## المشهد (\d+): `([^`]+)` — (.+)$/;
const lmRe = /^#### \[(\d+)\/75\] `([^`]+)` — (.+) · `([^`]+)`$/;

function cells(line) {
  if (!line.startsWith("|")) return null;
  const parts = line.split("|").slice(1, -1).map((s) => s.trim());
  if (parts.length < 2) return null;
  return { key: parts[0], value: parts.slice(1).join(" | ") };
}

const scenes = [];
let scene = null;
let landmark = null;
let inSceneFields = false;
for (const line of lines) {
  const sm = line.match(sceneRe);
  if (sm) {
    scene = { number: Number(sm[1]), id: sm[2], nameAr: sm[3].trim(), fields: {}, landmarks: [] };
    scenes.push(scene);
    landmark = null;
    inSceneFields = true;
    continue;
  }
  if (line.startsWith("## 5.")) { scene = null; landmark = null; continue; }
  const lm = line.match(lmRe);
  if (lm && scene) {
    landmark = { index: Number(lm[1]), id: lm[2], nameAr: lm[3].trim(), kindLabel: lm[4].trim(), sceneId: lm[5], fields: {} };
    scene.landmarks.push(landmark);
    inSceneFields = false;
    continue;
  }
  const c = cells(line);
  if (!c) continue;
  if (landmark) {
    landmark.fields[c.key] = c.value;
  } else if (scene && inSceneFields) {
    scene.fields[c.key] = c.value;
  }
}

function stripMd(s) {
  return (s || "").replace(/\*\*/g, "").replace(/`/g, "").replace(/<br>/g, " ");
}

const out = { generatedAt: new Date().toISOString(), scenes: [] };
for (const s of scenes) {
  const f = s.fields;
  const rolesLine = stripMd(Object.entries(f).find(([k]) => k.includes("الأدوار البشرية"))?.[1] || "");
  const animalsLine = stripMd(Object.entries(f).find(([k]) => k.includes("الحيوانات/النبات"))?.[1] || "");
  const soundLine = stripMd(Object.entries(f).find(([k]) => k.includes("سرير الصوت المكاني"))?.[1] || "");
  const lighting = stripMd(Object.entries(f).find(([k]) => k.includes("الإضاءة العامة"))?.[1] || "");
  const shadows = stripMd(Object.entries(f).find(([k]) => k.includes("الظلال"))?.[1] || "");
  const fog = stripMd(Object.entries(f).find(([k]) => k.includes("الضباب"))?.[1] || "");
  const dust = stripMd(Object.entries(f).find(([k]) => k.includes("الغبار/الجزيئات"))?.[1] || "");
  const wind = stripMd(Object.entries(f).find(([k]) => k.includes("الرياح"))?.[1] || "");
  const motion = stripMd(Object.entries(f).find(([k]) => k.includes("الحركة الطبيعية"))?.[1] || "");
  const gathering = stripMd(Object.entries(f).find(([k]) => k.includes("الجموع/الجيوش البعيدة"))?.[1] || "");
  const context = stripMd(Object.entries(f).find(([k]) => k.includes("السياق"))?.[1] || "");
  const special = stripMd(Object.entries(f).find(([k]) => k.includes("القواعد"))?.[1] || "");
  out.scenes.push({
    number: s.number,
    id: s.id,
    nameAr: s.nameAr,
    roles: rolesLine.split(/[,،]/).map((x) => x.trim()).filter(Boolean),
    animals: animalsLine.split(/[,،]/).map((x) => x.trim()).filter(Boolean),
    soundBed: soundLine,
    lighting, shadows, fog, dust, wind, motion, gathering, context, special,
    landmarks: s.landmarks.map((l) => {
      const lf = l.fields;
      const reg = stripMd(Object.entries(lf).find(([k]) => k.includes("kind / الموضع"))?.[1] || "");
      const human = stripMd(Object.entries(lf).find(([k]) => k.includes("HUMAN LIFE"))?.[1] || "");
      const animal = stripMd(Object.entries(lf).find(([k]) => k.includes("ANIMAL LIFE"))?.[1] || "");
      const sound = stripMd(Object.entries(lf).find(([k]) => k.includes("LOCATION-SPECIFIC SOUND"))?.[1] || "");
      const env = stripMd(Object.entries(lf).find(([k]) => k.includes("البيئة"))?.[1] || "");
      const interactions = stripMd(Object.entries(lf).find(([k]) => k.includes("التفاعلات"))?.[1] || "");
      const props = stripMd(Object.entries(lf).find(([k]) => k.includes("Props"))?.[1] || "");
      const tests = stripMd(Object.entries(lf).find(([k]) => k.includes("الاختبارات المطلوبة"))?.[1] || "");
      const budget = stripMd(Object.entries(lf).find(([k]) => k.includes("الميزانية المستهدفة"))?.[1] || "");
      return { index: l.index, id: l.id, nameAr: l.nameAr, kindLabel: l.kindLabel, registry: reg, human, animal, sound, env, interactions, props, tests, budget };
    }),
  });
}
mkdirSync("docs/evidence/witness-eye-20261216/forensic", { recursive: true });
writeFileSync("docs/evidence/witness-eye-20261216/forensic/bible-parsed.json", JSON.stringify(out, null, 2), "utf8");
console.log("scenes", out.scenes.length, "landmarks", out.scenes.reduce((a, s) => a + s.landmarks.length, 0));
for (const s of out.scenes) {
  console.log(s.id, "roles:", s.roles.join(","), "| animals:", s.animals.join(","), "| lms:", s.landmarks.length);
}
console.log(JSON.stringify(out.scenes[0].landmarks[1], null, 1).slice(0, 1500));
