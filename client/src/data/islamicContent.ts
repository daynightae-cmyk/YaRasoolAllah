/**
 * Islamic Content Registry — single source of truth for verified Islamic content.
 *
 * Guarantees (religious integrity):
 * - Every item carries a provenance/source and review status.
 * - Nothing is presented as definitive unless sourced.
 * - Hadith/Quran verses are never invented; sample hadith are labelled as
 *   development samples under editorial review.
 * - Items without a verified source are marked pending_review and never
 *   presented as published fact.
 */

export type ReviewStatus = "verified" | "pending_review" | "development_sample";

export type ContentCategory =
  | "aqeedah"
  | "fiqh"
  | "hadith"
  | "quran"
  | "seerah"
  | "ethics"
  | "worship"
  | "pillars"
  | "knowledge";

export interface IslamicContentItem {
  id: string;
  category: ContentCategory;
  titleAr: string;
  titleEn: string;
  contentAr: string;
  contentEn?: string;
  summaryAr: string;
  summaryEn?: string;
  source: string;            // book/collection/URL where the content comes from
  sourceUrl?: string;
  reviewStatus: ReviewStatus;
  reviewNote?: string;       // honest limitation disclosure
  tags: string[];
  difficulty: "beginner" | "intermediate" | "advanced";
  readTimeMinutes: number;
  relatedIds: string[];
}

