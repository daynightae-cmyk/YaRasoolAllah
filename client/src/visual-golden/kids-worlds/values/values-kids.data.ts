/**
 * Kids Worlds — Values («بستان الأخلاق») data layer (K8).
 *
 * The orchard has seven trees, one per character value. Each tree holds three
 * short scenarios: a small everyday choice where exactly one option is the
 * kind deed. Choosing it grows a leaf; when all three are grown a grown-up
 * confirms the deed (the shared ParentGate) and only then does the tree bear
 * fruit and the ledger record `deed.confirmed` (ref `tree:<id>`).
 *
 * R2: the gate phrase is verse 99:7 read verbatim from the governed corpus;
 * nothing here quotes or paraphrases sacred text - the scenarios are ordinary
 * everyday situations written for children, validated below.
 * R1: trees, fruits, birds and sunlight only - no figure.
 */
import { UTHMANI_VERSES } from "@/data/quranCorpus";
import { registerLearnLine } from "../core/learn-lines";

export type TreeId = "truth" | "mercy" | "thanks" | "patience" | "ihsan" | "trust" | "parents";

export interface ScenarioOption {
  textAr: string;
  /** Exactly one option per scenario is the kind deed. */
  kind: boolean;
}

export interface DeedScenario {
  id: string;
  promptAr: string;
  options: ScenarioOption[];
}

export interface ValueTree {
  id: TreeId;
  nameAr: string;
  /** Short child-facing meaning of the value. */
  meaningAr: string;
  scenarios: DeedScenario[];
}

