/**
 * Kids Worlds — Prophets («خزانة الحكايات») data layer (K5).
 *
 * R2 contract: NOTHING here is authored religious narrative. Every drawer is a
 * collection of Quranic verse loci whose text is read verbatim from the
 * bundled governed Tanzil Uthmani-min corpus (`UTHMANI_VERSES`); every surah
 * name and ayah count is read from the shared chapter registry
 * (`QURAN_CHAPTERS`). The drawer's prophet name is verified against the
 * drawer's own verbatim verses (diacritic-insensitive) — a name that does not
 * occur in the text throws at module load instead of rendering.
 *
 * R1 contract: drawers are named and read by text only. The visual motifs are
 * places, tools, animals and abstract geometry (ark, staff, sea, bird, fish,
 * stars, lantern) — never a figure or implied presence.
 *
 * D-AUTO-2 / D-AUTO-12: zero network. The corpus is a local static asset, so
 * the cabinet works offline and the safety scan never sees a fetch.
 */
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { QURAN_SOURCE, UTHMANI_VERSES } from "@/data/quranCorpus";
import { registerLearnLine } from "../core/learn-lines";

export type ProphetsMotif =
  | "leaf"
  | "ark"
  | "flame"
  | "staff"
  | "bird"
  | "fish"
  | "stars"
  | "lantern";

export interface ProphetsDrawerSeed {
  readonly id: string;
  /** The prophet's name as it is written in the drawer's verbatim verses. */
  readonly nameAr: string;
  readonly motif: ProphetsMotif;
  /** Quranic verse loci (surah, ayah) — text always comes from the corpus. */
  readonly verses: readonly (readonly [number, number])[];
  /** Marks the hidden drawer (no name check, no quiz). */
  readonly hidden?: boolean;
}

/**
 * The seven drawers of the week, in the order of the prophetic stories as
 * they appear in the Quran (Adam, then Nuh, Ibrahim, Musa, Isa, Yunus, Yusuf).
 */
const WEEK_SEEDS: readonly ProphetsDrawerSeed[] = [
  {
    id: "adam",
    nameAr: "آدم",
    motif: "leaf",
    verses: [
      [2, 31],
      [3, 33],
    ],
  },
  {
    id: "nuh",
    nameAr: "نوح",
    motif: "ark",
    verses: [
      [71, 1],
      [11, 37],
      [11, 44],
    ],
  },
  {
    id: "ibrahim",
    nameAr: "إبراهيم",
    motif: "flame",
    verses: [
      [21, 69],
      [6, 74],
      [19, 41],
    ],
  },
  {
    id: "musa",
    nameAr: "موسى",
    motif: "staff",
    verses: [
      [26, 63],
      [20, 18],
      [28, 7],
    ],
  },
  {
    id: "isa",
    nameAr: "عيسى",
    motif: "bird",
    verses: [
      [3, 45],
      [3, 49],
      [19, 30],
    ],
  },
  {
    id: "yunus",
    nameAr: "يونس",
    motif: "fish",
    verses: [
      [37, 139],
      [37, 140],
      [21, 87],
    ],
  },
  {
    id: "yusuf",
    nameAr: "يوسف",
    motif: "stars",
    verses: [
      [12, 4],
      [12, 5],
    ],
  },
];

/** The hidden drawer (identity surprise) — opened by completing the week. */
const HIDDEN_SEED: ProphetsDrawerSeed = {
  id: "hidden",
  nameAr: "",
  motif: "lantern",
  verses: [[2, 136]],
  hidden: true,
};

const ARABIC_MARKS = /[\u064B-\u065F\u06D6-\u06ED\u06E7\u0640]/g;

/**
 * Diacritic-insensitive Arabic comparison key. Dagger alif (U+0670) is
 * expanded to a plain alif after alif maqsura is folded, so «إِبرٰهيمَ» and
 * «إبراهيم» and «مُوسَىٰ» and «موسى» compare equal.
 */
