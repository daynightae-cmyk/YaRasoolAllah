import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  BookOpen,
  Check,
  CircleDot,
  Compass,
  Footprints,
  HeartHandshake,
  MoonStar,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Target,
} from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";
import styles from "./FivePillarsPage.module.css";

const PILLAR_DATA: {
  id: string;
  titleAr: string;
  titleEn: string;
  arabicName: string;
  descriptionAr: string;
  importanceAr: string;
  conditionsAr: string[];
  benefitsAr: string[];
  commonMistakesAr: string[];
  detailedContentAr: string;
  icon: typeof Star;
  color: "emerald" | "blue" | "green" | "purple" | "orange";
  sourceRef: string;
  reviewNote: string;
}[] = [
  {
    id: "shahada",
    titleAr: "الشهادة",
    titleEn: "Declaration of Faith",
    arabicName: "لا إله إلا الله محمد رسول الله",
    descriptionAr: "شهادة أن لا إله إلا الله وأن محمداً رسول الله",
    importanceAr: "الشهادة هي أساس الإسلام وبوابة الدخول فيه، وهي إقرار بوحدانية الله وبرسالة محمد صلى الله عليه وسلم",
    conditionsAr: [
      "العلم بمعناها",
      "اليقين التام",
      "القبول والانقياد",
      "الإخلاص في النطق بها",
      "الصدق",
      "المحبة لها ولمقتضاها",
      "الانقياد لمدلولها"
    ],
    benefitsAr: [
      "تحقيق التوحيد الخالص لله",
      "الخروج من الشرك إلى التوحيد",
      "دخول الإسلام والجنة",
      "تكفير الذنوب السابقة",
      "الأمان من النار"
    ],
    commonMistakesAr: [
      "النطق بها دون فهم معناها",
      "عدم العمل بمقتضاها",
      "الشرك الأصغر في الأعمال",
      "التساهل في التوحيد"
    ],
    detailedContentAr: `الشهادة هي الركن الأول من أركان الإسلام، وهي قول: "لا إله إلا الله، محمد رسول الله".

معنى "لا إله إلا الله":
نفي الألوهية عن كل ما سوى الله، وإثباتها لله وحده لا شريك له. فالله وحده المستحق للعبادة، وكل معبود سواه باطل.

معنى "محمد رسول الله":
الإقرار بأن محمداً صلى الله عليه وسلم عبد الله ورسوله إلى الناس كافة، وأنه خاتم النبيين، ووجوب طاعته فيما أمر، وتصديقه فيما أخبر، واجتناب ما نهى عنه وزجر، وأن لا يُعبد الله إلا بما شرع.

هذه الشهادة هي مفتاح الجنة، ولكن للمفتاح أسنان، فإن كان المفتاح له أسنان فتح، وإلا فلا. وأسنان هذا المفتاح هي شروط الشهادة وأعمال الإسلام.`,
    icon: Star,
    color: "emerald",
    sourceRef: "القرآن الكريم، صحيح البخاري، صحيح مسلم، كتب العقيدة",
    reviewNote: "محتوى عقائدي موثق من المصادر الأساسية، لا ادعاء لاجتهاد جديد."
  },
  {
    id: "salah",
    titleAr: "الصلاة",
    titleEn: "Prayer",
    arabicName: "إقامة الصلاة",
    descriptionAr: "أداء الصلوات الخمس في أوقاتها المحددة",
    importanceAr: "الصلاة عماد الدين وهي الصلة بين العبد وربه، وأول ما يحاسب عليه العبد يوم القيامة",
    conditionsAr: [
      "الطهارة من الحدث",
      "طهارة البدن والثوب والمكان",
      "ستر العورة",
      "دخول الوقت",
      "استقبال القبلة",
      "النية"
    ],
    benefitsAr: [
      "تطهير النفس من الذنوب",
      "الصلة المباشرة مع الله",
      "تنمية الخشوع والتقوى",
      "النهي عن الفحشاء والمنكر",
      "السكينة والطمأنينة"
    ],
    commonMistakesAr: [
      "التساهل في أوقات الصلاة",
      "عدم إتقان الوضوء",
      "السرعة المفرطة في الأداء",
      "عدم الخشوع والحضور",
      "ترك السنن والآداب"
    ],
    detailedContentAr: `الصلاة هي الركن الثاني من أركان الإسلام، وهي أهم الأعمال بعد الشهادتين.

فرضت الصلاة في ليلة الإسراء والمعراج، وهي خمس صلوات في اليوم والليلة: الفجر والظهر والعصر والمغرب والعشاء.

أهمية الصلاة:
- قال رسول الله ﷺ: "العهد الذي بيننا وبينهم الصلاة، فمن تركها فقد كفر"
- هي أول ما يحاسب عليه العبد يوم القيامة
- إذا صلحت صلح سائر العمل، وإذا فسدت فسد سائر العمل

آداب الصلاة:
- التبكير إلى الصلاة
- الطهارة الكاملة
- التوجه للقبلة
- الخشوع والحضور مع الله
- قراءة القرآن بتدبر
- الدعاء في السجود والتشهد`,
    icon: Footprints,
    color: "blue",
    sourceRef: "صحيح البخاري، صحيح مسلم، كتب الفقه",
    reviewNote: "أحكام فقهية من المصادر المعتمدة، لا فتوى جديدة."
  },
  {
    id: "zakat",
    titleAr: "الزكاة",
    titleEn: "Alms",
    arabicName: "إيتاء الزكاة",
    descriptionAr: "إخراج حق الله في المال للمستحقين",
    importanceAr: "الزكاة طهارة للمال والنفس، وهي حق الفقراء في أموال الأغنياء",
    conditionsAr: [
      "بلوغ النصاب",
      "حولان الحول",
      "كون المال فاضلاً عن الحاجة الأساسية",
      "كون المال نامياً أو قابلاً للنماء",
      "تمام الملك"
    ],
    benefitsAr: [
      "تطهير المال والنفس",
      "تحقيق التكافل الاجتماعي",
      "محو البركة في المال",
      "علاج أمراض القلوب كالبخل",
      "تقوية الروابط الاجتماعية"
    ],
    commonMistakesAr: [
      "عدم معرفة النصاب الصحيح",
      "التأخير في الإخراج",
      "إخراج الرديء من المال",
      "عدم التحقق من استحقاق المتلقي",
      "المن والأذى بعد الإعطاء"
    ],
    detailedContentAr: `الزكاة هي الركن الثالث من أركان الإسلام، وهي حق مقدر شرعاً في أموال مخصوصة لطائفة مخصوصة في وقت مخصوص.

أنواع الأموال التي تجب فيها الزكاة:
1. النقود (الذهب والفضة والعملات الورقية)
2. عروض التجارة
3. الزروع والثمار
4. الأنعام
5. الركاز والمعادن

النصاب المقدر:
- الذهب: 20 مثقالاً = 85 جراماً تقريباً
- الفضة: 200 درهم = 595 جراماً تقريباً
- العملات: تقوم بنصاب الفضة أو الذهب

المصارف الثمانية (سورة التوبة: 60):
1. الفقراء
2. المساكين
3. العاملون عليها
4. المؤلفة قلوبهم
5. في الرقاب (فك الأسرى)
6. الغارمون
7. في سبيل الله
8. ابن السبيل`,
    icon: HeartHandshake,
    color: "green",
    sourceRef: "القرآن الكريم (سورة التوبة: 60)، صحيح البخاري، صحيح مسلم، كتب الفقه",
    reviewNote: "أحكام فقهية من المصادر المعتمدة، النصاب والأسعار تتغير — راجع الفتوى المعاصرة."
  },
  {
    id: "sawm",
    titleAr: "الصوم",
    titleEn: "Fasting",
    arabicName: "صوم رمضان",
    descriptionAr: "صيام شهر رمضان المبارك",
    importanceAr: "الصوم مدرسة للتقوى والتهذيب، وحصن يحفظ العبد من الشهوات والمعاصي",
    conditionsAr: [
      "الإسلام",
      "البلوغ",
      "العقل",
      "القدرة",
      "الإقامة (للمسافر رخصة)",
      "الطهارة من الحيض والنفاس (للنساء)"
    ],
    benefitsAr: [
      "تحقيق التقوى",
      "تهذيب النفس وكبح الشهوات",
      "الشكر على النعم",
      "المواساة للفقراء",
      "الصحة الجسدية والنفسية"
    ],
    commonMistakesAr: [
      "الإفطار عمداً بلا عذر",
      "الجماع في نهار رمضان",
      "الإكثار من الأكل في السحور والإفطار",
      "إضاعة الوقت في النوم واللهو",
      "الخصام والجدال والكذب"
    ],
    detailedContentAr: `الصوم هو الركن الرابع من أركان الإسلام، فرض في السنة الثانية للهجرة.

أركان الصوم:
1. النية (من الليل لصوم الفرض)
2. الإمساك عن المفطرات من طلوع الفجر إلى غروب الشمس

المفطرات:
- الأكل والشرب عمداً
- الجماع
- الاستمناء
- القيء عمداً
- الحيض والنفاس
- الردة عن الإسلام

المستثنون (لهم الفطر والقضاء):
- المريض الذي يشق عليه الصوم
- المسافر
- الحامل والمرضع إذا خافتا على نفسيهما أو ولديهما
- الشيخ الكبير والعاجز عن الصوم (يفديان بإطعام مسكين عن كل يوم)

أيام النهي عن الصوم:
- يومي العيد (الفطر والأضحى)
- أيام التشريق (11، 12، 13 ذو الحجة) لغير الحاج`,
    icon: MoonStar,
    color: "purple",
    sourceRef: "القرآن الكريم (سورة البقرة: 183-187)، صحيح البخاري، صحيح مسلم، كتب الفقه",
    reviewNote: "أحكام فقهية من المصادر المعتمدة، راجع الفتوى المعاصرة للمسائل المستجدة."
  },
  {
    id: "hajj",
    titleAr: "الحج",
    titleEn: "Pilgrimage",
    arabicName: "حج البيت",
    descriptionAr: "الحج إلى بيت الله الحرام لمن استطاع إليه سبيلاً",
    importanceAr: "الحج ركن الإسلام الأعظم، مؤتمر إسلامي سنوي، وتذكير بيوم الحشر",
    conditionsAr: [
      "الإسلام",
      "البلوغ",
      "العقل",
      "الحرية",
      "الاستطاعة (المالية والبدنية والأمنية)",
      "المحرم للمرأة (في السفر الطويل)"
    ],
    benefitsAr: [
      "تكفير الذنوب",
      "التذكير بيوم الحشر",
      "التعارف والتعاون بين المسلمين",
      "إظهار المساواة والتواضع",
      "الدعاء في مواضع الإجابة"
    ],
    commonMistakesAr: [
      "التكاسل عن الحج مع الاستطاعة",
      "الجهل بأركان الحج وواجباته",
      "الرفث والفسوق والجدال في الحج",
      "إيذاء الحجاج الآخرين",
      "الابتذال في المشاعر المقدسة"
    ],
    detailedContentAr: `الحج هو الركن الخامس من أركان الإسلام، فرض في السنة التاسعة للهجرة.

أركان الحج:
1. الإحرام
2. الوقوف بعرفة
3. الطواف بالبيت (طواف الإفاضة)
4. السعي بين الصفا والمروة

واجبات الحج:
- الإحرام من الميقات
- المبيت بمنى
- المبيت بمزدلفة
- رمي الجمار
- الحلق أو التقصير
- طواف الوداع

أنواع الحج:
1. الإفراد (حج فقط)
2. القران (حج وعمرة بإحرام واحد)
3. التمتع (عمرة في أشهر الحج ثم حج)

المواقيت المكانية:
- ذو الحليفة (أهل المدينة وما وراءها)
- الجحفة (أهل الشام ومصر والمغرب)
- قَرن المنازل (أهل نجد وما وراءها)
- يلملم (أهل اليمن وما وراءها)
- ذات عِرق (أهل العراق وما وراءها)`,
    icon: Compass,
    color: "orange",
    sourceRef: "القرآن الكريم (سورة آل عمران: 97، سورة الحج)، صحيح البخاري، صحيح مسلم، كتب المناسك",
    reviewNote: "أحكام منسكية من المصادر المعتمدة، التفاصيل الدقيقة في كتب المناسك والفقه."
  }
];

