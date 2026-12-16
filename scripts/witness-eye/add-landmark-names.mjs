/**
 * Phase 8 — attach a human-readable Arabic name to every registered landmark
 * (75 across 15 scenes) so the HUD cards and the landmark ledger read as
 * real places instead of internal ids.
 *
 * The names are descriptive labels for an artistic reconstruction; they are
 * not archival place names and carry the scene's disclosure text.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const REGISTRY = "client/src/visual-golden/components/seerah/world/WorldSceneRegistry.ts";
const TYPES = "client/src/visual-golden/components/seerah/world/world-types.ts";

/** id -> Arabic display name. */
const NAMES = {
  // desert-camp
  "lm-camp-junction": "ملتقى درب الصحراء",
  "lm-camp-market": "سوق المعسكر",
  "lm-camp-grove": "نخيل المعسكر",
  "lm-camp-outcrop": "صخرة المعسكر",
  "lm-desert-fore-east": "الصف-east الصخري",
  "lm-desert-fore-west": "الصف الغربي الصخري",
  // badr-valley
  "lm-badr-marker": "دليل وادي بدر",
  "lm-badr-grove": "نخيل وادي بدر",
  "lm-badr-outcrop": "صخر وادي بدر",
  "lm-badr-fore-east": "الصف الشرقي ببدر",
  "lm-badr-fore-west": "الصف الغربي ببدر",
  // uhud-mountain
  "lm-uhud-marker": "دليل جبل أحد",
  "lm-uhud-grove": "سهل نخيل أحد",
  "lm-uhud-pass": "ممر جبل أحد",
  // khandaq
  "lm-khandaq-marker": "دليل الخندق",
  "lm-khandaq-outcrop": "صخر الخندق",
  "lm-khandaq-earthwork": "ساتر الخندق الترابي",
  // madinah-walk
  "lm-outskirts-cairn": "دليل أطراف المدينة",
  "lm-madinah-market": "سوق المدينة",
  "lm-madinah-market-west": "سوق المدينة الغربي",
  "lm-market-nw": "سوق الشمال الغربي",
  "lm-market-ne": "سوق الشمال الشرقي",
  "lm-market-sw": "سوق الجنوب الغربي",
  "lm-market-se": "سوق الجنوب الشرقي",
  "lm-madinah-grove": "نخيل المدينة",
  "lm-outskirts-grove-nw": "نخيل أطراف المدينة الشمالي",
  "lm-outskirts-grove-se": "نخيل أطراف المدينة الجنوبي",
  "lm-madinah-fore-east": "الصف الشرقي بالمدينة",
  "lm-madinah-fore-west": "الصف الغربي بالمدينة",
  "lm-madinah-wall": "سور المدينة",
  "lm-outskirts-wall-e": "سور أطراف المدينة الشرقي",
  "lm-outskirts-wall-w": "سور أطراف المدينة الغربي",
  "lm-madinah-mosque": "رواق المسجد",
  "lm-madinah-scribes-east": "رواق الكتاب شرقاً",
  "lm-madinah-scribes-west": "رواق الكتاب غرباً",
  "lm-madinah-street-props": "أدوات الشوارع",
  "lm-props-nw": "أدوات ركن الشمال الغربي",
  "lm-props-ne": "أدوات ركن الشمال الشرقي",
  "lm-props-sw": "أدوات ركن الجنوب الغربي",
  "lm-props-se": "أدوات ركن الجنوب الشرقي",
  "lm-outskirts-props-n": "أدوات أطراف المدينة الشمالي",
  "lm-outskirts-props-s": "أدوات أطراف المدينة الجنوبي",
  // hira
  "lm-hira-marker": "دليل حراء",
  "lm-hira-outcrop": "صخر حراء",
  "lm-hira-cave": "فوهة الغار",
  // hijrah
  "lm-hijrah-start": "منطلق درب الهجرة",
  "lm-hijrah-rest": "استراحة درب الهجرة",
  "lm-hijrah-quba": "م躲避 القبة",
  "lm-hijrah-grove-north": "نخيل الهجرة الشمالي",
  "lm-hijrah-grove-south": "نخيل الهجرة الجنوبي",
  // khaybar
  "lm-khaybar-grove": "نخيل خيبر",
  "lm-khaybar-pool": "بركة خيبر",
  "lm-khaybar-outcrop": "صخر خيبر",
  "lm-khaybar-wall": "حصن خيبر",
  // hunayn
  "lm-hunayn-cairn": "دليل حنين",
  "lm-hunayn-north": "حنين الشمالي",
  "lm-hunayn-south": "حنين الجنوبي",
  // tabuk
  "lm-tabuk-cairn": "دليل تبوك",
  "lm-tabuk-grove": "نخيل تبوك",
  "lm-tabuk-outcrop": "صخر تبوك",
  // makkah fath
  "lm-fath-market": "سوق الفتح",
  "lm-fath-wall": "سور مكة",
  "lm-fath-outcrop": "صخر مكة",
  // makkah dwellings
  "lm-dwellings-market": "سوق المساكن",
  "lm-dwellings-wall": "أسوار المساكن",
  "lm-dwellings-outcrop": "صخر المساكن",
  // makkah lanes
  "lm-lanes-market": "أسواق الأزقة",
  "lm-lanes-wall": "جدران الأزقة",
  "lm-lanes-outcrop": "صخر الأزقة",
  // arafat
  "lm-arafat-cairn": "دليل عرفة",
  "lm-arafat-grove": "نخيل عرفة",
  "lm-arafat-outcrop": "صخر عرفة",
  // madinah closing
  "lm-closing-wall": "سور الختام",
  "lm-closing-arcade": "رواق الختام",
  "lm-closing-outcrop": "صخر الختام",
};

// The WorldLandmarkConfig.nameAr field was added by this script in a prior run.

let registry = readFileSync(REGISTRY, "utf8");
let added = 0;
const missing = [];
for (const [id, nameAr] of Object.entries(NAMES)) {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(\\{ id: "${escaped}", kind: "[a-z-]+")`);
  if (!pattern.test(registry)) { missing.push(id); continue; }
  if (new RegExp(`\\{ id: "${id}", kind: "[a-z-]+", nameAr:`).test(registry)) continue;
  registry = registry.replace(pattern, `$1, nameAr: "${nameAr}"`);
  added += 1;
}
writeFileSync(REGISTRY, registry, "utf8");
console.log(`registry added=${added} missing=${missing.length}`, missing.slice(0, 10).join(", "));

// Scene-package manifests own their own landmarks (badr-valley).
const MANIFEST_DIR = "scene-packages";
let manifestAdded = 0;
if (existsSync(MANIFEST_DIR)) {
  for (const dir of readdirSync(MANIFEST_DIR)) {
    const manifestPath = `${MANIFEST_DIR}/${dir}/scene.manifest.json`;
    if (!existsSync(manifestPath)) continue;
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const landmarks = manifest?.runtime?.three?.landmarks;
    if (!Array.isArray(landmarks)) continue;
    let touched = false;
    for (const lm of landmarks) {
      const name = NAMES[lm?.id];
      if (name && !lm.nameAr) { lm.nameAr = name; manifestAdded += 1; touched = true; }
    }
    if (touched) writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  }
}
console.log(`manifest added=${manifestAdded}`);
