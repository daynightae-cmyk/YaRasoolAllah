/**
 * Seerah live journey — the ten immersive destinations.
 *
 * `SEERAH_JOURNEY_STOPS` is the canonical narrative order and carries the
 * chapter/event deep links. This module binds each stop to an *existing*
 * living-world scene, one authored vantage point, and a stage presentation
 * (hour, palette, fog) so the ten stops are visually and behaviourally
 * distinct without duplicating the engine, the terrain, or any scene.
 *
 * Honesty contract:
 * - Every scene id and viewpoint is resolved against the real registries.
 * - No scale, date, quote or source is added here.
 * - `hijrah-thawr` deliberately reuses the authored mountain/cave geometry of
 *   `hira-cave` with its own presentation and disclosure; the engineering
 *   report says so, and no second cave geometry is generated.
 * - Stages are interpretive environments: no prophetic or companion
 *   depiction, no combat, no sacred-event dramatisation.
 */

import {
  SEERAH_JOURNEY_STOPS,
  journeyStopHref,
  type JourneyStop,
} from "./seerah-journey";
import type { WorldViewpointId } from "@/visual-golden/components/seerah/world/WorldViewpoints";
import type { WorldPresentation } from "@/visual-golden/components/seerah/world/world-presentation";

/** How the stage's right-hand editorial panel should read. */
export type SeerahStageMode = "story" | "timeline";

export interface SeerahLiveStage {
  stop: JourneyStop;
  /** Existing living-world scene id (never invented here). */
  sceneId: string;
  /** Authored vantage point inside that scene. */
  view: WorldViewpointId;
  /** Stage palette and opening hour. */
  presentation: WorldPresentation;
  /** Short Arabic mood line shown under the stage title. */
  moodAr: string;
  /** One line of orientation for the walking controls. */
  guidanceAr: string;
  /** Panel reading pattern. */
  mode: SeerahStageMode;
}

const STAGE_PRESENTATIONS: Record<
  JourneyStop["id"],
  Omit<SeerahLiveStage, "stop">
