import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  BookOpen,
  Heart,
  Home,
  Briefcase,
  GraduationCap,
  Users,
  ShieldCheck,
  Scale,
  Star,
  Sparkles,
  Check,
} from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";
import styles from "./WomenInIslamPage.module.css";

const CATEGORIES = [
  { id: "all", label: "كل المحاور", icon: Star, color: "gold" },
  { id: "rights", label: "الحقوق", icon: Scale, color: "emerald" },
  { id: "worship", label: "العبادات", icon: Heart, color: "blue" },
  { id: "family", label: "الأسرة", icon: Home, color: "green" },
  { id: "work", label: "العمل", icon: Briefcase, color: "purple" },
  { id: "education", label: "التعليم", icon: GraduationCap, color: "orange" },
  { id: "social", label: "المجتمع", icon: Users, color: "cyan" },
] as const;

type CategoryId = typeof CATEGORIES[number]["id"];

const FAQ_DATA: {
  id: string;
  question: string;
  answer: string;
  category: Exclude<CategoryId, "all">;
  tags: string[];
  difficulty: "basic" | "intermediate" | "advanced";
  sourceRef: string;
  reviewNote: string;
}[] = [
  {
    id: "rights-1",
    question: "ما هي حقوق المرأة في الإسلام؟",
    answer: `الإسلام كرم المرأة وأعطاها حقوقاً شاملة في جميع جوانب الحياة:

**الحقوق الدينية:**
- حق التعبد والتقرب إلى الله
- حق طلب العلم الشرعي
- حق أداء فريضة الحج
- المساواة في الثواب والعقاب

**الحقوق الاجتماعية:**
- حق الاحترام والتكريم
- حق العدل والمساواة في المعاملة
- حق الحماية والأمان
- حق التعبير عن الرأي

**الحقوق الاقتصادية:**
- حق الملكية والتصرف في المال
- حق العمل والكسب الحلال
- حق الميراث
- حق المهر والنفقة

**الحقوق الأسرية:**
- حق اختيار الزوج
- حق المعاملة بالمعروف
- حق التربية والتعليم
- حق الرعاية والحماية`,
    category: "rights",
    tags: ["حقوق", "كرامة", "مساواة"],
    difficulty: "basic",
    sourceRef: "القرآن الكريم (سورة النساء، سورة البقرة)، صحيح البخاري، صحيح مسلم، كتب الفقه",
    reviewNote: "حقوق مقررة بالنصوص الشرعية، التفاصيل في كتب الفقه والأحوال الشخصية."
  },
  {
    id: "worship-1",
    question: "هل تختلف العبادات للمرأة عن الرجل؟",
    answer: `أصل العبادات واحد للرجل والمرأة، مع بعض الاختلافات المراعية لطبيعة المرأة:

**الصلاة:**
- نفس الأحكام مع مراعاة أحوال الحيض والنفاس
- يسن للمرأة الصلاة في بيتها أفضل من المسجد
- يجوز لها إمامة النساء فقط

**الصوم:**
- نفس أحكام الرجل مع الإعفاء أثناء الحيض والنفاس
- تقضي الأيام المفطرة بعد الطهر
- يسن لها الإكثار من الصوم المستحب

**الحج:**
- نفس المناسك مع وجوب المحرم للسفر
- الاشتراط في الإحرام جائز عند الحاجة
- لا تكشف وجهها أثناء الإحرام أمام الأجانب

**الزكاة:**
- نفس الأحكام، وتخرج زكاة مالها بنفسها
- يجوز إخراجها عن طريق وليها أو زوجها بإذنها`,
    category: "worship",
    tags: ["عبادة", "صلاة", "صوم", "حج"],
    difficulty: "intermediate",
    sourceRef: "صحيح البخاري، صحيح مسلم، كتب الفقه (أحكام النساء)",
    reviewNote: "أحكام فقهية موثقة، الاختلافات مبنية على نصوص شرعية صريحة."
  },
  {
    id: "family-1",
    question: "ما هو دور المرأة في الأسرة المسلمة؟",
    answer: `المرأة لها دور محوري في بناء الأسرة المسلمة:

**كزوجة:**
- شريكة في بناء البيت المسلم
- مؤتمنة على راحة الزوج وسعادته
- محافظة على عرض الزوج وماله
- مطيعة في المعروف غير العاصي

**كأم:**
- مربية الأجيال ومدرستهم الأولى
- مسؤولة عن التربية الدينية والأخلاقية
- قدوة في السلوك والأخلاق
- الجنة تحت أقدامها كما قال الرسول ﷺ

**كابنة:**
- برة بوالديها ومطيعة لهما
- معينة لأسرتها في الخير
- محافظة على سمعة العائلة
- قدوة لإخوتها الصغار

**في إدارة البيت:**
- تنظيم شؤون المنزل
- تربية الأطفال وتعليمهم
- إدارة الميزانية بحكمة
- خلق جو من السكينة والمودة`,
    category: "family",
    tags: ["أسرة", "زوجة", "أم", "تربية"],
    difficulty: "basic",
    sourceRef: "القرآن الكريم (سورة النساء، سورة النور)، صحيح البخاري، صحيح مسلم",
    reviewNote: "أدوار أسرية مقررة شرعاً، التطبيق المعاصر يختلف باختلاف الظروف."
  },
  {
    id: "work-1",
    question: "هل يحق للمرأة العمل في الإسلام؟",
    answer: `نعم، يحق للمرأة العمل في الإسلام بضوابط شرعية:

**المبدأ العام:**
- الأصل جواز عمل المرأة إذا احتاجت أو أرادت
- بشرط عدم إهمال واجباتها الأساسية
- مع مراعاة الضوابط الشرعية

**الضوابط المطلوبة:**
- العمل في مجال مناسب لطبيعتها
- الالتزام بالحجاب والآداب الإسلامية
- تجنب الخلوة والاختلاط المحرم
- عدم السفر بدون محرم للمسافات الطويلة

**الأعمال المناسبة:**
- التعليم والتربية
- الطب وخاصة للنساء والأطفال
- العمل الخيري والاجتماعي
- الأعمال المنزلية والحرفية
- الأعمال الإدارية المناسبة

**حقوقها في العمل:**
- المساواة في الأجر عند تساوي العمل
- الحصول على إجازة الأمومة
- توفير بيئة عمل مناسبة
- احترام خصوصيتها وكرامتها`,
    category: "work",
    tags: ["عمل", "مهنة", "ضوابط"],
    difficulty: "intermediate",
    sourceRef: "القرآن الكريم، السنة النبوية، قرارات المجامع الفقهية المعاصرة",
    reviewNote: "موضوع معاصر — الضوابط من الاجتهاد الفقهي المعاصر، راجع الفتوى المحلية."
  },
  {
    id: "education-1",
    question: "ما هو موقف الإسلام من تعليم المرأة؟",
    answer: `الإسلام يحث على تعليم المرأة ويعتبره حقاً وواجباً:

**الأدلة الشرعية:**
- "طلب العلم فريضة على كل مسلم ومسلمة"
- القرآن لم يفرق بين الرجل والمرأة في طلب العلم
- الصحابيات كن يتعلمن ويعلمن

**أنواع العلوم المطلوبة:**
- العلوم الشرعية (فرض عين)
- علوم الحياة والطب والتربية
- المهارات النافعة للمجتمع
- العلوم التي تحتاجها في دورها

**حقها في التعليم:**
- من الطفولة حتى الكبر
- في جميع مراحل التعليم
- بالطريقة المناسبة لطبيعتها
- مع مراعاة الضوابط الشرعية

**دورها في التعليم:**
- تعليم أطفالها وتربيتهم
- تعليم النساء الأخريات
- نشر العلم النافع في المجتمع
- القدوة في السلوك العلمي`,
    category: "education",
    tags: ["تعليم", "علم", "تربية"],
    difficulty: "basic",
    sourceRef: "القرآن الكريم، صحيح البخاري (طلب العلم فريضة)، سير الصحابيات",
    reviewNote: "الحث على العلم عام للرجال والنساء، التفاصيل في كتب التربية الإسلامية."
  },
  {
    id: "social-1",
    question: "كيف تشارك المرأة في المجتمع إسلامياً؟",
    answer: `المرأة شريك فعال في بناء المجتمع المسلم:

**المشاركة الاجتماعية:**
- الأمر بالمعروف والنهي عن المنكر
- المشاركة في الأعمال الخيرية
- رعاية الأيتام والأرامل
- خدمة الجاليات المسلمة

**المشاركة الاقتصادية:**
- الاستثمار والتجارة الحلال
- دعم المشاريع النافعة
- المساهمة في التنمية
- إدارة الأوقاف النسائية

**المشاركة السياسية والدعوية:**
- النصح للحكام والأمراء
- الدعوة إلى الله بالحكمة
- المشاركة في الشورى المجتمعية
- الدفاع عن حقوق المستضعفين

**الضوابط العامة:**
- الالتزام بالحجاب الشرعي
- تجنب الاختلاط المحرم
- مراعاة الضوابط في الأماكن العامة
- التوازن بين الواجبات الأسرية والمجتمعية`,
    category: "social",
    tags: ["مجتمع", "دعوة", "تنمية"],
    difficulty: "intermediate",
    sourceRef: "القرآن الكريم (سورة التوبة: 71)، سيرة الصحابيات، كتب التاريخ الإسلامي",
    reviewNote: "مشاركة تاريخية موثقة، التطبيق المعاصر يخضع للضوابط الشرعية."
  }
];

