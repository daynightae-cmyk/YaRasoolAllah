export type InstitutionWingId =
  | "home"
  | "library"
  | "seerah"
  | "hadith"
  | "quran"
  | "atlas"
  | "kids"
  | "daily"
  | "audio"
  | "mihrab"
  | "media"
  | "basirah"
  | "sources"
  | "practice"
  | "reference"
  | "fortress";

export interface InstitutionWingDefinition {
  id: InstitutionWingId;
  path: string;
  labelAr: string;
  labelEn: string;
  shortLabelAr: string;
  roomAr: string;
  roomEn: string;
  state: "operational" | "review" | "catalog";
  stateLabelAr: string;
  stateLabelEn: string;
  requires?: { feature: string; section: string };
  descriptionAr?: string;
  descriptionEn?: string;
}

export const INSTITUTION_WINGS: Record<InstitutionWingId, InstitutionWingDefinition> = {
  home: {
    id: "home",
    path: "/",
    labelAr: "بوابة النور",
    labelEn: "Gateway of Light",
    shortLabelAr: "الردهة",
    roomAr: "الردهة الرئيسية",
    roomEn: "Main Hall",
    state: "operational",
    stateLabelAr: "المؤسسة متاحة",
    stateLabelEn: "Institution available",
    descriptionAr: "بوابة النور — الردهة الرئيسية للمؤسسة: منها تبدأ الرحلة وإليها تعود.",
    descriptionEn: "Gateway of Light — the institution's main hall: the journey starts here and returns here.",
  },
  library: {
    id: "library",
    path: "/library",
    labelAr: "المكتبة",
    labelEn: "Library",
    shortLabelAr: "المكتبة",
    roomAr: "رفوف الكتب",
    roomEn: "Book Shelves",
    state: "operational",
    stateLabelAr: "كتالوج ومحتوى متاح حسب الحقوق",
    stateLabelEn: "Catalog and rights-cleared content available",
    descriptionAr: "المكتبة — رفوف الكتب: قاعة قراءة ثلاثية الأبعاد بأربع محطات للمشي بين الأرفف.",
    descriptionEn: "Library — book shelves: a walkable 3D reading hall with four observer stations.",
  },
  seerah: {
    id: "seerah",
    path: "/seerah",
    labelAr: "السيرة النبوية",
    labelEn: "Prophetic Biography",
    shortLabelAr: "السيرة",
    roomAr: "الخط الزمني",
    roomEn: "Timeline",
    state: "review",
    stateLabelAr: "أحداث مرتبطة بمصادر ومراجعة تحريرية",
    stateLabelEn: "Source-linked events under editorial review",
    descriptionAr: "السيرة النبوية — الخط الزمني: أحداث مرتبطة بمصادرها، مع العالم الحي والمشاهد القابلة للمشي.",
    descriptionEn: "Prophetic Biography — the timeline: source-linked events with the living world and walkable scenes.",
  },
  hadith: {
    id: "hadith",
    path: "/hadith",
    labelAr: "دار الحديث",
    labelEn: "Hadith Hall",
    shortLabelAr: "الحديث",
    roomAr: "رفوف المجموعات",
    roomEn: "Collection Shelves",
    state: "review",
    stateLabelAr: "سجلات محلية قيد المراجعة وليست مدونة كاملة",
    stateLabelEn: "Local records under review, not a complete corpus",
    descriptionAr: "دار الحديث — رفوف المجموعات: قاعة ثلاثية الأبعاد بأربع محطات، وسجلات محلية قيد المراجعة وليست مدونة كاملة.",
    descriptionEn: "Hadith Hall — collection shelves: a 3D hall with four stations, and local records under review, not a complete corpus.",
  },
  quran: {
    id: "quran",
    path: "/quran",
    labelAr: "القرآن الكريم",
    labelEn: "Al-Qur'an",
    shortLabelAr: "القرآن",
    roomAr: "المصحف الرقمي",
    roomEn: "Digital Mushaf",
    state: "operational",
    stateLabelAr: "النص العربي المحلي متاح",
    stateLabelEn: "Local Arabic text available",
    descriptionAr: "القرآن الكريم — المصحف الرقمي: النص العربي المحلي الموثق بالخط العثماني.",
    descriptionEn: "Al-Qur'an — the digital mushaf: the verified local Arabic text in Uthmani script.",
  },
  atlas: {
    id: "atlas",
    path: "/atlas",
    labelAr: "الأطلس التاريخي",
    labelEn: "Historical Atlas",
    shortLabelAr: "الأطلس",
    roomAr: "الخريطة التعليمية",
    roomEn: "Educational Map",
    state: "catalog",
    stateLabelAr: "مواضع ومسارات تعليمية موثقة بحدود معلنة",
    stateLabelEn: "Documented educational places and routes with stated limits",
    descriptionAr: "الأطلس التاريخي — الخريطة التعليمية: مواضع ومسارات موثقة بحدود معلنة، ومشاهد تضاريس ثلاثية الأبعاد للمراقبة.",
    descriptionEn: "Historical Atlas — the educational map: documented places and routes with stated limits, and 3D terrain observer scenes.",
  },
  kids: {
    id: "kids",
    path: "/kids",
    labelAr: "الأطفال والعائلة",
    labelEn: "Children and Family",
    shortLabelAr: "الأطفال",
    roomAr: "واحة الأسرة",
    roomEn: "Family Oasis",
    state: "review",
    stateLabelAr: "فيديوهات خارجية تُعرض باسم قنواتها",
    stateLabelEn: "External videos shown with channel attribution",
    descriptionAr: "الأطفال والعائلة — واحة الأسرة: عوالم الأطفال الثلاثية الأبعاد ومحطاتها التفاعلية.",
    descriptionEn: "Children and Family — the family oasis: the 3D children's worlds and their interactive stations.",
  },
  daily: {
    id: "daily",
    path: "/daily",
    labelAr: "اليوم النبوي والعبادات",
    labelEn: "Daily Guidance and Worship",
    shortLabelAr: "المرصد",
    roomAr: "مرصد الصلاة",
    roomEn: "Prayer Observatory",
    state: "operational",
    stateLabelAr: "المواقيت مرتبطة بموقع محدد ومصدر وقت",
    stateLabelEn: "Prayer times tied to a location and time source",
    descriptionAr: "اليوم النبوي والعبادات — مرصد الصلاة: مواقيت مرتبطة بموقعك ومصدر وقت معلن، مع الأذكار والتقويم.",
    descriptionEn: "Daily Guidance and Worship — the prayer observatory: times tied to your location and a stated time source, with adhkar and calendar.",
  },
  audio: {
    id: "audio",
    path: "/audio",
    labelAr: "الصوت والتلاوات",
    labelEn: "Audio and Recitations",
    shortLabelAr: "الصوت",
    roomAr: "غرفة التلاوة",
    roomEn: "Recitation Room",
    state: "review",
    stateLabelAr: "يتاح التشغيل حيث تسمح حقوق المزوّد",
    stateLabelEn: "Playback appears only where provider rights allow",
    descriptionAr: "الصوت والتلاوات — غرفة التلاوة: استوديو استماع ثلاثي الأبعاد بأربع محطات، والتشغيل حيث تسمح حقوق المزوّد.",
    descriptionEn: "Audio and Recitations — the recitation room: a 3D listening studio with four stations, playback where provider rights allow.",
  },
  mihrab: {
    id: "mihrab",
    path: "/mihrab",
    labelAr: "محراب النور",
    labelEn: "Mihrab of Light",
    shortLabelAr: "المحراب",
    roomAr: "قاعة المحراب",
    roomEn: "Mihrab Hall",
    state: "operational",
    stateLabelAr: "الحفظ والأذكار والخدمات في مكان واحد",
    stateLabelEn: "Hifz, adhkar and services in one place",
    descriptionAr: "محراب النور — قاعة المحراب: الحفظ والأذكار والخدمات في مكان واحد.",
    descriptionEn: "Mihrab of Light — the mihrab hall: hifz, adhkar and services in one place.",
  },
  fortress: {
    id: "fortress",
    path: "/mihrab/fortress",
    labelAr: "قلاع السور",
    labelEn: "Fortress of Surahs",
    shortLabelAr: "القلاع",
    roomAr: "قلاع السور",
    roomEn: "Surah Castles",
    state: "operational",
    stateLabelAr: "كل قلعة سورة منفصلة بتقدمها الخاص",
    stateLabelEn: "Each surah castle has independent progress",
    requires: { feature: "mihrab", section: "B02" },
    descriptionAr: "احفظ السور كقلعة لكل سورة مع تقدم مرئي وغرف للآيات",
    descriptionEn: "Memorize surahs as castles with visual progress and ayah rooms"
  },
  media: {
    id: "media",
    path: "/noor",
    labelAr: "مسرح النور",
    labelEn: "Noor Media Theatre",
    shortLabelAr: "المسرح",
    roomAr: "قاعة المعرفة المرئية",
    roomEn: "Visual Knowledge Hall",
    state: "review",
    stateLabelAr: "التشغيل بعد اكتمال بوابات الحقوق والمراجعة",
    stateLabelEn: "Playback follows rights and editorial clearance",
    descriptionAr: "مسرح النور — قاعة المعرفة المرئية: عرض وثائقي للأماكن والخرائط والمخطوطات، بلا تمثيل.",
    descriptionEn: "Noor Media Theatre — the visual knowledge hall: a documentary hall for places, maps and manuscripts, with no dramatisation.",
  },
  basirah: {
    id: "basirah",
    path: "/basirah",
    labelAr: "بصيرة البحث",
    labelEn: "Basirah Research",
    shortLabelAr: "بصيرة",
    roomAr: "مكتب البحث",
    roomEn: "Research Desk",
    state: "operational",
    stateLabelAr: "النتائج مربوطة بمعرفات ومصادر موثقة",
    stateLabelEn: "Results linked to documented identifiers and sources",
    descriptionAr: "بصيرة البحث — مكتب البحث: نتائج مربوطة بمعرفات ومصادر موثقة، وإن لم يوجد دليل قيل ذلك صراحة.",
    descriptionEn: "Basirah Research — the research desk: results linked to documented identifiers and sources, and an explicit statement when no evidence exists.",
  },
  sources: {
    id: "sources",
    path: "/sources",
    labelAr: "خزانة المصادر",
    labelEn: "Sources Vault",
    shortLabelAr: "المصادر",
    roomAr: "سجل المصادر",
    roomEn: "Source Registry",
    state: "operational",
    stateLabelAr: "الحقوق ودرجة الثقة معلنة لكل سجل",
    stateLabelEn: "Rights and confidence declared per record",
    descriptionAr: "خزانة المصادر — سجل المصادر: خزانة ثلاثية الأبعاد بأربع محطات، والحقوق ودرجة الثقة معلنة لكل سجل.",
    descriptionEn: "Sources Vault — the source registry: a 3D treasury with four stations, rights and confidence declared per record.",
  },
  practice: {
    id: "practice",
    path: "/daily",
    labelAr: "العبادات العملية",
    labelEn: "Practice",
    shortLabelAr: "العبادات",
    roomAr: "أدوات العبادة",
    roomEn: "Practice Tools",
    state: "operational",
    stateLabelAr: "أدوات عملية بمواصفات وقدرات معلنة",
    stateLabelEn: "Practical tools with declared capabilities",
    descriptionAr: "العبادات العملية — أدوات العبادة: أدوات عملية بمواصفات وقدرات معلنة.",
    descriptionEn: "Practice — prayer tools: practical tools with declared capabilities.",
  },
  reference: {
    id: "reference",
    path: "/sources",
    labelAr: "المراجع المؤسسية",
    labelEn: "Institutional Reference",
    shortLabelAr: "المراجع",
    roomAr: "المواد المرجعية",
    roomEn: "Reference Materials",
    state: "catalog",
    stateLabelAr: "محتوى مرجعي حسب حالة المراجعة",
    stateLabelEn: "Reference content according to review state",
    descriptionAr: "المراجع المؤسسية — المواد المرجعية: محتوى مرجعي حسب حالة المراجعة.",
    descriptionEn: "Institutional Reference — reference materials: reference content according to review state.",
  },
};

