import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useProgress } from "../contexts/ProgressContext";
import { useLanguage } from "../contexts/LanguageContext";
import { getDailyVerse, dailyVerseDayKey } from "@/services/quranService";
import { cn } from "@/lib/utils";
import { LegacyIcon } from "@/components/common/LegacyIcon";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "@/visual-golden/pages/DailyVersePage.module.css";

interface DailyVerseSettings {
  autoShare: boolean;
  shareTime: string;
  sharePlatforms: string[];
  shareContacts: string[];
  language: string;
  includeAudio: boolean;
  customMessage: string;
}

interface ShareContact {
  id: string;
  name: string;
  platform: "whatsapp" | "telegram" | "sms" | "email";
  contact: string;
  active: boolean;
}

const shareTimeOptions = [
  { value: "fajr", label: "بعد الفجر", time: "05:30" },
  { value: "dhuha", label: "الضحى", time: "09:00" },
  { value: "dhuhr", label: "بعد الظهر", time: "13:30" },
  { value: "asr", label: "بعد العصر", time: "16:30" },
  { value: "maghrib", label: "بعد المغرب", time: "19:30" },
  { value: "isha", label: "بعد العشاء", time: "21:30" },
];

const languages = [
  { code: "ar", name: "العربية", flag: "🇸🇦" },
  { code: "en", name: "English", flag: "🇺🇸" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "ur", name: "اردو", flag: "🇵🇰" },
  { code: "tr", name: "Türkçe", flag: "🇹🇷" },
  { code: "es", name: "Español", flag: "🇪🇸" },
  { code: "id", name: "Bahasa Indonesia", flag: "🇮🇩" },
  { code: "ms", name: "Bahasa Melayu", flag: "🇲🇾" },
  { code: "bn", name: "বাংলা", flag: "🇧🇩" },
  { code: "hi", name: "हिन्दी", flag: "🇮🇳" },
];

const platforms = [
  { id: "whatsapp", name: "واتساب", icon: "💬", color: "bg-green-500" },
  { id: "telegram", name: "تيليجرام", icon: "📱", color: "bg-blue-500" },
  { id: "sms", name: "رسائل نصية", icon: "💌", color: "bg-purple-500" },
  { id: "email", name: "إيميل", icon: "📧", color: "bg-red-500" },
  { id: "social", name: "مواقع التواصل", icon: "🌐", color: "bg-indigo-500" },
];

