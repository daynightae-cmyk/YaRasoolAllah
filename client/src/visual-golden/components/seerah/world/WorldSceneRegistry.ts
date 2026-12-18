/**
 * WorldSceneRegistry — Configuration registry for Living Seerah World scenes.
 *
 * Each scene is a complete, walkable 3D environment with:
 * - Procedural terrain (biome, bounds, materials)
 * - Atmosphere (sky, fog, sun, horizon)
 * - Life entities (camels, tents, palms, awnings)
 * - Audio zones (spatial ambience)
 * - Interaction points (educational, transitions)
 * - Entry/exit points
 *
 * Scenes are artistic reconstructions, not archaeological surveys.
 * All historical facts link to governed content (seerah database, atlas).
 */

import * as THREE from "three";
import type { WorldSceneConfig, WorldInteractionPoint, WorldAudioZone, WorldParticleSystemConfig, LivingPropKind } from "./world-types";
import { getTerrainScene } from "@/visual-golden/services/seerah-terrain";
import { getGhazawatScene } from "@/visual-golden/services/seerah-ghazawat";
import badrValleyManifest from "../../../../../../scene-packages/badr-valley/scene.manifest.json";
import { sceneManifestToWorldScene } from "./scene-manifest-adapter";

export type { WorldSceneConfig } from "./world-types";

/** Helper to create an interaction point. */
function createInteraction(
  id: string,
  position: THREE.Vector3,
  radius: number,
  kind: WorldInteractionPoint["kind"],
  labelAr: string,
  descriptionAr: string,
  targetRef?: WorldInteractionPoint["targetRef"],
): WorldInteractionPoint {
  return { id, position, radius, kind, labelAr, descriptionAr, targetRef };
}

/** Helper to create an audio zone. */
function createAudioZone(
  id: string,
  bounds: THREE.Box3,
  ambienceId: string,
  fadeDistance = 15,
  priority = 0,
): WorldAudioZone {
  return { id, bounds, ambienceId, fadeDistance, priority };
}

/** Helper to create a particle system config. */
function createParticles(
  id: string,
  count: number,
  area: THREE.Box3,
  particleSize: number,
  color: THREE.Color | THREE.Color[],
  opacity: number,
  velocity: THREE.Vector3,
  turbulence: number,
  lifetime: number,
  spawnRate: number,
): WorldParticleSystemConfig {
  return { id, count, area, particleSize, color, opacity, velocity, turbulence, lifetime, spawnRate };
}

/* ============================================================
 * SCENE 1: Desert Path & Market Camp (The Living World Entry)
 * ============================================================ */
export const SCENE_DESERT_CAMP: WorldSceneConfig = {
  id: "desert-camp",
  nameAr: "درب الصحراء ومعسكر القوافل",
  descriptionAr: "ممر صحراوي يربط بين بيئات السيرة، ومعسكر قوافل على جانب الطريق.",
  seed: 20261122,
  biome: "dunes",
  bounds: { width: 200, depth: 200, height: 50 },
  // Late-afternoon light over a caravan road; the wind is what moves here.
  environment: { startHour: 16.4, cycleMinutes: 40, climate: "dusty" },
  skyColor: "#3a2f1c",
  fogColor: "#4a3a26",
  fogNear: 30,
  fogFar: 165,
  sunPosition: new THREE.Vector3(-40, 60, 30),
  sunColor: "#ffd9a0",
  sunIntensity: 2.2,
  groundColor: "#a8845c",
  groundRoughness: 0.95,
  groundMetalness: 0,
  rockColor: "#8b7355",
  entryPosition: new THREE.Vector3(0, 2, 70),
  // Camera forward is (-sin yaw, -cos yaw): yaw 0 faces -Z, toward the camp
  // at the world's centre (the player spawns at +Z on the desert path).
  entryYaw: 0,
  // ---- ROAD NETWORK ----
  // A caravan track crossing the camp with a branch to every travel gate,
  // plus narrow footpaths to the well, the merchant and the guide.
  paths: [
    { points: [[0, 70], [0, 40], [0, 10], [0, -20], [0, -58], [0, -80]], width: 4.2 },
    [[0, 40], [-28, 48], [-58, 56]],
    [[0, -10], [-30, -32], [-58, -56]],
    [[0, 40], [30, 48], [58, 56]],
    [[0, -10], [30, -32], [58, -56]],
    { points: [[0, 10], [-8, 14], [-15, 15]], kind: "footpath" },
    { points: [[0, 10], [6, 9], [12, 8]], kind: "footpath" },
    [[0, -10], [10, -10], [20, -10]],
    { points: [[-15, 15], [-20, -4], [-25, -20]], kind: "footpath" },
  ],
  // ---- LANDMARKS ----
  landmarks: [
    { id: "lm-camp-junction", kind: "waypoint-cairn", nameAr: "ملتقى درب الصحراء", position: new THREE.Vector3(2, 2, 12), radius: 1.2 },
    { id: "lm-camp-market", kind: "market-stalls", nameAr: "سوق المعسكر", position: new THREE.Vector3(-17, 2, 18), radius: 6, count: 3, yaw: 0.25 },
    { id: "lm-camp-grove", kind: "palm-grove", nameAr: "نخيل المعسكر", position: new THREE.Vector3(26, 2, -16), radius: 13, count: 6 },
    { id: "lm-camp-outcrop", kind: "rock-outcrop", nameAr: "صخرة المعسكر", position: new THREE.Vector3(-42, 2, -12), radius: 8, count: 6 },
    // FOREGROUND: two small rock clusters flanking the desert path at the
    // traveller's near view (z~58-62 from the z=70 spawn), framing the road
    // to the camp at centre without blocking it (road runs at x=0). Gives the
    // scene a Near ~15m / Mid: camp ~30m / Far: dunes falloff instead of flat
    // empty sand. Authored ±5m lateral so the carriageway stays walkable.
    { id: "lm-desert-fore-east", kind: "rock-outcrop", nameAr: "الصف-east الصخري", position: new THREE.Vector3(5.5, 2, 58), radius: 4, count: 4 },
    { id: "lm-desert-fore-west", kind: "rock-outcrop", nameAr: "الصف الغربي الصخري", position: new THREE.Vector3(-4.5, 2, 62), radius: 3.6, count: 5 },
  ],
  props: [
    { id: "prop-well-camp", type: "well", position: new THREE.Vector3(12, 2, 8) },
    { id: "prop-fire-camp", type: "campfire", position: new THREE.Vector3(2, 2, 16) },
  ],
  // Static manifest-verified living props beside the caravan track — never on
  // the roads, never at an interaction anchor (collider: none by contract).
  livingProps: [
    { id: "lp-camp-camel", kind: "camel-dromedary", position: new THREE.Vector3(16, 2, -6), yaw: 2.1 },
    { id: "lp-camp-sheep-1", kind: "sheep", position: new THREE.Vector3(21, 2, -21), yaw: 0.8 },
    { id: "lp-camp-sheep-2", kind: "sheep", position: new THREE.Vector3(-27, 2, 25), yaw: 2.9 },
    { id: "lp-camp-goat", kind: "goat", position: new THREE.Vector3(-31, 2, 31), yaw: 1.2 },
    { id: "lp-camp-palm-1", kind: "date-palm", position: new THREE.Vector3(25, 2, -13), yaw: 0.4 },
    { id: "lp-camp-palm-2", kind: "date-palm", position: new THREE.Vector3(31, 2, -21), yaw: 2.6 },
    { id: "lp-camp-tent", kind: "bedouin-tent", position: new THREE.Vector3(-10, 2, 23), yaw: 0.4 },
    { id: "lp-camp-camel-lowpoly", kind: "camel-dromedary-lowpoly", position: new THREE.Vector3(19, 2, -11), yaw: 2.6 },
    { id: "lp-camp-stall-striped", kind: "market-stall-striped", position: new THREE.Vector3(-23, 2, 14), yaw: 0.25 },
    { id: "lp-camp-rock", kind: "desert-rock-formation", position: new THREE.Vector3(-44, 2, -15), yaw: 1.1 },
    // Caravan stock on the east verge: pack horses and a lead camel beside
    // the road, clear of the walkway — a working stop reads as inhabited.
    { id: "lp-camp-horse-east", kind: "arabian-horse", position: new THREE.Vector3(26, 2, -2), yaw: 1.4 },
    { id: "lp-camp-camel-east", kind: "camel-dromedary", position: new THREE.Vector3(30, 2, -10), yaw: 2.2 },
    { id: "lp-camp-donkey-east", kind: "donkey", position: new THREE.Vector3(24, 2, 20), yaw: 0.6 },
    // Grazing flock on the west side, beside the grove and the well.
    { id: "lp-camp-goat-west", kind: "goat", position: new THREE.Vector3(-34, 2, 18), yaw: 2.9 },
    { id: "lp-camp-sheep-west-1", kind: "sheep", position: new THREE.Vector3(-30, 2, 8), yaw: 1.1 },
    { id: "lp-camp-sheep-west-2", kind: "sheep", position: new THREE.Vector3(-36, 2, 12), yaw: 0.4 },
    { id: "lp-camp-sheep-west-3", kind: "sheep", position: new THREE.Vector3(-28, 2, 22), yaw: 1.8 },
    // Additional camp tents flanking the market stalls.
    { id: "lp-camp-tent-east", kind: "bedouin-tent", position: new THREE.Vector3(-2, 2, 26), yaw: 1.9 },
    { id: "lp-camp-tent-west", kind: "bedouin-tent", position: new THREE.Vector3(-20, 2, 32), yaw: 0.3 },
    // Carved market stall beside the main stall row.
    { id: "lp-camp-stall-carved", kind: "market-stall-carved", position: new THREE.Vector3(-12, 2, 24), yaw: 2.1 },
    // Arabian market cluster near the well — shaded awnings and trade goods.
    { id: "lp-camp-market-cluster", kind: "arabian-market", position: new THREE.Vector3(-8, 2, 20), yaw: 1.57 },
    // Mud-brick houses from the owner-attested free source (GLB-009/029),
    // processed under rights OWNER_DECLARED_FREE_2026-12-17. Set back from
    // the carriageway and from every interaction anchor.
    { id: "lp-camp-house-arab", kind: "mud-house-arab", position: new THREE.Vector3(-40, 2, 42), yaw: 0.35 },
    { id: "lp-camp-house-square", kind: "mud-house-square", position: new THREE.Vector3(40, 2, 42), yaw: -0.35 },
  ],
  // Mud-brick settlement around the camp: low houses fronting the carriageway
  // on both sides, with courtyard houses set back behind them. The road stays
  // open at x=0; buildings stand off the road at x ≈ ±20 to ±40 so the
  // traveller walks through a living settlement, not empty sand.
  structures: [
    { x: -34, z: 26, yaw: 0.4, width: 6, height: 3.2, depth: 8 },
    { x: -32, z: 14, yaw: 0.3, width: 5.5, height: 3.0, depth: 7 },
    { x: -30, z: 2, yaw: 0.2, width: 6.5, height: 3.4, depth: 9 },
    { x: -28, z: -10, yaw: 0.1, width: 5.5, height: 3.0, depth: 7 },
    { x: -26, z: -22, yaw: 0.0, width: 6, height: 3.2, depth: 8 },
    { x: 34, z: 26, yaw: -0.4, width: 6, height: 3.2, depth: 8 },
    { x: 32, z: 14, yaw: -0.3, width: 5.5, height: 3.0, depth: 7 },
    { x: 30, z: 2, yaw: -0.2, width: 6.5, height: 3.4, depth: 9 },
    { x: 28, z: -10, yaw: -0.1, width: 5.5, height: 3.0, depth: 7 },
    { x: 26, z: -22, yaw: 0.0, width: 6, height: 3.2, depth: 8 },
    { x: -44, z: 18, yaw: 0.5, width: 7, height: 3.4, depth: 9, courtyard: true },
    { x: -44, z: 0, yaw: 0.3, width: 6, height: 3.0, depth: 7 },
    { x: 44, z: 18, yaw: -0.5, width: 7, height: 3.4, depth: 9, courtyard: true },
    { x: 44, z: 0, yaw: -0.3, width: 6, height: 3.0, depth: 7 },
    { x: -52, z: -12, yaw: 0.2, width: 5.5, height: 2.9, depth: 6 },
    { x: -52, z: -26, yaw: 0.1, width: 5, height: 2.8, depth: 6 },
    { x: 52, z: -12, yaw: -0.2, width: 5.5, height: 2.9, depth: 6 },
    { x: 52, z: -26, yaw: -0.1, width: 5, height: 2.8, depth: 6 },
  ],
  exits: [
    createInteraction(
      "exit-to-reading",
      new THREE.Vector3(0, 2, -80),
      4,
      "transition",
      "العودة إلى القراءة",
      "الخروج من العالم الحي والعودة إلى تجربة السيرة المقروءة",
      { type: "chapter", id: "hijra-to-madinah" },
    ),
    // ---- TRAVEL GATES (living-world network) ----
    createInteraction(
      "gate-to-hira-cave",
      new THREE.Vector3(-58, 2, 56),
      5,
      "transition",
      "بوابة غار حراء",
      "سفر إلى غار حراء في جبل نور؛ مشهد ليلي لمكان التحنث، بلا تمثيل للوحي.",
      { type: "scene", id: "hira-cave" },
    ),
    createInteraction(
      "gate-to-badr-valley",
      new THREE.Vector3(-58, 2, -56),
      5,
      "transition",
      "بوابة وادي بدر",
      "سفر إلى وادي بدر؛ تضاريس تفسيرية لموقع المعركة الأولى كما تصفه المصادر.",
      { type: "scene", id: "badr-valley" },
    ),
    createInteraction(
      "gate-to-uhud-mountain",
      new THREE.Vector3(58, 2, -56),
      5,
      "transition",
      "بوابة جبل أحد",
      "سفر إلى سفح جبل أحد؛ موقف مراقبة يشرح علاقة المكان بالخبر.",
      { type: "scene", id: "uhud-mountain" },
    ),
    createInteraction(
      "gate-to-madinah-walk",
      new THREE.Vector3(58, 2, 56),
      5,
      "transition",
      "بوابة المدينة الأولى",
      "سفر إلى شوارع يثرب بعد الهجرة؛ ساحة المسجد الأول والبيوت الطينية.",
      { type: "scene", id: "madinah-walk" },
    ),
    createInteraction(
      "gate-to-hijrah-road",
      new THREE.Vector3(0, 2, -58),
      5,
      "transition",
      "بوابة درب الهجرة",
      "سفر إلى درب الهجرة الصحراوي؛ مسار تعليمي بين مكة والمدينة.",
      { type: "scene", id: "hijrah-road" },
    ),
    createInteraction(
      "gate-to-khaybar-oasis",
      new THREE.Vector3(70, 2, 70),
      5,
      "transition",
      "بوابة واحة خيبر",
      "سفر إلى واحة خيبر وحصونها؛ بيئة نخيل وعمارة عامة تفسيرية.",
      { type: "scene", id: "khaybar-oasis" },
    ),
    createInteraction(
      "gate-to-hunayn-valley",
      new THREE.Vector3(-70, 2, 70),
      5,
      "transition",
      "بوابة وادي حنين",
      "سفر إلى وادي حنين الضيق؛ تضاريس تفسيرية بلا إحداثيات موثقة.",
      { type: "scene", id: "hunayn-valley" },
    ),
    createInteraction(
      "gate-to-tabuk-plain",
      new THREE.Vector3(70, 2, -70),
      5,
      "transition",
      "بوابة سهل تبوك",
      "سفر إلى السهل المفتوح في طريق تبوك؛ بيئة صحراوية تفسيرية.",
      { type: "scene", id: "tabuk-plain" },
    ),
    createInteraction(
      "gate-to-makkah-fath",
      new THREE.Vector3(-70, 2, -70),
      5,
      "transition",
      "بوابة مكة الفتح",
      "سفر إلى محيط مكة زمن الفتح؛ عمارة عامة تفسيرية بلا تجسيد.",
      { type: "scene", id: "makkah-fath" },
    ),
    createInteraction(
      "gate-to-makkah-dwellings",
      new THREE.Vector3(90, 2, 90),
      5,
      "transition",
      "بوابة مساكن مكة",
      "سفر إلى مساكن مكة قبل البعثة؛ عمارة عامة تفسيرية.",
      { type: "scene", id: "makkah-dwellings" },
    ),
    createInteraction(
      "gate-to-makkah-lanes",
      new THREE.Vector3(-90, 2, 90),
      5,
      "transition",
      "بوابة أزقة مكة",
      "سفر إلى أزقة مكة زمن الدعوة؛ بيئة عامة تفسيرية.",
      { type: "scene", id: "makkah-lanes" },
    ),
    createInteraction(
      "gate-to-arafat-plain",
      new THREE.Vector3(90, 2, -90),
      5,
      "transition",
      "بوابة سهل عرفات",
      "سفر إلى سهل عرفات زمن حجة الوداع؛ بيئة محايدة تفسيرية.",
      { type: "scene", id: "arafat-plain" },
    ),
    createInteraction(
      "gate-to-madinah-closing",
      new THREE.Vector3(-90, 2, -90),
      5,
      "transition",
      "بوابة ختام المدينة",
      "سفر إلى بيئة ختامية ساكنة لقراءة الفصل الأخير؛ بلا تجسيد.",
      { type: "scene", id: "madinah-closing" },
    ),
  ],
  interactions: [
    createInteraction(
      "info-camp",
      new THREE.Vector3(-5, 2, 5),
      3,
      "info",
      "معسكر القوافل",
      "موقع استراحة للقوافل التجارية على درب الهجرة؛ خيام بسيطة، آبار ماء، وحراسة ليلية. لا تصوير للأشخاص.",
      { type: "chapter", id: "hijra-to-madinah" },
    ),
    createInteraction(
      "info-well",
      new THREE.Vector3(12, 2, 8),
      2.5,
      "info",
      "بئر الماء",
      "مصدر ماء حيوي على طريق القوافل؛ الآبار في المصادر تحدد محطات الطريق. لا تصوير تاريخي دقيق.",
      { type: "atlas", id: "قباء" },
    ),
    createInteraction(
      "info-tent-merchant",
      new THREE.Vector3(-15, 2, 15),
      3,
      "info",
      "خيمة تاجر",
      "خيمة تاجر القوافل تحمل بضائع الحجاز؛ الحياة التجارية موثقة في المصادر. لا تجسيد لشخصيات محددة.",
      { type: "database", id: "bahira" },
    ),
    createInteraction(
      "info-caravan",
      new THREE.Vector3(20, 2, -10),
      4,
      "info",
      "قافلة قادمة",
      "قافلة تصل من الشمال تحمل الزاد والمتاع؛ حركة القوافل تشرح السياق الاقتصادي للسيرة.",
      { type: "chapter", id: "establishing-state" },
    ),
    createInteraction(
      "info-guide",
      new THREE.Vector3(-25, 2, -20),
      3,
      "info",
      "دلال الطريق",
      "مرشد خبير بطرق الصحراء؛ الدلالة مهنة موثقة في عصر الرسالة. لا تمثيل لشخص بعينه.",
      { type: "database", id: "cave-thawr" },
    ),
  ],
  audioZones: [
    createAudioZone(
      "zone-camp",
      new THREE.Box3(new THREE.Vector3(-30, 0, -10), new THREE.Vector3(30, 15, 30)),
      "ambience-camp",
      15,
      10,
    ),
    createAudioZone(
      "zone-desert",
      new THREE.Box3(new THREE.Vector3(-100, 0, -100), new THREE.Vector3(100, 20, 100)),
      "ambience-desert-wind",
      20,
      0,
    ),
    createAudioZone(
      "zone-market",
      new THREE.Box3(new THREE.Vector3(-20, 0, 10), new THREE.Vector3(20, 15, 50)),
      "ambience-market",
      10,
      5,
    ),
  ],
  lifeEntities: [
    // Camels
    { id: "camel-1", animationType: "idle", animationSpeed: 0.6, cullDistance: 100 },
    { id: "camel-2", animationType: "graze", animationSpeed: 0.4, cullDistance: 100 },
    { id: "camel-3", animationType: "walk", animationSpeed: 0.8, cullDistance: 120 },
    // Tents
    { id: "tent-1", animationType: "sway", animationSpeed: 0.3, cullDistance: 80 },
    { id: "tent-2", animationType: "sway", animationSpeed: 0.35, cullDistance: 80 },
    { id: "tent-3", animationType: "sway", animationSpeed: 0.4, cullDistance: 80 },
    // Awnings
    { id: "awning-1", animationType: "flutter", animationSpeed: 0.5, cullDistance: 60 },
    { id: "awning-2", animationType: "flutter", animationSpeed: 0.6, cullDistance: 60 },
    // Palms near well
    { id: "palm-1", animationType: "sway", animationSpeed: 0.25, cullDistance: 100 },
    { id: "palm-2", animationType: "sway", animationSpeed: 0.3, cullDistance: 100 },
  ],
  particles: [
    createParticles(
      "sand-drift",
      800,
      new THREE.Box3(new THREE.Vector3(-100, 0.5, -100), new THREE.Vector3(100, 15, 100)),
      0.08,
      new THREE.Color("#d4c4a0"),
      0.35,
      new THREE.Vector3(-0.3, 0, -0.15),
      0.4,
      15,
      40,
    ),
    createParticles(
      "dust-motes-camp",
      200,
      new THREE.Box3(new THREE.Vector3(-25, 0.5, -5), new THREE.Vector3(25, 8, 35)),
      0.04,
      [new THREE.Color("#f5e8d0"), new THREE.Color("#e8d4b8")],
      0.25,
      new THREE.Vector3(0.05, 0.02, 0.03),
      0.2,
      8,
      15,
    ),
  ],
  disclosureAr: "بيئة صحراوية ومعسكر قوافل ثلاثية الأبعاد تفسيرية — تضاريس عامة، عمارة غير موثقة، لا تجسيد لأي شخصية تاريخية.",
  canonicalRef: { chapterId: "hijra-to-madinah", eventId: "arrival-quba" },
};