const RAW_TREES: ValueTree[] = [
  {
    id: "truth",
    nameAr: "الصدق",
    meaningAr: "أقول الحق ولو كان صعبًا.",
    scenarios: [
      {
        id: "truth-1",
        promptAr: "كسرتَ كوبًا بغير قصد، وأمهاتك تسأل: من كسره؟",
        options: [
          { textAr: "أقول: أنا كسرته، وأعتذر.", kind: true },
          { textAr: "أقول: لا أعرف.", kind: false },
          { textAr: "أشير إلى أخي الصغير.", kind: false },
        ],
      },
      {
        id: "truth-2",
        promptAr: "لعبتَ مع صديقك ثم أخذتَ لعبة من غير أن يسأل.",
        options: [
          { textAr: "أعيدها وأقول: نسيتُ أن أستأذن.", kind: true },
          { textAr: "أخفيها في حقيبتي.", kind: false },
          { textAr: "أقول: هي لي أصلًا.", kind: false },
        ],
      },
      {
        id: "truth-3",
        promptAr: "وعدتَ صديقك أن تنتظره في الساحة، لكنك تعبت.",
        options: [
          { textAr: "أبقى قليلًا وأقول له إنني تعبت.", kind: true },
          { textAr: "أمشي من غير أن أخبره.", kind: false },
          { textAr: "أقول: لم أوعدك شيئًا.", kind: false },
        ],
      },
    ],
  },
  {
    id: "mercy",
    nameAr: "الرحمة",
    meaningAr: "أرفق بالصغير والكبير.",
    scenarios: [
      {
        id: "mercy-1",
        promptAr: "رأيتَ قطةً عند الباب في يوم بارد.",
        options: [
          { textAr: "أضع ماءً وأخبر أمي.", kind: true },
          { textAr: "أطاردها لتلعب.", kind: false },
          { textAr: "أغلق الباب بقوة.", kind: false },
        ],
      },
      {
        id: "mercy-2",
        promptAr: "طفل صغير بكى لأنه نسي طريق الصف.",
        options: [
          { textAr: "آخذ بيده إلى المعلمة.", kind: true },
          { textAr: "أضحك منه.", kind: false },
          { textAr: "أتمنى أن ألعب معه فقط.", kind: false },
        ],
      },
      {
        id: "mercy-3",
        promptAr: "جدتك تتكلم ببطء وتعيد الحكاية.",
        options: [
          { textAr: "أسمعها حتى تنتهي.", kind: true },
          { textAr: "أقاطعها: تعبتُ!", kind: false },
          { textAr: "أهرب من الغرفة.", kind: false },
        ],
      },
    ],
  },
  {
    id: "thanks",
    nameAr: "الشكر",
    meaningAr: "أشكر من أعطاني.",
    scenarios: [
      {
        id: "thanks-1",
        promptAr: "أعطاك جارك تمرًا من شجرته.",
        options: [
          { textAr: "أقول: شكرًا جزيلًا!", kind: true },
          { textAr: "آخذه وأمشي.", kind: false },
          { textAr: "أقول: أريد أكثر.", kind: false },
        ],
      },
      {
        id: "thanks-2",
        promptAr: "أعدّت أمك لك طعامك المفضل.",
        options: [
          { textAr: "أقول: شكرًا يا أمي!", kind: true },
          { textAr: "أتبرم لأنه ساخن.", kind: false },
          { textAr: "أطلب شيئًا آخر.", kind: false },
        ],
      },
      {
        id: "thanks-3",
        promptAr: "علمك معلمك حرفًا جديدًا.",
        options: [
          { textAr: "أشكره وأحاول مرة أخرى.", kind: true },
          { textAr: "أقول: هذا سهل!", kind: false },
          { textAr: "أرمي الورقة.", kind: false },
        ],
      },
    ],
  },
  {
    id: "patience",
    nameAr: "الصبر",
    meaningAr: "أنتظر وأحاول من جديد.",
    scenarios: [
      {
        id: "patience-1",
        promptAr: "لم ينجح برجك الورقي من المرة الأولى.",
        options: [
          { textAr: "أحاول مرة أخرى بهدوء.", kind: true },
          { textAr: "أمزق الورق.", kind: false },
          { textAr: "أقول: لا أستطيع أبدًا.", kind: false },
        ],
      },
      {
        id: "patience-2",
        promptAr: "الدور في الطابور طويل.",
        options: [
          { textAr: "أنتظر وأعدّ أنفاسي.", kind: true },
          { textAr: "أتقدم على من أمامي.", kind: false },
          { textAr: "أصرخ على الجميع.", kind: false },
        ],
      },
      {
        id: "patience-3",
        promptAr: "شقيقك أخذ لعبتك من غير إذن.",
        options: [
          { textAr: "أطلبها بهدوء وأقترح أن نلعب معًا.", kind: true },
          { textAr: "أدفعه بقوة.", kind: false },
          { textAr: "أكسر لعبه غاضبًا.", kind: false },
        ],
      },
    ],
  },
  {
    id: "ihsan",
    nameAr: "الإحسان",
    meaningAr: "أتقن العمل وأجمّله.",
    scenarios: [
      {
        id: "ihsan-1",
        promptAr: "كتبتَ واجبك بسرعة وبدت الحروف متعبة.",
        options: [
          { textAr: "أعيد كتابة السطر بإتقان.", kind: true },
          { textAr: "أتركه ناقصًا.", kind: false },
          { textAr: "أرمي الدفتر.", kind: false },
        ],
      },
      {
        id: "ihsan-2",
        promptAr: "سقيتَ نبتة البيت وبللت الأرض.",
        options: [
          { textAr: "أمسح البلل وأعتذر.", kind: true },
          { textAr: "أهرب قبل أن يعلم أحد.", kind: false },
          { textAr: "أضع الملعقة مكان المزهرية.", kind: false },
        ],
      },
      {
        id: "ihsan-3",
        promptAr: "رتبتَ الغرفة لكن الكتب مقلوبة.",
        options: [
          { textAr: "أرتبها بعناية قبل أن أنتهي.", kind: true },
          { textAr: "أقول: انتهيت!", kind: false },
          { textAr: "أدفعها تحت السرير.", kind: false },
        ],
      },
    ],
  },
  {
    id: "trust",
    nameAr: "الأمانة",
    meaningAr: "أحفظ ما استؤمنت عليه.",
    scenarios: [
      {
        id: "trust-1",
        promptAr: "أعطاك معلمك رسالة لتوصلها لأخيك.",
        options: [
          { textAr: "أوصلها كما هي.", kind: true },
          { textAr: "أفتحها وأقرؤها.", kind: false },
          { textAr: "أنساها على الطاولة.", kind: false },
        ],
      },
      {
        id: "trust-2",
        promptAr: "وجدتَ محفظة صغيرة في الساحة.",
        options: [
          { textAr: "أعطيها للمعلم.", kind: true },
          { textAr: "آخذ منها نقودًا.", kind: false },
          { textAr: "أرميها بعيدًا.", kind: false },
        ],
      },
      {
        id: "trust-3",
        promptAr: "استأذنتَ كتابًا من صديقك.",
        options: [
          { textAr: "أعيده كما أخذته.", kind: true },
          { textAr: "أنسى وأتركه مبلولًا.", kind: false },
          { textAr: "أكتب على صفحاته.", kind: false },
        ],
      },
    ],
  },
  {
    id: "parents",
    nameAr: "بر الوالدين",
    meaningAr: "أرفق بأمي وأبي وأساعدهما.",
    scenarios: [
      {
        id: "parents-1",
        promptAr: "أبوك يحمل أكياسًا ثقيلة.",
        options: [
          { textAr: "أساعده في حمل الصغير منها.", kind: true },
          { textAr: "أجري إلى اللعب.", kind: false },
          { textAr: "أضحك: أنت قوي!", kind: false },
        ],
      },
      {
        id: "parents-2",
        promptAr: "أمك تنادي عليك وأنت في اللعبة.",
        options: [
          { textAr: "أجيب بهدوء: نعم، يا أمي!", kind: true },
          { textAr: "أتجاهل النداء.", kind: false },
          { textAr: "أقول: الآن الآن!", kind: false },
        ],
      },
      {
        id: "parents-3",
        promptAr: "أمي متعبة اليوم.",
        options: [
          { textAr: "أهدئ اللعب وأحضر لها ماءً.", kind: true },
          { textAr: "أطلب منها كل شيء الآن.", kind: false },
          { textAr: "أرفع صوتي حتى تنتبه.", kind: false },
        ],
      },
    ],
  },
];

