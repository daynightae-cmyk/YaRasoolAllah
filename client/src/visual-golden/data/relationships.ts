/**
 * Personalities and relationships — reference REF-30.
 *
 * Scope discipline:
 *  - Only relationships that are established in the classical biographical
 *    record are listed. Nothing here is inferred, reconstructed or invented.
 *  - The map is deliberately incomplete: it is a study aid for the people most
 *    closely connected to the Prophet ﷺ, not a genealogy and not a ranking.
 *  - No person is depicted. Nodes are geometric; the Prophet ﷺ is named in text
 *    only, with the honourific, exactly as the rest of the product does.
 *  - Every link points at a route that already exists in this application.
 */

export type RelationshipGroupId =
  | "household"
  | "mothers"
  | "caliphs"
  | "kin"
  | "companions";

export interface RelationshipGroup {
  id: RelationshipGroupId;
  titleAr: string;
  titleEn: string;
  /** Pigment used for the group arc and node ring. */
  color: string;
}

export interface RelationshipLink {
  href: string;
  labelAr: string;
  labelEn: string;
}

export interface RelationshipPerson {
  id: string;
  nameAr: string;
  nameEn: string;
  group: RelationshipGroupId;
  relationAr: string;
  relationEn: string;
  noteAr: string;
  noteEn: string;
  links: RelationshipLink[];
}

export const RELATIONSHIP_GROUPS: RelationshipGroup[] = [
  { id: "household", titleAr: "آل البيت", titleEn: "The Household", color: "#e8c547" },
  { id: "mothers", titleAr: "أمهات المؤمنين", titleEn: "Mothers of the Believers", color: "#6ee7b7" },
  { id: "caliphs", titleAr: "الخلفاء الراشدون", titleEn: "The Rightly Guided Caliphs", color: "#93c5fd" },
  { id: "kin", titleAr: "الأعمام والأقارب", titleEn: "Uncles and Kin", color: "#f0a68c" },
  { id: "companions", titleAr: "من الصحابة", titleEn: "Companions", color: "#c4b5fd" },
];