/* ============================================================
 * SCENE 2: Badr Valley (Campaign Environment)
 * Authored in scene-packages/badr-valley/scene.manifest.json (P03).
 * The manifest is the source; this export is the validated runtime view.
 * ============================================================ */
export const SCENE_BADR_VALLEY: WorldSceneConfig = sceneManifestToWorldScene(badrValleyManifest);

/* ============================================================
 * SCENE 3: Uhud Mountain (Campaign Environment)
 * ============================================================ */
export const SCENE_UHUD_MOUNTAIN: WorldSceneConfig = {
  id: "uhud-mountain",
  nameAr: "جبل أحد",
  descriptionAr: "موقف مراقبة من السهل باتجاه جبل أحد؛ التضاريس هنا تفسير فني لعلاقة المكان بالخبر.",
  seed: 20261124,
  biome: "rocky-plain",
  bounds: { width: 160, depth: 160, height: 60 },
  // Early morning on the mountain — the light is still climbing.
  environment: { startHour: 8.3, cycleMinutes: 46, climate: "arid" },
  skyColor: "#2a1f14",
  fogColor: "#3d2c1a",
  fogNear: 40,
  fogFar: 195,
  sunPosition: new THREE.Vector3(-25, 45, 15),
  sunColor: "#ffd9a0",
  sunIntensity: 2.1,
  groundColor: "#6b5136",
  groundRoughness: 0.94,
  groundMetalness: 0,
  rockColor: "#7d6248",
  // Uhud dominates the scene as a real, layered mountain at the far side
  // (negative Z). Artistic reconstruction, not a surveyed elevation.
  authoredMountains: [
    { x: 0, z: -70, height: 78, width: 125, falloff: 2.1 },
    { x: -62, z: -42, height: 48, width: 80, falloff: 2.6, ridgeAngle: 0.5, ridgeStretch: 2.2 },
    { x: 62, z: -52, height: 52, width: 90, falloff: 2.6 },
  ],
  entryPosition: new THREE.Vector3(0, 2, 55),
  entryYaw: 0, // face -Z: toward the scene centre from the +Z spawn point
  // ---- ROAD NETWORK ----
  // The approach road climbs from the plain towards the pass, with a ridge
  // trail and a short spur to the archers' vantage.
  paths: [
    { points: [[0, 55], [0, 25], [-15, 5], [-6, -4], [12, -5], [22, -24], [42, -44], [64, -62]], width: 4 },
    { points: [[0, 55], [-8, 52], [-15, 50]], width: 3 },
    { points: [[12, -5], [8, -8], [5, -10]], kind: "footpath" },
    { points: [[-15, 5], [-28, -8], [-36, -28]], kind: "footpath" },
  ],
  // ---- LANDMARKS ----
  landmarks: [
    { id: "lm-uhud-marker", kind: "waypoint-cairn", nameAr: "دليل جبل أحد", position: new THREE.Vector3(0, 2, 27), radius: 1.3 },
    { id: "lm-uhud-pass", kind: "rock-outcrop", nameAr: "ممر جبل أحد", position: new THREE.Vector3(12, 2, -5), radius: 9, count: 7 },
    { id: "lm-uhud-grove", kind: "palm-grove", nameAr: "سهل نخيل أحد", position: new THREE.Vector3(-30, 2, 28), radius: 10, count: 4 },
  ],
  livingProps: [
    { id: "lp-uhud-rock", kind: "desert-rock-formation", position: new THREE.Vector3(15, 2, -12), yaw: 0.8 },
    // Supply-train animals beside the lower-plain camp: pack camels and
    // horses tethered off the approach road, clear of the ridge trail.
    { id: "lp-uhud-camel-1", kind: "camel-dromedary", position: new THREE.Vector3(-28, 2, -4), yaw: 1.1 },
    { id: "lp-uhud-camel-2", kind: "camel-dromedary", position: new THREE.Vector3(-32, 2, -10), yaw: 2.4 },
    { id: "lp-uhud-horse-1", kind: "arabian-horse", position: new THREE.Vector3(-24, 2, 2), yaw: 0.7 },
    { id: "lp-uhud-horse-2", kind: "arabian-horse", position: new THREE.Vector3(-20, 2, -8), yaw: 1.9 },
    { id: "lp-uhud-donkey", kind: "donkey", position: new THREE.Vector3(-30, 2, 6), yaw: 0.3 },
    { id: "lp-uhud-goat", kind: "goat", position: new THREE.Vector3(-34, 2, 14), yaw: 2.1 },
    { id: "lp-uhud-sheep-1", kind: "sheep", position: new THREE.Vector3(-32, 2, 20), yaw: 1.0 },
    { id: "lp-uhud-sheep-2", kind: "sheep", position: new THREE.Vector3(-28, 2, 24), yaw: 0.5 },
    // Additional supply tents beside the campfire, off the carriageway.
    { id: "lp-uhud-tent-2", kind: "bedouin-tent", position: new THREE.Vector3(-16, 2, -18), yaw: 1.4 },
    { id: "lp-uhud-tent-3", kind: "bedouin-tent", position: new THREE.Vector3(-12, 2, -24), yaw: 2.7 },
    // Market stall cluster beside the supply camp — shaded canopies and trade goods.
    { id: "lp-uhud-stall-carved", kind: "market-stall-carved", position: new THREE.Vector3(-26, 2, -16), yaw: 0.5 },
    { id: "lp-uhud-stall-striped", kind: "market-stall-striped", position: new THREE.Vector3(-18, 2, -20), yaw: 2.2 },
    // Low mud dwellings beyond the supply camp, off the mountain path.
    { id: "lp-uhud-house-arab", kind: "mud-house-arab", position: new THREE.Vector3(32, 2, 32), yaw: -0.4 },
    { id: "lp-uhud-house-square", kind: "mud-house-square", position: new THREE.Vector3(-40, 2, -32), yaw: 0.6 },
  ],
  // Mud-brick settlement edge around the supply camp: low houses fronting the
  // ridge trail, keeping the road and the archers' vantage clear.
  structures: [
    { x: -42, z: -4, yaw: 0.6, width: 6, height: 3.2, depth: 8 },
    { x: -40, z: -16, yaw: 0.5, width: 5.5, height: 3.0, depth: 7 },
    { x: -38, z: -28, yaw: 0.4, width: 6.5, height: 3.4, depth: 9 },
    { x: -36, z: -40, yaw: 0.3, width: 5.5, height: 3.0, depth: 7 },
    { x: -34, z: -52, yaw: 0.2, width: 6, height: 3.2, depth: 8 },
    { x: -44, z: 6, yaw: 0.8, width: 7, height: 3.4, depth: 9, courtyard: true },
    { x: -46, z: -8, yaw: 0.7, width: 5.5, height: 2.9, depth: 6 },
    { x: -48, z: -20, yaw: 0.6, width: 6, height: 3.1, depth: 7 },
  ],
  exits: [
    createInteraction(
      "exit-to-reading",
      new THREE.Vector3(-15, 3, 50),
      3,
      "transition",
      "العودة إلى القراءة",
      "الخروج إلى سجل غزوة أحد",
      { type: "event", id: "uhud" },
    ),
    // ---- TRAVEL GATE (back to the desert road) ----
    createInteraction(
      "gate-to-desert-camp",
      new THREE.Vector3(64, 2, -62),
      5,
      "transition",
      "بوابة درب الصحراء",
      "سفر إلى درب الصحراء ومعسكر القوافل، نقطة الانطلاق بين بيئات السيرة.",
      { type: "scene", id: "desert-camp" },
    ),
  ],
  interactions: [
    createInteraction(
      "info-uhud-plain",
      new THREE.Vector3(0, 2, 25),
      3,
      "info",
      "من السهل نحو الجبل",
      "موقف مراقبة من السهل باتجاه جبل أحد؛ التضاريس تفسير فني لعلاقة المكان بالخبر.",
      { type: "event", id: "uhud" },
    ),
    createInteraction(
      "info-uhud-hillside",
      new THREE.Vector3(-15, 4, 5),
      3,
      "info",
      "سفح الجبل",
      "من السفح تظهر صخور الجبل الحمراء المعروفة في وصف أحد؛ البيئة الجبلية تشرح أثر المكان.",
      { type: "event", id: "uhud" },
    ),
    createInteraction(
      "info-uhud-pass",
      new THREE.Vector3(12, 6, -5),
      3,
      "info",
      "مطل الممر",
      "مطل فني على ممر بين الصخور — محطة تأملية لدرس الثبات، بلا تجسيد للأشخاص.",
      { type: "event", id: "uhud" },
    ),
    createInteraction(
      "info-uhud-archers",
      new THREE.Vector3(5, 8, -10),
      2.5,
      "narrative",
      "موضع الرماة (تفسيري)",
      "المصادر تذكر موضع الرماة على الجبل؛ الموقع هنا تقريبي توضيحي فقط.",
      { type: "database", id: "uhud" },
    ),
  ],
  audioZones: [
    createAudioZone(
      "zone-uhud-mountain",
      new THREE.Box3(new THREE.Vector3(-80, 0, -80), new THREE.Vector3(80, 25, 80)),
      "ambience-desert-wind",
      20,
      0,
    ),
  ],
  lifeEntities: [
    { id: "palm-uhud-1", animationType: "sway", animationSpeed: 0.3, cullDistance: 80 },
    { id: "palm-uhud-2", animationType: "sway", animationSpeed: 0.25, cullDistance: 80 },
    // A supply camp on the lower plain, off the approach road, behind the
    // abstract column - the logistics tail, not a documented deployment.
    { id: "tent-uhud-1", animationType: "sway", animationSpeed: 0.34, cullDistance: 80, position: new THREE.Vector3(-24, 0, -8) },
    { id: "tent-uhud-2", animationType: "sway", animationSpeed: 0.4, cullDistance: 80, position: new THREE.Vector3(-19, 0, -14) },
  ],
  props: [
    { id: "prop-fire-uhud", type: "campfire", position: new THREE.Vector3(-22, 0, -12) },
  ],
  particles: [
    createParticles(
      "uhud-dust",
      600,
      new THREE.Box3(new THREE.Vector3(-80, 0.5, -80), new THREE.Vector3(80, 15, 80)),
      0.05,
      new THREE.Color("#a89478"),
      0.25,
      new THREE.Vector3(-0.15, 0.02, -0.1),
      0.3,
      10,
      30,
    ),
  ],
  disclosureAr: "بيئة جبلية ثلاثية الأبعاد تفسيرية لجبل أحد — إعادة بناء فنية تقريبية تشمل عموداً عسكرياً مجرّداً (بلا وجوه ولا شعارات) بمعسكر إمداد صغير؛ ليست مسحًا أثريًا ولا إعادة تمثيل للمعركة، ولا تجسيدًا لأي شخصية.",
  canonicalRef: { chapterId: "battles-conquests", eventId: "uhud" },
};

/* ============================================================
 * SCENE 4: Khandaq (Trench) Environment
 * ============================================================ */
