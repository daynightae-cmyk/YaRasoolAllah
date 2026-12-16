/**
 * Generates the per-landmark data module from:
 *  - docs/evidence/witness-eye-20261216/forensic/registry-facts.json (live WorldSceneRegistry)
 *  - docs/evidence/witness-eye-20261216/forensic/bible-parsed.json (Document B)
 * Output: client/src/visual-golden/components/seerah/world/population/landmarkBible.generated.ts
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const registry = JSON.parse(readFileSync("docs/evidence/witness-eye-20261216/forensic/registry-facts.json", "utf8"));
const bible = JSON.parse(readFileSync("docs/evidence/witness-eye-20261216/forensic/bible-parsed.json", "utf8"));

const ROLE_RULES = [
  ["caravan_guide", /دليل قافلة|دليل\/|قافلة|قائد قافلة/],
  ["camel_driver", /سائق|قائد إبل|جمال/],
  ["water_carrier", /سقّاء|ساقٍ|سقاء|حامل ماء|قربة|دلو|تعبئة|يسقي|سقي/],
  ["herder", /راعٍ|راعي|رعاة|قطيع|يرعى|ترعى/],
  ["gardener", /فلاح|بستان|تلقيح|جني|النخيل|نخيل/],
  ["scribe", /كاتب|كتّاب|الرق|رق|نسخ/],
  ["student", /دارس|طلاب|قارئ|قراءة/],
  ["cook", /طاهٍ|طاه|طبخ|نار|أوانٍ/],
  ["camp_attendant", /قيّم مخيم|نصب خيمة|إصلاح خيمة|خيام|المخيم/],
  ["gatekeeper", /بواب|بوابة|مدخل/],
  ["mosque_visitor", /المسجد|مسجد|الرواق|رواق/],
  ["visitor", /زائر|متأمل|تأمل|مشاهدة/],
  ["craftsman", /حرفي|خزف|ليف|جلد|نجارة|أدوات/],
  ["porter", /حمال|حمّال|صرة|صُرة|أمتعة|نقل بضاعة|إنزال/],
  ["merchant", /تاجر|تجار|بائع|عرض|مقايضة|السوق|سوق/],
  ["resident", /ساكن|سكان|الأزقة|أزقة|حي|منزل|منزلي/],
  ["traveller", /مسافر|عابر|مارّ|المسار|الطريق|الدرب|يسافر/],
];

const STATE_RULES = [
  ["sit_read", /يجلس|جلوس|كتابة|قراءة|يدرس/],
  ["carry_walk", /يحمل|ينقل|حمال|قربة|صرة|صُرة/],
  ["tend_animal", /يرعى|تطعم|يطعم|قرب القطيع|الغنم|الماعز/],
  ["work", /يعمل|سقي|تلقيح|جني|نصب|إصلاح|ترتيب|حرف|خزف|نجارة|طبخ|على النار|تعبئة/],
  ["gesture", /يعرض|إيماءة|يشير|ينادي|عرض تجاري/],
  ["rest", /يرتاح|استراحة|راحة|يجلس للراحة/],
  ["walk", /يمشي|يمرّ|يمر|يعبر|يدخل|يخرج|يتجول|بطيء/],
];

const SPECIES_RULES = [
  ["sheep", /غنم|غنمة|شاة|خروف|أغنام/],
  ["goat", /ماعز|جدي|جديّة|المعز/],
  ["camel-dromedary", /إبل|جمل|ناقة|رغاء/],
  ["arabian-horse", /خيل|فرس|حصان|مهر/],
  ["donkey", /حمير|حمار|نهيق/],
  ["bird", /طيور|طائر|حمام/],
];

const SOUND_RULES = [
  ["wind", /ريح|رياح|هبّات|هبوب/],
  ["human", /همهمة|همسة|نشاط|خطوات عابرة|murmur/i],
  ["animal", /ثغاء|رغاء|نهيق|صهيل|طيور|قطيع/],
  ["water", /ماء|بركة|رشح|بئر|دلو/],
  ["palm", /حفيف نخيل|نخيل/],
  ["fire", /نار|crackle/i],
  ["cloth", /قماش|خيام|مظلات/],
  ["rock", /صخر|صدى صخري|وادٍ/],
  ["cave", /كهف|صدى كهف/],
  ["market", /سوق|بضاعة/],
  ["gathering", /جموع|صفوف|كتل|خيام بعيدة/],
];

function parseRange(text, fallbackMax = 0) {
  const m = text.match(/(\d+)\s*[–\-]\s*(\d+)/);
  if (m) return [Number(m[1]), Number(m[2])];
  const single = text.match(/\((\d+)\)/);
  if (single) return [Number(single[1]), Number(single[1])];
  return [0, fallbackMax];
}

function humanCaps(text) {
  if (/^0\b|^0 دائم|^لا |^0–1|^0-1|0 داخل|0 دائم/.test(text.trim()) && !/desktop-high/.test(text)) {
    // may still allow a rare passer-by ("عابر نادر", "مسافر واحد", "اختياري")
    const rare = /عابر نادر|مسافر واحد|اختياري|زائر/.test(text);
    return rare ? { high: 1, balanced: 0, low: 0 } : { high: 0, balanced: 0, low: 0 };
  }
  const dh = text.match(/desktop-high\s*(\d+)/);
  const ba = text.match(/balanced\s*(\d+)/);
  const ml = text.match(/mobile-low\s*(\d+)(?:\s*[–\-]\s*(\d+))?/);
  if (dh) {
    const high = Number(dh[1]);
    const balanced = ba ? Number(ba[1]) : Math.max(1, Math.ceil(high * 0.6));
    const low = ml ? Number(ml[2] ?? ml[1]) : Math.max(0, Math.floor(high / 3));
    return { high, balanced, low };
  }
  const [min, max] = parseRange(text);
  const high = max;
  return { high, balanced: Math.max(min > 0 ? 1 : 0, Math.ceil(max * 0.55)), low: Math.max(0, Math.floor(max * 0.3)) };
}

function animalCaps(text) {
  if (/^لا حيوان|^0\b|^0 \(|لا حيوان داخل|0 داخل/.test(text.trim())) {
    const edge = /على بُعد|على بعد|الطرف|الحافة|عند الطرف|خارج/.test(text);
    return edge ? { high: 2, balanced: 1, low: 1 } : { high: 0, balanced: 0, low: 0 };
  }
  const [min, max] = parseRange(text);
  const high = Math.min(8, max);
  return { high, balanced: Math.max(1, Math.ceil(max * 0.6)), low: Math.max(0, Math.floor(max * 0.35)) };
}

function matchAll(rules, text, limit = 4) {
  const out = [];
  for (const [key, re] of rules) if (re.test(text) && !out.includes(key)) out.push(key);
  return out.slice(0, limit);
}

const sceneBible = new Map(bible.scenes.map((s) => [s.id, s]));
const entries = [];
for (const scene of registry.scenes) {
  const sb = sceneBible.get(scene.id);
  for (const lm of scene.landmarks) {
    const lb = sb.landmarks.find((l) => l.id === lm.id);
    const humanText = lb?.human || "";
    const animalText = lb?.animal || "";
    const soundText = lb?.sound || "";
    const caps = humanCaps(humanText);
    // Scene-specific overrides from Document B scene rules.
    if (scene.id === "hira-cave") {
      if (lm.id === "lm-hira-cave") { caps.high = 0; caps.balanced = 0; caps.low = 0; }
      else { caps.high = 1; caps.balanced = 0; caps.low = 0; }
    }
    if (scene.id === "madinah-closing") {
      caps.high = Math.min(caps.high, 2); caps.balanced = Math.min(caps.balanced, 1); caps.low = Math.min(caps.low, 1);
    }
    const roles = matchAll(ROLE_RULES, humanText, 4);
    const states = matchAll(STATE_RULES, humanText, 4);
    let species = matchAll(SPECIES_RULES, animalText, 4);
    if (lm.kind === "palm-grove") species.push("date-palm");
    if (lm.kind === "oasis-pool") species.push("date-palm");
    species = [...new Set(species)];
    const acaps = animalCaps(animalText);
    if (acaps.high === 0 && lm.kind === "palm-grove") { acaps.high = 0; acaps.balanced = 0; acaps.low = 0; }
    const quiet =
      scene.id === "hira-cave" ? "sacred_quiet" :
      /marker|cairn/.test(lm.kind) && ["badr-valley", "uhud-mountain", "khandaq-trench", "arafat-plain", "hunayn-valley", "tabuk-plain"].includes(scene.id) ? "reflection" :
      scene.id === "madinah-closing" ? "sacred_quiet" : null;
    const layers = matchAll(SOUND_RULES, soundText, 5);
    const interactionKind = /narrative|قراءة الحدث/.test(lb?.interactions || "") ? "narrative" : /ambience|أصغ/.test(lb?.interactions || "") ? "ambience" : "info";
    entries.push({
      id: lm.id, index: entries.length + 1, sceneId: scene.id, nameAr: lm.nameAr, kind: lm.kind, kindLabel: lb?.kindLabel || "",
      x: Number(lm.position[0].toFixed(2)), z: Number(lm.position[2].toFixed(2)), radius: lm.radius ?? 4,
      count: lm.count ?? null, yaw: lm.yaw ?? null,
      human: { high: caps.high, balanced: caps.balanced, low: caps.low, roles, states, text: humanText },
      animal: { high: acaps.high, balanced: acaps.balanced, low: acaps.low, species, text: animalText },
      sound: { layers, text: soundText },
      quiet,
      interaction: { kind: interactionKind, note: lb?.interactions || "" },
    });
  }
}

const ts = `/**
 * AUTO-GENERATED by scripts/witness-eye/generate-landmark-bible.mjs — do not edit by hand.
 * Sources: live WorldSceneRegistry (positions/kinds) + Document B Scene Production Bible 2026-12-16
 * (per-landmark HUMAN LIFE / ANIMAL LIFE / SOUND LIFE / interactions proposals).
 * Every count here is a PROPOSAL TARGET derived from Document B, not a historical claim or a measurement.
 */