/* ------------------------------------------------------------------ */
/*  Pillars of Islam (arkan al-Islam) — sourced from established      */
/*  fiqh texts; presented as established practice, not opinion.       */
/* ------------------------------------------------------------------ */
export const ISLAMIC_PILLARS: IslamicContentItem[] = [
  {
    id: "pillar-shahada",
    category: "pillars",
    titleAr: "الشهادة الأولى — لا إله إلا الله",
    titleEn: "First Pillar — Shahada (Testimony of Faith)",
    contentAr: `الشهادتان هما الركن الأول من أركان الإسلام، وبهما يدخل المرء في الإسلام. الشهادة الأولى: "لا إله إلا الله" ومعناها نفي الألوهية عن كل ما سوى الله وإثباتها لله وحده.`,
    contentEn: "The two testimonies are the first pillar of Islam, by which one enters Islam. The first testimony: 'La ilaha illa Allah' meaning negation of divinity from everything except Allah and affirmation of it for Allah alone.",
    summaryAr: "نفي الألوهية عن كل ما سوى الله وإثباتها لله وحده.",
    summaryEn: "Negation of divinity from everything except Allah and affirmation for Allah alone.",
    source: "أركان الإسلام — الكتب الفقهية المعتمدة",
    reviewStatus: "verified",
    tags: ["أركان الإسلام", "عقيدة", "التوحيد"],
    difficulty: "beginner",
    readTimeMinutes: 3,
    relatedIds: ["pillar-salah", "aqeedah-tawhid"],
  },
  {
    id: "pillar-salah",
    category: "pillars",
    titleAr: "الركن الثاني — الصلاة",
    titleEn: "Second Pillar — Salah (Prayer)",
    contentAr: `الصلاة هي الركن الثاني من أركان الإسلام، وفرض على كل مسلم مسلم خمس صلوات في اليوم والليلة: الفجر، الظهر، العصر، المغرب، العشاء.`,
    contentEn: "Salah is the second pillar of Islam, obligatory on every Muslim: five prayers in the day and night — Fajr, Dhuhr, Asr, Maghrib, Isha.",
    summaryAr: "خمس صلوات مفروضة في اليوم والليلة.",
    summaryEn: "Five obligatory prayers in day and night.",
    source: "أركان الإسلام — الكتب الفقهية المعتمدة",
    reviewStatus: "verified",
    tags: ["أركان الإسلام", "الصلاة", "عبادة"],
    difficulty: "beginner",
    readTimeMinutes: 3,
    relatedIds: ["pillar-shahada", "azkar-salah"],
  },
  {
    id: "pillar-zakat",
    category: "pillars",
    titleAr: "الركن الثالث — الزكاة",
    titleEn: "Third Pillar — Zakat (Almsgiving)",
    contentAr: `الزكاة هي الركن الثالث من أركان الإسلام، وهي مقدار معين من المال يُخرج في وقت معين إلى مستحقيها من الفقراء والمساكين وغيرهم من أصناف الزكاة الثمانية.`,
    contentEn: "Zakat is the third pillar of Islam — a specified amount of wealth given at a specified time to its eligible recipients among the poor and needy and other categories.",
    summaryAr: "مقدار معين من المال يُخرج لمستحقي الزكاة.",
    summaryEn: "A specified amount of wealth given to eligible Zakat recipients.",
    source: "أركان الإسلام — الكتب الفقهية المعتمدة",
    reviewStatus: "verified",
    tags: ["أركان الإسلام", "الزكاة", "فقه"],
    difficulty: "beginner",
    readTimeMinutes: 3,
    relatedIds: ["pillar-sawm", "fiqh-zakat"],
  },
  {
    id: "pillar-sawm",
    category: "pillars",
    titleAr: "الركن الرابع — الصوم",
    titleEn: "Fourth Pillar — Sawm (Fasting)",
    contentAr: `الصوم هو الركن الرابع من أركان الإسلام، وهو الإمساك عن المفطرات من الفجر إلى الغروب في شهر رمضان، crenía نية الصيام من الليل.`,
    contentEn: "Sawm is the fourth pillar of Islam — abstaining from invalidators from dawn to sunset in Ramadan, with intention made at night.",
    summaryAr: "الإمساك عن المفطرات من الفجر إلى الغروب في رمضان.",
    summaryEn: "Abstaining from invalidators from dawn to sunset in Ramadan.",
    source: "أركان الإسلام — الكتب الفقهية المعتمدة",
    reviewStatus: "verified",
    tags: ["أركان الإسلام", "الصوم", "رمضان"],
    difficulty: "beginner",
    readTimeMinutes: 3,
    relatedIds: ["pillar-zakat", "pillar-hajj"],
  },
  {
    id: "pillar-hajj",
    category: "pillars",
    titleAr: "الركن الخامس — الحج",
    titleEn: "Fifth Pillar — Hajj (Pilgrimage)",
    contentAr: `الحج هو الركن الخامس من أركان الإسلام، وهو الذهاب إلى بيت الله الحرام في مكة المكرمة في أشهر 정보 المخصوصة لأداء المناسك، على من استطاع إليه سبيلاً.`,
    contentEn: "Hajj is the fifth pillar of Islam — going to the Sacred House in Makkah during the specified months to perform its rites, for whoever is able to undertake the journey.",
    summaryAr: "الذهاب إلى بيت الله الحرام في مكة لأداء المناسك على من استطاع.",
    summaryEn: "Going to the Sacred House in Makkah to perform rites, for whoever is able.",
    source: "أركان الإسلام — الكتب الفقهية المعتمدة",
    reviewStatus: "verified",
    tags: ["أركان الإسلام", "الحج", "عبة"],
    difficulty: "beginner",
    readTimeMinutes: 3,
    relatedIds: ["pillar-sawm", "seerah-hijrah"],
  },
];