export const SCENE_KHANDAQ: WorldSceneConfig = {
  id: "khandaq-trench",
  nameAr: "الخندق",
  descriptionAr: "خط دفاع حفره المسلمون حمايةً للمدينة؛ العرض هندسي تعليمي تقريبي.",
  seed: 20261125,
  biome: "wadi",
  bounds: { width: 140, depth: 140, height: 30 },
  skyColor: "#0b1020",
  fogColor: "#131a2e",
  fogNear: 34,
  fogFar: 150,
  sunPosition: new THREE.Vector3(-20, 35, 10),
  sunColor: "#9fb4ff",
  sunIntensity: 1.6,
  groundColor: "#4a4038",
  groundRoughness: 0.96,
  groundMetalness: 0,
  rockColor: "#5c544a",
  entryPosition: new THREE.Vector3(0, 2, 45),
  entryYaw: 0, // face -Z: toward the scene centre from the +Z spawn point
  // The Khandaq is a narrow, deep defensive ditch — restore its authored
  // profile now that the wadi shape is configurable per scene.
  wadiProfile: { halfWidth: 7, wallWidth: 6, wallSlope: 0.8, depth: 4.5 },
  night: true,
  // A night siege: the trench keeps its authored darkness while the wind
  // and the dust still move.
  environment: { startHour: 22.4, cycleMinutes: 70, climate: "clear" },
  // ---- ROAD NETWORK ----
  // A track along the trench rim, a walking line inside the ditch and the
  // road back to the city side.
  paths: [
    { points: [[0, 45], [11, 30], [13, 10], [13, -12], [10, -34], [0, -55]], width: 3.6 },
    { points: [[0, 32], [4, 16], [5, 0], [3, -16], [0, -32]], width: 2.4 },
    { points: [[4, 16], [-3, 12], [-10, 10]], kind: "footpath" },
    { points: [[0, -35], [-28, -46], [-56, -54]], width: 3.4 },
  ],
  // ---- LANDMARKS ----
  landmarks: [
    { id: "lm-khandaq-marker", kind: "waypoint-cairn", nameAr: "دليل الخندق", position: new THREE.Vector3(5, 2, 2), radius: 1.2 },
    { id: "lm-khandaq-earthwork", kind: "mud-wall", nameAr: "ساتر الخندق الترابي", position: new THREE.Vector3(-28, 2, -40), radius: 13, yaw: 0.5 },
    { id: "lm-khandaq-outcrop", kind: "rock-outcrop", nameAr: "صخر الخندق", position: new THREE.Vector3(22, 2, 18), radius: 8, count: 5 },
  ],
  livingProps: [
    { id: "lp-khandaq-tent", kind: "bedouin-tent", position: new THREE.Vector3(13, 2, -7), yaw: 1.15 },
    // Camp animals beside the trench rim: pack camels and horses tethered
    // behind the earthwork, clear of the ditch edge.
    { id: "lp-khandaq-camel-1", kind: "camel-dromedary", position: new THREE.Vector3(-16, 2, -12), yaw: 1.3 },
    { id: "lp-khandaq-camel-2", kind: "camel-dromedary", position: new THREE.Vector3(-20, 2, -20), yaw: 2.5 },
    { id: "lp-khandaq-horse-1", kind: "arabian-horse", position: new THREE.Vector3(-12, 2, -4), yaw: 0.8 },
    { id: "lp-khandaq-horse-2", kind: "arabian-horse", position: new THREE.Vector3(-8, 2, -14), yaw: 2.1 },
    { id: "lp-khandaq-donkey", kind: "donkey", position: new THREE.Vector3(-14, 2, 2), yaw: 0.5 },
    { id: "lp-khandaq-goat", kind: "goat", position: new THREE.Vector3(-22, 2, 10), yaw: 1.9 },
    { id: "lp-khandaq-sheep-1", kind: "sheep", position: new THREE.Vector3(-24, 2, 16), yaw: 0.9 },
    { id: "lp-khandaq-sheep-2", kind: "sheep", position: new THREE.Vector3(-20, 2, 22), yaw: 0.3 },
    // Night tents along the rim, one per watch station.
    { id: "lp-khandaq-tent-2", kind: "bedouin-tent", position: new THREE.Vector3(8, 2, -18), yaw: 0.6 },
    { id: "lp-khandaq-tent-3", kind: "bedouin-tent", position: new THREE.Vector3(18, 2, -24), yaw: 1.9 },
    // Market stall cluster beside the campfire — shaded canopies and trade goods.
    { id: "lp-khandaq-stall-carved", kind: "market-stall-carved", position: new THREE.Vector3(4, 2, -10), yaw: 2.4 },
    { id: "lp-khandaq-stall-striped", kind: "market-stall-striped", position: new THREE.Vector3(10, 2, -6), yaw: 0.8 },
    // Houses on the Madinah edge of the trench, behind the earthwork.
    { id: "lp-khandaq-house-arab", kind: "mud-house-arab", position: new THREE.Vector3(-34, 2, 34), yaw: 0.25 },
    { id: "lp-khandaq-house-square", kind: "mud-house-square", position: new THREE.Vector3(34, 2, 34), yaw: -0.25 },
  ],
  // Mud-brick settlement edge along the trench rim: low houses set back from
  // the ditch, behind the earthwork and the campfire, keeping the carriageway open.
  structures: [
    { x: -44, z: -8, yaw: 0.5, width: 6, height: 3.2, depth: 8 },
    { x: -42, z: -20, yaw: 0.4, width: 5.5, height: 3.0, depth: 7 },
    { x: -40, z: -32, yaw: 0.3, width: 6.5, height: 3.4, depth: 9 },
    { x: -38, z: -44, yaw: 0.2, width: 5.5, height: 3.0, depth: 7 },
    { x: -36, z: -56, yaw: 0.1, width: 6, height: 3.2, depth: 8 },
    { x: -46, z: 4, yaw: 0.7, width: 7, height: 3.4, depth: 9, courtyard: true },
    { x: -48, z: -10, yaw: 0.6, width: 5.5, height: 2.9, depth: 6 },
    { x: -50, z: -22, yaw: 0.5, width: 6, height: 3.1, depth: 7 },
  ],
  props: [
    { id: "prop-fire-khandaq", type: "campfire", position: new THREE.Vector3(5, 2, 9) },
  ],
  exits: [
    createInteraction(
      "exit-to-reading",
      new THREE.Vector3(0, 2, -55),
      4,
      "transition",
      "العودة إلى القراءة",
      "الخروج إلى سجل غزوة الخندق",
      { type: "event", id: "khandaq" },
    ),
    // ---- TRAVEL GATE (back to the settlement) ----
    createInteraction(
      "gate-to-madinah-walk",
      new THREE.Vector3(-56, 2, -54),
      5,
      "transition",
      "بوابة المدينة الأولى",
      "سفر إلى شوارع يثرب؛ الطريق من الخندق إلى سور المدينة.",
      { type: "scene", id: "madinah-walk" },
    ),
  ],
  interactions: [
    createInteraction(
      "info-trench-edge",
      new THREE.Vector3(0, 2, 15),
      3,
      "info",
      "حافة الخندق",
      "من الحافة يُقرأ مبدأ الخندق كخط دفاع حفره المسلمون؛ العرض هندسي تعليمي تقريبي.",
      { type: "event", id: "khandaq" },
    ),
    createInteraction(
      "info-trench-inside",
      new THREE.Vector3(5, -1.5, 0),
      2.5,
      "info",
      "داخل الخندق",
      "نزول فني آمن إلى قاع الخندق لإدراك عمقه وعرضه التقريبيين؛ الأبعاد تفسيرية.",
      { type: "event", id: "khandaq" },
    ),
    createInteraction(
      "info-city-side",
      new THREE.Vector3(-3, 2, -15),
      3,
      "info",
      "جهة المدينة",
      "من الجهة المقابلة يظهر كيف حُميت المدينة؛ الرياح والليل جزء من وصف المصادر.",
      { type: "event", id: "khandaq" },
    ),
    createInteraction(
      "info-salma",
      new THREE.Vector3(-10, 2, 10),
      2.5,
      "narrative",
      "جبل سلع (سياقي)",
      "الجبل الذي استند إليه الخندق من جهة؛ السياق الجغرافي من المصادر.",
      { type: "atlas", id: "المدينة المنورة" },
    ),
  ],
  audioZones: [
    createAudioZone(
      "zone-khandaq-night",
      new THREE.Box3(new THREE.Vector3(-70, 0, -70), new THREE.Vector3(70, 20, 70)),
      "ambience-camp",
      15,
      0,
    ),
  ],
  lifeEntities: [
    { id: "tent-khandaq-1", animationType: "sway", animationSpeed: 0.4, cullDistance: 60 },
    { id: "tent-khandaq-2", animationType: "sway", animationSpeed: 0.35, cullDistance: 60 },
  ],
  particles: [
    createParticles(
      "khandaq-dust",
      400,
      new THREE.Box3(new THREE.Vector3(-70, 0.5, -70), new THREE.Vector3(70, 10, 70)),
      0.04,
      new THREE.Color("#5a5048"),
      0.2,
      new THREE.Vector3(-0.1, 0.01, -0.05),
      0.25,
      8,
      20,
    ),
  ],
  disclosureAr: "إعادة بناء فنية ثلاثية الأبعاد لمبدأ الخندق — أبعاد تقريبية تعليمية تشمل عموداً عسكرياً مجرّداً (بلا وجوه ولا شعارات) بمعسكر خيام؛ ليست مسحًا أثريًا ولا تمثيلًا للحصار أو القتال.",
  canonicalRef: { chapterId: "battles-conquests", eventId: "khandaq" },
};

/* ============================================================
 * SCENE 5: Madinah Walk (Early Madinah Settlement)
 * ============================================================ */

type SettlementStructure = NonNullable<WorldSceneConfig["structures"]>[number];

/**
 * The city's outskirts: three rings of small mud-brick houses along the outer
 * boulevard and its back lanes, generated deterministically from a fixed
 * lattice. They are flagged `distant` so the terrain builds them from three
 * instanced shells (wall, roof, door) - a real dense city edge for the cost of
 * three draw calls, with one solid collider each so the streets stay walkable.
 */
function buildMadinahOutskirts(): SettlementStructure[] {
  const houses: SettlementStructure[] = [];
  // Cheap deterministic jitter keeps rows from reading as a spreadsheet
  // without introducing per-run randomness.
  const jitter = (n: number) => ((n * 37 + 11) % 11) - 5;
  // `layer` is the depth of the row behind the boulevard. Each layer rises a
  // little so a flat-roofed mud city still reads as layered massing instead
  // of one flat cut-out when seen from the street.
  const place = (x: number, z: number, yaw: number, layer = 0) => {
    const serial = houses.length;
    houses.push({
      x: Number((x + jitter(serial) * 0.38).toFixed(2)),
      z: Number((z + jitter(serial + 5) * 0.38).toFixed(2)),
      yaw: Number((yaw + jitter(serial + 2) * 0.008).toFixed(3)),
      width: 5.6 + ((serial * 13) % 4) * 0.85,
      height: Number((2.9 + ((serial * 7) % 4) * 0.34 + layer * 0.72).toFixed(2)),
      depth: 6.6 + ((serial * 11) % 4) * 0.85,
      distant: true,
    });
  };

  // ---- THE STREET WALL OF THE OUTER BOULEVARD ---------------------------
  // Detailed houses sit at x/z = 0 and ±32; the frontage closes every other
  // lot so the ring reads as a continuous street rather than six houses in a
  // desert. The centre lot on each axis stays open as the public gate square,
  // and the ±32 lots stay clear of the authored detailed houses.
  const frontage = [-72, -62, -52, -42, -22, -12, 12, 22, 42, 52, 62, 72];
  for (const offset of frontage) {
    place(offset, -84, 0, 0);
    place(offset, 84, Math.PI, 0);
    place(-84, offset, Math.PI / 2, 0);
    place(84, offset, -Math.PI / 2, 0);
  }

  // ---- BACK LANES: a second and third row of roofs ----------------------
  // The lanes behind the boulevard remain open at their centre so the four
  // gate squares look through the city instead of into a blind wall.
  const setback = [-78, -65, -52, -39, -26, -13, 13, 26, 39, 52, 65, 78];
  for (const offset of setback) {
    place(offset, -95, 0, 1);
    place(offset, 95, Math.PI, 1);
    place(-95, offset, Math.PI / 2, 1);
    place(95, offset, -Math.PI / 2, 1);
  }
  const outerLane = [-76, -61, -46, -31, -16, -1, 14, 29, 44, 59, 74];
  for (const offset of outerLane) {
    place(offset, -109, 0, 2);
    place(offset, 109, Math.PI, 2);
    place(-109, offset, Math.PI / 2, 2);
    place(109, offset, -Math.PI / 2, 2);
  }

  // ---- ROUNDED CORNERS ---------------------------------------------------
  // Two houses on each diagonal turn the square block into a settlement edge
  // instead of four rows meeting at an empty 90-degree point.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const yaw = Math.atan2(-sx, -sz);
      place(sx * 98, sz * 98, yaw, 1);
      place(sx * 112, sz * 112, yaw, 2);
    }
  }

  return houses;
}

const MADINAH_OUTSKIRTS = buildMadinahOutskirts();