> = {
  "makkah-before-islam": {
    sceneId: "makkah-dwellings",
    view: "landmark",
    mode: "story",
    moodAr: "فجر الوادي — بيوت الطين وأسواق مكة قبل البعثة",
    guidanceAr: "امشِ في دروب الوادي وسُحبه؛ تقترب من البيوت والسوق فتُفتح لك بطاقات المكان.",
    presentation: {
      environment: { startHour: 6.6, cycleMinutes: 0, climate: "clear", weather: "clear", frozen: true },
      skyColor: "#1e2a42",
      fogColor: "#6d543c",
      fogNear: 14,
      fogFar: 118,
      sunColor: "#ffc789",
      sunIntensity: 3.0,
      sunPosition: [-26, 40, 20],
      groundColor: "#a1794e",
      rockColor: "#6d523b",
      night: false,
      exposure: 1.14,
    },
  },
  hira: {
    sceneId: "hira-cave",
    view: "landmark",
    mode: "story",
    moodAr: "قبل الفجر — ضوء القمر على جبل النور",
    guidanceAr: "اقترب من فم الغار؛ تظهر نقاط التأمل حين تدخل نطاقها.",
    presentation: {
      environment: { startHour: 4.1, cycleMinutes: 0, climate: "clear", weather: "clear", frozen: true },
      skyColor: "#16233f",
      fogColor: "#22304d",
      fogNear: 14,
      fogFar: 112,
      sunColor: "#cdd9ff",
      sunIntensity: 2.5,
      sunPosition: [-16, 34, 12],
      groundColor: "#6b543c",
      rockColor: "#86664c",
      night: true,
      exposure: 1.42,
    },
  },
  "hijrah-thawr": {
    sceneId: "hira-cave",
    // Same authored massif, viewed from the open landscape at night — a
    // different vantage, hour and palette from the Hira stop, never a claim
    // that this geometry surveys the cave of Thawr.
    view: "landscape",
    mode: "story",
    moodAr: "ثلاث ليالٍ في الغار — صخر بارد وهواء ساكن",
    guidanceAr: "المشهد يعيد استخدام تضاريس الغار الجبلية نفسها بليل بنفسجي مختلف؛ التضاريس توضيحية.",
    presentation: {
      nameAr: "غار ثور",
      disclosureAr:
        "بيئة جبلية توضيحية تُعاد هنا لسياق غار ثور — تعيد استخدام تضاريس الغار الجبلية المؤلَّفة بلا أي تجسيد للأشخاص أو للحظة الاختباء، والموضع تقريبي.",
      environment: { startHour: 21.6, cycleMinutes: 0, climate: "clear", weather: "clear", frozen: true },
      skyColor: "#19142b",
      fogColor: "#2a2142",
      fogNear: 12,
      fogFar: 96,
      sunColor: "#d2c4ff",
      sunIntensity: 2.2,
      sunPosition: [-18, 30, 8],
      groundColor: "#5a4c42",
      rockColor: "#71584f",
      night: true,
      exposure: 1.32,
    },
  },
  "hijrah-night": {
    sceneId: "makkah-lanes",
    view: "road",
    mode: "story",
    moodAr: "ليل مكة — دروب ضيقة قبل الخروج",
    guidanceAr: "اتبع الدرب بين الجدران؛ الحركة هنا هادئة حتى تبلغ مفرق الطريق.",
    presentation: {
      environment: { startHour: 22.4, cycleMinutes: 0, climate: "clear", weather: "clear", frozen: true },
      skyColor: "#131f36",
      fogColor: "#1f2d46",
      fogNear: 14,
      fogFar: 96,
      sunColor: "#bccdff",
      sunIntensity: 2.2,
      sunPosition: [-22, 32, 14],
      groundColor: "#7b644d",
      rockColor: "#5b4c3f",
      night: true,
      exposure: 1.3,
    },
  },
  "hijrah-desert": {
    sceneId: "hijrah-road",
    view: "road",
    mode: "story",
    moodAr: "ظهر الدرب — رمال وحر ومسافة",
    guidanceAr: "امشِ مع الدرب؛ علامات المسافة تظهر على حافتي الطريق.",
    presentation: {
      environment: { startHour: 12.4, cycleMinutes: 0, climate: "arid", weather: "clear", frozen: true },
      skyColor: "#77603f",
      fogColor: "#a9885c",
      fogNear: 34,
      fogFar: 210,
      sunColor: "#fff3d0",
      sunIntensity: 3.2,
      sunPosition: [-40, 62, 26],
      groundColor: "#c19863",
      rockColor: "#8a6c4c",
      night: false,
      exposure: 1.18,
    },
  },
  "hijrah-overview": {
    sceneId: "hijrah-road",
    view: "entry",
    mode: "story",
    moodAr: "غروب على الدرب — من مكة إلى يثرب",
    guidanceAr: "المدخل يفتح على كامل الطريق؛ تقدم ببطء لترى محطات المسار.",
    presentation: {
      environment: { startHour: 17.1, cycleMinutes: 0, climate: "dusty", weather: "clear", frozen: true },
      skyColor: "#3a2b3a",
      fogColor: "#75503a",
      fogNear: 28,
      fogFar: 205,
      sunColor: "#ffb066",
      sunIntensity: 2.9,
      sunPosition: [-70, 22, -90],
      groundColor: "#b4865b",
      rockColor: "#7d6248",
      night: false,
      exposure: 1.12,
    },
  },
  "madinah-walk": {
    sceneId: "madinah-walk",
    view: "courtyard",
    mode: "story",
    moodAr: "صباح المدينة الأولى — فناء ومسجد وجيران",
    guidanceAr: "ادخل الفناء، ثم تابع إلى المسجد والسوق؛ لكل نقطة بطاقة قراءة.",
    presentation: {
      environment: { startHour: 8.2, cycleMinutes: 0, climate: "clear", weather: "clear", frozen: true },
      skyColor: "#3c3520",
      fogColor: "#6b5435",
      fogNear: 26,
      fogFar: 150,
      sunColor: "#ffe6ac",
      sunIntensity: 2.6,
      sunPosition: [-35, 58, 26],
      groundColor: "#9c7d5b",
      rockColor: "#7a6248",
      night: false,
      exposure: 1.1,
    },
  },
  badr: {
    sceneId: "badr-valley",
    view: "landmark",
    mode: "story",
    moodAr: "عصر الوادي — ضوء نحاسي وماء قريب",
    guidanceAr: "اقترب من المعلم في قلب الوادي؛ لا مقاتلون ولا قتال في هذا المشهد.",
    presentation: {
      environment: { startHour: 17.6, cycleMinutes: 0, climate: "arid", weather: "haze", frozen: true },
      skyColor: "#2a1f22",
      fogColor: "#5b3d2c",
      fogNear: 24,
      fogFar: 132,
      sunColor: "#ff9c5a",
      sunIntensity: 3.0,
      sunPosition: [-32, 26, 18],
      groundColor: "#8a6a4a",
      rockColor: "#5f4a39",
      night: false,
      exposure: 1.06,
    },
  },
  "badr-timeline": {
    sceneId: "badr-valley",
    view: "landscape",
    mode: "timeline",
    moodAr: "خط الغزوات — من بدر إلى تبوك",
    guidanceAr: "اللوحة الجانبية تسرد المحطات؛ المشهد خلفها بيئة وادية interpretive بلا قتال.",
    presentation: {
      environment: { startHour: 10.6, cycleMinutes: 0, climate: "clear", weather: "clear", frozen: true },
      skyColor: "#2b2a24",
      fogColor: "#4d4530",
      fogNear: 30,
      fogFar: 172,
      sunColor: "#fff0c0",
      sunIntensity: 2.75,
      sunPosition: [-38, 56, 24],
      groundColor: "#8f7355",
      rockColor: "#6e5a45",
      night: false,
      exposure: 1.08,
    },
  },
  "fath-makkah": {
    sceneId: "makkah-fath",
    view: "landmark",
    mode: "story",
    moodAr: "ليلة الفتح — سكون وأمان فوق مكة",
    guidanceAr: "امشِ نحو المعلم وسط البيوت؛ الأجواء تأملية ولا تصوّر حدثًا.",
    presentation: {
      environment: { startHour: 19.6, cycleMinutes: 0, climate: "clear", weather: "clear", frozen: true },
      skyColor: "#141d32",
      fogColor: "#242c44",
      fogNear: 18,
      fogFar: 108,
      sunColor: "#ccd5ff",
      sunIntensity: 2.15,
      sunPosition: [-28, 34, 12],
      groundColor: "#6b5744",
      rockColor: "#55483c",
      night: true,
      exposure: 1.28,
    },
  },
};

