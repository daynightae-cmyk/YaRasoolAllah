/**
 * «بداية الطريق» — the seven-station beginner path (B18).
 *
 * Content is deliberately short, plain and non-scholarly: this is an
 * orientation map for a new Muslim / beginner family, not a fatwa. The
 * Qur'anic surahs used by the stations are fetched from the governed Tanzil
 * corpus at runtime, never written here.
 */

export interface BeginnerStation {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  bullets: readonly string[];
  link?: { href: string; label: string };
}

export const BEGINNER_STATIONS: readonly BeginnerStation[] = [
  {
    id: "shahada",
    order: 1,
    title: "معنى الشهادتين",
    subtitle: "أول خطوة في الإسلام",
    bullets: [
      "الشهادتان: «لا إله إلا الله، محمد رسول الله».",
      "معناها: لا معبود بحق إلا الله، وأن محمدًا ﷺ رسول الله.",
      "تنطقها بلسانك مع تصديق القلب والعمل بمقتضاها.",
    ],
  },
  {
    id: "taharah",
    order: 2,
    title: "الطهارة",
    subtitle: "الوضوء قبل الصلاة",
    bullets: [
      "الوضوء شرط لصحة الصلاة، ويُبدَأ بالنية.",
      "غسل الكفين، ثم المضمضة، ثم الاستنشاق، ثم غسل الوجه.",
      "غسل اليدين إلى المرفقين، ثم مسح الرأس، ثم غسل الرجلين إلى الكعبين.",
    ],
    link: { href: "/mihrab/service/prayer", label: "خطوات الوضوء الكاملة" },
  },
  {
    id: "salah",
    order: 3,
    title: "الصلاة",
    subtitle: "الصلوات الخمس اليومية",
    bullets: [
      "الصلوات الخمس: الفجر، الظهر، العصر، المغرب، العشاء.",
      "تبدأ بتكبيرة الإحرام، وفيها الركوع والسجود والتشهد والتسليم.",
      "تُقرأ الفاتحة في كل ركعة، ويُطمأن في كل حركة.",
    ],
    link: { href: "/mihrab/service/prayer", label: "طريق الصلاة خطوة بخطوة" },
  },
  {
    id: "letters",
    order: 4,
    title: "الحروف العربية",
    subtitle: "أبجدية القراءة",
    bullets: [
      "عدد الحروف العربية ثمانية وعشرون حرفًا، تُقرأ من اليمين إلى اليسار.",
      "تعلّم شكل الحرف في أول الكلمة ووسطها وآخرها.",
      "الحرف مع الحركة (الفتحة والضمة والكسرة) هو أول مفاتيح القراءة.",
    ],
  },
  {
    id: "short-surahs",
    order: 5,
    title: "أقصر السور",
    subtitle: "الفاتحة والمعوذات والقصار",
    bullets: [
      "ابدأ بالفاتحة ثم الإخلاص والفلق والناس.",
      "الكوثر والنصر والعصر سور قصيرة يسهل حفظها.",
      "اقرأ كل سورة من المصحف الموثق بعد سماعها.",
    ],
    link: { href: "/quran", label: "افتح المصحف" },
  },
  {
    id: "adhkar",
    order: 6,
    title: "الأذكار",
    subtitle: "ذكر الله في اليوم",
    bullets: [
      "أذكار الصباح والمساء من آيات القرآن الثابتة.",
      "آية الكرسي والمعوذات قبل النوم.",
      "المداومة على الذكر القليل خير من الكثير المنقطع.",
    ],
    link: { href: "/mihrab/fortress/shield", label: "درع النور اليومي" },
  },
  {
    id: "akhlaq",
    order: 7,
    title: "أخلاق المسلم",
    subtitle: "منظومة القيم",
    bullets: [
      "الصدق والأمانة في القول والعمل.",
      "الرحمة واللين مع الناس، وبر الوالدين.",
      "المحافظة على الصلاة وحسن المعاملة.",
    ],
  },
] as const;