export const INSTITUTION_NAVIGATION_WINGS: readonly InstitutionWingId[] = [
  "home",
  "mihrab",
  "library",
  "seerah",
  "hadith",
  "quran",
  "atlas",
  "kids",
  "daily",
  "audio",
  "fortress",
  "media",
  "basirah",
  "sources",
];

/**
 * Practice and Reference are real workspace rooms, but they share the Daily
 * and Sources navigation gates. Keeping this relationship explicit prevents
 * alias routes (for example /prayer-guide or /islamic-knowledge) from losing
 * the active navigation item.
 */
export const INSTITUTION_PRIMARY_NAVIGATION_WING: Partial<
  Record<InstitutionWingId, InstitutionWingId>
> = {
  practice: "daily",
  reference: "sources",
};

export function normalizeInstitutionPath(path: string): string {
  const withoutHash = path.split("#", 1)[0] ?? "/";
  const pathname = withoutHash.split("?", 1)[0] ?? "/";
  return pathname.startsWith("/") ? pathname : "/";
}

interface RouteWorkspaceDefinition {
  wing: InstitutionWingId;
  titleAr: string;
  titleEn: string;
  roomAr?: string;
  roomEn?: string;
  documentAr?: string;
  documentEn?: string;
}

const ROUTE_WORKSPACES: Record<string, RouteWorkspaceDefinition> = {
  "/": { wing: "home", titleAr: "بوابة النور", titleEn: "Gateway of Light", roomAr: "الردهة الرئيسية", roomEn: "Main Hall" },
  "/library": { wing: "library", titleAr: "المكتبة", titleEn: "Library", roomAr: "رفوف الكتب", roomEn: "Book Shelves" },
  "/digital-library": { wing: "library", titleAr: "المكتبة الرقمية", titleEn: "Digital Library", roomAr: "رفوف الكتب", roomEn: "Book Shelves" },
  "/books": { wing: "library", titleAr: "الكتب", titleEn: "Books", roomAr: "رفوف الكتب", roomEn: "Book Shelves" },
  "/library/work/:workId": { wing: "library", titleAr: "المكتبة", titleEn: "Library", roomAr: "غرفة القراءة", roomEn: "Reading Room", documentAr: "الكتاب المحدد", documentEn: "Selected work" },
  "/who-is-muhammad": { wing: "seerah", titleAr: "من هو محمد ﷺ", titleEn: "Who is Muhammad ﷺ", roomAr: "غرفة الشمائل", roomEn: "Character Room" },
  "/who-is-muhammad/:chapter": { wing: "seerah", titleAr: "من هو محمد ﷺ", titleEn: "Who is Muhammad ﷺ", roomAr: "غرفة الشمائل", roomEn: "Character Room", documentAr: "الفصل المحدد", documentEn: "Selected chapter" },
  "/character": { wing: "seerah", titleAr: "الشمائل", titleEn: "Character", roomAr: "غرفة الشمائل", roomEn: "Character Room" },
  "/seerah": { wing: "seerah", titleAr: "السيرة النبوية", titleEn: "Prophetic Biography", roomAr: "الخط الزمني", roomEn: "Timeline" },
  "/seerah/database": { wing: "seerah", titleAr: "قاعدة السيرة", titleEn: "Seerah Database", roomAr: "سجل الأحداث", roomEn: "Event Registry" },
  "/seerah/terrain": { wing: "seerah", titleAr: "مسرح الأرض", titleEn: "Terrain Theatre", roomAr: "المشهد التضاريسي", roomEn: "Terrain Stage" },
  "/seerah/world": { wing: "seerah", titleAr: "العالم الحي", titleEn: "Living World", roomAr: "العالم التفاعلي", roomEn: "Interactive World" },
  "/seerah/universe": { wing: "seerah", titleAr: "عين الشاهد", titleEn: "Eye of the Witness", roomAr: "العالم الحي", roomEn: "Living Universe" },
  "/relationships": { wing: "seerah", titleAr: "الشخصيات والعلاقات", titleEn: "Personalities and Relationships", roomAr: "خريطة العلاقات", roomEn: "Relationship Map" },
  "/atlas": { wing: "atlas", titleAr: "الأطلس التاريخي", titleEn: "Historical Atlas", roomAr: "الخريطة التعليمية", roomEn: "Educational Map" },
  "/sunnah": { wing: "hadith", titleAr: "السنة النبوية", titleEn: "Prophetic Sunnah", roomAr: "رفوف المجموعات", roomEn: "Collection Shelves" },
  "/hadith": { wing: "hadith", titleAr: "دار الحديث", titleEn: "Hadith Hall", roomAr: "رفوف المجموعات", roomEn: "Collection Shelves" },
  "/quran": { wing: "quran", titleAr: "القرآن الكريم", titleEn: "Al-Qur'an", roomAr: "المصحف الرقمي", roomEn: "Digital Mushaf" },
  "/tafsir": { wing: "quran", titleAr: "القرآن والتفسير", titleEn: "Qur'an and Tafsir", roomAr: "غرفة التفسير", roomEn: "Tafsir Room" },
  "/daily": { wing: "daily", titleAr: "اليوم النبوي والعبادات", titleEn: "Daily Guidance and Worship", roomAr: "مرصد الصلاة", roomEn: "Prayer Observatory" },
  "/prophetic-day": { wing: "daily", titleAr: "الهدي النبوي", titleEn: "Prophetic Guidance", roomAr: "غرفة اليوم", roomEn: "Daily Room" },
  "/24-hours": { wing: "daily", titleAr: "الهدي النبوي", titleEn: "Prophetic Guidance", roomAr: "غرفة اليوم", roomEn: "Daily Room" },
  "/daily-verse": { wing: "daily", titleAr: "آية اليوم", titleEn: "Verse of the Day", roomAr: "غرفة اليوم", roomEn: "Daily Room" },
  "/prayer-guide": { wing: "practice", titleAr: "دليل الصلاة", titleEn: "Prayer Guide", roomAr: "أدوات العبادة", roomEn: "Practice Tools" },
  "/islamic-knowledge": { wing: "reference", titleAr: "المعرفة الإسلامية", titleEn: "Islamic Knowledge", roomAr: "المواد المرجعية", roomEn: "Reference Materials" },
  "/five-pillars": { wing: "reference", titleAr: "أركان الإسلام", titleEn: "Five Pillars", roomAr: "المواد المرجعية", roomEn: "Reference Materials" },
  "/women-in-islam": { wing: "reference", titleAr: "المرأة في الإسلام", titleEn: "Women in Islam", roomAr: "المواد المرجعية", roomEn: "Reference Materials" },
  "/kids": { wing: "kids", titleAr: "الأطفال والعائلة", titleEn: "Children and Family", roomAr: "واحة الأسرة", roomEn: "Family Oasis" },
  "/kids/library": { wing: "kids", titleAr: "حديقة الحكايات", titleEn: "Story Garden", roomAr: "جناح الحكايات", roomEn: "Story Wing" },
  "/children-tv": { wing: "kids", titleAr: "الأطفال والعائلة", titleEn: "Children and Family", roomAr: "واحة الأسرة", roomEn: "Family Oasis" },
  "/media-review": { wing: "kids", titleAr: "مراجعة الوسائط", titleEn: "Media Review", roomAr: "غرفة المراجعة التحريرية", roomEn: "Editorial Review Room" },
  "/noor": { wing: "media", titleAr: "مسرح النور", titleEn: "Noor Media Theatre", roomAr: "قاعة المعرفة المرئية", roomEn: "Visual Knowledge Hall" },
  "/quran-audio": { wing: "audio", titleAr: "التلاوات الصوتية", titleEn: "Qur'an Recitations", roomAr: "غرفة التلاوة", roomEn: "Recitation Room" },
  "/audio": { wing: "audio", titleAr: "الصوت والتلاوات", titleEn: "Audio and Recitations", roomAr: "غرفة التلاوة", roomEn: "Recitation Room" },
  "/mihrab/audio": { wing: "audio", titleAr: "المكتبة الصوتية", titleEn: "Audio Library", roomAr: "غرفة التلاوة", roomEn: "Recitation Room" },
  "/mihrab": { wing: "mihrab", titleAr: "محراب النور", titleEn: "Mihrab of Light", roomAr: "قاعة المحراب", roomEn: "Mihrab Hall" },
  "/mihrab/hifz": { wing: "mihrab", titleAr: "محراب الحفظ", titleEn: "Hifz Mihrab", roomAr: "جلسة النور اليومية", roomEn: "Daily Light Session" },
  "/basirah": { wing: "basirah", titleAr: "بصيرة البحث", titleEn: "Basirah Research", roomAr: "مكتب البحث", roomEn: "Research Desk" },
  "/sources": { wing: "sources", titleAr: "خزانة المصادر", titleEn: "Sources Vault", roomAr: "سجل المصادر", roomEn: "Source Registry" },
  "/calendar": { wing: "practice", titleAr: "التقويم الإسلامي", titleEn: "Islamic Calendar", roomAr: "أدوات العبادة", roomEn: "Practice Tools" },
  "/digital-tasbih": { wing: "practice", titleAr: "التسبيح الرقمي", titleEn: "Digital Tasbih", roomAr: "أدوات العبادة", roomEn: "Practice Tools" },
  "/qibla-compass": { wing: "practice", titleAr: "بوصلة القبلة", titleEn: "Qibla Compass", roomAr: "أدوات العبادة", roomEn: "Practice Tools" },
  "/about": { wing: "reference", titleAr: "عن الصرح", titleEn: "About", roomAr: "الصفحات المرجعية", roomEn: "Reference Pages" },
  "/privacy": { wing: "reference", titleAr: "سياسة الخصوصية", titleEn: "Privacy", roomAr: "الصفحات المرجعية", roomEn: "Reference Pages" },
  "/terms": { wing: "reference", titleAr: "شروط الاستخدام", titleEn: "Terms", roomAr: "الصفحات المرجعية", roomEn: "Reference Pages" },
  "/contact": { wing: "reference", titleAr: "تواصل معنا", titleEn: "Contact", roomAr: "الصفحات المرجعية", roomEn: "Reference Pages" },
};