export default function DailyVersePage() {
  const { updateLastVisited } = useProgress();
  const { t, isRTL } = useLanguage();

  const [activeTab, setActiveTab] = useState("today");
  const [settings, setSettings] = useState<DailyVerseSettings>({
    autoShare: false,
    shareTime: "fajr",
    sharePlatforms: [],
    shareContacts: [],
    language: "ar",
    includeAudio: false,
    customMessage: "",
  });

  const [shareContacts, setShareContacts] = useState<ShareContact[]>([]);
  const [newContact, setNewContact] = useState({
    name: "",
    platform: "whatsapp",
    contact: "",
  });
  // Real, locally-persisted share counters — no fabricated totals.
  const [shareStats, setShareStats] = useState(() => {
    try {
      const raw = localStorage.getItem("daily-verse-shares-v1");
      if (raw) return JSON.parse(raw) as { today: number; total: number; week: number };
    } catch {
      // fall through to honest zeros
    }
    return { today: 0, total: 0, week: 0 };
  });

  useEffect(() => {
    updateLastVisited("/daily-verse");
    // Load settings from localStorage
    const savedSettings = localStorage.getItem("daily-verse-settings");
    if (savedSettings) {
      setSettings(JSON.parse(savedSettings));
    }
    const savedContacts = localStorage.getItem("share-contacts");
    if (savedContacts) {
      setShareContacts(JSON.parse(savedContacts));
    }
  }, [updateLastVisited]);

  const { data: dailyVerse, isLoading } = useQuery({
    queryKey: ["daily-verse-of-the-day", dailyVerseDayKey()],
    queryFn: getDailyVerse,
  });

  const saveSettings = (newSettings: Partial<DailyVerseSettings>) => {
    const updatedSettings = { ...settings, ...newSettings };
    setSettings(updatedSettings);
    localStorage.setItem(
      "daily-verse-settings",
      JSON.stringify(updatedSettings),
    );
  };

  const addContact = () => {
    if (newContact.name && newContact.contact) {
      const contact: ShareContact = {
        id: Date.now().toString(),
        name: newContact.name,
        platform: newContact.platform as any,
        contact: newContact.contact,
        active: true,
      };
      const updatedContacts = [...shareContacts, contact];
      setShareContacts(updatedContacts);
      localStorage.setItem("share-contacts", JSON.stringify(updatedContacts));
      setNewContact({ name: "", platform: "whatsapp", contact: "" });
    }
  };

  const toggleContact = (id: string) => {
    const updatedContacts = shareContacts.map((contact) =>
      contact.id === id ? { ...contact, active: !contact.active } : contact,
    );
    setShareContacts(updatedContacts);
    localStorage.setItem("share-contacts", JSON.stringify(updatedContacts));
  };

  const shareVerse = async (platform: string) => {
    if (!dailyVerse) return;

    const message = `
🌟 الآية اليومية من الكتاب المبين 🌟

${dailyVerse.arabic}

"${dailyVerse.translation ? `"${dailyVerse.translation}"` : "(لا توجد ترجمة إنجليزية لهذه الآية بعد)"}

📖 ${dailyVerse.surahName} - آية ${dailyVerse.ayah}

💡 عن التفسير:
التفسير المحقق قيد الإدخال والمراجعة.

🤲 دعاء اليوم:
${getDailyDua()}

${settings.customMessage ? `\n💎 ${settings.customMessage}` : ""}

📱 منصة يا رسول الله ﷺ:
https://yarasoolallah.org

#الآية_اليومية #القرآن_الكريم #يا_رسول_الله
    `.trim();

    // Update share stats — persisted locally, counted honestly.
    setShareStats((prev) => {
      const next = { ...prev, today: prev.today + 1, total: prev.total + 1 };
      try {
        localStorage.setItem("daily-verse-shares-v1", JSON.stringify(next));
      } catch {
        // Storage unavailable: the in-memory count still updates.
      }
      return next;
    });

    // Handle different platforms
    switch (platform) {
      case "whatsapp":
        window.open(`https://wa.me/?text=${encodeURIComponent(message)}`);
        break;
      case "telegram":
        window.open(
          `https://t.me/share/url?url=${encodeURIComponent("https://yarasoolallah.org")}&text=${encodeURIComponent(message)}`,
        );
        break;
      case "copy":
        navigator.clipboard.writeText(message);
        break;
      default:
        navigator.share({ title: "الآية اليومية", text: message });
    }
  };

  // No attributed tafsir is available for arbitrary corpus verses: a random
  // devotional sentence must never be presented as "tafsir" of the verse.
  const getDailyTafsir = (_verse: any) => {
    return "التفسير المحقق لهذه الآية قيد الإدخال والمراجعة — لا يُعرض هنا أي نص منسوب لمفسر.";
  };

  const getDailyDua = () => {
    const duas = [
      "اللهم اهدنا فيمن هديت، وعافنا فيمن عافيت",
      "ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة وقنا عذاب النار",
      "اللهم أعنا على ذكرك وشكرك وحسن عبادتك",
      "ربنا اغفر لنا ذنوبنا وإسرافنا في أمرنا",
      "اللهم اجعل القرآن ربيع قلوبنا ونور صدورنا",
    ];
    return duas[Math.floor(Math.random() * duas.length)];
  };

  const generateQRCode = () => {
    return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent("https://yarasoolallah.org/daily")}`;
  };

  return (
    <main className={styles.page} dir="rtl" lang="ar" data-visual="daily-verse">
      <div className={styles.inner}>
        {/* ---- Hero: dawn mihrab plate + title + verified corpus facts ---- */}
        <header className={styles.hero}>
          <MihrabPlate name="dawn-verse" position="50% 44%" scrim="strong" />
          <span className={styles.heroFrame} aria-hidden="true" />
          <p className={styles.eyebrow}>
            <LegacyIcon name="auto_awesome" />
            الآية اليومية · من المتن الموثق
          </p>
          <h1>الآية اليومية العالمية</h1>
          <p className={styles.tagline}>«هاتفك يذكّرك بالله... كل يوم»</p>

          {/* Corpus facts (verified): no invented audience metrics. */}
          <ul className={styles.heroStats}>
            <li>
              <strong>114</strong>
              <span>سورة في المتن الموثق</span>
            </li>
            <li>
              <strong>6236</strong>
              <span>آية يتناوب عليها الاختيار اليومي</span>
            </li>
            <li>
              <strong>{shareStats.total}</strong>
              <span>مشاركاتك المحفوظة محليًا</span>
            </li>
          </ul>

          <div className={styles.heroIdea}>
            <h2>
              <LegacyIcon name="lightbulb" /> فكرة الصفحة
            </h2>
            <p>
              آية يومية من المتن الموثق مع بيان حال الترجمة والتفسير، ودعاء عام —
              دون ادعاء ثواب مضمون أو إحصاءات جمهور.
            </p>
          </div>
        </header>

        {/* ---- Main tabs ---- */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className={styles.tabs}>
          <TabsList className={styles.tabList}>
            <TabsTrigger value="today" className={styles.tabTrigger}>
              <LegacyIcon name="today" />
              جرعة اليوم
            </TabsTrigger>
            <TabsTrigger value="share" className={styles.tabTrigger}>
              <LegacyIcon name="share" />
              المشاركة التلقائية
            </TabsTrigger>
            <TabsTrigger value="widget" className={styles.tabTrigger}>
              <LegacyIcon name="widgets" />
              Widget العالمي
            </TabsTrigger>
            <TabsTrigger value="settings" className={styles.tabTrigger}>
              <LegacyIcon name="settings" />
              الإعدادات
            </TabsTrigger>
          </TabsList>

          {/* ---- Today's dose ---- */}
          <TabsContent value="today" className={styles.tabBody}>
            <div className={styles.todayGrid}>
              {/* Daily verse card */}
              <section className={styles.verseCard}>
                <header className={styles.verseHead}>
                  <span className={styles.verseHeadIcon} aria-hidden="true">
                    <LegacyIcon name="auto_awesome" style={{ fontSize: 20 }} />
                  </span>
                  <h3>جرعة اليوم المباركة</h3>
                  <p className={styles.verseDate}>
                    {new Date().toLocaleDateString("ar-SA", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                </header>

                <div className={styles.verseBody}>
                  {isLoading ? (
                    <div className={styles.stateBox} role="status">
                      <span className={styles.spinner} aria-hidden="true" />
                      جارٍ قراءة آية اليوم من المصحف المحلي…
                    </div>
                  ) : dailyVerse ? (
                    <>
                      <div className={styles.ayah}>
                        <p>{dailyVerse.arabic}</p>
                        <span className={styles.ayahRef}>
                          <LegacyIcon name="menu_book" />
                          {dailyVerse.surahName} — آية {dailyVerse.ayah}
                        </span>
                      </div>

                      <div className={styles.panel}>
                        <h4 className={styles.panelHead}>
                          <LegacyIcon name="public" />
                          الترجمة
                        </h4>
                        <p className={cn(styles.panelText, styles.panelTextEn)}>
                          {dailyVerse.translation
                            ? `"${dailyVerse.translation}"`
                            : "لا توجد ترجمة إنجليزية لهذه الآية بعد — النص العربي أعلاه هو المتن الكامل الموثق."}
                        </p>
                      </div>

                      <div className={styles.panel}>
                        <h4 className={styles.panelHead}>
                          <LegacyIcon name="lightbulb" />
                          عن التفسير
                        </h4>
                        <p className={styles.panelText}>{getDailyTafsir(dailyVerse)}</p>
                      </div>

                      <div className={styles.panel}>
                        <h4 className={styles.panelHead}>
                          <LegacyIcon name="volunteer_activism" />
                          دعاء اليوم
                        </h4>
                        <p className={styles.duaText}>{getDailyDua()}</p>
                      </div>

                      <div className={styles.actions}>
                        <button type="button" className={styles.btn} onClick={() => shareVerse("whatsapp")}>
                          <LegacyIcon name="chat" />
                          واتساب
                        </button>
                        <button type="button" className={styles.btn} onClick={() => shareVerse("telegram")}>
                          <LegacyIcon name="send" />
                          تيليجرام
                        </button>
                        <button type="button" className={styles.btn} onClick={() => shareVerse("copy")}>
                          <LegacyIcon name="content_copy" />
                          نسخ النص
                        </button>
                        <button type="button" className={styles.btn} onClick={() => shareVerse("social")}>
                          <LegacyIcon name="share" />
                          مشاركة عامة
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className={styles.stateBox} role="status">
                      <LegacyIcon name="error" style={{ fontSize: 34 }} />
                      تعذّر قراءة آية اليوم من المصحف المحلي — لا يُعرض نص بديل غير موثق.
                    </div>
                  )}
                </div>
              </section>

              {/* Side column */}
              <aside className={styles.side}>
                <section className={styles.sideCard} aria-label="إحصائيات اليوم">
                  <h3 className={styles.sideTitle}>
                    <LegacyIcon name="trending_up" />
                    إحصائيات اليوم
                  </h3>
                  <div className={styles.statRow}>
                    <span>مشاركاتك اليوم</span>
                    <span className={styles.statBadge}>{shareStats.today}</span>
                  </div>
                  <div className={styles.statRow}>
                    <span>هذا الأسبوع</span>
                    <span className={styles.statBadge}>{shareStats.week}</span>
                  </div>
                  <div className={styles.statRow}>
                    <span>المجموع</span>
                    <span className={styles.statBadge}>{shareStats.total}</span>
                  </div>
                  <hr className={styles.rule} />
                  <div className={styles.honesty} data-honesty="no-reward-claim">
                    <p className={styles.honestyNote}>عدد مرات المشاركة</p>
                    <div className={styles.honestyCount}>{shareStats.total}</div>
                    <p className={styles.honestyNote}>
                      لا تذكر هذه الصفحة أجرًا أو ثوابًا محددًا، لأن ذلك يحتاج إلى مرجع موثق غير متاح هنا.
                    </p>
                  </div>
                </section>

                <section className={styles.sideCard} aria-label="إعدادات سريعة">
                  <h3 className={styles.sideTitle}>
                    <LegacyIcon name="schedule" />
                    إعدادات سريعة
                  </h3>
                  <div className={styles.switchRow}>
                    <span>المشاركة التلقائية</span>
                    <Switch
                      aria-label="المشاركة التلقائية"
                      checked={settings.autoShare}
                      onCheckedChange={(checked) => saveSettings({ autoShare: checked })}
                    />
                  </div>
                  <div className={styles.fieldRow}>
                    <label htmlFor="quick-share-time">وقت المشاركة</label>
                    <Select value={settings.shareTime} onValueChange={(value) => saveSettings({ shareTime: value })}>
                      <SelectTrigger id="quick-share-time" className={styles.select}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {shareTimeOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label} ({option.time})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className={styles.fieldRow}>
                    <label htmlFor="quick-language">اللغة المفضلة</label>
                    <Select value={settings.language} onValueChange={(value) => saveSettings({ language: value })}>
                      <SelectTrigger id="quick-language" className={styles.select}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {languages.slice(0, 5).map((lang) => (
                          <SelectItem key={lang.code} value={lang.code}>
                            {lang.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </section>

                <section className={styles.sideCard} aria-label="رمز الاستجابة السريع">
                  <h3 className={styles.sideTitle}>
                    <LegacyIcon name="qr_code" />
                    رمز الاستجابة السريع
                  </h3>
                  <img src={generateQRCode()} alt="رمز QR لرابط الآية اليومية" className={styles.qr} />
                  <p className={styles.hint} style={{ textAlign: "center", marginBottom: 10 }}>
                    لنشر التطبيق في المساجد والمدارس
                  </p>
                  <a
                    href={generateQRCode()}
                    download="daily-verse-qr.png"
                    target="_blank"
                    rel="noreferrer"
                    className={cn(styles.btn, styles.btnFull)}
                  >
                    <LegacyIcon name="download" />
                    تحميل الصورة
                  </a>
                </section>
              </aside>
            </div>
          </TabsContent>

          {/* ---- Auto share ---- */}
          <TabsContent value="share" className={styles.tabBody}>
            <div className={styles.twoCol}>
              <section className={styles.sideCard}>
                <h3 className={styles.sideTitle}>
                  <LegacyIcon name="schedule_send" />
                  إعدادات المشاركة التلقائية
                </h3>
                <div className={styles.toggleBox}>
                  <div>
                    <strong>تفعيل المشاركة التلقائية</strong>
                    <span>شارك الخير تلقائيًا مع أحبابك</span>
                  </div>
                  <Switch
                    aria-label="تفعيل المشاركة التلقائية"
                    checked={settings.autoShare}
                    onCheckedChange={(checked) => saveSettings({ autoShare: checked })}
                  />
                </div>

                <div className={styles.stack} style={{ marginTop: 16, gap: 10 }}>
                  <h4 className={styles.sectionTitle} style={{ margin: 0 }}>
                    اختر المنصات للمشاركة
                  </h4>
                  <div className={styles.platformGrid}>
                    {platforms.map((platform) => {
                      const on = settings.sharePlatforms.includes(platform.id);
                      return (
                        <button
                          key={platform.id}
                          type="button"
                          aria-pressed={on}
                          className={cn(styles.platform, on && styles.platformOn)}
                          onClick={() => {
                            const next = on
                              ? settings.sharePlatforms.filter((p) => p !== platform.id)
                              : [...settings.sharePlatforms, platform.id];
                            saveSettings({ sharePlatforms: next });
                          }}
                        >
                          <LegacyIcon name={platform.icon} />
                          {platform.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={styles.fieldRow}>
                  <label htmlFor="share-time">التوقيت المفضل</label>
                  <Select value={settings.shareTime} onValueChange={(value) => saveSettings({ shareTime: value })}>
                    <SelectTrigger id="share-time" className={styles.select}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {shareTimeOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label} — {option.time}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className={styles.fieldRow}>
                  <label htmlFor="custom-message">رسالة شخصية (اختيارية)</label>
                  <Textarea
                    id="custom-message"
                    placeholder="أضف رسالة شخصية تظهر مع كل مشاركة..."
                    value={settings.customMessage}
                    onChange={(e) => saveSettings({ customMessage: e.target.value })}
                    className={styles.textarea}
                    rows={3}
                  />
                  <p className={styles.hint}>مثال: «بارك الله فيكم ونفع بكم».</p>
                </div>
              </section>

              <section className={styles.sideCard}>
                <h3 className={styles.sideTitle}>
                  <LegacyIcon name="contacts" />
                  قائمة جهات الاتصال
                  <span className={styles.statBadge} style={{ marginInlineStart: "auto" }}>
                    {shareContacts.length}
                  </span>
                </h3>

                <div className={styles.contactForm}>
                  <h4 className={styles.sectionTitle} style={{ margin: 0 }}>
                    إضافة جهة اتصال جديدة
                  </h4>
                  <div className={styles.contactFormGrid}>
                    <Input
                      placeholder="الاسم"
                      aria-label="اسم جهة الاتصال"
                      value={newContact.name}
                      onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                      className={styles.input}
                    />
                    <Select
                      value={newContact.platform}
                      onValueChange={(value) => setNewContact({ ...newContact, platform: value })}
                    >
                      <SelectTrigger aria-label="منصة جهة الاتصال" className={styles.select}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="whatsapp">واتساب</SelectItem>
                        <SelectItem value="telegram">تيليجرام</SelectItem>
                        <SelectItem value="sms">رسائل نصية</SelectItem>
                        <SelectItem value="email">إيميل</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Input
                    aria-label="وسيلة الاتصال"
                    placeholder={
                      newContact.platform === "email"
                        ? "البريد الإلكتروني"
                        : newContact.platform === "whatsapp"
                          ? "رقم الواتساب (+966...)"
                          : newContact.platform === "telegram"
                            ? "معرف التيليجرام (@...)"
                            : "رقم الهاتف"
                    }
                    value={newContact.contact}
                    onChange={(e) => setNewContact({ ...newContact, contact: e.target.value })}
                    className={styles.input}
                  />
                  <button type="button" onClick={addContact} className={cn(styles.btn, styles.btnGold, styles.btnFull)}>
                    <LegacyIcon name="add" />
                    إضافة
                  </button>
                </div>

                <div className={styles.featureList} style={{ marginTop: 12 }}>
                  {shareContacts.length > 0 ? (
                    shareContacts.map((contact) => (
                      <div key={contact.id} className={styles.contactRow}>
                        <div>
                          <strong>{contact.name}</strong>
                          <span>
                            {contact.platform === "whatsapp"
                              ? "واتساب"
                              : contact.platform === "telegram"
                                ? "تيليجرام"
                                : contact.platform === "sms"
                                  ? "رسائل نصية"
                                  : "إيميل"}{" "}
                            · {contact.contact}
                          </span>
                        </div>
                        <Switch
                          aria-label={`تفعيل المشاركة مع ${contact.name}`}
                          checked={contact.active}
                          onCheckedChange={() => toggleContact(contact.id)}
                        />
                      </div>
                    ))
                  ) : (
                    <div className={styles.empty}>
                      <LegacyIcon name="person_add" style={{ fontSize: 30 }} />
                      لم تتم إضافة أي جهة اتصال بعد
                    </div>
                  )}
                </div>
              </section>
            </div>
          </TabsContent>

          {/* ---- Widget ---- */}
          <TabsContent value="widget" className={styles.tabBody}>
            <div className={styles.twoCol}>
              <section className={styles.sideCard}>
                <h3 className={styles.sideTitle}>
                  <LegacyIcon name="widgets" />
                  معاينة Widget العالمي
                </h3>
                <div className={styles.widgetWrap}>
                  <div className={styles.widgetShell}>
                    <h4>Android Widget</h4>
                    <div className={styles.widgetCard}>
                      <div className={styles.widgetCardTop}>
                        <span>
                          <span className={styles.widgetAppIcon}>
                            <LegacyIcon name="auto_awesome" />
                          </span>
                          الكتاب المبين
                        </span>
                        <span>آية اليوم</span>
                      </div>
                      <p className={styles.widgetVerse}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p>
                      <p className={styles.widgetSub}>الفاتحة — آية 1</p>
                      <span className={styles.widgetCta}>
                        <LegacyIcon name="menu_book" />
                        اقرأ في التطبيق
                      </span>
                    </div>
                  </div>

                  <div className={styles.widgetShellAlt}>
                    <h4>iOS Widget</h4>
                    <div className={styles.widgetCard}>
                      <div className={styles.widgetCardTop}>
                        <span>
                          <span className={styles.widgetAppIcon}>
                            <LegacyIcon name="menu_book" />
                          </span>
                          الكتاب المبين
                        </span>
                        <span>اليوم</span>
                      </div>
                      <p className={styles.widgetVerse}>الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ</p>
                      <p className={styles.widgetSub}>All praise to Allah, Lord of the worlds</p>
                      <span className={styles.widgetCta}>
                        <LegacyIcon name="touch_app" />
                        انقر للمزيد
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              <section className={styles.sideCard}>
                <h3 className={styles.sideTitle}>
                  <LegacyIcon name="star" />
                  مميزات Widget العالمي
                </h3>
                <div className={styles.featureList}>
                  {[
                    { icon: "update", title: "تحديث تلقائي يومي", desc: "آية جديدة كل يوم دون تدخل المستخدم" },
                    { icon: "language", title: "دعم 30 لغة", desc: "يعرض الآية بلغة المستخدم المحلية" },
                    { icon: "dark_mode", title: "تصميم تكيفي", desc: "يتكيف مع الوضع المظلم والفاتح" },
                    { icon: "touch_app", title: "نقرة واحدة للتطبيق", desc: "ينقل المستخدم مباشرة لقراءة المزيد" },
                    { icon: "offline_bolt", title: "يعمل دون اتصال", desc: "آيات محفوظة للعمل بدون إنترنت" },
                    { icon: "resize", title: "أحجام متعددة", desc: "صغير، متوسط، كبير حسب تفضيل المستخدم" },
                  ].map((feature) => (
                    <div key={feature.title} className={styles.featureRow}>
                      <LegacyIcon name={feature.icon} />
                      <div>
                        <h5>{feature.title}</h5>
                        <p>{feature.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <hr className={styles.rule} style={{ margin: "16px 0" }} />

                <h4 className={styles.sectionTitle}>كيفية إضافة Widget</h4>
                <ul className={styles.steps}>
                  <li>
                    <strong>Android:</strong> اضغط مطولًا على الشاشة الرئيسية ← Widgets ← الكتاب المبين
                  </li>
                  <li>
                    <strong>iOS:</strong> اضغط مطولًا على الشاشة الرئيسية ← + ← الكتاب المبين
                  </li>
                </ul>

                <p className={styles.hint} style={{ margin: "10px 0 14px" }}>
                  المعاينة أعلاه توضيحية لشكل الودجت، والتفعيل الفعلي يتم من تطبيق الجوال.
                </p>
                <Link href="/" className={cn(styles.btn, styles.btnGold, styles.btnFull)}>
                  <LegacyIcon name="download" />
                  تحديث التطبيق للحصول على Widget
                </Link>
              </section>
            </div>
          </TabsContent>

          {/* ---- Settings ---- */}
          <TabsContent value="settings" className={styles.tabBody}>
            <div className={styles.twoCol}>
              <section className={styles.sideCard}>
                <h3 className={styles.sideTitle}>
                  <LegacyIcon name="settings" />
                  الإعدادات العامة
                </h3>

                <h4 className={styles.sectionTitle}>اللغات المدعومة</h4>
                <div className={styles.langGrid} role="group" aria-label="اللغات المدعومة">
                  {languages.map((lang) => {
                    const on = settings.language === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        aria-pressed={on}
                        className={cn(styles.lang, on && styles.langOn)}
                        onClick={() => saveSettings({ language: lang.code })}
                      >
                        <span aria-hidden="true">{lang.flag}</span>
                        {lang.name}
                      </button>
                    );
                  })}
                </div>

                <hr className={styles.rule} style={{ margin: "18px 0" }} />

                <h4 className={styles.sectionTitle}>تفضيلات المحتوى</h4>
                <div className={styles.switchRow} style={{ padding: "6px 0" }}>
                  <div>
                    <span style={{ color: "var(--ink)", fontWeight: 600 }}>تضمين الصوت</span>
                    <p className={styles.hint} style={{ margin: 0 }}>
                      إضافة تلاوة صوتية مع المشاركة
                    </p>
                  </div>
                  <Switch
                    aria-label="تضمين الصوت"
                    checked={settings.includeAudio}
                    onCheckedChange={(checked) => saveSettings({ includeAudio: checked })}
                  />
                </div>
                <div className={styles.fieldRow}>
                  <label htmlFor="tafsir-kind">نوع التفسير المفضل</label>
                  <Select defaultValue="simplified">
                    <SelectTrigger id="tafsir-kind" className={styles.select}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="simplified">تفسير مبسط</SelectItem>
                      <SelectItem value="detailed">تفسير مفصل</SelectItem>
                      <SelectItem value="linguistic">تفسير لغوي</SelectItem>
                      <SelectItem value="jurisprudential">تفسير فقهي</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className={styles.fieldRow}>
                  <label htmlFor="dua-kind">نوع الدعاء المرفق</label>
                  <Select defaultValue="daily">
                    <SelectTrigger id="dua-kind" className={styles.select}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">دعاء يومي عام</SelectItem>
                      <SelectItem value="related">دعاء مرتبط بالآية</SelectItem>
                      <SelectItem value="prophetic">دعاء نبوي</SelectItem>
                      <SelectItem value="none">بدون دعاء</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </section>

              <section className={styles.sideCard}>
                <h3 className={styles.sideTitle}>
                  <LegacyIcon name="smart_toy" />
                  ربط الذكاء الاصطناعي
                </h3>

                <div className={styles.assistantBox}>
                  <div className={styles.assistantHead}>
                    <span className={styles.assistantBadge} aria-hidden="true">
                      <LegacyIcon name="psychology" />
                    </span>
                    <h4>المساعد الذكي</h4>
                  </div>
                  <p className={styles.panelText}>
                    مساعد تعليمي يعرض المادة المسجّلة في هذا التطبيق فقط، وليس مفتياً ولا مصدرًا معتمدًا.
                    استفسره عن الآية اليومية ليعرض ما هو مسجَّل لا حكمًا شرعيًا.
                  </p>
                  <div className={styles.switchRow}>
                    <span>تفعيل المساعد الذكي</span>
                    <Switch aria-label="تفعيل المساعد الذكي" defaultChecked />
                  </div>
                  <div className={styles.switchRow}>
                    <span>إجابات صوتية</span>
                    <Switch aria-label="إجابات صوتية" />
                  </div>
                  <div className={styles.switchRow}>
                    <span>حفظ المحادثات</span>
                    <Switch aria-label="حفظ المحادثات" defaultChecked />
                  </div>
                </div>

                <h4 className={styles.sectionTitle} style={{ marginTop: 16 }}>
                  أنواع الاستفسارات المدعومة
                </h4>
                <div className={styles.featureList}>
                  {[
                    { icon: "help", text: "تفسير الآية بالتفصيل", active: true },
                    { icon: "history_edu", text: "أسباب النزول", active: true },
                    { icon: "gavel", text: "الأحكام الفقهية", active: true },
                    { icon: "psychology", text: "التطبيق في الحياة العملية", active: true },
                    { icon: "school", text: "الدروس والعبر", active: false },
                    { icon: "language", text: "المعاني اللغوية", active: false },
                  ].map((item) => (
                    <div key={item.text} className={styles.queryRow}>
                      <span>
                        <LegacyIcon name={item.icon} />
                        {item.text}
                      </span>
                      <Switch aria-label={item.text} checked={item.active} />
                    </div>
                  ))}
                </div>

                <Link href="/basirah" className={cn(styles.btn, styles.btnGold, styles.btnFull)} style={{ marginTop: 14 }}>
                  <LegacyIcon name="chat" />
                  تجربة المساعد الذكي الآن
                </Link>
              </section>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