export const SCENE_MADINAH_WALK: WorldSceneConfig = {
  id: "madinah-walk",
  nameAr: "شوارع المدينة الأولى",
  descriptionAr: "مسجد من جريد وسقف بسيط، وبيوت من طين، ومؤاخاة بين المهاجرين والأنصار. هنا قامت الدولة.",
  seed: 20261126,
  biome: "settlement",
  // A city, not a courtyard: the walkable settlement now reaches well past
  // the old 160 m plate, with generated outskirts along its outer boulevard.
  bounds: { width: 260, depth: 260, height: 30 },
  // Morning over the first city: the street wakes before the traveller does.
  environment: { startHour: 7.4, cycleMinutes: 38, climate: "clear" },
  skyColor: "#3a3020",
  fogColor: "#54452c",
  fogNear: 38,
  fogFar: 175,
  sunPosition: new THREE.Vector3(-35, 55, 25),
  sunColor: "#fff0c8",
  sunIntensity: 2.3,
  groundColor: "#93765a",
  groundRoughness: 0.93,
  groundMetalness: 0,
  rockColor: "#7a6248",
  // Mud-brick settlement around the open mosque yard and market — real
  // structures with ground contact, artistic placement (not surveyed).
  structures: [
    { x: 26, z: -14, yaw: 0.5, width: 7, height: 3.5, depth: 9 },
    { x: -30, z: -18, yaw: -0.6, width: 8, height: 3.5, depth: 10 },
    { x: 22, z: 22, yaw: 3.0, width: 6, height: 3, depth: 8, courtyard: true },
    { x: -24, z: 18, yaw: -2.9, width: 7, height: 3.5, depth: 9 },
    { x: 32, z: 6, yaw: 1.7, width: 6, height: 3, depth: 7, courtyard: true },
    { x: -38, z: -2, yaw: -1.4, width: 8, height: 3.5, depth: 10 },
    { x: 14, z: -30, yaw: 0.3, width: 7, height: 3.5, depth: 9 },
    { x: -14, z: -34, yaw: -0.2, width: 7, height: 3.5, depth: 9 },
    { x: 40, z: 10, yaw: 2.0, width: 6, height: 3, depth: 7 },
    { x: -42, z: 8, yaw: -1.0, width: 7, height: 3.5, depth: 9 },
    { x: 8, z: -38, yaw: 0.8, width: 6, height: 3, depth: 8 },
    { x: -6, z: 36, yaw: -2.5, width: 7, height: 3.5, depth: 9 },
    { x: 38, z: -22, yaw: 1.2, width: 6, height: 3, depth: 7 },
    { x: -30, z: -28, yaw: -0.8, width: 7, height: 3.5, depth: 10 },
    // ---- ADDITIONAL HOUSES: west flank of the main road -------------------
    { x: -46, z: -6, yaw: 0.3, width: 5.5, height: 3.2, depth: 7 },
    { x: -52, z: 14, yaw: -0.2, width: 6.5, height: 3.8, depth: 9 },
    { x: -40, z: 26, yaw: 1.6, width: 6, height: 3.2, depth: 8 },
    { x: -55, z: -18, yaw: -1.4, width: 7, height: 3.5, depth: 9 },
    // ---- ADDITIONAL HOUSES: east flank of the main road -------------------
    { x: 44, z: -4, yaw: -0.4, width: 5.5, height: 3.0, depth: 7 },
    { x: 50, z: 16, yaw: 0.2, width: 7.5, height: 3.8, depth: 9 },
    { x: 42, z: 30, yaw: -1.7, width: 6, height: 3.4, depth: 8 },
    { x: 56, z: -20, yaw: 1.4, width: 7, height: 3.2, depth: 9 },
    // ---- ADDITIONAL HOUSES: north edge (away from the x=0 road) -----------
    { x: -22, z: -44, yaw: -0.5, width: 6.5, height: 3.6, depth: 8 },
    { x: 18, z: -48, yaw: 0.4, width: 5.8, height: 3.2, depth: 7 },
    { x: -36, z: -42, yaw: -1.5, width: 8, height: 3.5, depth: 10 },
    { x: 30, z: -46, yaw: -0.3, width: 6.5, height: 3.4, depth: 8 },
    // ---- ADDITIONAL HOUSES: south edge (away from the x=0 road) -----------
    { x: -26, z: 46, yaw: -0.7, width: 6, height: 3.3, depth: 8 },
    { x: 24, z: 48, yaw: 0.5, width: 5.5, height: 3.0, depth: 7 },
    { x: -14, z: 52, yaw: -1.3, width: 7.5, height: 3.8, depth: 9 },
    { x: 10, z: 54, yaw: 1.6, width: 6, height: 3.1, depth: 8 },
    { x: -40, z: 42, yaw: -0.4, width: 8, height: 3.5, depth: 10 },
    { x: 36, z: -40, yaw: 0.7, width: 7, height: 3.4, depth: 9 },
    // ---- CITY BLOCKS: four settled quarters at the settlement edges -------
    // Each cluster forms a small quarter: houses facing inward to a shared
    // courtyard lane, set back from the main road so the carriageway stays
    // open. Sizes, yaws and materials vary per house so no two read alike.
    // North-West quarter
    { x: -70, z: -62, yaw: -0.4, width: 6.5, height: 3.2, depth: 8 },
    { x: -62, z: -70, yaw: -1.5, width: 7, height: 3.5, depth: 9 },
    { x: -78, z: -74, yaw: -0.2, width: 5.5, height: 3.0, depth: 7 },
    { x: -80, z: -56, yaw: -1.7, width: 6, height: 3.3, depth: 8 },
    { x: -66, z: -52, yaw: 0.3, width: 7.5, height: 3.6, depth: 9 },
    { x: -74, z: -44, yaw: 1.4, width: 6, height: 3.1, depth: 7 },
    // North-East quarter
    { x: 70, z: -62, yaw: 0.4, width: 6.5, height: 3.2, depth: 8 },
    { x: 62, z: -70, yaw: 1.5, width: 7, height: 3.5, depth: 9 },
    { x: 78, z: -74, yaw: 0.2, width: 5.5, height: 3.0, depth: 7 },
    { x: 80, z: -56, yaw: -1.4, width: 6, height: 3.3, depth: 8 },
    { x: 66, z: -52, yaw: -0.3, width: 7.5, height: 3.6, depth: 9 },
    { x: 74, z: -44, yaw: -1.5, width: 6, height: 3.1, depth: 7 },
    // South-West quarter
    { x: -70, z: 62, yaw: 0.4, width: 6.5, height: 3.2, depth: 8 },
    { x: -62, z: 70, yaw: -1.5, width: 7, height: 3.5, depth: 9 },
    { x: -78, z: 74, yaw: 0.2, width: 5.5, height: 3.0, depth: 7 },
    { x: -80, z: 56, yaw: -1.7, width: 6, height: 3.3, depth: 8 },
    { x: -66, z: 52, yaw: 0.3, width: 7.5, height: 3.6, depth: 9 },
    { x: -74, z: 44, yaw: 1.4, width: 6, height: 3.1, depth: 7 },
    // South-East quarter
    { x: 70, z: 62, yaw: -0.4, width: 6.5, height: 3.2, depth: 8 },
    { x: 62, z: 70, yaw: 1.5, width: 7, height: 3.5, depth: 9 },
    { x: 78, z: 74, yaw: -0.2, width: 5.5, height: 3.0, depth: 7 },
    { x: 80, z: 56, yaw: -1.4, width: 6, height: 3.3, depth: 8 },
    { x: 66, z: 52, yaw: -0.3, width: 7.5, height: 3.6, depth: 9 },
    { x: 74, z: 44, yaw: -1.5, width: 6, height: 3.1, depth: 7 },
    // ---- THE STREET WALL --------------------------------------------------
    // The traveller arrives on an empty road; a city has to close around the
    // road. These are the shop-fronts that line the main street on both
    // sides: shallow houses with their doors ON the street - the yaw turns
    // each front west/east toward the carriageway - set back far enough to
    // leave a broad, walkable market street between them. Their heights,
    // widths and angles vary so the street never reads as two parallel
    // fences.
    { x: 14, z: 48, yaw: -1.42, width: 6.5, height: 3.2, depth: 7 },
    { x: 13, z: 40, yaw: -1.5, width: 7.5, height: 3.8, depth: 8 },
    { x: 14.5, z: 31, yaw: -1.37, width: 6, height: 3.1, depth: 7 },
    { x: -14, z: 47, yaw: 1.47, width: 7, height: 3.4, depth: 8 },
    { x: -13.5, z: 38.5, yaw: 1.44, width: 6.5, height: 3.6, depth: 7.5 },
    { x: -14.5, z: 30, yaw: 1.6, width: 6, height: 3.05, depth: 7 },
    // ---- THE OUTER BOULEVARD ---------------------------------------------
    // Detailed houses fronting the ring road, one to each side of the four
    // radial lanes. Their doors open onto the boulevard, so the outer city
    // is walkable rather than just a skyline.
    { x: 84, z: 0, yaw: -1.52, width: 6.5, height: 3.4, depth: 8 },
    { x: 84, z: 32, yaw: -1.57, width: 7.2, height: 3.7, depth: 8.5 },
    { x: 84, z: -32, yaw: -1.55, width: 6.2, height: 3.2, depth: 7.4 },
    { x: -84, z: 0, yaw: 1.55, width: 6.8, height: 3.5, depth: 8 },
    { x: -84, z: 32, yaw: 1.57, width: 6, height: 3.2, depth: 7.2 },
    { x: -84, z: -32, yaw: 1.52, width: 7.4, height: 3.8, depth: 8.6 },
    { x: 0, z: 84, yaw: 3.12, width: 6.6, height: 3.3, depth: 8 },
    { x: 32, z: 84, yaw: 3.16, width: 7.1, height: 3.6, depth: 8.4 },
    { x: -32, z: 84, yaw: 3.08, width: 6.1, height: 3.1, depth: 7.3 },
    { x: 0, z: -84, yaw: 0.02, width: 7, height: 3.5, depth: 8.2 },
    { x: 32, z: -84, yaw: 0.04, width: 6.3, height: 3.2, depth: 7.5 },
    { x: -32, z: -84, yaw: 0.01, width: 7.5, height: 3.9, depth: 8.8 },
    // ---- DISTANT OUTSKIRTS -----------------------------------------------
    // ~70 houses along the outer boulevard and its back lane. They are
    // instanced shells (wall + parapet roof) with one solid collider each:
    // the city can keep growing without a thousand hidden draw calls.
    ...MADINAH_OUTSKIRTS,
  ],
  // Earthen streets connecting the mosque yard, market and settlement edges.
  // Paths cut into the terrain so walls keep proper ground contact.
  paths: [
    [[0, 25], [0, -5], [12, -5]],   // mosque yard to market
    [[0, 25], [-10, 25], [-26, 25]], // mosque yard to west edge
    [[0, 25], [10, 25], [26, 25]],   // mosque yard to east edge
    [[0, -5], [14, -30]],            // market to south building
    [[-10, 25], [-24, 18]],          // west building to market path
    [[10, 25], [32, 6]],             // east building to market path
    [[0, -5], [8, -38]],             // market to south-east building
    [[-10, 25], [-42, 8]],           // west building to south-west building
    [[10, 25], [40, 10]],            // east building to north-east building
    [[-26, 25], [-30, -28]],         // west edge to south-west building
    [[26, 25], [38, -22]],           // east edge to south-east building
    // The settlement is one connected network: the main street runs from the
    // southern entry to the northern edge, with lanes to the mosque yard,
    // the market and every travel gate.
    { points: [[0, 55], [0, 40], [0, 25]], width: 4.4 },
    { points: [[0, -5], [0, -25], [0, -45], [0, -60]], width: 4.2 },
    { points: [[-10, 25], [-10, 14], [-10, 2]], width: 3.2 },
    { points: [[-10, 2], [-7, -4], [-5, -10]], kind: "footpath" },
    { points: [[0, 40], [16, 40], [30, 40]], width: 3.4 },
    { points: [[0, 55], [-20, 58], [-40, 60], [-64, 60]], width: 3.4 },
    { points: [[0, -45], [30, -52], [50, -56], [64, -60]], width: 3.4 },
    // ---- LANES TO THE QUARTERS --------------------------------------------
    // Narrow lanes branch off the main street into each quarter, so the
    // traveller can leave the carriageway and walk between houses. The lanes
    // stay clear of building footprints; gates are wide enough for a person
    // and a porter, not a column.
    { points: [[0, 25], [-22, 30], [-44, 36], [-60, 44], [-72, 52]], width: 3.0 },   // to NW quarter
    { points: [[0, 25], [22, 30], [44, 36], [60, 44], [72, 52]], width: 3.0 },       // to NE quarter
    { points: [[0, -5], [-22, -10], [-40, -18], [-58, -28], [-72, -40]], width: 3.0 }, // to SW quarter
    { points: [[0, -5], [22, -10], [40, -18], [58, -28], [72, -40]], width: 3.0 },   // to SE quarter
    // Quarter rings: loops inside each block so the street reads as a
    // neighbourhood, not just dead-end rows.
    { points: [[-60, 44], [-72, 52], [-66, 62], [-52, 66], [-42, 58], [-50, 48]], width: 2.6 },
    { points: [[60, 44], [72, 52], [66, 62], [52, 66], [42, 58], [50, 48]], width: 2.6 },
    { points: [[-60, -44], [-72, -52], [-66, -62], [-52, -66], [-42, -58], [-50, -48]], width: 2.6 },
    { points: [[60, -44], [72, -52], [66, -62], [52, -66], [42, -58], [50, -48]], width: 2.6 },
    // ---- THE OUTER BOULEVARD ------------------------------------------------
    // A full ring street fronted by the detailed houses at ±84, with four
    // radial spokes joining it to the quarter lanes and the main street. This
    // is the road that makes the outskirt rows a city edge instead of scenery:
    // the traveller can walk the ring, turn down any spoke, and come back to
    // the mosque yard without retracing a single lane. 4.6 m wide: two carts
    // abreast, a loaded camel line, and still a footpath at the shoulder.
    { points: [[-77, 77], [77, 77], [77, -77], [-77, -77], [-77, 77]], width: 4.6 },
    { points: [[0, 77], [0, 68], [0, 55]], width: 4.2 },              // north spoke to the entry
    { points: [[0, -77], [0, -68], [0, -60]], width: 4.2 },            // south spoke to the far gate
    { points: [[77, 0], [62, 4], [40, 10]], width: 3.6 },              // east spoke into the NE quarter
    { points: [[-77, 0], [-62, 4], [-42, 8]], width: 3.6 },            // west spoke into the SW quarter
  ],
  // ---- LANDMARKS ----
  // The mosque arcade is an artistic reconstruction of an open prayer hall
  // with a colonnaded court; the market row, the settlement wall and the
  // palm grove give the streets their inhabited character.
  landmarks: [
    { id: "lm-madinah-mosque", kind: "mosque-arcade", nameAr: "رواق المسجد", position: new THREE.Vector3(-10, 2, 2), radius: 13, yaw: 0 },
    // The market runs down the east side of the main street: a line of
    // canopied stalls parallel to the carriageway, not a blob in its middle.
    { id: "lm-madinah-market", kind: "market-stalls", nameAr: "سوق المدينة", position: new THREE.Vector3(9, 2, 36), radius: 7, count: 10, yaw: 1.45 },
    { id: "lm-madinah-market-west", kind: "market-stalls", nameAr: "سوق المدينة الغربي", position: new THREE.Vector3(-9, 2, 17), radius: 5.5, count: 6, yaw: 1.55 },
    // Interpretive reading/writing courts: generic daily-life scenery, not a
    // claim that a documented library or office stood at either position.
    { id: "lm-madinah-scribes-east", kind: "library-portico", nameAr: "رواق الكتاب شرقاً", position: new THREE.Vector3(24, 2, 35), radius: 5.5, count: 3, yaw: -1.45 },
    { id: "lm-madinah-scribes-west", kind: "library-portico", nameAr: "رواق الكتاب غرباً", position: new THREE.Vector3(-24, 2, -4), radius: 5, count: 2, yaw: 1.45 },
    // Goods laid out on the west verge: rugs, jars and cloth bales keep the
    // street's middle ground alive without blocking the walkway.
    { id: "lm-madinah-street-props", kind: "street-props", nameAr: "أدوات الشوارع", position: new THREE.Vector3(-4.5, 2, 35), radius: 5.5, count: 4 },
    { id: "lm-madinah-wall", kind: "mud-wall", nameAr: "سور المدينة", position: new THREE.Vector3(-46, 2, -34), radius: 14, yaw: 0.9 },
    { id: "lm-madinah-grove", kind: "palm-grove", nameAr: "نخيل المدينة", position: new THREE.Vector3(-28, 2, 48), radius: 7, count: 5 },
    // FOREGROUND: two small rock clusters flanking the street at the
    // traveller's near view (z~48-52 from the z=55 spawn), framing the road
    // into the settlement without blocking it (road runs at x=0). Restores
    // the near -> mid -> far falloff the flat street entry lacked.
    { id: "lm-madinah-fore-east", kind: "rock-outcrop", nameAr: "الصف الشرقي بالمدينة", position: new THREE.Vector3(5.5, 2, 48), radius: 4, count: 4 },
    { id: "lm-madinah-fore-west", kind: "rock-outcrop", nameAr: "الصف الغربي بالمدينة", position: new THREE.Vector3(-4.5, 2, 52), radius: 3.6, count: 5 },
    // Quarter markets: small open squares at the heart of each quarter, with
    // canopied stalls and goods laid out — the settlement's daily trade, not
    // a grand bazaar. Each sits off its quarter lane so the lane stays open.
    { id: "lm-market-nw", kind: "market-stalls", nameAr: "سوق الشمال الغربي", position: new THREE.Vector3(-66, 2, -56), radius: 6, count: 4, yaw: 0.5 },
    { id: "lm-market-ne", kind: "market-stalls", nameAr: "سوق الشمال الشرقي", position: new THREE.Vector3(66, 2, -56), radius: 6, count: 4, yaw: -0.5 },
    { id: "lm-market-sw", kind: "market-stalls", nameAr: "سوق الجنوب الغربي", position: new THREE.Vector3(-66, 2, 56), radius: 6, count: 4, yaw: 0.5 },
    { id: "lm-market-se", kind: "market-stalls", nameAr: "سوق الجنوب الشرقي", position: new THREE.Vector3(66, 2, 56), radius: 6, count: 4, yaw: -0.5 },
    // Street-side goods: rugs, jars and cloth bales beside each quarter's
    // entry lane, keeping the middle ground alive without blocking the walk.
    { id: "lm-props-nw", kind: "street-props", nameAr: "أدوات ركن الشمال الغربي", position: new THREE.Vector3(-58, 2, -48), radius: 5, count: 3 },
    { id: "lm-props-ne", kind: "street-props", nameAr: "أدوات ركن الشمال الشرقي", position: new THREE.Vector3(58, 2, -48), radius: 5, count: 3 },
    { id: "lm-props-sw", kind: "street-props", nameAr: "أدوات ركن الجنوب الغربي", position: new THREE.Vector3(-58, 2, 48), radius: 5, count: 3 },
    { id: "lm-props-se", kind: "street-props", nameAr: "أدوات ركن الجنوب الشرقي", position: new THREE.Vector3(58, 2, 48), radius: 5, count: 3 },
    // ---- OUTER BOULEVARD LIFE ----------------------------------------------
    // The ring road's own landmarks: a public well where the water carriers
    // stop, palm stands at two corners, and earthen wall fragments closing the
    // gaps between houses. All outside the carriageway so the ring stays open.
    { id: "lm-outskirts-cairn", kind: "waypoint-cairn", nameAr: "دليل أطراف المدينة", position: new THREE.Vector3(44, 2, 66), radius: 1.6 },
    { id: "lm-outskirts-grove-nw", kind: "palm-grove", nameAr: "نخيل أطراف المدينة الشمالي", position: new THREE.Vector3(-52, 2, 68), radius: 6, count: 4 },
    { id: "lm-outskirts-grove-se", kind: "palm-grove", nameAr: "نخيل أطراف المدينة الجنوبي", position: new THREE.Vector3(52, 2, -68), radius: 6, count: 4 },
    { id: "lm-outskirts-wall-e", kind: "mud-wall", nameAr: "سور أطراف المدينة الشرقي", position: new THREE.Vector3(72, 2, 58), radius: 10, yaw: 1.57 },
    { id: "lm-outskirts-wall-w", kind: "mud-wall", nameAr: "سور أطراف المدينة الغربي", position: new THREE.Vector3(-72, 2, -58), radius: 10, yaw: 1.57 },
    { id: "lm-outskirts-props-n", kind: "street-props", nameAr: "أدوات أطراف المدينة الشمالي", position: new THREE.Vector3(-20, 2, 70), radius: 5, count: 4 },
    { id: "lm-outskirts-props-s", kind: "street-props", nameAr: "أدوات أطراف المدينة الجنوبي", position: new THREE.Vector3(20, 2, -70), radius: 5, count: 4 },
  ],
  entryPosition: new THREE.Vector3(0, 2, 55),
  entryYaw: 0, // face -Z: toward the scene centre from the +Z spawn point
  // The palm road is the authored vista: keep it flat and clear.
  vistaCorridor: { halfWidth: 7, length: 120 },
  // Static animals and palms beside the boulevard — off the vista corridor.
  livingProps: [
    { id: "lp-madinah-sheep-1", kind: "sheep", position: new THREE.Vector3(14, 2, 38), yaw: 1.4 },
    { id: "lp-madinah-sheep-2", kind: "sheep", position: new THREE.Vector3(-16, 2, 30), yaw: 2.7 },
    { id: "lp-madinah-horse", kind: "arabian-horse", position: new THREE.Vector3(-20, 2, 44), yaw: 1.9 },
    { id: "lp-madinah-palm-1", kind: "date-palm", position: new THREE.Vector3(18, 2, -26), yaw: 0.5 },
    { id: "lp-madinah-palm-2", kind: "date-palm", position: new THREE.Vector3(-24, 2, -32), yaw: 2.3 },
    { id: "lp-madinah-stall-carved", kind: "market-stall-carved", position: new THREE.Vector3(-12, 2, 27), yaw: 0.55 },
    { id: "lp-madinah-market-cluster", kind: "arabian-market", position: new THREE.Vector3(14, 2, 14), yaw: 1.57 },
    { id: "lp-madinah-trading-post", kind: "oasis-trading-post", position: new THREE.Vector3(-58, 2, 62), yaw: 0.8 },
    { id: "lp-madinah-black-horse", kind: "black-horse", position: new THREE.Vector3(21, 2, 46), yaw: 2.4 },
    // Mud-brick homes line the outer streets; all sit beyond the market and
    // mosque approaches, never on a footpath or an interaction radius.
    { id: "lp-madinah-house-arab-1", kind: "mud-house-arab", position: new THREE.Vector3(18, 2, -34), yaw: -0.3 },
    { id: "lp-madinah-house-arab-2", kind: "mud-house-arab", position: new THREE.Vector3(-18, 2, -40), yaw: 0.3 },
    { id: "lp-madinah-house-square-1", kind: "mud-house-square", position: new THREE.Vector3(42, 2, 24), yaw: 1.2 },
    { id: "lp-madinah-house-square-2", kind: "mud-house-square", position: new THREE.Vector3(-42, 2, -24), yaw: -1.2 },
  ],
  exits: [
    createInteraction(
      "exit-to-reading",
      new THREE.Vector3(-10, 2, 60),
      3,
      "transition",
      "العودة إلى القراءة",
      "الخروج إلى فصل تأسيس الدولة",
      { type: "chapter", id: "establishing-state" },
    ),
    // ---- TRAVEL GATES (living-world network) ----
    createInteraction(
      "gate-to-desert-camp",
      new THREE.Vector3(-64, 2, 60),
      5,
      "transition",
      "بوابة درب الصحراء",
      "سفر إلى درب الصحراء ومعسكر القوافل، نقطة الانطلاق بين بيئات السيرة.",
      { type: "scene", id: "desert-camp" },
    ),
    createInteraction(
      "gate-to-khandaq-trench",
      new THREE.Vector3(64, 2, -60),
      5,
      "transition",
      "بوابة الخندق",
      "سفر إلى الخندق؛ خط دفاع حُفر حمايةً للمدينة، وعرضه هندسي تعليمي.",
      { type: "scene", id: "khandaq-trench" },
    ),
    createInteraction(
      "gate-to-hijrah-road",
      new THREE.Vector3(30, 2, 40),
      5,
      "transition",
      "بوابة درب الهجرة",
      "سفر إلى درب الهجرة الصحراوي؛ المسار التوضيحي بين مكة والمدينة.",
      { type: "scene", id: "hijrah-road" },
    ),
  ],
  interactions: [
    createInteraction(
      "info-madinah-entry",
      new THREE.Vector3(0, 2, 25),
      3,
      "info",
      "مدخل يثرب (تفسيري)",
      "مساكن بسيطة ونخيل وساحة ترابية؛ الصورة العامة مستلهمة من وصف المدينة الأولى ببساطتها.",
      { type: "chapter", id: "establishing-state" },
    ),
    createInteraction(
      "info-madinah-mosque",
      new THREE.Vector3(-10, 2, 2),
      3,
      "info",
      "ساحة المسجد الأول",
      "ساحة مسوّرة بأعمدة جذوع وسقف سعف — إعادة بناء فنية لفكرة المسجد الأول كما تصفه المصادر.",
      { type: "event", id: "mosque-building" },
    ),
    createInteraction(
      "info-madinah-market",
      new THREE.Vector3(12, 2, -5),
      3,
      "info",
      "جهة السوق",
      "مظلات سوق عامة توحي بالحياة الاقتصادية للمدينة الناشئة؛ تفاصيل المجتمع في سجلات الفصل.",
      { type: "chapter", id: "establishing-state" },
    ),
    createInteraction(
      "info-madinah-brotherhood",
      new THREE.Vector3(-5, 2, -10),
      2.5,
      "narrative",
      "المؤاخاة (تفسيري)",
      "موضع عام يرمز للمؤاخاة بين المهاجرين والأنصار؛ لا تصوير لأشخاص ولا أحداث محددة.",
      { type: "database", id: "brotherhood" },
    ),
  ],
  audioZones: [
    createAudioZone(
      "zone-madinah-city",
      new THREE.Box3(new THREE.Vector3(-125, 0, -125), new THREE.Vector3(125, 20, 125)),
      "ambience-market",
      20,
      5,
    ),
    createAudioZone(
      "zone-madinah-mosque",
      new THREE.Box3(new THREE.Vector3(-25, 0, -10), new THREE.Vector3(5, 15, 15)),
      "ambience-camp",
      10,
      10,
    ),
  ],
  lifeEntities: [
    // Authored positions: palms and awnings line the road and the market yard
    // instead of hashing onto the entry sightline (0,55 → -Z).
    { id: "awning-madinah-1", animationType: "flutter", animationSpeed: 0.5, cullDistance: 60, position: new THREE.Vector3(16, 0, -2) },
    { id: "awning-madinah-2", animationType: "flutter", animationSpeed: 0.6, cullDistance: 60, position: new THREE.Vector3(6, 0, -10) },
    { id: "awning-madinah-3", animationType: "flutter", animationSpeed: 0.4, cullDistance: 60, position: new THREE.Vector3(-20, 0, -14) },
    { id: "palm-madinah-1", animationType: "sway", animationSpeed: 0.25, cullDistance: 100, position: new THREE.Vector3(15, 0, 38) },
    { id: "palm-madinah-2", animationType: "sway", animationSpeed: 0.3, cullDistance: 100, position: new THREE.Vector3(-16, 0, 32) },
    { id: "palm-madinah-3", animationType: "sway", animationSpeed: 0.2, cullDistance: 100, position: new THREE.Vector3(18, 0, 16) },
    { id: "palm-madinah-4", animationType: "sway", animationSpeed: 0.35, cullDistance: 100, position: new THREE.Vector3(-18, 0, 10) },
    // Outer boulevard palms: the ring is a street, not a wall of houses. These
    // stand inside the ring road at its four bends, clear of the carriageway.
    { id: "palm-madinah-ring-nw", animationType: "sway", animationSpeed: 0.28, cullDistance: 140, position: new THREE.Vector3(-52, 0, 68) },
    { id: "palm-madinah-ring-se", animationType: "sway", animationSpeed: 0.24, cullDistance: 140, position: new THREE.Vector3(52, 0, -68) },
    { id: "palm-madinah-ring-ne", animationType: "sway", animationSpeed: 0.3, cullDistance: 140, position: new THREE.Vector3(68, 0, 52) },
    { id: "palm-madinah-ring-sw", animationType: "sway", animationSpeed: 0.26, cullDistance: 140, position: new THREE.Vector3(-68, 0, -52) },
  ],
  particles: [
    createParticles(
      "madinah-dust",
      650,
      new THREE.Box3(new THREE.Vector3(-125, 0.5, -125), new THREE.Vector3(125, 12, 125)),
      0.05,
      new THREE.Color("#c4a57a"),
      0.25,
      new THREE.Vector3(-0.1, 0.02, -0.08),
      0.2,
      10,
      25,
    ),
  ],
  disclosureAr: "بيئة مدينة أولى ثلاثية الأبعاد تفسيرية ليثرب — بلا قبة خضراء ولا مآذن متأخرة؛ العمارة والأسواق وأركان الكتابة مشاهد فنية عامة غير موثقة، والمارة شخصيات إجرائية مجهولة لا تمثل النبي ﷺ ولا الصحابة ولا أي شخص بعينه.",
  canonicalRef: { chapterId: "establishing-state", eventId: "mosque-building" },
};