export interface WorkspaceContext {
  wing: InstitutionWingDefinition;
  titleAr: string;
  titleEn: string;
  roomAr: string;
  roomEn: string;
  documentAr?: string;
  documentEn?: string;
  /** The original local path, including a deep-link query when present. */
  path: string;
  /** The normalized route path used for workspace and alias matching. */
  routePath: string;
}

function matchRoute(pathname: string): RouteWorkspaceDefinition | undefined {
  const exact = ROUTE_WORKSPACES[pathname];
  if (exact) return exact;
  if (pathname.startsWith("/library/work/")) return ROUTE_WORKSPACES["/library/work/:workId"];
  if (pathname.startsWith("/who-is-muhammad/")) return ROUTE_WORKSPACES["/who-is-muhammad/:chapter"];
  return undefined;
}

export function workspaceContext(pathname: string): WorkspaceContext {
  const routePath = normalizeInstitutionPath(pathname);
  const route = matchRoute(routePath);
  const wing = INSTITUTION_WINGS[route?.wing ?? "home"];
  return {
    wing,
    titleAr: route?.titleAr ?? wing.labelAr,
    titleEn: route?.titleEn ?? wing.labelEn,
    roomAr: route?.roomAr ?? wing.roomAr,
    roomEn: route?.roomEn ?? wing.roomEn,
    documentAr: route?.documentAr,
    documentEn: route?.documentEn,
    path: pathname,
    routePath,
  };
}

export function wingIdFromPath(pathname: string): InstitutionWingId {
  return workspaceContext(pathname).wing.id;
}

/** Returns the navigation gate that owns a route, including workspace aliases. */
export function navigationWingForPath(pathname: string): InstitutionWingId {
  const wing = wingIdFromPath(pathname);
  return INSTITUTION_PRIMARY_NAVIGATION_WING[wing] ?? wing;
}

export function isNavigationWingActive(pathname: string, wingId: InstitutionWingId): boolean {
  return navigationWingForPath(pathname) === wingId;
}