/** Validate the authored content at module load: exactly one kind option. */
function validate(tree: ValueTree): ValueTree {
  if (tree.scenarios.length !== 3) {
    throw new Error(`values tree ${tree.id} must hold exactly three scenarios`);
  }
  for (const scenario of tree.scenarios) {
    const kindCount = scenario.options.filter((option) => option.kind).length;
    if (kindCount !== 1) {
      throw new Error(`values scenario ${scenario.id} must hold exactly one kind option (has ${kindCount})`);
    }
    if (scenario.options.length < 3) {
      throw new Error(`values scenario ${scenario.id} needs three options`);
    }
  }
  return tree;
}

export const VALUES_TREES: ValueTree[] = RAW_TREES.map(validate);

export function getTree(id: string): ValueTree | null {
  return VALUES_TREES.find((tree) => tree.id === id) ?? null;
}

export const deedRef = (id: string) => `tree:${id}`;

/**
 * The gate phrase: verse 99:7 verbatim from the governed corpus - "whoever
 * does an atom's weight of good will see it". Returns null rather than a
 * typed fallback if the corpus is broken.
 */
export function getGatePhrase(): string | null {
  return UTHMANI_VERSES["99:7"] ?? null;
}

registerLearnLine("values", (kind, ref) => {
  if (kind === "deed.confirmed" && ref.startsWith("tree:")) {
    const tree = getTree(ref.slice("tree:".length));
    return tree ? `زرعتَ شجرة ${tree.nameAr} بفعل طيب أكّده أهلك.` : null;
  }
  if (kind === "scenario.done" && ref.startsWith("scenario:")) {
    const tree = VALUES_TREES.find((item) =>
      item.scenarios.some((scenario) => scenario.id === ref.slice("scenario:".length)),
    );
    return tree ? `اخترتَ الفعل الطيب في حكاية من ${tree.nameAr}.` : null;
  }
  return null;
});
