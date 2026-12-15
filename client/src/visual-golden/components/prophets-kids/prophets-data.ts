/**
 * World 02 — قصص الأنبياء للأطفال: «مسار الأنبياء».
 *
 * بطاقات قصص الأنبياء من القرآن الكريم. كل بطاقة:
 * - اسم النبي (نص فقط — لا صورة ولا تجسيد)
 * - أيقونة مجردة من الطبيعة/الأشياء (لا إنسان)
 * - ملخص موجز منstory الواردة في القرآن الكريم
 * - عبرة للطفل
 *
 * إسناد: قصص الأنبياء كما وردت في القرآن الكريم (مصدر ديني عام).
 * النص هنا ملخص تربوي للأطفال، ولا يدّعي نقل آية حرفية إلا ما هو مُشار إليه.
 * لا تجسيد للنبي محمد ﷺ ولا لأي نبي/صحابي —符合政策 العلامة التجارية.
 */

export type ProphetStory = {
  id: string;
  nameAr: string;
  nameEn: string;
  eraAr: string;
  summaryAr: string;
  lessonAr: string;
  /** abstract icon key from lucide-react (no human figure). */
  iconKey:
    | "Mountain"
    | "Ship"
    | "Tree"
    | "Star"
    | "Sun"
    | "Moon"
    | "Cloud"
    | "Wind"
    | "Compass"
    | "BookOpen"
    | "Shield"
    | "PalmTree";
  color: string;
};

export const PROPHET_STORIES: ProphetStory[] = [
  {
    id: "nuh",
    nameAr: "نوح",
    nameEn: "Nuh (Noah)",
    eraAr: "عصر الطوفان",
    summaryAr:
      "بعث الله نوحًا إلى قومه يدعوهم إلى عبادة الله alone، فلبث فيهم ألفي سنة إلا خمسين يدعوهم بالليل والنهار. آمن به قليل منهم، وبنى السفينة بأمر الله، وجرى الماء بالطوفان على من كفر، ونجى من ركب السفينة معه.",
    lessonAr: "الصبر على الدعاء والثقة بنجاة الله للمؤمنين.",
    iconKey: "Ship",
    color: "from-blue-400 to-blue-600",
  },
  {
    id: "ibrahim",
    nameAr: "إبراهيم",
    nameEn: "Ibrahim (Abraham)",
    eraAr: "عصر التوحيد",
    summaryAr:
      "أبى إبراهيم عبادة الأوثان التي ينحتها قومه، وكسرها وسألهم: هل تنفعكم أم تضرّكم؟ أُلقي في النار فجعلها الله عليه بردًا وسلامًا، ونجاه الله من الكيد، وجعله إمامًا للناس.",
    lessonAr: "الثقة بالله في كل أمر، وعدم الخوف منصار الظالمين.",
    iconKey: "Sun",
    color: "from-amber-300 to-orange-500",
  },
  {
    id: "musa",
    nameAr: "موسى",
    nameEn: "Musa (Moses)",
    eraAr: "عصر بني إسرائيل",
    summaryAr:
      "كلّم الله موسى على الطور، وأعطاه اليد البيضاء والقضيب، وأرسله إلى فرعون يدعو إلى عبادة الله. فشق البحر لنا، ونجى موسى ومن آمن معه، وأغرق فرعون وجنوده.",
    lessonAr: "النصر من عند الله لا بالعدد والعدة، والتوكل على الله مع الأخذ بالأسباب.",
    iconKey: "Mountain",
    color: "from-emerald-300 to-emerald-500",
  },
  {
    id: "isa",
    nameAr: "عيسى",
    nameEn: "Isa (Jesus)",
    eraAr: "عصر بني إسرائيل",
    summaryAr:
      "أيد الله عيسى بالروح القدس، فبرئ الأكمه والأبرص وأحيا الموتى بإذن الله، وأمه مريم الصادقة-te. رُفع إلى الله ولم يُصلب ولا يُقتل.",
    lessonAr: "الشفاء والمعجزة بإذن الله فقط، وبر الوالدين وخاصة الأم.",
    iconKey: "Tree",
    color: "from-green-300 to-green-500",
  },
  {
    id: "yunus",
    nameAr: "يونس",
    nameEn: "Yunus (Jonah)",
    eraAr: "عصر نينوى",
    summaryAr:
      "بعث يونس إلى قوم نينوى، فأعرضوا عنه، فخرج مغاضبًا فابتلعه الحوت، فنادى في الظلمات: لا إله إلا أنت سبحانك إني كنت من الظالمين، فاستجاب له الله ونجاه.",
    lessonAr: "لا ييأس المسلم من رحمة الله مهما ضاق به الحال، والتوبة تقبل في كل وقت.",
    iconKey: "Cloud",
    color: "from-slate-400 to-slate-600",
  },
  {
    id: "saleh",
    nameAr: "صالح",
    nameEn: "Saleh",
    eraAr: "عصر ثمود",
    summaryAr:
      "بعث صالح إلى ثمود يدعوهم إلى الله، فأRequestedوا آلة الناقة، فأتى لهم بها من الصخر، فأعقروها، فأخذتهم الصيقة ف devenوا كهيهم الذاهبين.",
    lessonAr: "احترام آيات الله وحيواناته، وعاقبة التكذيب severe.",
    iconKey: "PalmTree",
    color: "from-amber-200 to-amber-500",
  },
  {
    id: "lut",
    nameAr: "لوط",
    nameEn: "Lut (Lot)",
    eraAr: "عصر سدوم",
    summaryAr:
      "بعث لوط إلى قومه ينهاهم عن الفاحشة، فآمن به أفراد من آل بيته فقط، وأُنجي هو ومن آمن معه قبل أن تُرفع القرية وتُطرّق بالحجارة من طين مسوم.",
    lessonAr: "الابتعاد عن المعصية والأمر بالمعروف والنهي عن المنكر بالحكمة.",
    iconKey: "Compass",
    color: "from-purple-300 to-purple-500",
  },
  {
    id: "shuayb",
    nameAr: "شعيب",
    nameEn: "Shuayb",
    eraAr: "عصر مدين",
    summaryAr:
      "بعث شعيب إلى مدين يدعوهم إلى عبادة الله وإتمام المكيال والميزان بالقسط، فبخلوا واظلموا، فأخذتهم الرجفة فصبحوا في ديارهم جاثمين.",
    lessonAr: "العدل في المعاملة وعدم الغش في المكيال والميزان.",
    iconKey: "Shield",
    color: "from-pink-300 to-rose-500",
  },
];

export function storyById(id: string): ProphetStory | undefined {
  return PROPHET_STORIES.find((s) => s.id === id);
}

export const PROPHETS_ATTRIBUTION = {
  provider: "القرآن الكريم",
  noteAr:
    "قصص الأنبياء كما وردت في القرآن الكريم — ملخص تربوي للأطفال.",
  disclaimerAr:
    "هذا النص ملخص للأطفال ولا يدّعي نقل آية كريمة حرفية؛ للمراجعة من جهة أهل الاختصاص قبل النشر للعامة.",
};
