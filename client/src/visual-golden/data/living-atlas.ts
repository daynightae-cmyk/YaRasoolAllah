/**
 * Living mountain atlas — educational schematic theatre.
 * All x/y values are illustration layout slots, never geographic coordinates.
 * No prophetic depiction, invented GPS, or simulated military tracks.
 */

export type Certainty = "named-place" | "approximate" | "disputed" | "schematic";
export type MarkerKind = "terrain" | "water" | "camp" | "pass" | "maqam-nur" | "place";
export type WitnessKind = "quran" | "hadith" | "sira";
export type Weather =
  | "rain-afterglow"
  | "clear-dawn"
  | "dust-afternoon"
  | "granite-shadow"
  | "frost-wind"
  | "night-gale"
  | "lamps-approach"
  | "amnesty-dawn";

export interface Witness {
  kind: WitnessKind;
  arabic: string;
  cite: string;
}

export interface AtlasMarker {
  id: string;
  labelAr: string;
  x: number;
  y: number;
  kind: MarkerKind;
  certainty: Certainty;
  descriptionAr: string;
  source: string;
}

export interface AtlasPhase {
  id: string;
  titleAr: string;
  bodyAr: string;
  weather: Weather;
  hourLabel: string;
  activeMarkerIds: string[];
  witness: Witness;
  source: string;
}

export interface OverlayPath {
  id: string;
  d: string;
  labelAr: string;
  labelAt: { x: number; y: number };
  kind: "ridge" | "wadi" | "harrah" | "trench" | "basin";
  certainty: Certainty;
}

export interface Campaign {
  id: string;
  nameAr: string;
  nameEn: string;
  dateAr: string;
  datePrecision: string;
  locationAr: string;
  questionAr: string;
  terrainTeacherAr: string;
  mapTypeLabel: string;
  plate: string;
  distanceNote: string;
  confidenceLabel: string;
  disputeAr: string;
  geographicBasisAr: string;
  sources: string[];
  phases: AtlasPhase[];
  markers: AtlasMarker[];
  overlays: OverlayPath[];
  forces?: CampaignForces;
}

/**
 * Schematic force columns for the 2.5D plate theatre.
 *
 * Honesty contract (extends the campaign honesty notes above):
 * - A column is a row of anonymous dots moving slowly along a route drawn in
 *   the same illustration slots the markers use (percent of the plate, never
 *   coordinates). The number of dots is decorative and NEVER a count.
 * - Strengths shown in the legend are the numbers as reported in the sources
 *   (carried from the Maghazi), quoted and attributed — the plate itself does
 *   not render or count them.
 * - No named units, no banners, no charges, no combat simulation, no people:
 *   the columns simply stand, advance and re-form in a slow loop, the same way
 *   the platform's ambient march columns do.
 * - Columns appear only in the phases where the sources describe that side
 *   being at that place; a phase with no described position shows no column.
 */
export interface ForceSide {
  id: string;
  nameAr: string;
  strengthAr: string;
  strengthSource: string;
}

export interface ForceColumn {
  id: string;
  sideId: string;
  /** Schematic route waypoints in plate-percent space (0–100 both axes).
   *  Dots are distributed along this line and drawn as a faint dashed guide.
   *  Optional — a camp-only column uses `campAt` instead. */
  route?: Array<{ x: number; y: number }>;
  /** Optional standing-camp dot (plate percent). */
  campAt?: { x: number; y: number };
  /** Phase ids during which this column is present on the plate. */
  phases: string[];
}

export interface CampaignForces {
  noteAr: string;
  sides: ForceSide[];
  columns: ForceColumn[];
}

export const CERTAINTY_LABEL: Record<Certainty, string> = {
  "named-place": "معلم مسمّى — موضعه على اللوحة تخطيطي",
  approximate: "تقريبي — لا يصلح للقياس",
  disputed: "مختلف في تحديده",
  schematic: "تخطيطي تعليمي",
};

