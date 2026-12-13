import { Landmark } from "lucide-react";
import {
  PublicInfoPage,
  type PublicInfoContent,
} from "@/visual-golden/components/public-info/PublicInfoPage";

/**
 * The identity page. Everything asserted here is read from what the product
 * actually is: a governed reference for the Seerah, Qur'an, Sunnah and Islamic
 * knowledge, with declared provenance and declared limits. No company
 * registration, tax number, address or staff member is invented.
 */
const ABOUT: PublicInfoContent = {
  eyebrowAr: "المراجع المؤسسية · هوية الصرح",
  eyebrowEn: "Institutional reference · Identity",
  titleAr: "عن الصرح",
  titleEn: "About the Institution",
  ledeAr:
    "«يا رسول الله ﷺ» صرح معرفي رقمي مستقل يقدّم السيرة النبوية والقرآن الكريم والسنة والمعرفة الإسلامية بمنهج توثيقي معلن: كل مادة ترافقها حالتها ومصدرها وحدود إتاحتها، والنقص يُعلن ولا يُخفى.",
  ledeEn:
    "Ya Rasool Allah ﷺ is an independent digital knowledge institution for the prophetic biography, the Qur'an, the Sunnah and Islamic knowledge. It is built on a declared provenance method: every item carries its review state, its source and its availability boundary, and gaps are disclosed rather than hidden.",
  sections: [
    {
      id: "what-it-offers",
      headingAr: "ما الذي يقدّمه الصرح",
      headingEn: "What the platform offers",
      bodyAr: [
        "نصّ قرآني عربي محلي للقراءة والبحث، وقاعة تفسير تعرض الأعمال الكلاسيكية وصفًا ببليوغرافيًّا لا نصًّا منقولًا، وتلاوات صوتية تُبثّ حيث يسمح المزوّد بحقّ التشغيل.",
        "فهرس مكتبة واسع لمصنّفات تراثية ومعاصرة، وقاعدة سيرة زمنية موثّقة، ومجموعات حديثية مُعلَّمة المصدر، ومرصد للصلاة والقبلة والتقويم، ومساحات مخصّصة للأطفال والعائلة.",
      ],
      bodyEn: [
        "A local Arabic Qur'an text for reading and search; a tafsir hall that lists the classical works bibliographically rather than reproducing them; and recitations streamed only where the provider's rights allow playback.",
        "A wide library catalog of classical and modern works, a source-linked chronological Seerah database, source-labelled hadith collections, a prayer/Qibla/calendar observatory, and dedicated children and family areas.",
      ],
    },
    {
      id: "method",
      headingAr: "المنهج والتوثيق",
      headingEn: "Method and provenance",
      bodyAr: [
        "لكل مصدر سجل حقوق وحالة مراجعة تحريرية معلنة في «خزانة المصادر»؛ ووجود الرابط لا يعني حقّ القراءة أو التنزيل، وحالة «موثّق» تعني حالة تحريرية مسجّلة لا حكمًا علميًّا على المحتوى.",
        "نميّز بين النصّ الأصلي والترجمة والشرح وبيانات الفهرس، ولا نخلط بين التحقّق التقني والاعتماد العلمي الشرعي.",
      ],
      bodyEn: [
        "Every source carries a rights record and a declared editorial review state in the Sources Vault. A link does not imply a right to read or download, and a “verified” label means a recorded editorial state — not a scholarly ruling on the content.",
        "We separate primary text, translation, commentary and catalog metadata, and never present a technical check as scholarly or religious endorsement.",
      ],
    },
    {
      id: "limits",
      headingAr: "حدود معلنة",
      headingEn: "Declared limits",
      bodyAr: [
        "الصرح مرجع تعليمي وبحثي، وليس جهة إفتاء في النوازل الشخصية، ولا يستبدل أهل العلم في الفتوى.",
      ],
      bodyEn: [
        "The platform is an educational and research reference. It does not issue personal fatwas and does not replace qualified scholars for religious rulings.",
      ],
      itemsAr: [
        "بعض المحتوى ما زال قيد المراجعة التحريرية أو الحقوقية، ويظهر بحالته لا كمعتمد نهائي.",
        "بعض مدخلات الحديث عيّنات تطوير محلية، لا نصوص منشورة كاملة، ويُصرَّح بذلك في مكانه.",
        "التزامًا بالإجماع الإسلامي، لا يحتوي الصرح على أي تجسيد أو تصوير أو تمثيل بصري أو صوتي للنبي محمد ﷺ.",
      ],
      itemsEn: [
        "Some material is still under editorial or rights review and appears with that state, not as a final endorsement.",
        "Some hadith entries are local development samples rather than published complete texts, and the page says so where it matters.",
        "In adherence to Islamic consensus, the platform contains no depiction, image or visual/auditory representation of the Prophet Muhammad ﷺ.",
      ],
    },
    {
      id: "independence",
      headingAr: "الاستقلال والتمويل",
      headingEn: "Independence and funding",
      bodyAr: [
        "الصرح مستقل، ولا يعتمد على الإعلانات أو التتبّع الإعلاني، ويُقدَّم جهدًا معرفيًّا غير ربحي بحسب البيان المنشور في هوية المشروع.",
        "لا نُعلن في هذه الصفحة أي بيانات كيان تجاري أو رقم ضريبي أو عنوان، لأن المشروع لا ينشر كيانًا مسجّلًا بهذا المعنى؛ وأي معلومة قانونية غير معلومة تُذكر كما هي ولا تُختلق.",
      ],
      bodyEn: [
        "The platform is independent and relies on no advertising or ad tracking. It is offered as a non-profit knowledge effort according to the project's published identity.",
        "No commercial-entity, tax-registration or postal details are asserted here, because the project publishes no registered entity in that sense. Any legal fact we do not know is stated as unknown rather than invented.",
      ],
    },
  ],
  closingAr:
    "للتصحيحات العلمية والملاحظات على النسبة أو الحقوق، استخدم قناة التواصل المعلنة في صفحة «تواصل معنا»، وللاستزادة راجع «خزانة المصادر».",
  closingEn:
    "For scholarly corrections and notes on attribution or rights, use the channel published on the Contact page; to go deeper, review the Sources Vault.",
};

export function AboutPage() {
  return <PublicInfoPage content={ABOUT} icon={Landmark} visual="about-page" />;
}