/* ============================================================
 * SCENE 6: Hira Cave (Mountain Cave Environment)
 * ============================================================ */
export const SCENE_HIRA_CAVE: WorldSceneConfig = {
  id: "hira-cave",
  nameAr: "غار حراء",
  descriptionAr: "جبل نور يعلو مكة، وفي أعلاه غار صغير كان محل التحنث. هنا بدأ نزول القرآن.",
  seed: 20261127,
  biome: "mountain-pass",
  bounds: { width: 120, depth: 120, height: 50 },
  // Before dawn in the mountain pass — moonlight, cold air, no wind.
  environment: { startHour: 4.2, cycleMinutes: 80, climate: "clear" },
  skyColor: "#0c1120",
  fogColor: "#141c30",
  fogNear: 16,
  fogFar: 86,
  sunPosition: new THREE.Vector3(-15, 30, 10),
  sunColor: "#b8c8ff",
  sunIntensity: 1.2,
  groundColor: "#5c4a38",
  groundRoughness: 0.95,
  groundMetalness: 0,
  rockColor: "#7a5a44",
  entryPosition: new THREE.Vector3(0, 2, 40),
  entryYaw: 0, // face -Z: toward the scene centre from the +Z spawn point
  night: true,
  // ---- ROAD NETWORK ----
  // The pass approach climbs from the plain to the foot of the rock face
  // where the cave mouth is cut into the hillside.
  paths: [
    { points: [[0, 40], [0, 25], [5, 2], [8, -8], [8, -14], [8, -18]], width: 3.6 },
    { points: [[0, 25], [-18, 28], [-40, 30]], width: 3.4 },
    { points: [[0, 40], [0, 10], [0, -20], [0, -50]], width: 3 },
    { points: [[8, -8], [6, -10], [6, -12]], kind: "footpath" },
  ],
  // ---- LANDMARKS ----
  // The cave is a rock massif with a walkable mouth — an artistic
  // reconstruction of the setting, never a depiction of the revelation.
  landmarks: [
    { id: "lm-hira-cave", kind: "cave-entrance", nameAr: "فوهة الغار", position: new THREE.Vector3(8, 2, -15), radius: 7.5, yaw: 0 },
    { id: "lm-hira-outcrop", kind: "rock-outcrop", nameAr: "صخر حراء", position: new THREE.Vector3(-9, 2, 4), radius: 7, count: 5 },
    { id: "lm-hira-marker", kind: "waypoint-cairn", nameAr: "دليل حراء", position: new THREE.Vector3(0, 2, 27), radius: 1.2 },
  ],
  props: [
  ],
  // Distant Makkah dwellings in the valley below the mountain. The nearest
  // house is >45 m from the cave mouth and >70 m from the arrival direction,
  // so the 20 m sanctuary around the cave remains untouched.
  livingProps: [
    { id: "lp-hira-house-1", kind: "mud-house-square", position: new THREE.Vector3(-40, 2, -42), yaw: 0.4 },
    { id: "lp-hira-house-2", kind: "mud-house-square", position: new THREE.Vector3(-50, 2, -50), yaw: -0.2 },
    { id: "lp-hira-house-3", kind: "mud-house-square", position: new THREE.Vector3(38, 2, -46), yaw: 0.8 },
    { id: "lp-hira-house-4", kind: "mud-house-square", position: new THREE.Vector3(50, 2, -54), yaw: -0.6 },
    { id: "lp-hira-house-5", kind: "mud-house-square", position: new THREE.Vector3(-30, 2, -56), yaw: 1.1 },
    { id: "lp-hira-house-6", kind: "mud-house-square", position: new THREE.Vector3(28, 2, -58), yaw: -1.1 },
  ],
  exits: [
    createInteraction(
      "exit-to-reading",
      new THREE.Vector3(0, 2, -50),
      4,
      "transition",
      "العودة إلى القراءة",
      "الخروج إلى فصل بدء الوحي",
      { type: "chapter", id: "prophethood-beginning" },
    ),
    // ---- TRAVEL GATE (back to the desert road) ----
    createInteraction(
      "gate-to-desert-camp",
      new THREE.Vector3(-40, 2, 30),
      5,
      "transition",
      "بوابة درب الصحراء",
      "سفر إلى درب الصحراء ومعسكر القوافل، نقطة الانطلاق بين بيئات السيرة.",
      { type: "scene", id: "desert-camp" },
    ),
  ],
  interactions: [
    createInteraction(
      "info-hira-approach",
      new THREE.Vector3(0, 2, 25),
      3,
      "info",
      "مدخل جبل نور",
      "جبل نور شمال مكة، وفيه غار حراء؛ المشهد ليلي هادئ يهيئ للقراءة، لا يعيد تمثيل الوحي.",
      { type: "chapter", id: "prophethood-beginning" },
    ),
    createInteraction(
      "info-hira-path",
      new THREE.Vector3(5, 3, 2),
      2.5,
      "info",
      "مسار الصعود",
      "مسار صخري صاعد نحو الغار — مسار فني تقريبي ليس قياسًا للطريق الفعلي.",
      { type: "event", id: "first-revelation" },
    ),
    createInteraction(
      "info-hira-cave",
      new THREE.Vector3(8, 2, -15),
      3,
      "info",
      "داخل الغار",
      "حجرة صخرية صغيرة بإضاءة قمرية خافتة؛ الغار موضع خلوة وتأمل. لا تمثيل للوحي.",
      { type: "event", id: "first-revelation" },
    ),
    createInteraction(
      "info-hira-lookout",
      new THREE.Vector3(6, 3, -11),
      3,
      "info",
      "مطل الغار على مكة",
      "من فم الغار يُطل على السهل باتجاه مكة؛ محطة تأملية لقراءة نص الحدث ومصادره.",
      { type: "event", id: "first-revelation" },
    ),
  ],
  audioZones: [
    createAudioZone(
      "zone-hira-mountain",
      new THREE.Box3(new THREE.Vector3(-60, 0, -60), new THREE.Vector3(60, 25, 60)),
      "ambience-desert-wind",
      15,
      0,
    ),
  ],
  lifeEntities: [],
  particles: [
    createParticles(
      "hira-mist",
      300,
      new THREE.Box3(new THREE.Vector3(-60, 0.5, -60), new THREE.Vector3(60, 15, 60)),
      0.03,
      new THREE.Color("#8aa8d8"),
      0.15,
      new THREE.Vector3(0, 0.02, 0),
      0.15,
      20,
      10,
    ),
  ],
  disclosureAr: "بيئة جبل وغار ثلاثية الأبعاد تفسيرية لحراء — أبعاد الغار ومسار الصعود تقريبية فنية، ولا إعادة تمثيل للوحي ولا تجسيد لأي شخصية.",
  canonicalRef: { chapterId: "prophethood-beginning", eventId: "first-revelation" },
};

/* ============================================================
 * SCENE 7: Hijrah Road (The Migration Desert Journey)
 *
 * REF-13: an illustrative desert route with milestone markers.
 * The path is schematic and educational — it is NOT a surveyed
 * geographical route, and no stop position is claimed as exact.
 * ============================================================ */
export const SCENE_HIJRAH_ROAD: WorldSceneConfig = {
  id: "hijrah-road",
  nameAr: "درب الهجرة",
  descriptionAr: "درب صحراوي طويل من مكة إلى يثرب، ومعالم للطريق مسجلة في السيرة.",
  seed: 20261128,
  biome: "dunes",
  bounds: { width: 160, depth: 320, height: 40 },
  // The night journey: a long road under stars with wind from the west.
  environment: { startHour: 1.6, cycleMinutes: 75, climate: "dusty" },
  skyColor: "#472a38",
  fogColor: "#6b4230",
  fogNear: 32,
  fogFar: 205,
  sunPosition: new THREE.Vector3(-70, 22, -90),
  sunColor: "#ffb066",
  sunIntensity: 2.4,
  groundColor: "#b08a5e",
  groundRoughness: 0.96,
  groundMetalness: 0,
  rockColor: "#7d6248",
  entryPosition: new THREE.Vector3(0, 2, 150),
  entryYaw: 0, // face -Z: down the road toward the milestones and Madinah
  // The road itself is the authored vista: keep it flat and rock-free.
  vistaCorridor: { halfWidth: 9, length: 320 },
  // ---- ROAD NETWORK ----
  // The long desert route with its milestones: the start at Makkah, the
  // resting place, the open crossing, the ridge at Quba and the city gate.
  paths: [
    { points: [[0, 150], [0, 126], [-4, 104], [-8, 80], [-6, 52], [0, 20], [-4, -18], [-8, -58], [-12, -80], [-16, -110], [0, -140]], width: 4.4 },
    { points: [[0, 150], [-30, 136], [-60, 120]], width: 3.4 },
    { points: [[0, 150], [-8, 144], [-16, 138]], width: 3 },
    { points: [[0, 126], [8, 126], [14, 126]], kind: "footpath" },
    { points: [[-8, 80], [-14, 80], [-18, 80]], kind: "footpath" },
    { points: [[0, 20], [8, 20], [14, 20]], kind: "footpath" },
    { points: [[-12, -80], [-18, -86], [-24, -92]], kind: "footpath" },
  ],
  // ---- LANDMARKS ----
  // Stacked-stone cairns mark the milestones of the road; the groves give
  // the crossing a place to rest.
  landmarks: [
    { id: "lm-hijrah-start", kind: "waypoint-cairn", nameAr: "منطلق درب الهجرة", position: new THREE.Vector3(2, 2, 128), radius: 1.3 },
    { id: "lm-hijrah-rest", kind: "waypoint-cairn", nameAr: "استراحة درب الهجرة", position: new THREE.Vector3(-5, 2, 54), radius: 1.3 },
    { id: "lm-hijrah-quba", kind: "waypoint-cairn", nameAr: "م躲避 القبة", position: new THREE.Vector3(-10, 2, -78), radius: 1.3 },
    { id: "lm-hijrah-grove-north", kind: "palm-grove", nameAr: "نخيل الهجرة الشمالي", position: new THREE.Vector3(20, 2, 110), radius: 12, count: 5 },
    { id: "lm-hijrah-grove-south", kind: "palm-grove", nameAr: "نخيل الهجرة الجنوبي", position: new THREE.Vector3(24, 2, -30), radius: 10, count: 4 },
  ],
  props: [
    { id: "prop-rest-fire", type: "campfire", position: new THREE.Vector3(-8, 2, 50) },
  ],
  // Resting animals beside the road halts — the grove flanks, never the
  // carriageway (the road corridor keeps halfWidth 9 around x≈0).
  livingProps: [
    { id: "lp-hijrah-camel", kind: "camel-dromedary", position: new THREE.Vector3(14, 2, 84), yaw: 2.4 },
    { id: "lp-hijrah-horse", kind: "arabian-horse", position: new THREE.Vector3(-16, 2, 40), yaw: 1.6 },
    { id: "lp-hijrah-palm", kind: "date-palm", position: new THREE.Vector3(24, 2, 104), yaw: 0.7 },
    { id: "lp-hijrah-tent", kind: "bedouin-tent", position: new THREE.Vector3(14, 2, 13), yaw: 0.9 },
    { id: "lp-hijrah-camel-lowpoly", kind: "camel-dromedary-lowpoly", position: new THREE.Vector3(18, 2, 21), yaw: 2.0 },
    { id: "lp-hijrah-black-horse", kind: "black-horse", position: new THREE.Vector3(15, 2, 7), yaw: 2.6 },
    // Additional travel animals at the rest halt: pack camels and horses
    // tethered off the carriageway, clear of the vista corridor.
    { id: "lp-hijrah-camel-rest", kind: "camel-dromedary", position: new THREE.Vector3(-24, 2, 50), yaw: 1.2 },
    { id: "lp-hijrah-horse-rest", kind: "arabian-horse", position: new THREE.Vector3(-20, 2, 56), yaw: 0.5 },
    { id: "lp-hijrah-donkey-rest", kind: "donkey", position: new THREE.Vector3(-28, 2, 44), yaw: 2.3 },
    { id: "lp-hijrah-goat-rest", kind: "goat", position: new THREE.Vector3(-32, 2, 60), yaw: 0.8 },
    { id: "lp-hijrah-sheep-rest-1", kind: "sheep", position: new THREE.Vector3(-30, 2, 66), yaw: 1.5 },
    { id: "lp-hijrah-sheep-rest-2", kind: "sheep", position: new THREE.Vector3(-26, 2, 72), yaw: 0.4 },
    // Rest-halt tents beside the campfire, off the road.
    { id: "lp-hijrah-tent-rest", kind: "bedouin-tent", position: new THREE.Vector3(-18, 2, 58), yaw: 1.9 },
    { id: "lp-hijrah-tent-quba", kind: "bedouin-tent", position: new THREE.Vector3(-24, 2, -80), yaw: 0.3 },
    // Market stall cluster at the rest halt — shaded canopies and trade goods for travellers.
    { id: "lp-hijrah-stall-carved", kind: "market-stall-carved", position: new THREE.Vector3(-12, 2, 54), yaw: 2.1 },
    { id: "lp-hijrah-stall-striped", kind: "market-stall-striped", position: new THREE.Vector3(-6, 2, 60), yaw: 0.7 },
  ],
  // Mud-brick way-stations at the road's halts: low houses behind the rest
  // stop and near Quba, set back from the carriageway so the road corridor stays open.
  structures: [
    { x: -34, z: 44, yaw: 0.6, width: 6, height: 3.2, depth: 8 },
    { x: -32, z: 56, yaw: 0.5, width: 5.5, height: 3.0, depth: 7 },
    { x: -30, z: 68, yaw: 0.4, width: 6.5, height: 3.4, depth: 9 },
    { x: -38, z: 32, yaw: 0.7, width: 5.5, height: 2.9, depth: 6 },
    { x: -40, z: 20, yaw: 0.8, width: 6, height: 3.1, depth: 7 },
    { x: -42, z: -72, yaw: 0.3, width: 7, height: 3.4, depth: 9, courtyard: true },
    { x: -40, z: -84, yaw: 0.2, width: 5.5, height: 3.0, depth: 7 },
    { x: -36, z: -96, yaw: 0.1, width: 6, height: 3.2, depth: 8 },
  ],
  exits: [
    createInteraction(
      "exit-to-reading",
      new THREE.Vector3(-16, 2, 138),
      4,
      "transition",
      "العودة إلى القراءة",
      "الخروج إلى فصل الهجرة",
      { type: "chapter", id: "hijra-to-madinah" },
    ),
    // ---- TRAVEL GATES (living-world network) ----
    createInteraction(
      "gate-to-desert-camp",
      new THREE.Vector3(-60, 2, 120),
      5,
      "transition",
      "بوابة درب الصحراء",
      "سفر إلى درب الصحراء ومعسكر القوافل، نقطة الانطلاق بين بيئات السيرة.",
      { type: "scene", id: "desert-camp" },
    ),
    createInteraction(
      "gate-to-madinah-walk",
      new THREE.Vector3(0, 2, -140),
      5,
      "transition",
      "بوابة المدينة المنورة",
      "سفر إلى شوارع يثرب بعد الوصول؛ ساحة المسجد الأول وبيوت المدينة.",
      { type: "scene", id: "madinah-walk" },
    ),
  ],
  interactions: [
    createInteraction(
      "route-start-makkah",
      new THREE.Vector3(14, 2, 126),
      4,
      "info",
      "بداية الطريق من مكة",
      "انطلاقة الرحلة من مكة في ليلة الهجرة؛ القصة في فصل الهجرة.",
      { type: "event", id: "hijra-start" },
    ),
    createInteraction(
      "route-thawr",
      new THREE.Vector3(-18, 2, 80),
      4,
      "info",
      "غار ثور",
      "محطة غار ثور على طريق الهجرة؛ ثلاث ليالٍ في الغار كما يروي الفصل، بلا تمثيل.",
      { type: "event", id: "cave-thawr" },
    ),
    createInteraction(
      "route-desert-mid",
      new THREE.Vector3(14, 2, 20),
      4,
      "info",
      "درب الصحراء",
      "رمال ومسافات طويلة ودليل خبير بالطرق؛ السياق في فصل الهجرة.",
      { type: "chapter", id: "hijra-to-madinah" },
    ),
    createInteraction(
      "route-quba",
      new THREE.Vector3(-12, 2, -80),
      4,
      "info",
      "قباء على مشارف يثرب؛ أول ما نزل به القادم من مكة قبل دخول المدينة.",
      "قباء قرية على مشارف يثرب؛ أول موضع نزل به القادم من مكة قبل دخول المدينة، كما يذكر فصل الهجرة.",
      { type: "event", id: "arrival-quba" },
    ),
    createInteraction(
      "route-atlas-quba",
      new THREE.Vector3(-24, 2, -92),
      3,
      "info",
      "قباء في الأطلس",
      "موضع قباء في الخريطة التعليمية للأطلس.",
      { type: "atlas", id: "قباء" },
    ),
  ],
  audioZones: [
    createAudioZone(
      "zone-hijrah-desert",
      new THREE.Box3(new THREE.Vector3(-80, 0, -160), new THREE.Vector3(80, 20, 160)),
      "ambience-desert-wind",
      20,
      0,
    ),
    createAudioZone(
      "zone-hijrah-rest",
      new THREE.Box3(new THREE.Vector3(-20, 0, 40), new THREE.Vector3(5, 10, 62)),
      "ambience-camp",
      12,
      10,
    ),
  ],
  lifeEntities: [
    // Camels are owned by the ambient "caravan" preset on this road.
    // Positions are authored so nothing lands on the entry sightline (0,150 → -Z).
    { id: "tent-rest-1", animationType: "sway", animationSpeed: 0.3, cullDistance: 80, position: new THREE.Vector3(-16, 0, 46) },
    { id: "palm-road-1", animationType: "sway", animationSpeed: 0.25, cullDistance: 100, position: new THREE.Vector3(18, 0, 110) },
    { id: "palm-road-2", animationType: "sway", animationSpeed: 0.3, cullDistance: 100, position: new THREE.Vector3(-20, 0, 60) },
    { id: "palm-road-3", animationType: "sway", animationSpeed: 0.22, cullDistance: 100, position: new THREE.Vector3(22, 0, -30) },
  ],
  particles: [
    createParticles(
      "hijrah-sand-drift",
      900,
      new THREE.Box3(new THREE.Vector3(-80, 0.5, -160), new THREE.Vector3(80, 14, 160)),
      0.08,
      new THREE.Color("#e0c49a"),
      0.35,
      new THREE.Vector3(-0.5, 0, -0.2),
      0.5,
      18,
      45,
    ),
  ],
  disclosureAr: "دربُ هجرةٍ ثلاثيُّ الأبعادِ — مسارٌ فنيٌّ تقريبيٌّ بين مكة والمدينة، لا خريطةٌ مساحية، ولا تجسيدٌ للأشخاص.",
  canonicalRef: { chapterId: "hijra-to-madinah" },
};