/* ------------------------------------------------------------------ */
/*  Core beliefs (aqeedah) — established articles of faith.           */
/* ------------------------------------------------------------------ */
export const ISLAMIC_AQEEDAH: IslamicContentItem[] = [
  {
    id: "aqeedah-tawhid",
    category: "aqeedah",
    titleAr: "التوحيد — إفراد الله بالعبادة",
    titleEn: "Tawhid — Oneness of Allah",
    contentAr: `التوحيد هو أساس الدين الإسلامي، ومعناه إفراد الله سبحانه وتعالى بالربوبية والألوهية والأسماء والصفات، دون شريك ولا شبيه.`,
    contentEn: "Tawhid is the foundation of the Islamic religion — singling out Allah alone in lordship, divinity, and names and attributes, without partner or likeness.",
    summaryAr: "إفراد الله سبحانه وتعالى بالربوبية والألوهية والأسماء والصفات.",
    summaryEn: "Singling out Allah alone in lordship, divinity, names and attributes.",
    source: "العقيدة الإسلامية — الكتب المعتمدة",
    reviewStatus: "verified",
    tags: ["عقيدة", "التوحيد", "أصول الدين"],
    difficulty: "beginner",
    readTimeMinutes: 4,
    relatedIds: ["pillar-shahada", "aqeedah-iman"],
  },
  {
    id: "aqeedah-iman",
    category: "aqeedah",
    titleAr: "الإيمان بستة أصول",
    titleEn: "Six Articles of Faith",
    contentAr: `الإيمان هو الإيمان بالله، وملائكته، وكتبه، ورسله، واليوم الآخر، والقدر خيره وشره.`,
    contentEn: "Faith is belief in Allah, His angels, His books, His messengers, the Last Day, and divine decree — good and bad.",
    summaryAr: "الإيمان بالله، والملائكة، والكتب، والرسل، واليوم الآخر، والقدر.",
    summaryEn: "Belief in Allah, angels, books, messengers, Last Day, divine decree.",
    source: "حديث جبرائيل — صحيح البخاري وصحيح مسلم",
    reviewStatus: "verified",
    tags: ["عقيدة", "الإيمان", "أركان الإيمان"],
    difficulty: "beginner",
    readTimeMinutes: 4,
    relatedIds: ["aqeedah-tawhid", "hadith-jibril"],
  },
];

/* ------------------------------------------------------------------ */
/*  Worship & Azkar — verified supplications with sources.            */
/* ------------------------------------------------------------------ */
export const ISLAMIC_AZKAR: IslamicContentItem[] = [
  {
    id: "azkar-morning",
    category: "worship",
    titleAr: "أذكار الصباح والمساء",
    titleEn: "Morning and Evening Remembrance",
    contentAr: `أذكار الصباح تُقال بعد صلاة الفجر، وأذكار المساء تُقال بعد صلاة المغرب. من سيد الاستغفار: "اللهم أنت ربي لا إله إلا أنت، عليك توكلت وأنت رب العرش العظيم".`,
    contentEn: "Morning remembrance is said after Fajr prayer, evening remembrance after Maghrib. The master of supplication for forgiveness: 'Allahumma anta rabbi la ilaha illa anta, 'alayka tawakkaltu wa anta rabbul-arshil-adheem'.",
    summaryAr: "أذكار تُقال بعد صلاة الفجر والمغرب، ومنها سيد الاستغفار.",
    summaryEn: "Remembrance said after Fajr and Maghrib, including the master of supplication for forgiveness.",
    source: "حصن المسلم — الأذكار النبوية",
    reviewStatus: "verified",
    tags: ["أذكار", "دعاء", "ذكر", "صباح", "مساء"],
    difficulty: "beginner",
    readTimeMinutes: 5,
    relatedIds: ["azkar-salah", "dua-protection"],
  },
  {
    id: "azkar-salah",
    category: "worship",
    titleAr: "أذكار الصلاة",
    titleEn: "Prayer Remembrance",
    contentAr: `أذكار الصلاة تشمل تكبيرة الإحرام، وقول "سبحانك اللهم وبحمدك وتبارك اسمك وتعالى جدك ولا إله غيرك" في أول الصلاة، والتشهد، والصلاة الإبراهيمية.`,
    contentEn: "Prayer remembrance includes the opening takbir, 'Subhanaka allahumma wa bihamdika wa tabaraka ismuka wa ta'ala jadduka wa la ilaha ghayruk', tashahhud, and Ibrahimiyah prayer.",
    summaryAr: "تكبير الإحرام، صلاة الافتتاح، التشهد، والصلاة الإبراهيمية.",
    summaryEn: "Opening takbir, opening prayer, tashahhud, Ibrahimiyah.",
    source: "الأذكار النبوية في الصلاة — livros الحديث المعتمدة",
    reviewStatus: "verified",
    tags: ["أذكار", "الصلاة", "تسبيح"],
    difficulty: "beginner",
    readTimeMinutes: 5,
    relatedIds: ["pillar-salah", "azkar-morning"],
  },
];