import type { WorldLandmarkKind } from "../world-types";

export interface LandmarkBibleEntry {
  id: string;
  index: number;
  sceneId: string;
  nameAr: string;
  kind: WorldLandmarkKind;
  kindLabel: string;
  x: number;
  z: number;
  radius: number;
  count: number | null;
  yaw: number | null;
  human: { high: number; balanced: number; low: number; roles: string[]; states: string[]; text: string };
  animal: { high: number; balanced: number; low: number; species: string[]; text: string };
  sound: { layers: string[]; text: string };
  quiet: "sacred_quiet" | "reflection" | null;
  interaction: { kind: "info" | "narrative" | "ambience"; note: string };
}

export const LANDMARK_BIBLE: LandmarkBibleEntry[] = ${JSON.stringify(entries, null, 2)} as LandmarkBibleEntry[];
`;
mkdirSync("client/src/visual-golden/components/seerah/world/population", { recursive: true });
writeFileSync("client/src/visual-golden/components/seerah/world/population/landmarkBible.generated.ts", ts, "utf8");
console.log("entries", entries.length);
for (const e of entries) {
  console.log(`${String(e.index).padStart(2)} ${e.sceneId} ${e.id} H=${e.human.high}/${e.human.balanced}/${e.human.low} roles=${e.human.roles.join("+")} A=${e.animal.high} sp=${e.animal.species.join("+")} sound=${e.sound.layers.join("+")} quiet=${e.quiet}`);
}