export const RELATIONSHIP_PEOPLE: RelationshipPerson[] = [
  {
    id: "khadijah",
    nameAr: "خديجة بنت خويلد",
    nameEn: "Khadijah bint Khuwaylid",
    group: "mothers",
    relationAr: "أول زوجات النبي ﷺ",
    relationEn: "The Prophet's first wife",
    noteAr:
      "أول من آمن به من النساء، وواسته في بدء الوحي، وهي أم ابنته فاطمة. توفيت قبل الهجرة.",
    noteEn:
      "The first woman to believe in him; she supported him at the beginning of the revelation and was the mother of his daughter Fatimah. She died before the Hijrah.",
    links: [
      { href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" },
      { href: "/sources", labelAr: "خزانة المصادر", labelEn: "Sources Vault" },
    ],
  },
  {
    id: "aishah",
    nameAr: "عائشة بنت أبي بكر",
    nameEn: "Aishah bint Abi Bakr",
    group: "mothers",
    relationAr: "زوجة النبي ﷺ",
    relationEn: "The Prophet's wife",
    noteAr:
      "من أكثر من روى حديث النبي ﷺ، وكانت مرجعاً في الفقه والعلم بعد وفاته.",
    noteEn:
      "Among the most prolific narrators of the Prophet's hadith, and a reference in jurisprudence and learning after his death.",
    links: [
      { href: "/hadith", labelAr: "دار الحديث", labelEn: "Hadith Hall" },
      { href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" },
    ],
  },
  {
    id: "fatimah",
    nameAr: "فاطمة الزهراء",
    nameEn: "Fatimah al-Zahra",
    group: "household",
    relationAr: "ابنة النبي ﷺ",
    relationEn: "The Prophet's daughter",
    noteAr:
      "ابنة النبي ﷺ من خديجة، وزوجة علي بن أبي طالب، وأم الحسن والحسين.",
    noteEn:
      "The Prophet's daughter by Khadijah, wife of Ali ibn Abi Talib, and mother of Hasan and Husayn.",
    links: [
      { href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" },
      { href: "/who-is-muhammad", labelAr: "من هو محمد ﷺ", labelEn: "Who is Muhammad ﷺ" },
    ],
  },
  {
    id: "hasan",
    nameAr: "الحسن بن علي",
    nameEn: "Hasan ibn Ali",
    group: "household",
    relationAr: "سبط النبي ﷺ",
    relationEn: "The Prophet's grandson",
    noteAr: "ابن علي وفاطمة، وأحد سِبْطَي النبي ﷺ.",
    noteEn: "Son of Ali and Fatimah, and one of the Prophet's two grandsons.",
    links: [{ href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" }],
  },
  {
    id: "husayn",
    nameAr: "الحسين بن علي",
    nameEn: "Husayn ibn Ali",
    group: "household",
    relationAr: "سبط النبي ﷺ",
    relationEn: "The Prophet's grandson",
    noteAr:
      "ابن علي وفاطمة، وأحد سِبْطَي النبي ﷺ، قُتل في كربلاء سنة ٦١هـ.",
    noteEn:
      "Son of Ali and Fatimah, and one of the Prophet's two grandsons; killed at Karbala in 61 AH.",
    links: [{ href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" }],
  },
  {
    id: "ibrahim",
    nameAr: "إبراهيم بن محمد",
    nameEn: "Ibrahim ibn Muhammad",
    group: "household",
    relationAr: "ابن النبي ﷺ",
    relationEn: "The Prophet's son",
    noteAr:
      "ابن النبي ﷺ من مارية القبطية، توفي في صغره، وحزن عليه النبي ﷺ.",
    noteEn:
      "The Prophet's son by Mariyah al-Qibtiyyah; he died in infancy and the Prophet grieved for him.",
    links: [{ href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" }],
  },
  {
    id: "abu-bakr",
    nameAr: "أبو بكر الصديق",
    nameEn: "Abu Bakr al-Siddiq",
    group: "caliphs",
    relationAr: "صاحب النبي ﷺ وأول الخلفاء",
    relationEn: "The Prophet's companion and first caliph",
    noteAr:
      "أول من آمن به من الرجال، ورفيقه في الهجرة، ووالد عائشة، وأول الخلفاء الراشدين.",
    noteEn:
      "The first man to believe in him, his companion in the Hijrah, Aishah's father, and the first of the rightly guided caliphs.",
    links: [
      { href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" },
      { href: "/hadith", labelAr: "دار الحديث", labelEn: "Hadith Hall" },
    ],
  },
  {
    id: "umar",
    nameAr: "عمر بن الخطاب",
    nameEn: "Umar ibn al-Khattab",
    group: "caliphs",
    relationAr: "صحابي وخليفة",
    relationEn: "Companion and caliph",
    noteAr: "ثاني الخلفاء الراشدين، عُرف بعدله وتوسّع الدولة في عهده.",
    noteEn:
      "The second of the rightly guided caliphs, known for his justice and for the expansion of the state during his rule.",
    links: [
      { href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" },
      { href: "/atlas", labelAr: "الأطلس التاريخي", labelEn: "Historical Atlas" },
    ],
  },
  {
    id: "uthman",
    nameAr: "عثمان بن عفان",
    nameEn: "Uthman ibn Affan",
    group: "caliphs",
    relationAr: "صحابي وخليفة",
    relationEn: "Companion and caliph",
    noteAr:
      "ثالث الخلفاء الراشدين، لُقّب بذي النورين لأنه تزوج ابنتي النبي ﷺ، وجُمع القرآن في عهده.",
    noteEn:
      "The third of the rightly guided caliphs, called Dhu al-Nurayn because he married two of the Prophet's daughters; the Qur'an was collected into one codex in his time.",
    links: [
      { href: "/quran", labelAr: "القرآن الكريم", labelEn: "Al-Qur'an" },
      { href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" },
    ],
  },
  {
    id: "ali",
    nameAr: "علي بن أبي طالب",
    nameEn: "Ali ibn Abi Talib",
    group: "caliphs",
    relationAr: "ابن عم النبي ﷺ وزوج ابنته",
    relationEn: "The Prophet's cousin and son-in-law",
    noteAr:
      "ابن عم النبي ﷺ، وزوج فاطمة، ورابع الخلفاء الراشدين، من أوائل من أسلم من الصبيان.",
    noteEn:
      "The Prophet's cousin, Fatimah's husband, the fourth of the rightly guided caliphs, and among the earliest to accept Islam as a youth.",
    links: [
      { href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" },
      { href: "/hadith", labelAr: "دار الحديث", labelEn: "Hadith Hall" },
    ],
  },
  {
    id: "hamzah",
    nameAr: "حمزة بن عبد المطلب",
    nameEn: "Hamzah ibn Abd al-Muttalib",
    group: "kin",
    relationAr: "عم النبي ﷺ",
    relationEn: "The Prophet's paternal uncle",
    noteAr:
      "عم النبي ﷺ وأخوه من الرضاعة، أسلم في مكة، واستُشهد في غزوة أحد.",
    noteEn:
      "The Prophet's paternal uncle and foster-brother; he accepted Islam in Makkah and was martyred at the Battle of Uhud.",
    links: [
      { href: "/seerah?chapter=battles-conquests", labelAr: "الغزوات", labelEn: "Ghazawat" },
      { href: "/seerah/world?scene=uhud-mountain", labelAr: "عالم أُحد", labelEn: "Uhud world" },
    ],
  },
  {
    id: "abbas",
    nameAr: "العباس بن عبد المطلب",
    nameEn: "Al-Abbas ibn Abd al-Muttalib",
    group: "kin",
    relationAr: "عم النبي ﷺ",
    relationEn: "The Prophet's paternal uncle",
    noteAr:
      "عم النبي ﷺ، أسلم متأخراً ثم ثبت معه، وإليه يُنسب العباسيون.",
    noteEn:
      "The Prophet's paternal uncle; he accepted Islam later and remained steadfast with him. The Abbasid line is traced to him.",
    links: [{ href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" }],
  },
  {
    id: "abu-talib",
    nameAr: "أبو طالب بن عبد المطلب",
    nameEn: "Abu Talib ibn Abd al-Muttalib",
    group: "kin",
    relationAr: "عم النبي ﷺ وكافله",
    relationEn: "The Prophet's uncle and guardian",
    noteAr:
      "عم النبي ﷺ، كفله بعد وفاة جده عبد المطلب، وحماه في مكة، وهو والد علي.",
    noteEn:
      "The Prophet's paternal uncle; he took him in after the death of his grandfather Abd al-Muttalib and protected him in Makkah. He was Ali's father.",
    links: [{ href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" }],
  },
  {
    id: "bilal",
    nameAr: "بلال بن رباح",
    nameEn: "Bilal ibn Rabah",
    group: "companions",
    relationAr: "صحابي ومؤذن الرسول ﷺ",
    relationEn: "Companion and the Prophet's muezzin",
    noteAr:
      "من السابقين إلى الإسلام، عُذّب في مكة وصبر، وكان أول من أذّن للمسلمين.",
    noteEn:
      "Among the earliest Muslims; he endured torture in Makkah and became the first to give the call to prayer for the Muslims.",
    links: [
      { href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" },
      { href: "/audio", labelAr: "الصوت والتلاوات", labelEn: "Audio" },
    ],
  },
  {
    id: "zayd",
    nameAr: "زيد بن حارثة",
    nameEn: "Zayd ibn Harithah",
    group: "companions",
    relationAr: "صحابي وربيبه النبي ﷺ",
    relationEn: "Companion and the Prophet's freed ward",
    noteAr:
      "أعتقه النبي ﷺ وربّاه في بيته، وكان من أول من أسلم، وقاد جيش مؤتة حيث استُشهد.",
    noteEn:
      "The Prophet freed him and raised him in his household; he was among the earliest Muslims and led the army at Mu'tah, where he was martyred.",
    links: [
      { href: "/seerah?chapter=battles-conquests", labelAr: "الغزوات", labelEn: "Ghazawat" },
      { href: "/sources", labelAr: "خزانة المصادر", labelEn: "Sources Vault" },
    ],
  },
  {
    id: "jafar",
    nameAr: "جعفر بن أبي طالب",
    nameEn: "Ja'far ibn Abi Talib",
    group: "companions",
    relationAr: "ابن عم النبي ﷺ",
    relationEn: "The Prophet's cousin",
    noteAr:
      "ابن عم النبي ﷺ وأخو علي، قاد هجرة المسلمين إلى الحبشة، واستُشهد في مؤتة.",
    noteEn:
      "The Prophet's cousin and Ali's brother; he led the Muslims' migration to Abyssinia and was martyred at Mu'tah.",
    links: [{ href: "/seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah" }],
  },
];

export const RELATIONSHIP_SOURCE_NOTE_AR =
  "العلاقات المذكورة ثابتة في كتب السيرة والتراجم (سيرة ابن هشام، الطبقات الكبرى لابن سعد). الخريطة ليست شجرة نسب كاملة، ولا تُصوّر أحداً؛ الأسماء نصّية فقط.";
export const RELATIONSHIP_SOURCE_NOTE_EN =
  "The relationships listed are established in the classical biographical works (Ibn Hisham's Sirah, Ibn Sa'd's Tabaqat). The map is not a complete genealogy and depicts no one; names are text only.";