export interface GlossaryTerm {
  term: string;
  definition: string;
}

export const BEGINNER_GLOSSARY: readonly GlossaryTerm[] = [
  { term: "الإيمان", definition: "التصديق بالله وملائكته وكتبه ورسله واليوم الآخر والقدر خيره وشره." },
  { term: "الإسلام", definition: "الاستسلام لله بالتوحيد، والانقياد له بالطاعة، والبراءة من الشرك وأهله." },
  { term: "الصلاة", definition: "عبادة ذات أقوال وأفعال مخصوصة، تُقام في أوقات معلومة." },
  { term: "الزكاة", definition: "حق واجب في المال يُؤدَّى لمستحقيه عند بلوغ النصاب." },
  { term: "الصيام", definition: "الامتناع عن المفطرات من الفجر إلى المغرب بنية." },
  { term: "الحج", definition: "قصد بيت الله الحرام لأداء المناسك في زمن مخصوص." },
  { term: "القرآن", definition: "كلام الله المنزّل على نبيه ﷺ، يُقرأ ويُتعبَّد بتلاوته." },
  { term: "السنة", definition: "ما ورد عن النبي ﷺ من قول أو فعل أو تقرير." },
  { term: "الوضوء", definition: "طهارة مخصوصة بالماء أعضاءً معلومة، شرط لصحة الصلاة." },
  { term: "التشهد", definition: "قول «التحيات لله…» في الجلسة الأخيرة من الصلاة." },
  { term: "الركوع", definition: "الانحناء في الصلاة مع وضع اليدين على الركبتين." },
  { term: "السجود", definition: "وضع الجبهة والأنف على الأرض في الصلاة." },
] as const;

export interface BeginnerFaq {
  question: string;
  answer: string;
}

export const BEGINNER_FAQS: readonly BeginnerFaq[] = [
  {
    question: "كيف أبدأ بتعلم الإسلام؟",
    answer: "ابدأ بالشهادتين ثم تعلم الطهارة والصلاة، وتدرّج مع خطوات «بداية الطريق» واظفر بمعلم أو جهة موثوقة لمساعدتك.",
  },
  {
    question: "ما هي أركان الإسلام؟",
    answer: "خمسة: شهادة أن لا إله إلا الله وأن محمدًا رسول الله، وإقام الصلاة، وإيتاء الزكاة، وصوم رمضان، وحج البيت لمن استطاع إليه سبيلًا.",
  },
  {
    question: "ماذا أفعل في حال نسيان الصلاة؟",
    answer: "من نسي صلاة أو نام عنها فليصلها إذا ذكرها؛ فقد قال النبي ﷺ: «من نسي صلاة فليصلها إذا ذكرها».",
  },
  {
    question: "كيف أتعلم قراءة القرآن؟",
    answer: "ابدأ بالحروف العربية ثم أقصر السور، واسمَع التلاوة أكثر من مرة، واستعن بمصحف موثق أو معلم مجاز.",
  },
  {
    question: "أين أجد أجوبة موثوقة لأسئلتي؟",
    answer: "ارجع إلى جهات الإفتاء المعتمدة في بلدك، ولا تؤخذ الأحكام من مصادر غير معروفة.",
  },
] as const;

export const ARABIC_LETTERS = [
  "ا", "ب", "ت", "ث", "ج", "ح", "خ", "د", "ذ", "ر", "ز", "س", "ش", "ص",
  "ض", "ط", "ظ", "ع", "غ", "ف", "ق", "ك", "ل", "م", "ن", "ه", "و", "ي",
] as const;

export const SHORT_SURAHS = [
  { number: 1, name: "الفاتحة" },
  { number: 112, name: "الإخلاص" },
  { number: 113, name: "الفلق" },
  { number: 114, name: "الناس" },
  { number: 108, name: "الكوثر" },
  { number: 110, name: "النصر" },
] as const;