/* ============================================================
 * Derived Ghazawat worlds (campaign environments)
 *
 * Every documented Ghazwah already has a governed `TerrainSceneConfig`
 * (client/src/visual-golden/services/seerah-terrain.ts) and a
 * `GhazawatSceneConfig` (…/seerah-ghazawat.ts). The four battles that had no
 * *walkable* world (khaybar, hunayn, tabuk, the conquest of Makkah) are built
 * here from those governed records: the palette, seed, disclosure and the
 * observer nodes all come from the terrain scene, and the title from the
 * ghazawat scene. Nothing is duplicated and no fact is minted — this factory
 * only arranges an environment the record already describes, and every scene
 * keeps an explicit artistic-reconstruction disclosure.
 * ============================================================ */

const TERRAIN_KIND_BIOME: Record<string, WorldSceneConfig["biome"]> = {
  mountain: "mountain-pass",
  trench: "wadi",
  "oasis-forts": "oasis",
  valley: "wadi",
  "arid-plain": "dunes",
  settlement: "settlement",
  lanes: "settlement",
  "mountain-cave": "mountain-pass",
};

interface WalkableWorldArgs {
  id: string;
  eventId: string;
  nameAr: string;
  descriptionAr: string;
  landmarks: NonNullable<WorldSceneConfig["landmarks"]>;
  /** Authored settlement structures (mud-brick houses, market awnings) placed on the terrain. */
  structures?: WorldSceneConfig["structures"];
  /** Owner-supplied GLB props placed on the terrain (atlas table, oasis palace). */
  importedProps?: WorldSceneConfig["importedProps"];
  /** Static manifest-verified living props (animals, palms) placed off-path. */
  livingProps?: WorldSceneConfig["livingProps"];
  life?: WorldSceneConfig["lifeEntities"];
  canonicalRef: NonNullable<WorldSceneConfig["canonicalRef"]>;
  interactionRef: NonNullable<WorldInteractionPoint["targetRef"]>;
  /** Where the "return to reading" exit leads. */
  readRef: NonNullable<WorldInteractionPoint["targetRef"]>;
}

/**
 * Build a walkable world from a governed terrain scene. The palette, seed,
 * observer stations and disclosure come from `seerah-terrain`; the caller
 * supplies only the identity and the canonical/interaction refs. Nothing is
 * duplicated and no fact is minted.
 */
function buildWalkableWorld(args: WalkableWorldArgs): WorldSceneConfig {
  const terrain = getTerrainScene(args.eventId);
  if (!terrain) {
    throw new Error(`buildWalkableWorld: no governed terrain scene for ${args.eventId}`);
  }
  return {
    id: args.id,
    nameAr: args.nameAr,
    descriptionAr: args.descriptionAr,
    seed: terrain.seed,
    biome: TERRAIN_KIND_BIOME[terrain.kind] ?? "dunes",
    bounds: { width: 180, depth: 180, height: 48 },
    environment: { startHour: 15.4, cycleMinutes: 44, climate: "dusty", seed: terrain.seed },
    skyColor: terrain.sky,
    fogColor: terrain.fog,
    fogNear: 30,
    fogFar: 165,
    sunPosition: new THREE.Vector3(-40, 58, 30),
    sunColor: terrain.sun,
    sunIntensity: 2.1,
    groundColor: terrain.ground,
    groundRoughness: 0.95,
    groundMetalness: 0,
    rockColor: terrain.rock,
    entryPosition: new THREE.Vector3(0, 2, 70),
    entryYaw: 0,
    paths: [
      { points: [[0, 70], [0, 24], [0, -24], [0, -78]], width: 4.2 },
      { points: [[0, 24], [-38, 10], [-66, 0]], width: 3.4 },
      { points: [[0, -24], [38, 0], [66, 12]], width: 3.4 },
    ],
    landmarks: args.landmarks,
    structures: args.structures,
    importedProps: args.importedProps,
    livingProps: args.livingProps,
    exits: [
      createInteraction(
        `exit-to-reading-${args.id}`,
        new THREE.Vector3(0, 2, -84),
        4,
        "transition",
        "العودة إلى القراءة",
        "الخروج من العالم الحي والعودة إلى قاعدة السيرة الزمنية ومصادرها",
        args.readRef,
      ),
      createInteraction(
        `gate-to-desert-camp-${args.id}`,
        new THREE.Vector3(0, 2, -78),
        5,
        "transition",
        "بوابة درب الصحراء",
        "سفر إلى درب الصحراء ومعسكر القوافل في العالم الحي",
        { type: "scene", id: "desert-camp" },
      ),
    ],
    // Observer stations come straight from the governed terrain scene, so the
    // walkable world measures the same record the terrain studio shows.
    interactions: terrain.nodes.map((node) =>
      createInteraction(
        `info-${args.id}-${node.id}`,
        new THREE.Vector3(node.position[0], 2, node.position[2]),
        4,
        "info",
        node.labelAr,
        node.noteAr,
        args.interactionRef,
      ),
    ),
    audioZones: [
      createAudioZone(
        `zone-${args.id}`,
        new THREE.Box3(new THREE.Vector3(-90, 0, -90), new THREE.Vector3(90, 20, 90)),
        "ambience-desert-wind",
        20,
        0,
      ),
    ],
    lifeEntities: args.life ?? [
      { id: `${args.id}-palm-1`, animationType: "sway", animationSpeed: 0.28, cullDistance: 100 },
    ],
    particles: [
      createParticles(
        `${args.id}-dust`,
        700,
        new THREE.Box3(new THREE.Vector3(-90, 0.5, -90), new THREE.Vector3(90, 14, 90)),
        0.08,
        new THREE.Color("#e0c49a"),
        0.32,
        new THREE.Vector3(-0.4, 0, -0.15),
        0.45,
        16,
        40,
      ),
    ],
    // Keep the terrain scene's own disclosure, prefixed with the explicit
    // reconstruction label the world contract requires of every scene.
    disclosureAr: `بيئة ثلاثية الأبعاد تفسيرية — ${terrain.disclosureAr}`,
    canonicalRef: args.canonicalRef,
  };
}

interface GhazawatWorldArgs {
  id: string;
  eventId: string;
  landmarks: NonNullable<WorldSceneConfig["landmarks"]>;
  /** Authored settlement structures (mud-brick houses, market awnings) placed on the terrain. */
  structures?: WorldSceneConfig["structures"];
  importedProps?: WorldSceneConfig["importedProps"];
  livingProps?: WorldSceneConfig["livingProps"];
  life?: WorldSceneConfig["lifeEntities"];
}

function buildGhazawatWorld(args: GhazawatWorldArgs): WorldSceneConfig {
  const ghazawat = getGhazawatScene(args.eventId);
  if (!ghazawat) {
    throw new Error(`buildGhazawatWorld: no governed ghazawat scene for ${args.eventId}`);
  }
  return buildWalkableWorld({
    ...args,
    nameAr: ghazawat.titleAr,
    descriptionAr: `${ghazawat.titleAr} — بيئة ثلاثية الأبعاد تفسيرية مبنية من سجل الغزوة نفسه (التضاريس والمصادر)، بلا تجسيد لأي شخصية ولا تمثيل للقتال.`,
    canonicalRef: { chapterId: "battles-conquests", eventId: ghazawat.eventId },
    interactionRef: { type: "database", id: args.eventId },
    readRef: { type: "chapter", id: "battles-conquests" },
  });
}

/** A walkable world for a non-battle Seerah chapter (terrain scene exists). */
function buildChapterWorld(args: {
  id: string;
  eventId: string;
  chapterId: string;
  landmarks: NonNullable<WorldSceneConfig["landmarks"]>;
  /** Authored settlement structures (mud-brick houses, market awnings) placed on the terrain. */
  structures?: WorldSceneConfig["structures"];
  livingProps?: WorldSceneConfig["livingProps"];
  life?: WorldSceneConfig["lifeEntities"];
}): WorldSceneConfig {
  const terrain = getTerrainScene(args.eventId);
  if (!terrain?.titleAr) {
    throw new Error(`buildChapterWorld: no governed chapter scene for ${args.eventId}`);
  }
  return buildWalkableWorld({
    id: args.id,
    eventId: args.eventId,
    landmarks: args.landmarks,
    structures: args.structures,
    livingProps: args.livingProps,
    life: args.life,
    nameAr: terrain.titleAr,
    descriptionAr: `${terrain.titleAr} — بيئة ثلاثية الأبعاد تفسيرية مبنية من سجل الفصل نفسه (التضاريس والمصادر)، بلا تجسيد لأي شخصية.`,
    canonicalRef: { chapterId: args.chapterId },
    interactionRef: { type: "chapter", id: args.chapterId },
    readRef: { type: "chapter", id: args.chapterId },
  });
}

export const SCENE_KHAYBAR_OASIS = buildGhazawatWorld({
  id: "khaybar-oasis",
  eventId: "khaybar",
  landmarks: [
    { id: "lm-khaybar-grove", kind: "palm-grove", nameAr: "نخيل خيبر", position: new THREE.Vector3(-30, 2, -10), radius: 16, count: 9 },
    // The spring the grove is named for: without water, a palm grove on dry
    // sand is a plantation and not an oasis at all.
    { id: "lm-khaybar-pool", kind: "oasis-pool", nameAr: "بركة خيبر", position: new THREE.Vector3(-30, 2, -10), radius: 7 },
    // The settlement is a stone stronghold now: curtain wall, domed corner
    // towers and a pointed-arch gatehouse — not a mud-brick slab.
    { id: "lm-khaybar-wall", kind: "stone-fortress", nameAr: "حصن خيبر", position: new THREE.Vector3(30, 2, 12), radius: 17, yaw: -0.5 },
    { id: "lm-khaybar-outcrop", kind: "rock-outcrop", nameAr: "صخر خيبر", position: new THREE.Vector3(-42, 2, 40), radius: 8, count: 5 },
  ],
  // Simple settlement structures clustered near the fortress gate and the
  // spring — earthen houses and shaded awnings for the oasis inhabitants.
  structures: [
    { x: 38, z: 18, yaw: 0.5, width: 6, height: 3.4, depth: 8 },
    { x: 40, z: 6, yaw: 0.8, width: 5.5, height: 3.2, depth: 7 },
    { x: 34, z: 2, yaw: 1.2, width: 7, height: 3.5, depth: 9 },
    { x: 26, z: 6, yaw: -0.4, width: 6, height: 3.2, depth: 8 },
    { x: 22, z: -4, yaw: -0.2, width: 5.5, height: 3.0, depth: 7 },
    { x: 30, z: -14, yaw: -0.8, width: 7, height: 3.4, depth: 9 },
    { x: 42, z: -10, yaw: -1.2, width: 6, height: 3.2, depth: 8 },
    { x: 44, z: -2, yaw: -1.0, width: 5.5, height: 3.1, depth: 7 },
  ],
  // The owner's stone palace scan stands inside the oasis: real carved
  // arches, domes and a courtyard fountain, decimated, baked and compressed.
  importedProps: [
    { id: "khaybar-oasis-palace", kind: "oasis-palace", position: new THREE.Vector3(52, 2, -24), yaw: 2.35 },
  ],
  // Palms, a donkey and goats resting between the grove and the spring.
  livingProps: [
    { id: "lp-khaybar-palm-1", kind: "date-palm", position: new THREE.Vector3(-36, 2, -14), yaw: 1.5 },
    { id: "lp-khaybar-palm-2", kind: "date-palm", position: new THREE.Vector3(-26, 2, -2), yaw: 2.9 },
    { id: "lp-khaybar-donkey", kind: "donkey", position: new THREE.Vector3(-24, 2, 18), yaw: 0.9 },
    { id: "lp-khaybar-goat", kind: "goat", position: new THREE.Vector3(-35, 2, 27), yaw: 1.8 },
    { id: "lp-khaybar-trading-post", kind: "oasis-trading-post", position: new THREE.Vector3(-46, 2, 22), yaw: 0.9 },
    { id: "lp-khaybar-camel-lowpoly", kind: "camel-dromedary-lowpoly", position: new THREE.Vector3(-23, 2, -4), yaw: 2.8 },
    // Oasis-market animals: pack camels, horses and grazing flock beside the trading post and grove.
    { id: "lp-khaybar-camel-1", kind: "camel-dromedary", position: new THREE.Vector3(-30, 2, 14), yaw: 1.5 },
    { id: "lp-khaybar-camel-2", kind: "camel-dromedary", position: new THREE.Vector3(-26, 2, 6), yaw: 2.7 },
    { id: "lp-khaybar-horse-1", kind: "arabian-horse", position: new THREE.Vector3(-28, 2, 20), yaw: 0.9 },
    { id: "lp-khaybar-horse-2", kind: "arabian-horse", position: new THREE.Vector3(-24, 2, 12), yaw: 2.1 },
    { id: "lp-khaybar-sheep-1", kind: "sheep", position: new THREE.Vector3(-34, 2, 32), yaw: 1.0 },
    { id: "lp-khaybar-sheep-2", kind: "sheep", position: new THREE.Vector3(-30, 2, 38), yaw: 0.3 },
  ],
  life: [
    { id: "khaybar-palm-1", animationType: "sway", animationSpeed: 0.26, cullDistance: 100 },
    { id: "khaybar-palm-2", animationType: "sway", animationSpeed: 0.3, cullDistance: 100 },
  ],
});