export const WEATHER_LABEL: Record<Weather, string> = {
  "rain-afterglow": "فجر بعد مطر",
  "clear-dawn": "صباح هادئ",
  "dust-afternoon": "ظهيرة جبلية",
  "granite-shadow": "ظل الجبل",
  "frost-wind": "برد الحفر",
  "night-gale": "ريح ليلية",
  "lamps-approach": "ليل الاقتراب",
  "amnesty-dawn": "فجر ساكن",
};

const maqam = (
  id: string,
  labelAr: string,
  x: number,
  y: number,
  descriptionAr: string,
  source: string,
): AtlasMarker => ({
  id,
  labelAr,
  x,
  y,
  kind: "maqam-nur",
  certainty: "schematic",
  descriptionAr,
  source,
});

export const LIVING_CAMPAIGNS: Campaign[] = [
  {
    id: "badr",
    nameAr: "غزوة بدر",
    nameEn: "Badr",
    dateAr: "رمضان ٢ هـ",
    datePrecision: "التأريخ التفصيلي يُعرض بوصفه منقولًا من كتب المغازي",
    locationAr: "بدر بين مكة والمدينة",
    questionAr: "كيف يساعد الماء والوادي والمطر على فهم سياق بدر؟",
    terrainTeacherAr:
      "تُعامل بدر هنا بوصفها واديًا وماءً ومعالم مذكورة في الرواية، لا كساحة قتال معاد تمثيلها. العلامات تعليمية وتشرح علاقة الخبر بالمكان.",
    mapTypeLabel: "مخطط تضاريسي تعليمي — ليس خريطة مساحية",
    plate: "/visual-golden/art/atlas-reference/relief-table.webp",
    distanceNote: "لا يوجد مقياس مسافة أو ادعاء GPS في هذه اللوحة.",
    confidenceLabel: "تقريبي للمواضع التفصيلية",
    disputeAr: "مواضع الآبار والعدوتين والعريش على اللوحة تخطيطية ولا تمثل مسحًا أثريًا.",
    geographicBasisAr: "لوحة فنية للوادي مع طبقات تفسيرية منفصلة عن الدقة الجغرافية.",
    sources: ["القرآن الكريم", "سيرة ابن هشام", "كتب المغازي"],
    phases: [
      {
        id: "badr-water",
        titleAr: "الماء والمكان",
        bodyAr:
          "يربط العرض بين خبر الماء والمشورة وبين أثر المطر المذكور في القرآن، من غير رسم معسكرات أو أشخاص؛ عمودا الجهتين نقاط مجرّدة تدلّان على السياق لا محاكاة قتال.",
        weather: "rain-afterglow",
        hourLabel: "ليل إلى فجر",
        activeMarkerIds: ["badr-wells", "badr-near-bank", "badr-maqam"],
        witness: {
          kind: "quran",
          arabic: "وَيُنَزِّلُ عَلَيْكُم مِّنَ السَّمَاءِ مَاءً لِّيُطَهِّرَكُم بِهِ",
          cite: "الأنفال ١١",
        },
        source: "القرآن الكريم، مع سياق السيرة",
      },
      {
        id: "badr-criterion",
        titleAr: "يوم الفرقان",
        bodyAr:
          "تبقى الرواية في النص، بينما يكتفي المشهد بالوادي والماء والضوء ومعالم ذات يقين معلن.",
        weather: "clear-dawn",
        hourLabel: "صباح",
        activeMarkerIds: ["badr-wadi", "badr-wells", "badr-far-bank"],
        witness: {
          kind: "quran",
          arabic: "يَوْمَ الْفُرْقَانِ يَوْمَ الْتَقَى الْجَمْعَانِ",
          cite: "الأنفال ٤١",
        },
        source: "القرآن الكريم",
      },
      {
        id: "badr-context",
        titleAr: "قراءة المكان",
        bodyAr:
          "يمكن للقارئ الانتقال بين المعالم وقراءة درجة اليقين ومصدر الوصف بدل تلقي مشهد بصري يوحي بدقة غير موجودة.",
        weather: "clear-dawn",
        hourLabel: "بعد الحدث",
        activeMarkerIds: ["badr-wadi", "badr-maqam"],
        witness: {
          kind: "sira",
          arabic: "تفاصيل المواضع تُقرأ من روايات السيرة وتُعرض هنا بحدودها، لا كإحداثيات.",
          cite: "كتب السيرة والمغازي",
        },
        source: "سيرة ابن هشام وكتب المغازي",
      },
    ],
    markers: [
      {
        id: "badr-wadi",
        labelAr: "بطن الوادي",
        x: 39,
        y: 52.5,
        kind: "terrain",
        certainty: "named-place",
        descriptionAr: "اسم بدر ومعالم الوادي من سياق الرواية؛ موقع العلامة داخل اللوحة تخطيطي.",
        source: "كتب السيرة والمغازي",
      },
      {
        id: "badr-wells",
        labelAr: "آبار بدر",
        x: 35.5,
        y: 50,
        kind: "water",
        certainty: "approximate",
        descriptionAr: "الماء عنصر مركزي في رواية الحدث، لكن العلامة لا تعني بئرًا محددًا بإحداثيات.",
        source: "سيرة ابن هشام",
      },
      {
        id: "badr-near-bank",
        labelAr: "العدوة الدنيا",
        x: 36,
        y: 55.5,
        kind: "terrain",
        certainty: "approximate",
        descriptionAr: "تمثيل تعليمي لجهة مذكورة في النص، لا نقطة مساحية.",
        source: "الأنفال وكتب التفسير والسيرة",
      },
      {
        id: "badr-far-bank",
        labelAr: "العدوة القصوى",
        x: 43.5,
        y: 49,
        kind: "terrain",
        certainty: "approximate",
        descriptionAr: "تمثيل تعليمي لجهة مذكورة في النص، بلا مقياس للمسافات.",
        source: "الأنفال وكتب التفسير والسيرة",
      },
      maqam(
        "badr-maqam",
        "مقام القيادة",
        39,
        46,
        "رمز نور مجرد لموضع سردي. لا هيئة ولا ظل ولا شخصية تمثل رسول الله ﷺ.",
        "كتب السيرة — خبر العريش",
      ),
    ],
    overlays: [
      {
        id: "badr-ridge",
        d: "M 28 44 C 33 42 38 43 44 40 L 44 44 C 38 46 33 45 29 47 Z",
        labelAr: "تلال محيطة",
        labelAt: { x: 36, y: 40.5 },
        kind: "ridge",
        certainty: "schematic",
      },
      {
        id: "badr-floor",
        d: "M 32 50 C 36 47 42 48 46 45 L 45 51 C 41 54 36 54 33 57 Z",
        labelAr: "قاع الوادي",
        labelAt: { x: 38.5, y: 58.5 },
        kind: "wadi",
        certainty: "schematic",
      },
    ],
    forces: {
      noteAr:
        "عمودان مجرّدان من نقاط ضوء يدلّان على جهتي السند حول الوادي، لا صفوف مقاتلين ولا عدد مرسوم على اللوحة. الأعداد المذكورة منقولة كما وردت في كتب المغازي.",
      sides: [
        {
          id: "badr-muslim",
          nameAr: "جهة المدينة",
          strengthAr: "٣١٣ – ٣١٧ رجلاً",
          strengthSource: "كتب المغازي",
        },
        {
          id: "badr-quraish",
          nameAr: "جهة قريش",
          strengthAr: "نحو ألف مقاتل و١٠٠ فرس",
          strengthSource: "كتب المغازي",
        },
      ],
      columns: [
        {
          id: "badr-col-muslim",
          sideId: "badr-muslim",
          route: [
            { x: 47, y: 42 },
            { x: 43.5, y: 45.5 },
            { x: 40.5, y: 48.5 },
          ],
          phases: ["badr-water", "badr-criterion"],
        },
        {
          id: "badr-col-quraish",
          sideId: "badr-quraish",
          route: [
            { x: 31.5, y: 60 },
            { x: 34, y: 56.5 },
            { x: 36.5, y: 53.5 },
          ],
          phases: ["badr-water", "badr-criterion"],
        },
      ],
    },
  },
  {
    id: "uhud",
    nameAr: "غزوة أحد",
    nameEn: "Uhud",
    dateAr: "شوال ٣ هـ",
    datePrecision: "التاريخ التفصيلي يُنسب للمصادر عند عرضه",
    locationAr: "جبل أحد شمال المدينة",
    questionAr: "كيف يفسر الجبل أهمية الظهر والمرتفعات في سياق أحد؟",
    terrainTeacherAr:
      "جبل أحد معلم معروف، لكن خطوط التموضع على اللوحة ليست إعادة بناء عسكرية. وظيفة التضاريس هنا شرح علاقة الخبر بالمكان.",
    mapTypeLabel: "مخطط تضاريسي تعليمي — ليس مسحًا لجبل أحد",
    plate: "/visual-golden/art/atlas-reference/relief-table.webp",
    distanceNote: "لا تُستعمل اللوحة لحساب مسافة أو اتجاه عسكري.",
    confidenceLabel: "المعلم معلوم، التفاصيل تقريبية",
    disputeAr: "خطوط الانتشار وموضع كل جماعة ليست مواضع قياس على هذه اللوحة.",
    geographicBasisAr: "لوحة جبلية فنية مع علامات تعليمية منفصلة عن الدقة المساحية.",
    sources: ["القرآن الكريم", "صحيح البخاري", "سيرة ابن هشام"],
    phases: [
      {
        id: "uhud-wall",
        titleAr: "الجبل كحماية",
        bodyAr:
          "يُعرض الجبل وجبل الرماة كمعلمين لفهم الرواية، مع عمودين مجرّدين يدلّان على الجهتين بلا صفوف مقاتلين ولا محاكاة قتال.",
        weather: "dust-afternoon",
        hourLabel: "نهار",
        activeMarkerIds: ["uhud-ridge", "uhud-archers", "uhud-maqam"],
        witness: {
          kind: "hadith",
          arabic: "أُحُدٌ جَبَلٌ يُحِبُّنَا وَنُحِبُّهُ",
          cite: "صحيح البخاري",
        },
        source: "صحيح البخاري، مع سياق السيرة",
      },
      {
        id: "uhud-turn",
        titleAr: "تغيّر السياق",
        bodyAr:
          "تتغير الإضاءة بدل رسم التفاف أو قتال؛ الغرض إبراز أثر القرار والمكان على سرد الحدث.",
        weather: "granite-shadow",
        hourLabel: "آخر النهار",
        activeMarkerIds: ["uhud-archers", "uhud-field", "uhud-maqam"],
        witness: {
          kind: "quran",
          arabic: "وَلَا تَهِنُوا وَلَا تَحْزَنُوا وَأَنتُمُ الْأَعْلَوْنَ إِن كُنتُم مُّؤْمِنِينَ",
          cite: "آل عمران ١٣٩",
        },
        source: "القرآن الكريم",
      },
      {
        id: "uhud-context",
        titleAr: "الجبل بعد الحدث",
        bodyAr:
          "تُقرأ تفاصيل السيرة من النص والمصدر، ويبقى المشهد الجبلي أداة لفهم الموضع لا لإعادة تمثيله.",
        weather: "granite-shadow",
        hourLabel: "مساء",
        activeMarkerIds: ["uhud-ridge", "uhud-maqam"],
        witness: {
          kind: "sira",
          arabic: "المشهد الجغرافي يشرح السياق، بينما الرواية تبقى منسوبة إلى مصادرها.",
          cite: "كتب السيرة",
        },
        source: "سيرة ابن هشام",
      },
    ],
    markers: [
      {
        id: "uhud-ridge",
        labelAr: "جبل أحد",
        x: 46,
        y: 20.5,
        kind: "terrain",
        certainty: "named-place",
        descriptionAr: "المعلم معروف، لكن تموضعه داخل اللوحة فني.",
        source: "مصادر السيرة والجغرافيا",
      },
      {
        id: "uhud-archers",
        labelAr: "جبل الرماة",
        x: 49.5,
        y: 22.5,
        kind: "terrain",
        certainty: "approximate",
        descriptionAr: "علامة تقريبية تساعد على شرح الرواية، لا تحديد مساحي.",
        source: "كتب السيرة",
      },
      {
        id: "uhud-field",
        labelAr: "جهة السهل",
        x: 54,
        y: 27.5,
        kind: "terrain",
        certainty: "schematic",
        descriptionAr: "مساحة تعليمية مجردة، لا خط مواجهة.",
        source: "السرد التعليمي",
      },
      maqam(
        "uhud-maqam",
        "مقام السرد",
        47.5,
        24.5,
        "نور مجرد يدل على نقطة سردية مختارة، بلا تجسيد لشخص النبي ﷺ.",
        "كتب السيرة",
      ),
    ],
    overlays: [
      {
        id: "uhud-wall",
        d: "M 41 18 C 45 16 51 17 57 14 L 57 19 C 51 22 45 21 41 23 Z",
        labelAr: "جدار الجبل",
        labelAt: { x: 48.5, y: 15.5 },
        kind: "ridge",
        certainty: "schematic",
      },
      {
        id: "uhud-wadi",
        d: "M 44 26 C 48 24 54 26 60 23 L 60 29 L 44 32 Z",
        labelAr: "جهة الوادي",
        labelAt: { x: 52, y: 33 },
        kind: "wadi",
        certainty: "schematic",
      },
    ],
    forces: {
      noteAr:
        "عمودان مجرّدان يدلّان على جهتي السرد حول الجبل: خط المدينة عند سفحه، وعمود قريش من جهة السهل. نقاط ضوء لا أشخاص، وبلا محاكاة قتال.",
      sides: [
        {
          id: "uhud-muslim",
          nameAr: "جهة المدينة",
          strengthAr: "٧٠٠ مقاتل",
          strengthSource: "كتب المغازي",
        },
        {
          id: "uhud-quraish",
          nameAr: "جهة قريش",
          strengthAr: "٣٠٠٠ مقاتل و٢٠٠ فرس",
          strengthSource: "كتب المغازي",
        },
      ],
      columns: [
        {
          id: "uhud-col-muslim",
          sideId: "uhud-muslim",
          route: [
            { x: 44.5, y: 27 },
            { x: 46, y: 24.5 },
            { x: 47.5, y: 23 },
          ],
          phases: ["uhud-wall", "uhud-turn"],
        },
        {
          id: "uhud-col-quraish",
          sideId: "uhud-quraish",
          route: [
            { x: 56, y: 33 },
            { x: 53, y: 29 },
            { x: 50, y: 25.5 },
          ],
          phases: ["uhud-wall", "uhud-turn"],
        },
      ],
    },
  },
  {
    id: "khandaq",
    nameAr: "غزوة الخندق",
    nameEn: "Al-Khandaq",
    dateAr: "شوال ٥ هـ",
    datePrecision: "اليوم التفصيلي لا يُعرض كيقين مساحي أو زمني",
    locationAr: "الجهة الشمالية للمدينة",
    questionAr: "كيف يشرح الخندق والحرّتان والريح معنى الحصار دون تحويله إلى لعبة؟",
    terrainTeacherAr:
      "الخندق خط تعليمي في الأرض وليس مسارًا متريًا. الحرّتان وجبل سلع معالم سياق، والريح تُعبّر عنها الإضاءة والحركة الهادئة.",
    mapTypeLabel: "مخطط حصار تعليمي — بلا امتداد متري للخندق",
    plate: "/visual-golden/art/atlas-reference/relief-table.webp",
    distanceNote: "لا طول محسوب للخندق ولا مواقع مخيمات دقيقة.",
    confidenceLabel: "تقريبي للخطوط",
    disputeAr: "موضع امتداد الخندق ومواقع التجمعات لا تُقدّم هنا بوصفها نقاطًا أثرية محسومة.",
    geographicBasisAr: "لوحة حجازية ليلية مع قطع تخطيطي وتعريف واضح بحدود اليقين.",
    sources: ["القرآن الكريم", "سيرة ابن هشام", "كتب التاريخ"],
    phases: [
      {
        id: "khandaq-dig",
        titleAr: "قطع في الأرض",
        bodyAr:
          "المشهد يبرز فكرة الخندق والبيئة الصخرية، من غير مجارف أو أجساد أو محاكاة حفر.",
        weather: "frost-wind",
        hourLabel: "نهار بارد",
        activeMarkerIds: ["khandaq-trench", "khandaq-sala", "khandaq-maqam"],
        witness: {
          kind: "sira",
          arabic: "خبر حفر الخندق ومشورة سلمان رضي الله عنه يُقرأ من مصادر السيرة.",
          cite: "سيرة ابن هشام — الأحزاب",
        },
        source: "سيرة ابن هشام",
      },
      {
        id: "khandaq-hold",
        titleAr: "المرابطة",
        bodyAr:
          "تظهر الجهة الشمالية كمنطقة سردية فقط. لا تُرسم مخيمات أو أعداد أو تكتيكات غير موثقة.",
        weather: "frost-wind",
        hourLabel: "ليل الحصار",
        activeMarkerIds: ["khandaq-trench", "khandaq-north", "khandaq-harrah"],
        witness: {
          kind: "sira",
          arabic: "الخندق في العرض حاجز تعليمي، وليس إعادة بناء لمساره التاريخي.",
          cite: "كتب السيرة",
        },
        source: "كتب السيرة",
      },
      {
        id: "khandaq-wind",
        titleAr: "الريح",
        bodyAr:
          "يتغير المود بصريًا لأن القرآن يذكر الريح، مع بقاء الحركة مجرد أثر جوي لا محاكاة حدث.",
        weather: "night-gale",
        hourLabel: "ليل",
        activeMarkerIds: ["khandaq-north", "khandaq-maqam", "khandaq-trench"],
        witness: {
          kind: "quran",
          arabic: "فَأَرْسَلْنَا عَلَيْهِمْ رِيحًا وَجُنُودًا لَّمْ تَرَوْهَا",
          cite: "الأحزاب ٩",
        },
        source: "القرآن الكريم",
      },
    ],
    markers: [
      {
        id: "khandaq-harrah",
        labelAr: "الحرّة",
        x: 39,
        y: 31,
        kind: "terrain",
        certainty: "named-place",
        descriptionAr: "معلم جغرافي عام؛ حدود اللوحة فنية.",
        source: "مصادر الجغرافيا والسيرة",
      },
      {
        id: "khandaq-trench",
        labelAr: "الخندق",
        x: 50,
        y: 19.5,
        kind: "terrain",
        certainty: "approximate",
        descriptionAr: "الخط تعليمي ولا يمثل امتداد الحفر بقياس أو إحداثيات.",
        source: "سيرة ابن هشام",
      },
      {
        id: "khandaq-sala",
        labelAr: "جبل سلع",
        x: 46,
        y: 26.5,
        kind: "terrain",
        certainty: "named-place",
        descriptionAr: "المعلم معروف، أما علاقته الدقيقة بكل نقطة في المشهد فغير مقاسة هنا.",
        source: "مصادر السيرة والجغرافيا",
      },
      {
        id: "khandaq-north",
        labelAr: "الجهة الشمالية",
        x: 50,
        y: 12.5,
        kind: "camp",
        certainty: "schematic",
        descriptionAr: "اتجاه سردي عام، لا مخيم ولا تموضع عسكري.",
        source: "كتب السيرة",
      },
      maqam(
        "khandaq-maqam",
        "مقام الدعاء",
        50.5,
        22.5,
        "نور مجرد مرتبط بالسرد، بلا هيئة أو صوت منسوب للنبي ﷺ.",
        "كتب السيرة",
      ),
    ],
    overlays: [
      {
        id: "khandaq-east",
        d: "M 55 27 C 58 26 61 28 60 32 L 58 36 L 54 35 Z",
        labelAr: "حرّة",
        labelAt: { x: 57.5, y: 31 },
        kind: "harrah",
        certainty: "schematic",
      },
      {
        id: "khandaq-west",
        d: "M 36 23 C 40 21 43 23 42 27 L 40 34 L 35 34 Z",
        labelAr: "حرّة",
        labelAt: { x: 38.5, y: 29 },
        kind: "harrah",
        certainty: "schematic",
      },
      {
        id: "khandaq-cut",
        d: "M 42 20 C 47 21 53 20 58 19",
        labelAr: "قطع الخندق",
        labelAt: { x: 50, y: 17 },
        kind: "trench",
        certainty: "approximate",
      },
    ],
    forces: {
      noteAr:
        "خط المرابطين خلف الخندق، وعمود الأحزاب من الشمال: نقاط مجرّدة بلا مخيمات مرسومة ولا أعداد على اللوحة. الأعداد منقولة كما وردت.",
      sides: [
        {
          id: "khandaq-muslim",
          nameAr: "المرابطون",
          strengthAr: "نحو ٣٠٠٠ مرابط",
          strengthSource: "كتب المغازي",
        },
        {
          id: "khandaq-ahzab",
          nameAr: "الأحزاب",
          strengthAr: "نحو ١٠٬٠٠٠",
          strengthSource: "كتب المغازي",
        },
      ],
      columns: [
        {
          id: "khandaq-col-muslim",
          sideId: "khandaq-muslim",
          route: [
            { x: 43, y: 24 },
            { x: 50, y: 22.5 },
            { x: 57, y: 24 },
          ],
          phases: ["khandaq-dig", "khandaq-hold", "khandaq-wind"],
        },
        {
          id: "khandaq-col-ahzab",
          sideId: "khandaq-ahzab",
          route: [
            { x: 45, y: 14 },
            { x: 50, y: 15 },
            { x: 55, y: 14 },
          ],
          phases: ["khandaq-hold", "khandaq-wind"],
        },
      ],
    },
  },
  {
    id: "fath",
    nameAr: "فتح مكة",
    nameEn: "Conquest of Mecca",
    dateAr: "رمضان ٨ هـ",
    datePrecision: "التاريخ التفصيلي يُنسب لمصدره عند عرضه",
    locationAr: "مكة في وادٍ بين الجبال",
    questionAr: "كيف يتحول الوادي والممر إلى سياق بصري للفتح والعفو بلا تمثيل؟",
    terrainTeacherAr:
      "مكة وادٍ تحيطه المرتفعات. المشهد يركز على الممر والسكينة والعفو، ولا يحول الحدث إلى عرض جيوش أو إعادة بناء للحرم.",
    mapTypeLabel: "مخطط وادٍ جبلي تعليمي — ليست خريطة للحرم",
    plate: "/visual-golden/art/atlas-reference/relief-table.webp",
    distanceNote: "لا تُستخدم اللوحة لحساب مسارات الدخول أو قياسها.",
    confidenceLabel: "تقريبي للممرات",
    disputeAr: "محاور الدخول والممرات في هذه التجربة سردية تقريبية، لا تحديدًا ميدانيًا.",
    geographicBasisAr: "لوحة فنية للوادي قبل الفجر مع علامات مجردة للمكان.",
    sources: ["القرآن الكريم", "صحيح مسلم", "سيرة ابن هشام"],
    phases: [
      {
        id: "fath-safety",
        titleAr: "ليل الأمان",
        bodyAr:
          "المشهد يعرض معنى الأمان في النصوص المرتبطة بالفتح، من غير استعراض مشاعل أو قوات.",
        weather: "lamps-approach",
        hourLabel: "ليل",
        activeMarkerIds: ["fath-pass", "fath-maqam"],
        witness: {
          kind: "hadith",
          arabic: "مَنْ دَخَلَ دَارَ أَبِي سُفْيَانَ فَهُوَ آمِنٌ، وَمَنْ أَغْلَقَ بَابَهُ فَهُوَ آمِنٌ",
          cite: "صحيح مسلم",
        },
        source: "صحيح مسلم",
      },
      {
        id: "fath-pass-phase",
        titleAr: "الممر",
        bodyAr:
          "تتحرك الإضاءة إلى الممر الجبلي فقط، ويظهر عمود مجرّد يدلّ على وجهة الدخول؛ لا ركب حقيقي ولا هيئة ولا تمثيل لشخص النبي ﷺ.",
        weather: "lamps-approach",
        hourLabel: "ما قبل الفجر",
        activeMarkerIds: ["fath-pass", "fath-basin", "fath-maqam"],
        witness: {
          kind: "sira",
          arabic: "تفاصيل الدخول تُقرأ من كتب السيرة، بينما يظل المشهد البصري غير تجسيدي.",
          cite: "كتب السيرة — فتح مكة",
        },
        source: "كتب السيرة",
      },
      {
        id: "fath-dawn",
        titleAr: "فجر الحق",
        bodyAr:
          "تتحول اللوحة إلى ضوء الفجر مع الآية، ويظل المكان فارغًا من إعادة تمثيل الأشخاص.",
        weather: "amnesty-dawn",
        hourLabel: "فجر",
        activeMarkerIds: ["fath-basin", "fath-maqam", "fath-east"],
        witness: {
          kind: "quran",
          arabic: "وَقُلْ جَاءَ الْحَقُّ وَزَهَقَ الْبَاطِلُ ۚ إِنَّ الْبَاطِلَ كَانَ زَهُوقًا",
          cite: "الإسراء ٨١",
        },
        source: "القرآن الكريم",
      },
    ],
    markers: [
      {
        id: "fath-basin",
        labelAr: "بطن الوادي",
        x: 28.5,
        y: 68.5,
        kind: "place",
        certainty: "named-place",
        descriptionAr: "مكة في وادٍ، لكن موضع العلامة داخل اللوحة فني.",
        source: "مصادر السيرة والجغرافيا",
      },
      {
        id: "fath-east",
        labelAr: "المرتفعات الشرقية",
        x: 34,
        y: 60.5,
        kind: "terrain",
        certainty: "schematic",
        descriptionAr: "كتلة جبلية تعليمية، لا تحديد لقمة بعينها.",
        source: "السرد الجغرافي العام",
      },
      {
        id: "fath-west",
        labelAr: "المرتفعات الغربية",
        x: 23.5,
        y: 62,
        kind: "terrain",
        certainty: "schematic",
        descriptionAr: "كتلة جبلية تعليمية، لا تحديد لقمة بعينها.",
        source: "السرد الجغرافي العام",
      },
      {
        id: "fath-pass",
        labelAr: "جهة الممر",
        x: 27.5,
        y: 54,
        kind: "pass",
        certainty: "approximate",
        descriptionAr: "ممر سردي تقريبي لا مسار GPS.",
        source: "كتب السيرة",
      },
      maqam(
        "fath-maqam",
        "مقام التواضع",
        29,
        73,
        "نور مجرد للمشهد السردي، بلا راكب ولا وجه ولا جسم.",
        "كتب السيرة",
      ),
    ],
    overlays: [
      {
        id: "fath-ring",
        d: "M 20 56 C 23 50 29 49 34 53 L 33 58 C 28 55 24 56 23 63 Z",
        labelAr: "حلقة الجبال",
        labelAt: { x: 27, y: 47.5 },
        kind: "ridge",
        certainty: "schematic",
      },
      {
        id: "fath-floor",
        d: "M 25 62 C 27 58 32 58 35 62 L 34 70 C 30 68 27 68 26 71 Z",
        labelAr: "بطن الوادي",
        labelAt: { x: 30, y: 74 },
        kind: "basin",
        certainty: "schematic",
      },
    ],
    forces: {
      noteAr:
        "عمود واحد مجرّد يمثّل وجهة الدخول عبر الممر ثم استقراره عند بطن الوادي، لا استعراض قوة ولا ركب حقيقي. العدد منقول كما ورد في المغازي.",
      sides: [
        {
          id: "fath-enter",
          nameAr: "وفد الدخول",
          strengthAr: "نحو ١٠٬٠٠٠ بكامل عتادهم",
          strengthSource: "كتب المغازي",
        },
      ],
      columns: [
        {
          id: "fath-col-march",
          sideId: "fath-enter",
          route: [
            { x: 28, y: 49 },
            { x: 27.8, y: 54 },
            { x: 28.2, y: 60 },
          ],
          phases: ["fath-pass-phase"],
        },
        {
          id: "fath-col-settled",
          sideId: "fath-enter",
          campAt: { x: 31.5, y: 62.5 },
          phases: ["fath-dawn"],
        },
      ],
    },
  },
];

export function campaignById(id: string): Campaign {
  return LIVING_CAMPAIGNS.find((campaign) => campaign.id === id) ?? LIVING_CAMPAIGNS[0];
}