/**
 * The ten stage records, in canonical journey order. The lookup fails loudly
 * at module load if a stop is renamed, so a stale mapping can never ship.
 */
export const SEERAH_LIVE_STAGES: SeerahLiveStage[] = SEERAH_JOURNEY_STOPS.map((stop) => {
  const stage = STAGE_PRESENTATIONS[stop.id];
  if (!stage) {
    throw new Error(`seerah-live: no stage presentation for journey stop "${stop.id}"`);
  }
  return { stop, ...stage };
});

export const SEERAH_LIVE_STAGE_COUNT = SEERAH_LIVE_STAGES.length;

export function liveStageById(id: string | null | undefined): SeerahLiveStage | null {
  if (!id) return null;
  return SEERAH_LIVE_STAGES.find((stage) => stage.stop.id === id) ?? null;
}

export function liveStageIndex(id: string | null | undefined): number {
  if (!id) return -1;
  return SEERAH_LIVE_STAGES.findIndex((stage) => stage.stop.id === id);
}

export function nextLiveStage(id: string): SeerahLiveStage {
  const index = liveStageIndex(id);
  const next = index < 0 ? 0 : (index + 1) % SEERAH_LIVE_STAGES.length;
  return SEERAH_LIVE_STAGES[next];
}

export function previousLiveStage(id: string): SeerahLiveStage {
  const index = liveStageIndex(id);
  const next = index < 0 ? 0 : (index - 1 + SEERAH_LIVE_STAGES.length) % SEERAH_LIVE_STAGES.length;
  return SEERAH_LIVE_STAGES[next];
}

/** Stage URL: the existing world route extended with the stop state. */
export function liveStageHref(stageOrId: SeerahLiveStage | string): string {
  const id = typeof stageOrId === "string" ? stageOrId : stageOrId.stop.id;
  return `/seerah/world?stop=${encodeURIComponent(id)}`;
}

/** Canonical reading deep link for the stage's chapter/event. */
export function liveStageReadingHref(stage: SeerahLiveStage): string {
  return journeyStopHref(stage.stop);
}
