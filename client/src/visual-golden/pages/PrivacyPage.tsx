import { ShieldCheck } from "lucide-react";
import {
  PublicInfoPage,
  type PublicInfoContent,
} from "@/visual-golden/components/public-info/PublicInfoPage";

/**
 * Privacy policy, written from the code: what the browser stores locally, what
 * an optional account keeps, which provider each surface talks to, and what is
 * deliberately absent (advertising, third-party analytics). Where a fact is not
 * established — such as a fixed retention period — it is stated as not declared
 * instead of being invented.
 */
const PRIVACY: PublicInfoContent = {
  eyebrowAr: "المراجع المؤسسية · الخصوصية",
  eyebrowEn: "Institutional reference · Privacy",
  titleAr: "سياسة الخصوصية",
  titleEn: "Privacy Policy",
  ledeAr:
    "توضّح هذه السياسة ما تجمعه المنصة وما لا تجمعه، وكيف تُخزَّن تفضيلاتك على جهازك، ومتى تُرسَل الطلبات إلى مزوّد خارجي.",
  ledeEn:
    "This policy explains what the platform collects and what it deliberately does not, how your preferences are stored on your own device, and when a request is sent to an external provider.",
  sections: [
    {
      id: "no-account",
      headingAr: "لا يلزمك حساب للتصفّح",
      headingEn: "No account is required to browse",
      bodyAr: [
        "يمكنك قراءة كل الأبواب العامة دون أي تسجيل. المفضلة والملاحظات وتقدّم القراءة وحالة السمة واللغة تُحفظ محليًّا في متصفح جهازك ولا تُرسل إلى خادم المنصة.",
      ],
      bodyEn: [
        "Every public area can be read without registering. Favorites, notes, reading progress, and your theme and language choices are stored locally in your own browser and are not sent to the platform server.",
      ],
    },
    {
      id: "optional-account",
      headingAr: "الحساب الاختياري وملف التعريف",
      headingEn: "Optional account and profile",
      bodyAr: [
        "التسجيل اختياري عبر بوابة الوصول، ويدعم بحسب ما يكون مُفعَّلًا في النشر: مفاتيح المرور/البيومترية، أو الدخول عبر Google، أو الهاتف، أو البريد وكلمة المرور.",
        "عند تسجيل الدخول نحفظ معرّف الحساب واسم المستخدم والبريد الإلكتروني ومزوّد الدخول، وتُدار الجلسة عبر ملف ارتباط للجلسة باسم yra_session مُقيَّد بـ httpOnly و SameSite، ويُبطَل عند تسجيل الخروج.",
      ],
      bodyEn: [
        "Sign-in is optional and lives behind the access portal. Depending on what is enabled in a given deployment it supports passkeys/biometrics, Google sign-in, phone verification, or email and password.",
        "When you sign in we keep the account identifier, username, email address and sign-in provider, and the session is carried by an httpOnly, SameSite session cookie named yra_session that is cleared on sign-out.",
      ],
    },
    {
      id: "device-data",
      headingAr: "البيانات المحفوظة على جهازك",
      headingEn: "Data stored on your device",
      bodyAr: [
        "تُخزَّن في مساحة التخزين المحلي للمتصفح: تفضيلات العرض (السمة، اللغة، تخفيف الحركة)، والمدينة المختارة لمواقيت الصلاة، والمفضلة، والملاحظات، وتقدّم القراءة، وسجلّ بسيط لآخر الزيارات، وإحصاءات التسبيح.",
        "هذه البيانات تبقى على جهازك، ويمكنك حذفها في أي وقت من إعدادات المتصفح أو من أدوات الحذف داخل المنصة حيث تتوفّر.",
      ],
      bodyEn: [
        "Your browser stores: display preferences (theme, language, reduced motion), the city chosen for prayer times, favorites, notes, reading progress, a short record of recent visits, and tasbih session counts.",
        "This data stays on your device and you can clear it at any time from your browser settings or from the in-app deletion tools where they exist.",
      ],
    },
    {
      id: "providers",
      headingAr: "مزوّدو المحتوى وخادم الوسائط",
      headingEn: "Content providers and media servers",
      bodyAr: [
        "بعض الأبواب تطلب بيانات مباشرةً من مزوّدين خارجيين: مواقيت الصلاة والقبلة عبر AlAdhan، وترجمات القرآن عبر AlQuran Cloud، والتفسير عبر QuranEnc، والتلاوات الصوتية عبر MP3Quran، وحالة المصنفات الحديثية عبر Sunnah.com وDorar.",
        "تلك الطلبات تكشف لمزوّد الخدمة عنوان IP وبيانات الطلب التقنية الضرورية لتحقيق الطلب، وفق سياسة خصوصية كل مزوّد. المنصة نفسها لا تبيع بيانات ولا تُشغّل شبكات إعلانات أو أدوات تتبّع من طرف ثالث.",
      ],
      bodyEn: [
        "Some pages request data directly from external providers: prayer times and Qibla via AlAdhan, Qur'an translations via AlQuran Cloud, tafsir via QuranEnc, audio recitations via MP3Quran, and hadith-collection status via Sunnah.com and Dorar.",
        "Those requests expose to the provider the IP address and the technical request data necessary to answer them, under each provider's own privacy policy. The platform itself does not sell data and runs no third-party advertising or tracking.",
      ],
    },
    {
      id: "cookies",
      headingAr: "ملفات الارتباط",
      headingEn: "Cookies",
      bodyAr: [
        "نستخدم ملفات ارتباط أساسية فقط: ملف جلسة الدخول yra_session (httpOnly) وملف حالة قصير العمر أثناء تدفّق تسجيل الدخول. لا نستخدم ملفات ارتباط إعلانية أو تحليلية.",
      ],
      bodyEn: [
        "Only essential cookies are used: the yra_session sign-in cookie (httpOnly) and a short-lived state cookie during a sign-in flow. No advertising or analytics cookies are set.",
      ],
    },
    {
      id: "children",
      headingAr: "الأطفال",
      headingEn: "Children",
      bodyAr: [
        "واحة الأطفال مهيّأة للتصفّح دون حساب وبلا إعلانات. لا نطلب من الأطفال بيانات شخصية، ولا نستهدف أي إعلان أو تتبّع لهم.",
      ],
      bodyEn: [
        "The children's area is designed to be browsed without an account and shows no advertising. We do not ask children for personal data and we target no advertising or tracking at them.",
      ],
    },
    {
      id: "retention-contact",
      headingAr: "الاحتفاظ والحذف والتواصل",
      headingEn: "Retention, deletion and contact",
      bodyAr: [
        "نحتفظ ببيانات الحساب ما دام الحساب قائمًا. لطلب الوصول إلى بياناتك أو حذفها، تواصل معنا عبر القناة المعلنة.",
        "لا نُصرّح بمدة احتفاظ رقمية محدّدة هنا لأنها غير موثّقة في المشروع؛ ونوضّحها إذا اعتُمدت لاحقًا.",
      ],
      bodyEn: [
        "Account data is kept for as long as the account exists. To request access to or deletion of your data, contact us through the published channel.",
        "We do not state a specific retention period here because none is established in the project; we will state it if one is adopted.",
      ],
    },
    {
      id: "changes",
      headingAr: "تغييرات على السياسة",
      headingEn: "Changes to this policy",
      bodyAr: [
        "عند تحديث السياسة نحدّث تاريخها في أعلى الصفحة وننشرها على هذا المسار نفسه.",
      ],
      bodyEn: [
        "When this policy changes we update the date at the top of the page and publish it at this same route.",
      ],
    },
  ],
  closingAr:
    "لأي استفسار عن الخصوصية أو لطلب حذف بيانات الحساب، استخدم قناة التواصل المعلنة في صفحة «تواصل معنا».",
  closingEn:
    "For any privacy question, or to request deletion of account data, use the channel published on the Contact page.",
};

export function PrivacyPage() {
  return <PublicInfoPage content={PRIVACY} icon={ShieldCheck} visual="privacy-page" />;
}