function getPillarIcon(id: string) {
  switch (id) {
    case "shahada": return Star;
    case "salah": return Footprints;
    case "zakat": return HeartHandshake;
    case "sawm": return MoonStar;
    case "hajj": return Compass;
    default: return Star;
  }
}

export function FivePillarsPage() {
  const { recordVisit } = useInstitution((state) => state);
  const [selectedPillar, setSelectedPillar] = useState<typeof PILLAR_DATA[0] | null>(null);
  const [readPillars, setReadPillars] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("five-pillars-read-v1");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    recordVisit("/five-pillars", "أركان الإسلام");
  }, [recordVisit]);

  const toggleRead = (id: string) => {
    setReadPillars((current) => {
      const next = current.includes(id)
        ? current.filter((v) => v !== id)
        : [...current, id];
      try {
        localStorage.setItem("five-pillars-read-v1", JSON.stringify(next));
      } catch { /* storage unavailable */ }
      return next;
    });
  };

  const totalRead = readPillars.length;
  const percent = Math.round((totalRead / PILLAR_DATA.length) * 100);

  return (
    <div className={styles.page} data-visual="five-pillars">
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}><ShieldCheck size={15} aria-hidden="true" /> أركان الإسلام</p>
          <h1>الأركان الخمسة</h1>
          <p className={styles.lead}>
            أسس الدين القوائم التي يبنى عليها العمل الصالح — بيانات موثقة بمصادرها، عرض صادق بحالة المراجعة.
          </p>
          <div className={styles.progressLine} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={`قرأت ${totalRead} من ${PILLAR_DATA.length} أركان`}>
            <div className={styles.progressTrack}>
              <span style={{ width: `${percent}%` }} />
            </div>
            <span>{totalRead} / {PILLAR_DATA.length} — {percent}%</span>
          </div>
        </div>
        <div className={styles.heroArt} aria-hidden>
          <img src={worldPlateForWing("practice").plate} alt="" />
          <div className={styles.heroShade} />
        </div>
      </header>

      <main className={styles.main}>
        <section className={styles.pillarsGrid} aria-label="أركان الإسلام الخمسة">
          {PILLAR_DATA.map((pillar, index) => (
            <article
              key={pillar.id}
              className={`${styles.pillarCard} ${styles[pillar.color]} ${readPillars.includes(pillar.id) ? styles.read : ""} ${selectedPillar?.id === pillar.id ? styles.selected : ""}`}
              onClick={() => setSelectedPillar(pillar)}
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedPillar(pillar); }}}
            >
              <div className={styles.pillarHeader}>
                <span className={styles.pillarNumber} aria-hidden>{String(index + 1).padStart(2, "0")}</span>
                <div className={styles.pillarIconWrap}>
                  <pillar.icon className={styles.pillarIcon} aria-hidden="true" />
                </div>
              </div>
              <div className={styles.pillarBody}>
                <h3 className={styles.pillarTitle}>{pillar.titleAr}</h3>
                <p className={styles.pillarArabic} lang="ar" dir="rtl">{pillar.arabicName}</p>
                <p className={styles.pillarDesc}>{pillar.descriptionAr}</p>
                <div className={styles.pillarMeta}>
                  <span><BookOpen size={12} aria-hidden="true" /> {pillar.conditionsAr.length} شروط</span>
                  <span><Target size={12} aria-hidden="true" /> {pillar.benefitsAr.length} ثمرات</span>
                </div>
              </div>
              <div className={styles.pillarFooter}>
                <span className={readPillars.includes(pillar.id) ? styles.readBadge : styles.unreadBadge}>
                  {readPillars.includes(pillar.id) ? "✓ قرئت" : "اضغط للقراءة"}
                </span>
              </div>
            </article>
          ))}
        </section>

        <section className={styles.noteSection} aria-label="تنبيه المراجعة">
          <p className={styles.note}>
            <ShieldCheck size={14} aria-hidden="true" />
            <strong>محتوى عقائدي/فقهي موثق:</strong> الأرقام والأحكام منقولة من القرآن الكريم وكتب السنة الصحيحة وكتب الفقه المعتمدة.
            لا يُعرض أي محتوى كفتوى جديدة — راجع أهل العلم في المسائل المستجدة والفتوى الشخصية.
          </p>
        </section>
      </main>

      {selectedPillar && (
        <div className={styles.overlay} onClick={() => setSelectedPillar(null)} role="dialog" aria-modal="true" aria-labelledby="pillar-detail-title">
          <article className={styles.detailCard}>
            <header className={styles.detailHeader}>
              <div className={styles.detailIconWrap}>
                {(() => { const Icon = getPillarIcon(selectedPillar.id); return <Icon className={`${styles.detailIcon} ${styles[selectedPillar.color]}`} aria-hidden="true" />; })()}
              </div>
              <div>
                <h2 id="pillar-detail-title" className={styles.detailTitle}>{selectedPillar.titleAr}</h2>
                <p className={styles.detailArabic} lang="ar" dir="rtl">{selectedPillar.arabicName}</p>
              </div>
              <button type="button" className={styles.closeBtn} onClick={() => setSelectedPillar(null)} aria-label="إغلاق">
                ✕
              </button>
            </header>

            <div className={styles.detailContent}>
              <section className={styles.detailSection}>
                <h3><ShieldCheck size={14} aria-hidden="true" /> الأهمية</h3>
                <p>{selectedPillar.importanceAr}</p>
              </section>

              <section className={styles.detailSection}>
                <h3><BookOpen size={14} aria-hidden="true" /> الشروط</h3>
                <ul>
                  {selectedPillar.conditionsAr.map((c, i) => <li key={i}>{c}</li>)}
                </ul>
              </section>

              <section className={styles.detailSection}>
                <h3><Target size={14} aria-hidden="true" /> الثمرات والفوائد</h3>
                <ul>
                  {selectedPillar.benefitsAr.map((b, i) => <li key={i}>{b}</li>)}
                </ul>
              </section>

              <section className={styles.detailSection}>
                <h3><RotateCcw size={14} aria-hidden="true" /> أخطاء شائعة</h3>
                <ul>
                  {selectedPillar.commonMistakesAr.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              </section>

              <section className={styles.detailSection}>
                <h3><BookOpen size={14} aria-hidden="true" /> التفصيل</h3>
                <div className={styles.detailText}>{selectedPillar.detailedContentAr.split("\n\n").map((para, i) => <p key={i}>{para}</p>)}</div>
              </section>

              <section className={styles.detailSection}>
                <h3><ShieldCheck size={14} aria-hidden="true" /> المصادر وحالة المراجعة</h3>
                <p className={styles.sourceRef}>{selectedPillar.sourceRef}</p>
                <p className={styles.reviewNote}>{selectedPillar.reviewNote}</p>
              </section>
            </div>

            <footer className={styles.detailFooter}>
              <button
                type="button"
                className={`${styles.markBtn} ${readPillars.includes(selectedPillar.id) ? styles.marked : ""}`}
                onClick={() => toggleRead(selectedPillar.id)}
              >
                <Check size={14} aria-hidden="true" />
                {readPillars.includes(selectedPillar.id) ? "تمت القراءة" : "علِّم كمقروء"}
              </button>
            </footer>
          </article>
        </div>
      )}
    </div>
  );
}