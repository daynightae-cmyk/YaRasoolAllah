/**
 * Kids Worlds — single source of truth for the eight worlds' routes, themes,
 * and unique identities (section 4.4).
 *
 * Routes are the children routes that already exist in client/src/App.tsx.
 * They are referenced here, never redefined or moved.
 */
import type { CSSProperties } from "react";
import { onAccent } from "./color";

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

export type LayoutPattern =
  | "gates-garden"
  | "drawers-cabinet"
  | "scroll-map"
  | "market-stalls"
  | "workshop-tables"
  | "orchard-trees"
  | "star-dome"
  | "trail-path";

/** Ink-thread loader skin vocabulary (five distinct skins per section 6). */
export type WorldSkin = "leaf" | "scroll" | "star" | "date" | "caravan";

export interface WorldTheme {
  bgFrom: string;
  bgTo: string;
  ink: string;
  accent: string;
}

export interface WorldIdentity {
  material: string;
  layout: LayoutPattern;
  signatureMoment: string;
  surprise: string;
  sound: "nature" | "voice" | "soft-fx" | "silence";
}

export interface WorldDef {
  id: WorldId;
  /** Existing children route — never changed by this module. */
  route: string;
  titleAr: string;
  titleEn: string;
  tagline: string;
  taglineEn: string;
  skills: WorldSkill[];
  /** true = a reverent world: no loud games, hopping mascot, or music. */
  minimumCalm: boolean;
  skin: WorldSkin;
  theme: WorldTheme;
  identity: WorldIdentity;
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
    theme: { bgFrom: "#EAF6E4", bgTo: "#CFE9C6", ink: "#1D3A22", accent: "#2F7D3A" },
    identity: {
      material: "أوراق نبات وحروف نامية",
      layout: "gates-garden",
      signatureMoment: "الحرف المُتلوّ ينبت ورقة تحت إصبع الطفل",
      surprise: "زهرة نادرة تتفتح عند إكمال سورة",
      sound: "voice",
    },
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
    theme: { bgFrom: "#F3E4C6", bgTo: "#E3C99A", ink: "#3B2410", accent: "#9A5B1F" },
    identity: {
      material: "ورق مقصوص متعدد الطبقات وخشب",
      layout: "drawers-cabinet",
      signatureMoment: "سحب الدرج فتظهر طبقات المشهد بعمق",
      surprise: "درج مخفي يُفتح بإكمال أدراج الأسبوع",
      sound: "soft-fx",
    },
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
    theme: { bgFrom: "#0E1A33", bgTo: "#142547", ink: "#F6EEDC", accent: "#C9A24B" },
    identity: {
      material: "رق مخطوطة وذهب مطفأ ومقرنصات",
      layout: "scroll-map",
      signatureMoment: "ظهور الصلاة على النبي ﷺ كلمة كلمة ثم انفتاح الدرج",
      surprise: "قنديل يُضاء في محطة لم تُزر بعد عند إنهاء الأخيرة",
      sound: "nature",
    },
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
    theme: { bgFrom: "#FFE9C7", bgTo: "#FFD08A", ink: "#4A2B10", accent: "#F08A3C" },
    identity: {
      material: "أقمشة أكشاك وحبال وسلال",
      layout: "market-stalls",
      signatureMoment: "مرور القافلة الصغيرة بين الأكشاك عند الفوز",
      surprise: "كشك سري يظهر بعد فوز في 4 أكشاك مختلفة",
      sound: "soft-fx",
    },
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
    skin: "star",
    theme: { bgFrom: "#EDE6FA", bgTo: "#D8CCF2", ink: "#2A1F4A", accent: "#6B49C0" },
    identity: {
      material: "خشب نجّار وحبر وخطوط هندسية",
      layout: "workshop-tables",
      signatureMoment: "خطّ الطفل يتكرر تناظريًا فتتشكل نجمة أمامه",
      surprise: "إطار ذهبي يعلّق العمل الثالث في معرضي",
      sound: "soft-fx",
    },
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
    skin: "leaf",
    theme: { bgFrom: "#E6F4EC", bgTo: "#C9E7D5", ink: "#123B30", accent: "#0F5B4A" },
    identity: {
      material: "أغصان وثمار وضوء شمس لطيف",
      layout: "orchard-trees",
      signatureMoment: "تأكيد الوالد فعلًا طيبًا فتثمر الشجرة أمام الطفل",
      surprise: "عصفور يزور الشجرة المكتملة",
      sound: "nature",
    },
  },
  sounds: {
    id: "sounds",
    route: "/sounds-kids",
    titleAr: "سماء الأذكار",
    titleEn: "Dua Sky",
    tagline: "رتّل وأضئ النجوم",
    taglineEn: "Recite and light the stars",
    skills: ["memory", "gratitude", "focus"],
    minimumCalm: true,
    skin: "star",
    theme: { bgFrom: "#0B1330", bgTo: "#1B2A5C", ink: "#EAF0FF", accent: "#9FB7FF" },
    identity: {
      material: "سماء ليلية ونجوم وخيوط كوكبات",
      layout: "star-dome",
      signatureMoment: "الكلمة المُرتَّلة تضيء ثم تلتحق نجمتها بكوكبة الطفل",
      surprise: "شهاب هادئ يعبر عند إكمال أذكار اليوم الثلاثة",
      sound: "voice",
    },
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
    skin: "caravan",
    theme: { bgFrom: "#FFF3D6", bgTo: "#F5D98F", ink: "#4A3910", accent: "#24739B" },
    identity: {
      material: "نحاس وخزف وحجارة درب",
      layout: "trail-path",
      signatureMoment: "الجمل الصغير يتقدّم على الدرب إلى المحطة الجديدة",
      surprise: "محطة ذهبية خفية عند إتمام كل تحديات الأسبوع",
      sound: "soft-fx",
    },
  },
};

export const WORLD_IDS = Object.keys(WORLDS) as WorldId[];
export const WORLD_LIST: WorldDef[] = WORLD_IDS.map((id) => WORLDS[id]);

export function isWorldId(value: unknown): value is WorldId {
  return typeof value === "string" && (WORLD_IDS as string[]).includes(value);
}

/** Generate CSS custom properties for a world from the single source of truth. */
export function worldStyleVars(id: WorldId): CSSProperties {
  const { theme } = WORLDS[id];
  return {
    ["--w-bg-from" as string]: theme.bgFrom,
    ["--w-bg-to" as string]: theme.bgTo,
    ["--w-ink" as string]: theme.ink,
    ["--w-accent" as string]: theme.accent,
    ["--w-on-accent" as string]: onAccent(theme.accent),
    ["--w-bg" as string]: `linear-gradient(${theme.bgFrom}, ${theme.bgTo})`,
  };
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
