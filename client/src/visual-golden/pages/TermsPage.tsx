import { Scale } from "lucide-react";
import {
  PublicInfoPage,
  type PublicInfoContent,
} from "@/visual-golden/components/public-info/PublicInfoPage";

/**
 * Terms of use. They describe an educational reference, not a professional
 * adviser, and stay honest about what is not declared: no registered legal
 * entity and therefore no invented governing law.
 */
const TERMS: PublicInfoContent = {
  eyebrowAr: "المراجع المؤسسية · الاستخدام",
  eyebrowEn: "Institutional reference · Terms",
  titleAr: "شروط الاستخدام",
  titleEn: "Terms of Use",
  ledeAr:
    "باستخدامك هذا الصرح فأنت تقبل هذه الشروط. صِيغت لتوافق طبيعته مرجعًا تعليميًّا وبحثيًّا، لا مصدرًا للاستشارة الشخصية.",
  ledeEn:
    "By using this platform you accept these terms. They are written to match its nature as an educational and research reference, not a source of personal advice.",
  sections: [
    {
      id: "nature",
      headingAr: "طبيعة الخدمة",
      headingEn: "Nature of the service",
      bodyAr: [
        "المنصة مرجع تعليمي وبحثي للسيرة النبوية والقرآن الكريم والسنة والمعرفة الإسلامية.",
        "لا تقدّم المنصة فتاوى شخصية، ولا استشارة قانونية أو مالية أو طبية، ولا تُغني عن أهل العلم أو المختصّين.",
      ],
      bodyEn: [
        "The platform is an educational and research reference for the prophetic biography, the Qur'an, the Sunnah and Islamic knowledge.",
        "It does not issue personal fatwas and offers no legal, financial or medical advice, and it does not replace qualified scholars or specialists.",
      ],
    },
    {
      id: "content-rights",
      headingAr: "المحتوى والحقوق",
      headingEn: "Content and rights",
      bodyAr: [
        "نصّ القرآن الكريم وترجماته وتلاواته وأعمال المصادر متاحة وفق شروط مزوّديها ومسجّلة في سجل الحقوق؛ مجرّد التصفّح لا يمنح حقّ تنزيل أو إعادة نشر.",
        "بيانات الفهرس والوصف وواجهات المنصة من إنتاجها، ويُراعى في أي إعادة استخدام بيان المصدر.",
      ],
      bodyEn: [
        "The Qur'an text, its translations, recitations and source works are available under their providers' terms and recorded in the rights ledger; browsing alone grants no right to download or republish.",
        "The catalog metadata, descriptions and interface are produced by the platform, and any reuse should attribute the source.",
      ],
    },
    {
      id: "acceptable-use",
      headingAr: "الاستخدام المقبول",
      headingEn: "Acceptable use",
      bodyAr: ["يحظر استخدام المنصة في أيٍّ من الأمور التالية:"],
      bodyEn: ["The platform must not be used for any of the following:"],
      itemsAr: [
        "الإيحاء بأن محتواها فتوى معتمدة أو رأيًا رسميًّا لمن لا يملك سلطة الإفتاء.",
        "محاولة تجاوز الضوابط التقنية أو الوصول غير المصرّح به إلى الخدمات والبيانات.",
        "إساءة استخدام الخدمات أو إثقالها بما يضرّ بها أو بغيرها من المستخدمين.",
        "إعادة نشر مادة لا يسمح مزوّدها بإعادة النشر.",
      ],
      itemsEn: [
        "Presenting its content as an authorized fatwa or an official opinion for anyone without authority to issue rulings.",
        "Attempting to bypass technical controls or gain unauthorized access to services and data.",
        "Abusing the services or loading them in a way that harms them or other users.",
        "Republishing material whose provider does not permit republication.",
      ],
    },
    {
      id: "accounts",
      headingAr: "الحساب الاختياري",
      headingEn: "Optional accounts",
      bodyAr: [
        "التسجيل اختياري. أنت مسؤول عن الحفاظ على أمان وسيلة الدخول (مفتاح المرور أو البريد وكلمة المرور) وعن النشاط المنفَّذ من خلال حسابك.",
      ],
      bodyEn: [
        "Registration is optional. You are responsible for keeping your sign-in method secure (passkey, or email and password) and for the activity carried out through your account.",
      ],
    },
    {
      id: "no-warranty",
      headingAr: "حدود الضمان",
      headingEn: "No warranty",
      bodyAr: [
        "يُقدَّم المحتوى «كما هو» لأغراض الاستكشاف والبحث التعليمي. ورغم حرصنا على التوثيق وبيان الحالة، قد يحوي محتوى قيد المراجعة أو نقصًا معلنًا، ولا نضمن دقّة كاملة أو خُلوًّا من الخطأ.",
      ],
      bodyEn: [
        "Content is provided “as is”, for educational discovery and research. Despite our care with provenance and status labels, some material is still under review or carries a declared gap, and we do not warrant completeness or freedom from error.",
      ],
    },
    {
      id: "changes-availability",
      headingAr: "التغييرات والتوفّر",
      headingEn: "Changes and availability",
      bodyAr: [
        "قد تتغيّر الخدمات أو العناصر أو تتوقف، وقد نحدّث هذه الشروط وننشرها على هذا المسار نفسه.",
      ],
      bodyEn: [
        "Services or features may change or be discontinued, and we may update these terms and publish them at this same route.",
      ],
    },
    {
      id: "governing-law",
      headingAr: "القانون الحاكم",
      headingEn: "Governing law",
      bodyAr: [
        "لا تُصرّح هذه الوثيقة باختيار قانون دولة أو جهة قضائية معيّنة، لأن الجهة المشغّلة لا تنشر كيانًا قانونيًّا مسجّلًا. إلى حين اعتماد ذلك، تُحال المسائل إلى قناة التواصل المعلنة.",
      ],
      bodyEn: [
        "This document does not choose a governing law or jurisdiction, because the operating party publishes no registered legal entity. Until one is adopted, matters are referred to the published contact channel.",
      ],
    },
  ],
  closingAr:
    "هذه الشروط وثيقة عامة قابلة للتحديث. لأي استفسار بخصوصها استخدم قناة التواصل المعلنة في صفحة «تواصل معنا».",
  closingEn:
    "These terms are a public document and may be updated. For any question about them, use the channel published on the Contact page.",
};

export function TermsPage() {
  return <PublicInfoPage content={TERMS} icon={Scale} visual="terms-page" />;
}
