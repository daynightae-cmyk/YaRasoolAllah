import { Mail } from "lucide-react";
import { BRAND } from "@/config/brand";
import {
  PublicInfoPage,
  type PublicInfoContent,
} from "@/visual-golden/components/public-info/PublicInfoPage";

/**
 * Contact page. The email is the project's own declared contact address
 * (also used by the institutional footer of the legacy shell); no phone
 * number, postal address or staff name is invented to fill the page.
 */
const EMAIL = BRAND.contactEmail;
const MAILTO = `mailto:${EMAIL}?subject=Ya%20Rasool%20Allah%20contact`;

const CONTACT: PublicInfoContent = {
  eyebrowAr: "المراجع المؤسسية · التواصل",
  eyebrowEn: "Institutional reference · Contact",
  titleAr: "تواصل معنا",
  titleEn: "Contact",
  ledeAr:
    "لا ننشر أرقام هاتف أو عناوين بريدية أو أسماء العاملين. القناة المعلنة للتصحيح والحقوق والخصوصية هي البريد الإلكتروني.",
  ledeEn:
    "We publish no phone number, postal address or staff names. The declared channel for corrections, rights and privacy is email.",
  sections: [
    {
      id: "official-channel",
      headingAr: "القناة الرسمية",
      headingEn: "The official channel",
      bodyAr: [
        "البريد الإلكتروني المعلن للمشروع هو القناة المعتمدة للتواصل. يمكنك مراسلتنا بخصوص تصحيح علمي، أو الإبلاغ عن نسبة أو حقّ غير دقيق، أو استفسار خصوصية، أو مشكلة تقنية.",
      ],
      bodyEn: [
        "The project's published email address is the channel we use. Write to us about a scholarly correction, a report of inaccurate attribution or rights, a privacy question, or a technical problem.",
      ],
      actions: [
        {
          href: MAILTO,
          labelAr: "أرسل بريدًا إلى المشروع",
          labelEn: "Email the project",
          detail: EMAIL,
        },
      ],
    },
    {
      id: "not-published",
      headingAr: "ما لا ننشره",
      headingEn: "What we do not publish",
      bodyAr: [
        "لا نذكر في هذه الصفحة رقم هاتف ولا عنوانًا بريديًّا ولا أسماء العاملين، لأن هذه البيانات غير معلنة في المشروع. لن نختلق بدائل لملء الصفحة.",
      ],
      bodyEn: [
        "This page states no phone number, postal address or staff names, because those details are not published by the project. We will not invent stand-ins to fill the page.",
      ],
    },
    {
      id: "what-to-include",
      headingAr: "بيانات مفيدة في رسالتك",
      headingEn: "What to include",
      bodyAr: ["لتسريع المعالجة، أرفق ما يلي بحسب نوع الطلب:"],
      bodyEn: ["To help us respond, include the following depending on your request:"],
      itemsAr: [
        "رابط الصفحة أو معرّف السجل الذي يتعلق به الطلب.",
        "وصف موجز للمشكلة أو الملاحظة، والشاهد إن وُجد.",
        "لطلبات الحقوق: اسم العمل والمصدر المرتبط به.",
      ],
      itemsEn: [
        "The page URL or the record identifier the request concerns.",
        "A short description of the issue or note, with a reference where possible.",
        "For rights requests: the work and the source it is linked to.",
      ],
    },
    {
      id: "other-channels",
      headingAr: "قنوات أخرى",
      headingEn: "Other channels",
      bodyAr: [
        "للتحقّق من الحقوق والإصدارات وسجل المراجعة، راجع «خزانة المصادر» داخل التطبيق؛ فهي السجل الحيّ للمصدر والحقوق والحالة التحريرية.",
      ],
      bodyEn: [
        "To check rights, editions and review state, review the Sources Vault inside the app; it is the live record of source, rights and editorial state.",
      ],
      actions: [
        {
          href: "/sources",
          labelAr: "افتح خزانة المصادر",
          labelEn: "Open the Sources Vault",
        },
      ],
    },
  ],
  closingAr:
    "نرحّب بالتصحيحات العلمية وملاحظات النسبة والحقوق؛ فهي جزء من التزام المنصة بالتوثيق المعلن.",
  closingEn:
    "We welcome scholarly corrections and notes on attribution and rights; they are part of the platform's commitment to declared provenance.",
};

export function ContactPage() {
  return <PublicInfoPage content={CONTACT} icon={Mail} visual="contact-page" />;
}