export const SCENE_HUNAYN_VALLEY = buildGhazawatWorld({
  id: "hunayn-valley",
  eventId: "hunayn",
  landmarks: [
    { id: "lm-hunayn-north", kind: "rock-outcrop", nameAr: "حنين الشمالي", position: new THREE.Vector3(-40, 2, 0), radius: 10, count: 7 },
    { id: "lm-hunayn-south", kind: "rock-outcrop", nameAr: "حنين الجنوبي", position: new THREE.Vector3(40, 2, -10), radius: 9, count: 6 },
    { id: "lm-hunayn-cairn", kind: "waypoint-cairn", nameAr: "دليل حنين", position: new THREE.Vector3(0, 2, 12), radius: 1.2 },
  ],
  livingProps: [
    { id: "lp-hunayn-rock", kind: "desert-rock-formation", position: new THREE.Vector3(-25, 2, 13), yaw: 0.4 },
    // Valley-edge animals: grazing flock and pack animals beside the rock outcrops.
    { id: "lp-hunayn-camel-1", kind: "camel-dromedary", position: new THREE.Vector3(-34, 2, 2), yaw: 1.4 },
    { id: "lp-hunayn-camel-2", kind: "camel-dromedary", position: new THREE.Vector3(-30, 2, -10), yaw: 2.6 },
    { id: "lp-hunayn-horse-1", kind: "arabian-horse", position: new THREE.Vector3(-26, 2, 6), yaw: 0.9 },
    { id: "lp-hunayn-horse-2", kind: "arabian-horse", position: new THREE.Vector3(-22, 2, -4), yaw: 2.1 },
    { id: "lp-hunayn-donkey", kind: "donkey", position: new THREE.Vector3(-36, 2, 10), yaw: 0.5 },
    { id: "lp-hunayn-goat", kind: "goat", position: new THREE.Vector3(-40, 2, 16), yaw: 1.8 },
    { id: "lp-hunayn-sheep-1", kind: "sheep", position: new THREE.Vector3(-38, 2, 22), yaw: 1.0 },
    { id: "lp-hunayn-sheep-2", kind: "sheep", position: new THREE.Vector3(-34, 2, 28), yaw: 0.3 },
    // Valley-edge tents beside the north outcrop, off the centre floor.
    { id: "lp-hunayn-tent-1", kind: "bedouin-tent", position: new THREE.Vector3(-42, 2, 6), yaw: 0.8 },
    { id: "lp-hunayn-tent-2", kind: "bedouin-tent", position: new THREE.Vector3(-38, 2, -6), yaw: 2.2 },
    // Market stall cluster beside the cairn — shaded canopies and trade goods.
    { id: "lp-hunayn-stall-carved", kind: "market-stall-carved", position: new THREE.Vector3(-6, 2, 14), yaw: 1.57 },
    { id: "lp-hunayn-stall-striped", kind: "market-stall-striped", position: new THREE.Vector3(2, 2, 20), yaw: 0.4 },
  ],
  // Mud-brick valley-edge shelters along the north rim: low houses set back
  // from the centre floor, keeping the valley passage open.
  structures: [
    { x: -52, z: 0, yaw: 0.5, width: 6, height: 3.2, depth: 8 },
    { x: -50, z: -12, yaw: 0.4, width: 5.5, height: 3.0, depth: 7 },
    { x: -48, z: -24, yaw: 0.3, width: 6.5, height: 3.4, depth: 9 },
    { x: -46, z: -36, yaw: 0.2, width: 5.5, height: 3.0, depth: 7 },
  ],
});

export const SCENE_TABUK_PLAIN = buildGhazawatWorld({
  id: "tabuk-plain",
  eventId: "tabuk",
  landmarks: [
    { id: "lm-tabuk-outcrop", kind: "rock-outcrop", nameAr: "صخر تبوك", position: new THREE.Vector3(-34, 2, 10), radius: 8, count: 5 },
    { id: "lm-tabuk-cairn", kind: "waypoint-cairn", nameAr: "دليل تبوك", position: new THREE.Vector3(2, 2, -6), radius: 1.2 },
    { id: "lm-tabuk-grove", kind: "palm-grove", nameAr: "نخيل تبوك", position: new THREE.Vector3(34, 2, -20), radius: 12, count: 6 },
  ],
  livingProps: [
    { id: "lp-tabuk-tent", kind: "bedouin-tent", position: new THREE.Vector3(9, 2, 17), yaw: 0.5 },
    { id: "lp-tabuk-camel-lowpoly", kind: "camel-dromedary-lowpoly", position: new THREE.Vector3(12, 2, 22), yaw: 2.3 },
    { id: "lp-tabuk-black-horse", kind: "black-horse", position: new THREE.Vector3(15, 2, 11), yaw: 2.8 },
    // Additional plain-edge animals: pack camels and horses beside the tents.
    { id: "lp-tabuk-camel-1", kind: "camel-dromedary", position: new THREE.Vector3(4, 2, 10), yaw: 1.1 },
    { id: "lp-tabuk-camel-2", kind: "camel-dromedary", position: new THREE.Vector3(2, 2, 2), yaw: 2.4 },
    { id: "lp-tabuk-horse-1", kind: "arabian-horse", position: new THREE.Vector3(6, 2, 16), yaw: 0.7 },
    { id: "lp-tabuk-horse-2", kind: "arabian-horse", position: new THREE.Vector3(10, 2, 24), yaw: 1.9 },
    { id: "lp-tabuk-donkey", kind: "donkey", position: new THREE.Vector3(0, 2, 28), yaw: 0.3 },
    { id: "lp-tabuk-goat", kind: "goat", position: new THREE.Vector3(-2, 2, 34), yaw: 2.1 },
    { id: "lp-tabuk-sheep-1", kind: "sheep", position: new THREE.Vector3(-4, 2, 40), yaw: 1.0 },
    { id: "lp-tabuk-sheep-2", kind: "sheep", position: new THREE.Vector3(0, 2, 46), yaw: 0.5 },
    // Additional plain tents along the edge.
    { id: "lp-tabuk-tent-2", kind: "bedouin-tent", position: new THREE.Vector3(4, 2, 28), yaw: 1.4 },
    { id: "lp-tabuk-tent-3", kind: "bedouin-tent", position: new THREE.Vector3(10, 2, 36), yaw: 2.7 },
    // Market stall cluster beside the cairn — shaded canopies and trade goods.
    { id: "lp-tabuk-stall-carved", kind: "market-stall-carved", position: new THREE.Vector3(14, 2, 2), yaw: 0.5 },
    { id: "lp-tabuk-stall-striped", kind: "market-stall-striped", position: new THREE.Vector3(18, 2, 8), yaw: 2.2 },
  ],
  // Mud-brick plain-edge shelters along the rim: low houses set back from the
  // open centre, keeping the plain passage clear.
  structures: [
    { x: 44, z: 4, yaw: -0.5, width: 6, height: 3.2, depth: 8 },
    { x: 42, z: -8, yaw: -0.4, width: 5.5, height: 3.0, depth: 7 },
    { x: 40, z: -20, yaw: -0.3, width: 6.5, height: 3.4, depth: 9 },
    { x: 38, z: -32, yaw: -0.2, width: 5.5, height: 3.0, depth: 7 },
  ],
});

export const SCENE_MAKKAH_FATH = buildGhazawatWorld({
  id: "makkah-fath",
  eventId: "mecca-conquest",
  landmarks: [
    { id: "lm-fath-wall", kind: "mud-wall", nameAr: "سور مكة", position: new THREE.Vector3(-30, 2, 0), radius: 16 },
    { id: "lm-fath-market", kind: "market-stalls", nameAr: "سوق الفتح", position: new THREE.Vector3(24, 2, 12), radius: 7, count: 3, yaw: 0.3 },
    // Environmental reconstruction: the authored court landmark below keeps
    // the open tawaf paving + collision box; the sanctuary geometry itself is
    // the static, religiously sanitized `kaaba-sanctuary` GLB living prop
    // placed on the same spot/yaw. No figure, no scripture, no calligraphy, no
    // claim of surveyed accuracy; the scene disclosure covers it like every
    // other landmark.
    { id: "lm-fath-outcrop", kind: "kaaba-cube", nameAr: "المطاف — إعادة بناء بيئية", position: new THREE.Vector3(-14, 2, -36), radius: 10, yaw: 0.2 },
  ],
  // Mud-brick settlement around the market: shallow shop-fronts lining the
  // carriageway, courtyard houses behind them, and a few flanking blocks.
  structures: [
    { x: 14, z: 4, yaw: 1.5, width: 6, height: 3.2, depth: 7 },
    { x: 13, z: -4, yaw: 1.5, width: 5.5, height: 3.0, depth: 6 },
    { x: -14, z: 4, yaw: -1.5, width: 7, height: 3.4, depth: 8 },
    { x: -13, z: -8, yaw: -1.5, width: 6, height: 3.1, depth: 7 },
    { x: 30, z: 10, yaw: 2.0, width: 7, height: 3.5, depth: 9 },
    { x: 32, z: -4, yaw: 2.2, width: 6, height: 3.2, depth: 7 },
    { x: -28, z: 14, yaw: -0.8, width: 6.5, height: 3.3, depth: 8 },
    { x: -26, z: -16, yaw: -1.0, width: 7, height: 3.4, depth: 9 },
    { x: 8, z: -16, yaw: 0.3, width: 6, height: 3.0, depth: 7, courtyard: true },
    { x: -8, z: -18, yaw: -0.4, width: 6.5, height: 3.2, depth: 8, courtyard: true },
  ],
  livingProps: [
    // Sanitized static architectural derivative of owner-supplied GLB-005
    // (see client/public/assets/3d/living-world/README.md). Same authored
    // position and yaw as the `lm-fath-outcrop` court landmark so the paving
    // and collider line up with the real model footprint.
    { id: "lp-fath-kaaba", kind: "kaaba-sanctuary", position: new THREE.Vector3(-14, 2, -36), yaw: 0.2 },
    { id: "lp-fath-stall-carved", kind: "market-stall-carved", position: new THREE.Vector3(16, 2, 4), yaw: 2.4 },
    { id: "lp-fath-stall-striped", kind: "market-stall-striped", position: new THREE.Vector3(-14, 2, 8), yaw: 0.6 },
    { id: "lp-fath-trading-post", kind: "oasis-trading-post", position: new THREE.Vector3(44, 2, -28), yaw: 1.2 },
    // Conquest-market animals: pack camels and horses beside the stalls and trading post.
    { id: "lp-fath-camel-1", kind: "camel-dromedary", position: new THREE.Vector3(20, 2, 0), yaw: 1.5 },
    { id: "lp-fath-camel-2", kind: "camel-dromedary", position: new THREE.Vector3(24, 2, -8), yaw: 2.7 },
    { id: "lp-fath-horse-1", kind: "arabian-horse", position: new THREE.Vector3(18, 2, 10), yaw: 0.9 },
    { id: "lp-fath-horse-2", kind: "arabian-horse", position: new THREE.Vector3(22, 2, 2), yaw: 2.1 },
    { id: "lp-fath-donkey", kind: "donkey", position: new THREE.Vector3(16, 2, -4), yaw: 0.5 },
    { id: "lp-fath-goat", kind: "goat", position: new THREE.Vector3(30, 2, 6), yaw: 1.8 },
    { id: "lp-fath-sheep-1", kind: "sheep", position: new THREE.Vector3(32, 2, 12), yaw: 1.0 },
    { id: "lp-fath-sheep-2", kind: "sheep", position: new THREE.Vector3(28, 2, 18), yaw: 0.3 },
    // Residential frontage along the approach: quiet mud houses, no banners,
    // no weapons, no named individuals.
    { id: "lp-fath-house-arab-1", kind: "mud-house-arab", position: new THREE.Vector3(-36, 2, 32), yaw: 0.5 },
    { id: "lp-fath-house-arab-2", kind: "mud-house-arab", position: new THREE.Vector3(36, 2, 32), yaw: -0.5 },
    { id: "lp-fath-house-square-1", kind: "mud-house-square", position: new THREE.Vector3(-42, 2, -28), yaw: 1.1 },
    { id: "lp-fath-house-square-2", kind: "mud-house-square", position: new THREE.Vector3(42, 2, -28), yaw: -1.1 },
  ],
  life: [
    { id: "fath-palm-1", animationType: "sway", animationSpeed: 0.26, cullDistance: 100 },
    { id: "fath-awning-1", animationType: "flutter", animationSpeed: 0.5, cullDistance: 60 },
  ],
});

/* ---- Derived chapter worlds (non-battle chapters) ---- */

export const SCENE_MAKKAH_DWELLINGS = buildChapterWorld({
  id: "makkah-dwellings",
  eventId: "birth",
  chapterId: "birth-and-upbringing",
  landmarks: [
    { id: "lm-dwellings-wall", kind: "mud-wall", nameAr: "أسوار المساكن", position: new THREE.Vector3(-30, 2, 0), radius: 15 },
    { id: "lm-dwellings-market", kind: "market-stalls", nameAr: "سوق المساكن", position: new THREE.Vector3(24, 2, 12), radius: 7, count: 3, yaw: -0.2 },
    { id: "lm-dwellings-outcrop", kind: "rock-outcrop", nameAr: "صخر المساكن", position: new THREE.Vector3(34, 2, -28), radius: 9, count: 6 },
  ],
  // Simple Makkan dwellings: low mud-brick houses around the market square,
  // doorways on the street, a few courtyard houses behind.
  structures: [
    { x: 10, z: 6, yaw: 1.5, width: 5.5, height: 3.0, depth: 7 },
    { x: 9, z: -4, yaw: 1.5, width: 5, height: 2.8, depth: 6 },
    { x: -12, z: 6, yaw: -1.5, width: 6, height: 3.2, depth: 8 },
    { x: -11, z: -6, yaw: -1.5, width: 5.5, height: 3.0, depth: 7 },
    { x: 26, z: 12, yaw: 2.0, width: 7, height: 3.4, depth: 9 },
    { x: 28, z: 2, yaw: 2.2, width: 6, height: 3.0, depth: 7 },
    { x: -24, z: 10, yaw: -0.8, width: 6.5, height: 3.2, depth: 8 },
    { x: -22, z: -12, yaw: -1.0, width: 7, height: 3.4, depth: 9 },
    { x: 4, z: -12, yaw: 0.3, width: 5.5, height: 2.9, depth: 6, courtyard: true },
    { x: -4, z: -14, yaw: -0.4, width: 6, height: 3.1, depth: 7, courtyard: true },
  ],
  livingProps: [
    { id: "lp-dwellings-stall-striped", kind: "market-stall-striped", position: new THREE.Vector3(10, 2, 13), yaw: 0.5 },
    { id: "lp-dwellings-stall-carved", kind: "market-stall-carved", position: new THREE.Vector3(-12, 2, 10), yaw: 2.2 },
    // Dwelling-market animals: pack camels and horses beside the stalls.
    { id: "lp-dwellings-camel", kind: "camel-dromedary", position: new THREE.Vector3(16, 2, 12), yaw: 1.5 },
    { id: "lp-dwellings-horse", kind: "arabian-horse", position: new THREE.Vector3(14, 2, 6), yaw: 0.9 },
    { id: "lp-dwellings-donkey", kind: "donkey", position: new THREE.Vector3(12, 2, 0), yaw: 0.5 },
    { id: "lp-dwellings-goat", kind: "goat", position: new THREE.Vector3(22, 2, 18), yaw: 1.8 },
    { id: "lp-dwellings-sheep-1", kind: "sheep", position: new THREE.Vector3(24, 2, 24), yaw: 1.0 },
    { id: "lp-dwellings-sheep-2", kind: "sheep", position: new THREE.Vector3(20, 2, 30), yaw: 0.3 },
    { id: "lp-dwellings-house-arab", kind: "mud-house-arab", position: new THREE.Vector3(-26, 2, 28), yaw: 0.4 },
    { id: "lp-dwellings-house-square", kind: "mud-house-square", position: new THREE.Vector3(26, 2, -28), yaw: -0.4 },
  ],
  life: [
    { id: "dwellings-palm-1", animationType: "sway", animationSpeed: 0.26, cullDistance: 100 },
    { id: "dwellings-awning-1", animationType: "flutter", animationSpeed: 0.5, cullDistance: 60 },
  ],
});