function getCategoryIcon(cat: CategoryId) {
  switch (cat) {
    case "rights": return Scale;
    case "worship": return Heart;
    case "family": return Home;
    case "work": return Briefcase;
    case "education": return GraduationCap;
    case "social": return Users;
    default: return Star;
  }
}

export function WomenInIslamPage() {
  const { recordVisit } = useInstitution((state) => state);
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFAQ, setSelectedFAQ] = useState<typeof FAQ_DATA[0] | null>(null);
  const [readFAQs, setReadFAQs] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("women-islam-read-v1");
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  });

  useEffect(() => {
    recordVisit("/women-in-islam", "المرأة في الإسلام");
  }, [recordVisit]);

  const filteredFAQs = useMemo(() =>
    FAQ_DATA.filter((faq) => {
      if (selectedCategory !== "all" && faq.category !== selectedCategory) return false;
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        faq.question.toLowerCase().includes(q) ||
        faq.answer.toLowerCase().includes(q) ||
        faq.tags.some((t) => t.toLowerCase().includes(q))
      );
    }),
    [selectedCategory, searchQuery]
  );

  const toggleRead = (id: string) => {
    setReadFAQs((current) => {
      const next = current.includes(id)
        ? current.filter((v) => v !== id)
        : [...current, id];
      try {
        localStorage.setItem("women-islam-read-v1", JSON.stringify(next));
      } catch { /* storage unavailable */ }
      return next;
    });
  };

  const totalRead = readFAQs.length;
  const totalFAQs = FAQ_DATA.length;
  const percent = totalFAQs > 0 ? Math.round((totalRead / totalFAQs) * 100) : 0;

  return (
    <div className={styles.page} data-visual="women-in-islam">
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kick}><ShieldCheck size={15} aria-hidden="true" /> المرأة في الإسلام</p>
          <h1>حقوق، أدوار، ومشاركة</h1>
          <p className={styles.lead}>
            إجابات موثقة بالقرآن والسنة والفقه المعتبر — كل محور يفتح تفصيلاً بمصادره وحالة مراجعته.
          </p>
          <div className={styles.progressLine} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <div className={styles.progressTrack}><span style={{ width: `${percent}%` }} /></div>
            <span>{totalRead} / {totalFAQs} — {percent}%</span>
          </div>
        </div>
        <div className={styles.heroArt} aria-hidden>
          <img src={worldPlateForWing("practice").plate} alt="" />
          <div className={styles.heroShade} />
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.toolbar}>
          <div className={styles.searchBox}>
            <Sparkles size={16} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث في الأسئلة..."
              aria-label="البحث في الأسئلة"
            />
          </div>
          <div className={styles.categoryChips} role="group" aria-label="تصفية حسب المحور">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`${styles.chip} ${selectedCategory === cat.id ? styles.chipActive : ""} ${styles[cat.color]}`}
                onClick={() => setSelectedCategory(cat.id)}
                aria-pressed={selectedCategory === cat.id}
              >
                <cat.icon size={14} aria-hidden="true" />
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <section className={styles.faqGrid} aria-label="أسئلة وأجوبة">
          {filteredFAQs.length === 0 ? (
            <p className={styles.empty}>لا توجد أسئلة مطابقة للتصفية الحالية.</p>
          ) : (
            filteredFAQs.map((faq) => (
              <article
                key={faq.id}
                className={`${styles.faqCard} ${styles[faq.category]} ${readFAQs.includes(faq.id) ? styles.read : ""} ${styles[faq.difficulty]}`}
                onClick={() => setSelectedFAQ(faq)}
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedFAQ(faq); }}}
              >
                <header className={styles.faqHeader}>
                  <span className={`${styles.categoryBadge} ${styles[faq.category]}`}>
                    {(() => { const Icon = getCategoryIcon(faq.category); return <Icon size={12} aria-hidden="true" />; })()}
                    {CATEGORIES.find(c => c.id === faq.category)?.label}
                  </span>
                  <span className={`${styles.difficultyBadge} ${styles[faq.difficulty]}`}>
                    {faq.difficulty === "basic" ? "ميسر" : faq.difficulty === "intermediate" ? "متوسط" : "متقدم"}
                  </span>
                </header>
                <h3 className={styles.faqQuestion}>{faq.question}</h3>
                <div className={styles.faqPreview}>
                  {faq.answer.split("\n\n")[0].slice(0, 200)}…
                </div>
                <footer className={styles.faqFooter}>
                  <span className={readFAQs.includes(faq.id) ? styles.readBadge : styles.unreadBadge}>
                    {readFAQs.includes(faq.id) ? "✓ قرئت" : "اضغط للتفصيل"}
                  </span>
                  <span className={styles.tagList}>
                    {faq.tags.slice(0, 3).map((t, i) => <span key={i} className={styles.tag}>{t}</span>)}
                  </span>
                </footer>
              </article>
            ))
          )}
        </section>

        <section className={styles.noteSection}>
          <p className={styles.note}>
            <ShieldCheck size={14} aria-hidden="true" />
            <strong>محتوى فقهي/تربوي موثق:</strong> الإجابات منقولة من القرآن الكريم، السنة الصحيحة، وكتب الفقه المعتمدة.
            لا تُعرض كفتوى شخصية — راجع أهل العلم في المسائل المستجدة والحالات الخاصة.
          </p>
        </section>
      </main>

      {selectedFAQ && (
        <div className={styles.overlay} onClick={() => setSelectedFAQ(null)} role="dialog" aria-modal="true" aria-labelledby="faq-detail-title">
          <article className={styles.detailCard}>
            <header className={styles.detailHeader}>
              <div className={styles.detailBadges}>
                <span className={`${styles.categoryBadge} ${styles[selectedFAQ.category]}`}>
                  {(() => { const Icon = getCategoryIcon(selectedFAQ.category); return <Icon size={12} aria-hidden="true" />; })()}
                  {CATEGORIES.find(c => c.id === selectedFAQ.category)?.label}
                </span>
                <span className={`${styles.difficultyBadge} ${styles[selectedFAQ.difficulty]}`}>
                  {selectedFAQ.difficulty === "basic" ? "ميسر" : selectedFAQ.difficulty === "intermediate" ? "متوسط" : "متقدم"}
                </span>
              </div>
              <h2 id="faq-detail-title" className={styles.detailTitle}>{selectedFAQ.question}</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setSelectedFAQ(null)} aria-label="إغلاق">✕</button>
            </header>

            <div className={styles.detailContent}>
              <section className={styles.detailSection}>
                <h3><BookOpen size={14} aria-hidden="true" /> الإجابة</h3>
                <div className={styles.detailAnswer}>
                  {selectedFAQ.answer.split("\n\n").map((para, i) => <p key={i}>{para}</p>)}
                </div>
              </section>

              <section className={styles.detailSection}>
                <h3><ShieldCheck size={14} aria-hidden="true" /> المصادر وحالة المراجعة</h3>
                <p className={styles.sourceRef}>{selectedFAQ.sourceRef}</p>
                <p className={styles.reviewNote}>{selectedFAQ.reviewNote}</p>
              </section>
            </div>

            <footer className={styles.detailFooter}>
              <button
                type="button"
                className={`${styles.markBtn} ${readFAQs.includes(selectedFAQ.id) ? styles.marked : ""}`}
                onClick={() => toggleRead(selectedFAQ.id)}
              >
                <Check size={14} aria-hidden="true" />
                {readFAQs.includes(selectedFAQ.id) ? "تمت القراءة" : "علِّم كمقروء"}
              </button>
            </footer>
          </article>
        </div>
      )}
    </div>
  );
}