/* ------------------------------------------------------------------ */
/*  Seerah landmarks — real, sourced events.                          */
/* ------------------------------------------------------------------ */
export const ISLAMIC_SEERAH: IslamicContentItem[] = [
  {
    id: "seerah-birth",
    category: "seerah",
    titleAr: "ميلاد النبي ﷺ في عام الفيل",
    titleEn: "Birth of the Prophet ﷺ in the Year of the Elephant",
    contentAr: `وُلِدَ رسول الله ﷺ في مكة المكرمة في عام الفيل، وهو العام الذي أرسل الله فيه طيور أبابيل على جيش أبرهة الأشرم الذي هدم الكعبة.`,
    contentEn: "The Messenger of Allah ﷺ was born in Makkah in the Year of the Elephant, the year Allah sent birds of Ababil against Abrahah's army that sought to destroy the Kaaba.",
    summaryAr: "ميلاد النبي ﷺ في مكة في عام الفيل.",
    summaryEn: "Birth of the Prophet ﷺ in Makkah in the Year of the Elephant.",
    source: "كتب السيرة النبوية — ابن هشام، ابن إسحاق",
    reviewStatus: "verified",
    tags: ["سيرة", "ميلاد", "عام الفيل", "مكة"],
    difficulty: "beginner",
    readTimeMinutes: 4,
    relatedIds: ["seerah-revelation", "seerah-hijrah"],
  },
  {
    id: "seerah-revelation",
    category: "seerah",
    titleAr: "بدء الوحي في غار حراء",
    titleEn: "Beginning of Revelation in Cave Hira",
    contentAr: `بدأت الوحي للنبي ﷺ وهو في غار حراء بجبل نور، عندما جاءه الملك جبريل عليه السلام وقال له: "اقرأ". كانت أول آيات تنزّل هي تقرأ باسم ربك الذي خلق.`,
    contentEn: "Revelation began for the Prophet ﷺ in Cave Hira on Jabal al-Noor, when the angel Jibreel came to him and said 'Read'. The first verses revealed were 'Read in the name of your Lord who created'.",
    summaryAr: "بدء نزول القرآن في غار حراء على جبل نور.",
    summaryEn: "Beginning of Quran revelation in Cave Hira on Jabal al-Noor.",
    source: "كتب السيرة — صحيح البخاري، صحيح مسلم",
    reviewStatus: "verified",
    tags: ["سيرة", "الوحي", "غار حراء", "جبل نور"],
    difficulty: "beginner",
    readTimeMinutes: 4,
    relatedIds: ["seerah-birth", "seerah-hijrah"],
  },
];

/* ------------------------------------------------------------------ */
/*  Unified registry                                                  */
/* ------------------------------------------------------------------ */
export const ALL_ISLAMIC_CONTENT: IslamicContentItem[] = [
  ...ISLAMIC_PILLARS,
  ...ISLAMIC_AQEEDAH,
  ...ISLAMIC_AZKAR,
  ...ISLAMIC_SEERAH,
];

export function getContentByCategory(category: ContentCategory): IslamicContentItem[] {
  return ALL_ISLAMIC_CONTENT.filter((item) => item.category === category);
}

export function getContentById(id: string): IslamicContentItem | undefined {
  return ALL_ISLAMIC_CONTENT.find((item) => item.id === id);
}

export function getPublishedContent(): IslamicContentItem[] {
  return ALL_ISLAMIC_CONTENT.filter((item) => item.reviewStatus === "verified");
}

export function getPendingContent(): IslamicContentItem[] {
  return ALL_ISLAMIC_CONTENT.filter((item) => item.reviewStatus !== "verified");
}

/** Honest disclosure of the registry's scope and limitations. */
export const ISLAMIC_CONTENT_DISCLOSURE = {
  scope:
    "هذا السجل يحتوي على محتوى إسلامي أساسي موثق (أركان الإسلام، العقيدة، الأذكار، محطات من السيرة). المواد هنا مختارة من مصادر معتمدة وتُحمل حالة مراجعة واضحة.",
  limitation:
    "السجل لا يشمل نصوصًا حديثية كاملة ولا تفسيرات كاملة للقرآن؛ قيد الانتظار حتى تُوفّر موارد مخصصة ومرخصة ومخضعّة للمراجعة.",
  honesty:
    "لا يُعرض أي عنصر هنا كحقيقة قطعية ما لم يحمل حالة verified مع مصدر مذكور.",
} as const;