export function normalizeArabic(value: string): string {
  return value
    .replace(/(\u0649)\u0670?/g, "\u064A")
    .replace(/\u0670/g, "\u0627")
    .replace(ARABIC_MARKS, "")
    .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
    .replace(/\u0621/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function chapterOf(surah: number) {
  return QURAN_CHAPTERS.find((chapter) => chapter.number === surah);
}

function verseText(surah: number, ayah: number): string | null {
  const text = UTHMANI_VERSES[`${surah}:${ayah}`];
  return typeof text === "string" && text.length > 0 ? text : null;
}

export interface ProphetsVerseView {
  surah: number;
  ayah: number;
  /** Verbatim Uthmani text from the corpus — never edited. */
  text: string;
  /** Surah name verbatim from the governed chapter registry. */
  surahNameAr: string;
}

export interface ProphetsDrawer {
  id: string;
  nameAr: string;
  motif: ProphetsMotif;
  /** 1-based position of a week drawer; 0 for the hidden drawer. */
  order: number;
  /** True only for the hidden drawer. */
  hidden: boolean;
  verses: ProphetsVerseView[];
  /** Distinct surah names appearing in the drawer, in verse order. */
  surahNamesAr: string[];
  /** Verbatim attribution string from the governed corpus source record. */
  attributionAr: string;
}

function buildDrawer(seed: ProphetsDrawerSeed, order: number): ProphetsDrawer {
  const verses: ProphetsVerseView[] = [];
  const surahNamesAr: string[] = [];
  for (const [surah, ayah] of seed.verses) {
    const chapter = chapterOf(surah);
    const text = verseText(surah, ayah);
    if (!chapter || !text) {
      throw new Error(`prophets kids drawer binding broken: missing verse ${surah}:${ayah}`);
    }
    if (!surahNamesAr.includes(chapter.arabicName)) surahNamesAr.push(chapter.arabicName);
    verses.push({ surah, ayah, text, surahNameAr: chapter.arabicName });
  }
  if (!seed.hidden) {
    const key = normalizeArabic(seed.nameAr);
    const occurs = verses.some((verse) => normalizeArabic(verse.text).includes(key));
    if (!key || !occurs) {
      throw new Error(
        `prophets kids drawer binding broken: name ${seed.nameAr} does not occur in its verses`,
      );
    }
  }
  return {
    id: seed.id,
    nameAr: seed.nameAr,
    motif: seed.motif,
    order,
    hidden: Boolean(seed.hidden),
    verses,
    surahNamesAr,
    attributionAr: QURAN_SOURCE.attributionAr,
  };
}

export const PROPHETS_DRAWERS: ProphetsDrawer[] = WEEK_SEEDS.map((seed, index) =>
  buildDrawer(seed, index + 1),
);

export const PROPHETS_HIDDEN_DRAWER: ProphetsDrawer = buildDrawer(HIDDEN_SEED, 0);

export function getDrawer(id: string): ProphetsDrawer | null {
  if (id === PROPHETS_HIDDEN_DRAWER.id) return PROPHETS_HIDDEN_DRAWER;
  return PROPHETS_DRAWERS.find((drawer) => drawer.id === id) ?? null;
}

/**
 * The gate phrase: the verse about the stories themselves, verbatim from the
 * corpus (سورة يوسف ١٢:١١١). Returns null rather than a typed fallback.
 */
export function getGatePhrase(): string | null {
  return verseText(12, 111);
}

export interface ProphetsQuizOption {
  drawerId: string;
  nameAr: string;
}

export interface ProphetsQuiz {
  promptId: string;
  options: ProphetsQuizOption[];
  correctId: string;
}

/**
 * The quiet comprehension check: «عن أي نبي تتحدث هذه الآيات؟». Options are
 * three real week-drawer names including the correct one; the order is a
 * deterministic rotation by drawer order — no randomness, no invented names.
 * The hidden drawer has no quiz (null).
 */
export function drawerQuiz(id: string): ProphetsQuiz | null {
  const drawer = getDrawer(id);
  if (!drawer || drawer.hidden) return null;
  const index = PROPHETS_DRAWERS.findIndex((item) => item.id === id);
  if (index < 0) return null;
  const pool: ProphetsQuizOption[] = [];
  const others = PROPHETS_DRAWERS.filter((item) => item.id !== id);
  const step = 2;
  for (let k = 0; pool.length < 2 && k < others.length; k += 1) {
    const candidate = others[(index + step + k * step) % others.length];
    if (!candidate) continue;
    if (pool.some((option) => option.drawerId === candidate.id)) continue;
    pool.push({ drawerId: candidate.id, nameAr: candidate.nameAr });
  }
  const all: ProphetsQuizOption[] = [
    { drawerId: drawer.id, nameAr: drawer.nameAr },
    ...pool.slice(0, 2),
  ];
  const rotation = index % all.length;
  const ordered = all.slice(rotation).concat(all.slice(0, rotation));
  return { promptId: drawer.id, options: ordered, correctId: drawer.id };
}

/**
 * Exit Promise learn lines: derived from the real events the child produced.
 * Registered at module load so the ExitRitual resolves session events.
 */
registerLearnLine("prophets", (kind, ref) => {
  if (kind === "drawer.opened") {
    const drawer = getDrawer(ref);
    if (!drawer) return null;
    if (drawer.hidden) return "فتحتَ الدرج المخفي.";
    return `فتحتَ درج الحكاية عن ${drawer.nameAr}.`;
  }
  if (kind === "hidden.opened" && ref === "hidden") {
    return "قرأتَ آية من سورة البقرة في الدرج المخفي.";
  }
  if (kind === "story.finished" && ref.startsWith("drawer:")) {
    const drawer = getDrawer(ref.slice("drawer:".length));
    if (!drawer || drawer.hidden) return null;
    return `قرأتَ آيات ${drawer.surahNamesAr.join("، ")} عن ${drawer.nameAr}.`;
  }
  if (kind === "map.completed" && ref === "hidden-drawer") {
    return "فتحتَ الدرج المخفي بإكمال أدراج الأسبوع كلها.";
  }
  return null;
});
