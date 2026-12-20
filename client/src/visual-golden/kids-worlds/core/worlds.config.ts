/**
 * Kids Worlds — the eight worlds registry.
 *
 * Routes are the children routes that already exist in client/src/App.tsx.
 * They are referenced here, never redefined or moved.
 */
export type WorldId =
  | "quran"
  | "prophets"
  | "seerah"
  | "games"
  | "creative"
  | "values"
  | "sounds"
  | "rewards";

export type WorldSkill =
  | "reading"
  | "logic"
  | "creativity"
  | "empathy"
  | "planning"
  | "memory"
  | "focus"
  | "gratitude";

/** Ink-thread loader skin and world accent vocabulary. */
export type WorldSkin = "leaf" | "scroll" | "star" | "date" | "caravan" | "pattern" | "tree" | "lantern";

export interface WorldDef {
  id: WorldId;
  /** Existing children route — never changed by this module. */
  route: string;
  titleAr: string;
  /** English interface title, used when the interface language is not Arabic. */
  titleEn: string;
  /** Short Arabic line shown on the hub tile. */
  tagline: string;
  taglineEn: string;
  skills: WorldSkill[];
  /** true = a reverent world: no loud games or music (the Seerah). */
  minimumCalm: boolean;
  skin: WorldSkin;
}

export const WORLDS: Record<WorldId, WorldDef> = {
  quran: {
    id: "quran",
    route: "/quran-kids",
    titleAr: "واحة الحروف",
    titleEn: "Oasis of Letters",
    tagline: "اقرأ وانمُ مع كل آية",
    taglineEn: "Read and grow with every ayah",
    skills: ["reading", "memory", "focus"],
    minimumCalm: false,
    skin: "leaf",
  },
  prophets: {
    id: "prophets",
    route: "/prophets-kids",
    titleAr: "خزانة الحكايات",
    titleEn: "Story Cabinet",
    tagline: "افتح درجًا واسمع قصة",
    taglineEn: "Open a drawer and hear a story",
    skills: ["reading", "empathy"],
    minimumCalm: false,
    skin: "scroll",
  },
  seerah: {
    id: "seerah",
    route: "/seerah-kids",
    titleAr: "المخطوطة المضيئة",
    titleEn: "The Illuminated Manuscript",
    tagline: "رحلة في الأماكن والأحداث",
    taglineEn: "A journey through places and events",
    skills: ["reading", "planning", "gratitude"],
    minimumCalm: true,
    skin: "scroll",
  },
  games: {
    id: "games",
    route: "/games-kids",
    titleAr: "سوق القافلة",
    titleEn: "Caravan Market",
    tagline: "العب واجمع حبّات التمر",
    taglineEn: "Play and collect date seeds",
    skills: ["logic", "memory", "planning"],
    minimumCalm: false,
    skin: "date",
  },
  creative: {
    id: "creative",
    route: "/creative-kids",
    titleAr: "ورشة الزخرفة",
    titleEn: "Pattern Workshop",
    tagline: "ارسم وابنِ وزخرف",
    taglineEn: "Draw, build and pattern",
    skills: ["creativity", "focus"],
    minimumCalm: false,
    skin: "pattern",
  },
  values: {
    id: "values",
    route: "/values-kids",
    titleAr: "بستان الأخلاق",
    titleEn: "Values Orchard",
    tagline: "ازرع خلقًا جميلًا",
    taglineEn: "Grow a beautiful character",
    skills: ["empathy", "gratitude"],
    minimumCalm: false,
    skin: "tree",
  },
  sounds: {
    id: "sounds",
    route: "/sounds-kids",
    titleAr: "سماء الأذكار",
    titleEn: "Dua Sky",
    tagline: "رتّل وأضئ النجوم",
    taglineEn: "Recite and light the stars",
    skills: ["memory", "gratitude", "focus"],
    minimumCalm: false,
    skin: "star",
  },
  rewards: {
    id: "rewards",
    route: "/rewards-kids",
    titleAr: "درب الإنجاز",
    titleEn: "Trail of Achievement",
    tagline: "شاهد ما أنجزته",
    taglineEn: "See what you have achieved",
    skills: ["planning"],
    minimumCalm: false,
    skin: "lantern",
  },
};

export const WORLD_IDS = Object.keys(WORLDS) as WorldId[];
export const WORLD_LIST: WorldDef[] = WORLD_IDS.map((id) => WORLDS[id]);

export function isWorldId(value: unknown): value is WorldId {
  return typeof value === "string" && (WORLD_IDS as string[]).includes(value);
}

export const SKILL_LABELS: Record<WorldSkill, { ar: string; en: string }> = {
  reading: { ar: "القراءة", en: "Reading" },
  logic: { ar: "المنطق", en: "Logic" },
  creativity: { ar: "الإبداع", en: "Creativity" },
  empathy: { ar: "التعاطف", en: "Empathy" },
  planning: { ar: "التخطيط", en: "Planning" },
  memory: { ar: "الحفظ", en: "Memory" },
  focus: { ar: "التركيز", en: "Focus" },
  gratitude: { ar: "الشكر", en: "Gratitude" },
};