export const SCENE_MAKKAH_LANES = buildChapterWorld({
  id: "makkah-lanes",
  eventId: "secret-dawah",
  chapterId: "secret-public-dawah",
  landmarks: [
    { id: "lm-lanes-wall", kind: "mud-wall", nameAr: "جدران الأزقة", position: new THREE.Vector3(-28, 2, 4), radius: 14 },
    { id: "lm-lanes-market", kind: "market-stalls", nameAr: "أسواق الأزقة", position: new THREE.Vector3(22, 2, 10), radius: 7, count: 3, yaw: 0.2 },
    { id: "lm-lanes-outcrop", kind: "rock-outcrop", nameAr: "صخر الأزقة", position: new THREE.Vector3(-36, 2, -24), radius: 8, count: 5 },
  ],
  // Narrow Makkan lanes: small deep houses opening onto the alley, clustered
  // close so the lanes read as intimate rather than empty.
  structures: [
    { x: 8, z: 4, yaw: 1.5, width: 4.5, height: 2.8, depth: 6 },
    { x: 7, z: -6, yaw: 1.5, width: 4, height: 2.7, depth: 5 },
    { x: -10, z: 4, yaw: -1.5, width: 5, height: 2.9, depth: 7 },
    { x: -9, z: -8, yaw: -1.5, width: 4.5, height: 2.8, depth: 6 },
    { x: 20, z: 10, yaw: 2.0, width: 5.5, height: 3.0, depth: 7 },
    { x: 22, z: 0, yaw: 2.2, width: 4.8, height: 2.8, depth: 6 },
    { x: -18, z: 8, yaw: -0.8, width: 5, height: 2.9, depth: 7 },
    { x: -16, z: -10, yaw: -1.0, width: 5.5, height: 3.0, depth: 8 },
    { x: 2, z: -10, yaw: 0.3, width: 4.5, height: 2.7, depth: 6, courtyard: true },
    { x: -2, z: -12, yaw: -0.4, width: 5, height: 2.9, depth: 7, courtyard: true },
  ],
  livingProps: [
    { id: "lp-lanes-stall-striped", kind: "market-stall-striped", position: new THREE.Vector3(9, 2, 11), yaw: 0.8 },
    { id: "lp-lanes-stall-carved", kind: "market-stall-carved", position: new THREE.Vector3(-10, 2, 7), yaw: 2.0 },
    // Lane-market animals: pack camels and horses beside the stalls.
    { id: "lp-lanes-camel", kind: "camel-dromedary", position: new THREE.Vector3(14, 2, 10), yaw: 1.5 },
    { id: "lp-lanes-horse", kind: "arabian-horse", position: new THREE.Vector3(12, 2, 4), yaw: 0.9 },
    { id: "lp-lanes-donkey", kind: "donkey", position: new THREE.Vector3(10, 2, -2), yaw: 0.5 },
    { id: "lp-lanes-goat", kind: "goat", position: new THREE.Vector3(18, 2, 16), yaw: 1.8 },
    { id: "lp-lanes-sheep-1", kind: "sheep", position: new THREE.Vector3(20, 2, 22), yaw: 1.0 },
    { id: "lp-lanes-sheep-2", kind: "sheep", position: new THREE.Vector3(16, 2, 28), yaw: 0.3 },
    // Narrow-lane frontage: houses only, no figures singled out.
    { id: "lp-lanes-house-arab", kind: "mud-house-arab", position: new THREE.Vector3(-22, 2, -24), yaw: 0.6 },
    { id: "lp-lanes-house-square", kind: "mud-house-square", position: new THREE.Vector3(22, 2, 24), yaw: -0.6 },
  ],
});

export const SCENE_ARAFAT_PLAIN = buildChapterWorld({
  id: "arafat-plain",
  eventId: "farewell-hajj",
  chapterId: "farewell-hajj",
  landmarks: [
    { id: "lm-arafat-outcrop", kind: "rock-outcrop", nameAr: "صخر عرفة", position: new THREE.Vector3(-34, 2, 6), radius: 10, count: 6 },
    { id: "lm-arafat-cairn", kind: "waypoint-cairn", nameAr: "دليل عرفة", position: new THREE.Vector3(2, 2, -4), radius: 1.2 },
    { id: "lm-arafat-grove", kind: "palm-grove", nameAr: "نخيل عرفة", position: new THREE.Vector3(34, 2, -22), radius: 11, count: 5 },
  ],
  // Edge shelters at the pilgrimage plain's perimeter — simple lean-to
  // structures for travellers, well back from the open central space.
  structures: [
    { x: -52, z: 18, yaw: 0.2, width: 7, height: 3.2, depth: 9 },
    { x: -48, z: -8, yaw: -0.4, width: 6, height: 3.0, depth: 8 },
    { x: 52, z: -28, yaw: -1.2, width: 7, height: 3.3, depth: 9 },
    { x: 48, z: -16, yaw: -1.0, width: 6, height: 3.1, depth: 8 },
  ],
  // Quiet grazing flocks for the plain — deliberately peaceful.
  livingProps: [
    { id: "lp-arafat-sheep", kind: "sheep", position: new THREE.Vector3(28, 2, 14), yaw: 1.4 },
    { id: "lp-arafat-goat", kind: "goat", position: new THREE.Vector3(-28, 2, 18), yaw: 2.2 },
    { id: "lp-arafat-tent", kind: "bedouin-tent", position: new THREE.Vector3(-15, 2, 21), yaw: 0.3 },
    { id: "lp-arafat-camel-lowpoly", kind: "camel-dromedary-lowpoly", position: new THREE.Vector3(18, 2, 17), yaw: 2.5 },
    // Pilgrim-flock animals: more grazing sheep and goats around the tents and edge shelters.
    { id: "lp-arafat-sheep-2", kind: "sheep", position: new THREE.Vector3(24, 2, 8), yaw: 1.4 },
    { id: "lp-arafat-sheep-3", kind: "sheep", position: new THREE.Vector3(32, 2, 20), yaw: 0.6 },
    { id: "lp-arafat-goat-2", kind: "goat", position: new THREE.Vector3(-24, 2, 12), yaw: 2.2 },
    { id: "lp-arafat-goat-3", kind: "goat", position: new THREE.Vector3(-32, 2, 24), yaw: 0.8 },
    // Additional tents at the plain's edge.
    { id: "lp-arafat-tent-2", kind: "bedouin-tent", position: new THREE.Vector3(-10, 2, 28), yaw: 1.4 },
    { id: "lp-arafat-tent-3", kind: "bedouin-tent", position: new THREE.Vector3(12, 2, 24), yaw: 2.2 },
  ],
});

export const SCENE_MADINAH_CLOSING = buildChapterWorld({
  id: "madinah-closing",
  eventId: "final-illness",
  chapterId: "prophet-death",
  landmarks: [
    { id: "lm-closing-wall", kind: "mud-wall", nameAr: "سور الختام", position: new THREE.Vector3(-30, 2, 0), radius: 15 },
    { id: "lm-closing-arcade", kind: "mosque-arcade", nameAr: "رواق الختام", position: new THREE.Vector3(26, 2, 12), radius: 9 },
    { id: "lm-closing-outcrop", kind: "rock-outcrop", nameAr: "صخر الختام", position: new THREE.Vector3(32, 2, -30), radius: 8, count: 5 },
  ],
  // A foal grazing near the palms on the settlement's quiet edge.
  livingProps: [
    { id: "lp-closing-palm", kind: "date-palm", position: new THREE.Vector3(34, 2, 26), yaw: 2.0 },
    { id: "lp-closing-foal", kind: "horse-foal", position: new THREE.Vector3(-36, 2, 30), yaw: 1.1 },
    { id: "lp-closing-house-square-1", kind: "mud-house-square", position: new THREE.Vector3(38, 2, -26), yaw: -0.5 },
    { id: "lp-closing-house-square-2", kind: "mud-house-square", position: new THREE.Vector3(-38, 2, -26), yaw: 0.5 },
  ],
  // Mud-brick settlement edge around the mosque arcade: low houses set back
  // from the open court, keeping the arcade approachable and the edges inhabited.
  structures: [
    { x: 30, z: 6, yaw: -0.5, width: 6, height: 3.2, depth: 8 },
    { x: 28, z: -6, yaw: -0.4, width: 5.5, height: 3.0, depth: 7 },
    { x: 26, z: -18, yaw: -0.3, width: 6.5, height: 3.4, depth: 9 },
    { x: 24, z: -30, yaw: -0.2, width: 5.5, height: 3.0, depth: 7 },
  ],
  life: [
    { id: "closing-palm-1", animationType: "sway", animationSpeed: 0.24, cullDistance: 100 },
  ],
});

/**
 * Arrival-zone life. The visitor spawns at +Z facing -Z; the medium quality
 * tier only resolves fine detail out to ~22m (mid models to ~52m). Anything
 * authored near the world centre (z ≈ 0) therefore reads as empty sand for
 * the first minute of play. These placements sit in the 8–55m arrival band
 * on both verges of the road (x = ±12…±42), never on the carriageway and
 * never on a travel gate or interaction anchor.
 *
 * Only manifest-verified STATIC GLB kinds are used; no prop depicts a person.
 * Sacred-quiet Hira and the quiet closing scene are deliberately excluded.
 */
type ArrivalMix = {
  tent?: number;
  camel?: number;
  horse?: number;
  sheep?: number;
  goat?: number;
  donkey?: number;
  palm?: number;
  stall?: number;
  rock?: number;
  house?: number;
  /** Pottery jars cluster beside stalls/doorways (kisrah detail, ~0.8 m). */
  pottery?: number;
};

const ARRIVAL_MIX: Record<string, ArrivalMix> = {
  "desert-camp": { tent: 2, camel: 3, horse: 2, sheep: 2, goat: 1, donkey: 1, palm: 2, stall: 2, rock: 1, pottery: 2 },
  "badr-valley": { tent: 2, camel: 2, horse: 2, sheep: 1, rock: 2 },
  "uhud-mountain": { tent: 1, camel: 2, horse: 1, goat: 2, rock: 2, house: 2 },
  "khandaq-trench": { tent: 2, camel: 2, donkey: 1, rock: 2, house: 3 },
  "madinah-walk": { palm: 3, camel: 2, donkey: 2, sheep: 2, stall: 3, house: 4, pottery: 2 },
  "hijrah-road": { tent: 2, camel: 3, horse: 2, rock: 2 },
  "khaybar-oasis": { tent: 2, camel: 2, donkey: 2, goat: 3, sheep: 2, palm: 3, stall: 2, house: 2, pottery: 2 },
  "hunayn-valley": { tent: 2, camel: 3, horse: 2, goat: 2, rock: 2 },
  "tabuk-plain": { tent: 3, camel: 3, horse: 2, rock: 2 },
  "makkah-fath": { camel: 2, horse: 1, sheep: 2, stall: 2, house: 4, palm: 2, pottery: 2 },
  "makkah-dwellings": { camel: 1, goat: 2, sheep: 2, stall: 2, house: 4, palm: 1, pottery: 1 },
  "makkah-lanes": { donkey: 2, goat: 1, stall: 2, house: 5, pottery: 1 },
  "arafat-plain": { tent: 4, camel: 3, sheep: 3, goat: 2, rock: 1 },
  // hira-cave: intentionally absent — sacredQuietRadius 20, no life near the cave.
  // madinah-closing: intentionally absent — backgroundOnly, quiet edge figures.
};

const ARRIVAL_PROP_KINDS: Partial<Record<keyof ArrivalMix, LivingPropKind[]>> = {
  tent: ["bedouin-tent"],
  // Rotating breed/colour variety from the rights-cleared manifest (2026-12-17
  // owner provenance attestation): the same old black horse everywhere read as
  // a copy-paste world; the caravan now mixes camels and the picket line mixes
  // coats. camel-trio (a group of three) appears once per rotation cycle.
  camel: ["camel-dromedary-lowpoly", "camel-single", "camel-golden", "camel-trio"],
  horse: ["black-horse", "horse-brown-standing", "horse-chestnut", "horse-piebald"],
  sheep: ["sheep"],
  goat: ["goat"],
  donkey: ["donkey"],
  palm: ["date-palm", "palm-coconut"],
  stall: ["market-stall-striped", "market-stall-carved"],
  rock: ["desert-rock-formation", "rock-singular", "stone-piles"],
  pottery: ["pottery-jars"],
};

function withArrivalLife(config: WorldSceneConfig): WorldSceneConfig {
  const mix = ARRIVAL_MIX[config.id];
  if (!mix) return config;
  const spawnZ = config.entryPosition.z;
  // Verges alternate left/right; distances step outward from 12m to 55m in
  // front of the visitor. No placement is inside the 8m road half-width.
  const verges = [-1, 1, -1, 1, -1, 1];
  const propLane = (i: number): number => 12 + ((i * 7) % 26);
  const propDepth = (i: number): number => 10 + ((i * 9) % 45);
  const livingProps = [...(config.livingProps ?? [])];
  const structures = [...(config.structures ?? [])];
  let seq = 0;
  const addProps = (key: keyof ArrivalMix, count: number): void => {
    const kinds = ARRIVAL_PROP_KINDS[key];
    if (!kinds || kinds.length === 0) return;
    for (let i = 0; i < count; i += 1) {
      const n = seq++;
      const kind = kinds[n % kinds.length];
      const offset = key === "pottery" ? verges[(n + 1) % verges.length] * 5.2 : 0;
      livingProps.push({
        id: `arrival-${config.id}-${key}-${i}`,
        kind,
        position: new THREE.Vector3(verges[n % verges.length] * propLane(n) + offset, 2, spawnZ - propDepth(n)),
        yaw: (n * 0.7) % (Math.PI * 2),
      });
    }
  };
  (["tent", "camel", "horse", "sheep", "goat", "donkey", "palm", "stall", "rock", "pottery"] as const).forEach((key) => {
    addProps(key, mix[key] ?? 0);
  });
  const STRUCTURE_CLEARANCE = 1.5;
  const structureFootprint = (s: (typeof structures)[number]) => {
    const yaw = s.yaw ?? 0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const halfW = s.width / 2;
    const halfD = s.depth / 2;
    const extentX = Math.abs(cos) * halfW + Math.abs(sin) * halfD;
    const extentZ = Math.abs(sin) * halfW + Math.abs(cos) * halfD;
    return { minX: s.x - extentX, maxX: s.x + extentX, minZ: s.z - extentZ, maxZ: s.z + extentZ };
  };
  const overlapsExisting = (candidate: (typeof structures)[number]): boolean => {
    const a = structureFootprint(candidate);
    return structures.some((other) => {
      const b = structureFootprint(other);
      return !(
        a.maxX + STRUCTURE_CLEARANCE <= b.minX ||
        a.minX - STRUCTURE_CLEARANCE >= b.maxX ||
        a.maxZ + STRUCTURE_CLEARANCE <= b.minZ ||
        a.minZ - STRUCTURE_CLEARANCE >= b.maxZ
      );
    });
  };
  for (let i = 0; i < (mix.house ?? 0); i += 1) {
    const n = seq++;
    const house = {
      x: verges[n % verges.length] * (26 + ((n * 5) % 14)),
      z: spawnZ - (14 + ((n * 11) % 40)),
      yaw: verges[n % verges.length] * 0.3,
      width: 5.5 + (n % 3) * 0.7,
      height: 3 + (n % 2) * 0.4,
      depth: 7 + (n % 2) * 1.5,
      distant: true,
    };
    // Outskirt houses must not be dropped on top of authored buildings or
    // across a courtyard doorway: collision boxes are conservative AABBs, so
    // an overlap reads as an invisible wall even when the meshes look clear.
    // Keep the authored base spot when free, otherwise search a deterministic
    // ring of nearby lots at 3m steps until the footprint is clear.
    const limitX = config.bounds.width / 2 - house.width / 2 - 2;
    const limitZ = config.bounds.depth / 2 - house.depth / 2 - 2;
    let chosen = house;
    if (
      Math.abs(house.x) > limitX ||
      Math.abs(house.z) > limitZ ||
      overlapsExisting(house)
    ) {
      let found: typeof house | null = null;
      for (let ring = 1; ring <= 22 && !found; ring += 1) {
        const step = ring * 3;
        const shifts: Array<[number, number]> = [
          [step, 0], [-step, 0], [0, step], [0, -step],
          [step, step], [step, -step], [-step, step], [-step, -step],
        ];
        for (const [dx, dz] of shifts) {
          const candidate = { ...house, x: house.x + dx, z: house.z + dz };
          if (Math.abs(candidate.x) > limitX || Math.abs(candidate.z) > limitZ) continue;
          if (overlapsExisting(candidate)) continue;
          found = candidate;
          break;
        }
      }
      if (!found) continue;
      chosen = found;
    }
    structures.push(chosen);
  }
  return { ...config, livingProps, structures };
}

/** All scenes registry. */
export const WORLD_SCENES: WorldSceneConfig[] = [
  SCENE_DESERT_CAMP,
  SCENE_BADR_VALLEY,
  SCENE_UHUD_MOUNTAIN,
  SCENE_KHANDAQ,
  SCENE_MADINAH_WALK,
  SCENE_HIRA_CAVE,
  SCENE_HIJRAH_ROAD,
  SCENE_KHAYBAR_OASIS,
  SCENE_HUNAYN_VALLEY,
  SCENE_TABUK_PLAIN,
  SCENE_MAKKAH_FATH,
  SCENE_MAKKAH_DWELLINGS,
  SCENE_MAKKAH_LANES,
  SCENE_ARAFAT_PLAIN,
  SCENE_MADINAH_CLOSING,
].map(withArrivalLife);

/** Get scene by ID. */
export function getWorldScene(id: string): WorldSceneConfig | null {
  return WORLD_SCENES.find((s) => s.id === id) ?? null;
}

/** Get scene by canonical reference. */
export function getWorldSceneByRef(ref: { chapterId?: string; eventId?: string }): WorldSceneConfig | null {
  if (ref.eventId) {
    const found = WORLD_SCENES.find((s) => s.canonicalRef?.eventId === ref.eventId);
    if (found) return found;
  }
  if (ref.chapterId) {
    return WORLD_SCENES.find((s) => s.canonicalRef?.chapterId === ref.chapterId) ?? null;
  }
  return null;
}

/** List all scene IDs for navigation. */
export function listWorldSceneIds(): string[] {
  return WORLD_SCENES.map((s) => s.id);
}

/** Default entry scene. */
export const DEFAULT_WORLD_SCENE = SCENE_DESERT_CAMP;