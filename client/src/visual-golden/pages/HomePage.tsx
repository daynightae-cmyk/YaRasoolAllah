import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  BookMarked,
  Moon,
  Sparkles,
  Calendar,
  Headphones,
  FileText,
  Search,
  Compass,
  Feather,
  Library,
  Users,
  Sun,
  ShieldCheck,
  Layers,
  Play,
  X,
  Route,
  StickyNote,
  Heart,
} from "lucide-react";
import { apiUrl } from "@/lib/api-origin";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { SectionEntry3D } from "@/visual-golden/components/entry/SectionEntry3D";
import {
  readingProgressPercent,
  readingResumeTarget,
} from "@/visual-golden/lib/institution/reading-progress";
import {
  getDailyVerse,
  getQuranChapters,
  type DailyVerse,
  type QuranChapter,
} from "@/services/quranService";
import { discoveryFacts, recentCatalogAdditions } from "@/visual-golden/services/discovery";
import { SEERAH_COUNTS } from "@/visual-golden/services/seerah";
import { ATLAS_COUNTS } from "@/visual-golden/services/atlas";
import { KIDS_COUNTS } from "@/visual-golden/services/kids";
import { KIDS_VIDEO_COUNT } from "@/visual-golden/services/kids-media/catalog-count.generated";
import { HADITH_COLLECTIONS } from "@/data/hadithData";
import { sourceRegistry } from "@shared/source-registry";
import { providerPolicyRegistry } from "@shared/knowledge-registry";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import styles from "./HomePage.module.css";

/**
 * The approved OWNER_REFERENCE_PACK 01_home composition:
 * hero (title block + measured statistics) · content filter bar ·
 * three primary wing cards · six secondary wing cards ·
 * learning journey + latest additions.
 *
 * The whole composition is one viewport: nothing renders below it, so the page
 * never scrolls. Secondary content (the daily verse, the local reading state)
 * opens inside the composition as an overlay panel.
 */

type GateTier = "primary" | "secondary";

const gateways: Array<{
  to: "/seerah" | "/quran" | "/hadith" | "/library" | "/atlas" | "/kids" | "/audio" | "/daily" | "/sources";
  tier: GateTier;
  title: string;
  en: string;
  desc: string;
  enDesc: string;
  img: string;
  icon: typeof BookMarked;
  color: string;
}> = [
  {
    to: "/quran" as const,
    tier: "primary",
    title: "القرآن الكريم",
    en: "The Noble Qur’an",
    desc: "المصحف الكريم مع التفسير والعلوم المتعلقة به",
    enDesc: "The Mushaf with tafsir and the sciences that surround it",
    img: worldPlateForWing("quran").plate,
    icon: BookMarked,
    color: "teal",
  },
  {
    to: "/library" as const,
    tier: "primary",
    title: "المكتبة",
    en: "The Library",
    desc: "مكتبة شاملة في علوم الشريعة واللغة والتاريخ",
    enDesc: "A comprehensive library of jurisprudence, language and history",
    img: worldPlateForWing("library").plate,
    icon: Library,
    color: "violet",
  },
  {
    to: "/hadith" as const,
    tier: "primary",
    title: "دار الحديث",
    en: "Hadith Hall",
    desc: "جمع روايات السنة النبوية وشروحها ودراستها",
    enDesc: "The prophetic Sunnah, its explanations and its study",
    img: worldPlateForWing("hadith").plate,
    icon: Feather,
    color: "cyan",
  },
  {
    to: "/sources" as const,
    tier: "secondary",
    title: "خزانة المصادر",
    en: "Sources Vault",
    desc: "سجل المراجع والمصادر وبيانات التحقيق",
    enDesc: "The registry of references, sources and verification data",
    img: worldPlateForWing("sources").plate,
    icon: ShieldCheck,
    color: "slate",
  },
  {
    to: "/audio" as const,
    tier: "secondary",
    title: "ستوديو التلاوات",
    en: "Audio & Recitations",
    desc: "تلاوات قرآنية ومحاضرات ودروس علمية",
    enDesc: "Recitations, lectures and lessons from governed providers",
    img: worldPlateForWing("audio").plate,
    icon: Headphones,
    color: "teal",
  },
  {
    to: "/seerah" as const,
    tier: "secondary",
    title: "السيرة النبوية",
    en: "Prophetic Biography",
    desc: "سيرة النبي ﷺ وحياته ودعوة الإسلام",
    enDesc: "The life of the Prophet ﷺ and the call of Islam",
    img: worldPlateForWing("seerah").plate,
    icon: Compass,
    color: "amber",
  },
  {
    to: "/atlas" as const,
    tier: "secondary",
    title: "الأطلس التاريخي",
    en: "Historical Atlas",
    desc: "خرائط تفاعلية لأحداث وحضارات التاريخ الإسلامي",
    enDesc: "Interactive maps of Islamic history, with stated limits",
    img: worldPlateForWing("atlas").plate,
    icon: Sun,
    color: "rose",
  },
  {
    to: "/daily" as const,
    tier: "secondary",
    title: "اليوم النبوي والعبادات",
    en: "Daily Guidance & Worship",
    desc: "هدي النبي ﷺ في حياته اليومية والعبادات",
    enDesc: "The Prophet’s ﷺ guidance in daily life and worship",
    img: worldPlateForWing("daily").plate,
    icon: Moon,
    color: "emerald",
  },
  {
    to: "/kids" as const,
    tier: "secondary",
    title: "الأطفال والعائلة",
    en: "Children & Family",
    desc: "محتوى تربوي وقيمي للأسرة المسلمة",
    enDesc: "Educational and value-based content for the Muslim family",
    img: worldPlateForWing("kids").plate,
    icon: Users,
    color: "rose",
  },
];

const filterTabs = [
  { label: "استكشاف المحتوى", en: "Explore content", to: "/basirah", icon: Compass },
  { label: "جميع المحتويات", en: "All content", to: "/library", icon: Layers },
  { label: "المؤلفون", en: "Authors", to: "/library", icon: Feather },
  { label: "العصور", en: "Eras", to: "/seerah/database", icon: Calendar },
  { label: "الموضوعات", en: "Topics", to: "/library", icon: FileText },
] as const;

/** Registry availability, stated plainly — never a decorative tag. */
const AVAILABILITY_LABEL: Record<string, string> = {
  full_text_cleared: "نص كامل مرخّص",
  streaming_cleared: "بث مرخّص",
  external_link_only: "رابط خارجي",
  catalog_only: "فهرس فقط",
};

export function HomePage() {
  const [, navigate] = useLocation();
  const [heroQ, setHeroQ] = useState("");
  const [chapters, setChapters] = useState<QuranChapter[]>([]);
  const [daily, setDaily] = useState<DailyVerse | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  // Live reciter count from the governed provider — null until proven, never
  // a sample statistic. Failure keeps the honest "provider unavailable" state.
  const [reciterCount, setReciterCount] = useState<number | null>(null);
  const lang = useInstitution((s) => s.lang);
  const favorites = useInstitution((s) => s.favorites);
  const notes = useInstitution((s) => s.notes);
  const visits = useInstitution((s) => s.visits);
  const journey = useInstitution((s) => s.journey);
  const readingProgress = useInstitution((s) => s.readingProgress);
  const setPanel = useInstitution((s) => s.setPanel);
  const resumeTarget = useMemo(() => readingResumeTarget(readingProgress), [readingProgress]);
  const resumePercent = readingProgressPercent(resumeTarget);
  const seerahProgress = useMemo(
    () => readingProgress.find((entry) => entry.surface === "seerah") ?? null,
    [readingProgress],
  );
  const aboutRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    getQuranChapters()
      .then((items) => {
        if (!cancelled) setChapters(items);
      })
      .catch(() => {
        if (!cancelled) setChapters([]);
      });
    getDailyVerse()
      .then((verse) => {
        if (!cancelled) setDaily(verse);
      })
      .catch(() => {
        if (!cancelled) setDaily(null);
      });
    // Governed recitation availability for surah 1 — the same endpoint and
    // https/mp3quran filter the audio studio uses. Count only what the
    // provider actually returned; a failure leaves the count unknown.
    const controller = new AbortController();
    fetch(apiUrl("/api/content/audio/reciters?sura=1"), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<{ reciters?: { streamUrl?: string }[] }>;
      })
      .then((data) => {
        if (cancelled) return;
        const items = (data.reciters ?? []).filter((item) => {
          try {
            const url = new URL(item.streamUrl ?? "");
            return url.protocol === "https:"
              && (url.hostname === "mp3quran.net" || url.hostname.endsWith(".mp3quran.net"));
          } catch {
            return false;
          }
        });
        setReciterCount(items.length);
      })
      .catch(() => {
        if (!cancelled) setReciterCount(null);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (!aboutOpen) return undefined;
    aboutRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAboutOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aboutOpen]);

  const facts = discoveryFacts(chapters);
  const recentAdditions = useMemo(() => recentCatalogAdditions(4), []);
  const recentJourney = journey.slice(0, 3);
  const primaryGates = gateways.filter((gate) => gate.tier === "primary");
  const secondaryGates = gateways.filter((gate) => gate.tier === "secondary");

  /** Real, measured figures — never the reference's illustrative numbers. */
  // Null until the governed provider proves a count — never a sample figure.
  const reciterStat = reciterCount ?? "—";
  const stats = [
    { value: facts.works ? facts.works.toLocaleString("en-US") : "—", label: "كتاب ومصدر مسجّل" },
    { value: facts.hadithSamples ? facts.hadithSamples.toLocaleString("en-US") : "—", label: "سجل حديث محلي قيد المراجعة" },
    { value: typeof reciterStat === "number" ? reciterStat.toLocaleString("en-US") : reciterStat, label: "تلاوة متاحة من المزوّد" },
    { value: facts.readableVersions ? facts.readableVersions.toLocaleString("en-US") : "—", label: "نسخة رقمية قابلة للقراءة" },
  ];

  const statsFor = (path: (typeof gateways)[number]["to"]) => {
    switch (path) {
      case "/quran":
        return [
          facts.surahs ? `${facts.surahs} سورة` : "—",
          facts.ayahs ? `${facts.ayahs} آية` : "—",
        ];
      case "/library":
        return [`${facts.works} عملًا`, `${facts.readableVersions} نسخة قابلة للقراءة`];
      case "/hadith":
        return [`${HADITH_COLLECTIONS.length} مجموعات`, `${facts.hadithSamples} سجلًا محليًا`];
      case "/sources":
        return [`${sourceRegistry.length} مصدرًا`, `${providerPolicyRegistry.length} سياسة مزوّد`];
      case "/audio":
        return [reciterCount !== null ? `${reciterCount} تلاوة متاحة` : "تُجلب عند الدخول", "تشغيل مباشر"];
      case "/seerah":
        return [`${SEERAH_COUNTS.chapters} فصلًا`, `${SEERAH_COUNTS.timelineEvents} محطة`];
      case "/atlas":
        return [`${ATLAS_COUNTS.nodes} موضعًا`, `${ATLAS_COUNTS.compositeRoutes} مسارًا`];
      case "/daily":
        return ["مواقيت حية", "أذكار وتقويم"];
      case "/kids":
        return [`${KIDS_COUNTS.adaptations} تكييفًا`, `${KIDS_VIDEO_COUNT} حلقة`];
      default:
        return [];
    }
  };

  return (
    <SectionEntry3D wing="home" variant="threshold">
      <div className={styles.home} data-home-golden="01">
        {/* ------------------------------------------------------------ hero */}
        <section className={styles.hero} data-visual="home-gateway">
          <img className={styles.heroBg} src={worldPlateForWing("home").plate} alt="" />
          <div className={styles.heroShade} aria-hidden="true" />
          {/* The companion parks here: pure artwork between the statistics and
              the copy, so it never covers a control or a line of text. */}
          <span className={styles.aneesSeat} data-anees-park aria-hidden="true" />

          <aside className={styles.stats} aria-label="أرقام مقيسة من السجلات">
            {stats.map((stat) => (
              <div key={stat.label} className={styles.stat}>
                <b>{stat.value}</b>
                <span>{stat.label}</span>
              </div>
            ))}
          </aside>

          <div className={styles.heroCopy}>
            <h1 className={styles.heroTitle}>بوابة المعرفة الإسلامية</h1>
            <p className={styles.heroSub}>
              منارة رقمية تجمع بين أصالة المصادر، وعمق العلوم، وسهولة الوصول، في تجربة معرفية متكاملة
              للقرآن والسنة والسيرة والتراث الإسلامي.
            </p>
            <ul className={styles.heroFeatures}>
              <li>
                <BookMarked size={16} aria-hidden="true" /> مصادر موثوقة — تحقيق ورصد علمي
              </li>
              <li>
                <Layers size={16} aria-hidden="true" /> محتوى متكامل — في جميع العلوم الإسلامية
              </li>
              <li>
                <Search size={16} aria-hidden="true" /> تجربة معرفية راقية — بحث متقدم وتصفح ذكي
              </li>
            </ul>
            <div className={styles.heroCtas}>
              <Link href="/seerah" className={styles.ctaPrimary}>
                ابدأ رحلتك المعرفية <span aria-hidden="true">←</span>
              </Link>
              <button type="button" className={styles.ctaSecondary} onClick={() => setAboutOpen(true)}>
                <Play size={14} aria-hidden="true" /> شاهد التعريف بالمنصة
              </button>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------ filter bar */}
        <div className={styles.filterBar}>
          <form
            className={styles.filterSearch}
            onSubmit={(event) => {
              event.preventDefault();
              navigate(heroQ.trim() ? `/basirah?q=${encodeURIComponent(heroQ.trim())}` : "/basirah");
            }}
          >
            <Search size={15} aria-hidden="true" />
            <input
              value={heroQ}
              onChange={(event) => setHeroQ(event.target.value)}
              placeholder="ابحث في مكتبة بوابة النور..."
              aria-label="البحث في بصيرة"
            />
          </form>
          <nav className={styles.filterTabs} aria-label="تصفح المحتوى">
            {filterTabs
              .slice(1)
              .reverse()
              .map(({ label, en, to, icon: Icon }) => (
                <Link key={label} href={to} className={styles.filterTab}>
                  <Icon size={14} aria-hidden="true" />
                  <span>{lang === "ar" ? label : en}</span>
                </Link>
              ))}
          </nav>
          <Link href={filterTabs[0].to} className={styles.filterExplore}>
            <Compass size={15} aria-hidden="true" />
            <span>{lang === "ar" ? filterTabs[0].label : filterTabs[0].en}</span>
          </Link>
        </div>

        {/* --------------------------------------------- primary wing cards */}
        <section className={styles.rowPrimary} aria-label={`أقسام المعرفة (${gateways.length})`}>
          {primaryGates.map((gate) => {
            const Icon = gate.icon;
            return (
              <Link key={gate.to} href={gate.to} className={styles.primaryCard}>
                <img className={styles.cardArt} src={gate.img} alt="" loading="lazy" decoding="async" />
                <span className={styles.cardShade} aria-hidden="true" />
                <div className={styles.cardBody}>
                  <h2>
                    <Icon size={16} aria-hidden="true" /> {lang === "ar" ? gate.title : gate.en}
                  </h2>
                  <p>{lang === "ar" ? gate.desc : gate.enDesc}</p>
                </div>
                <ul className={styles.cardStats}>
                  {statsFor(gate.to).map((item, index) => (
                    <li key={`${gate.to}-${index}`}>{item}</li>
                  ))}
                </ul>
                <i className={styles.cardGo} aria-hidden="true">
                  ←
                </i>
              </Link>
            );
          })}
        </section>

        {/* ------------------------------------------- secondary wing cards */}
        <section className={styles.rowSecondary} aria-label="أقسام أخرى">
          {secondaryGates.map((gate) => {
            const Icon = gate.icon;
            return (
              <Link key={gate.to} href={gate.to} className={styles.secondaryCard}>
                <img className={styles.cardArt} src={gate.img} alt="" loading="lazy" decoding="async" />
                <span className={styles.cardShade} aria-hidden="true" />
                <span className={styles.cardIcon} aria-hidden="true">
                  <Icon size={15} />
                </span>
                <div className={styles.cardBody}>
                  <h2>{lang === "ar" ? gate.title : gate.en}</h2>
                </div>
                <ul className={styles.cardStats}>
                  <li>{statsFor(gate.to).join(" · ")}</li>
                </ul>
                <i className={styles.cardGo} aria-hidden="true">
                  ←
                </i>
              </Link>
            );
          })}
        </section>

        {/* ------------------------------- latest additions + learning journey */}
        <section className={styles.bottomRow}>
          <article className={styles.additionsPanel}>
            <header className={styles.panelHead}>
              <h2>
                <Sparkles size={15} aria-hidden="true" /> أحدث الإضافات
              </h2>
              <Link href="/library" className={styles.panelLink}>
                عرض الكل ←
              </Link>
            </header>
            <ul className={styles.additions} data-visual="home-recent-additions">
              {recentAdditions.map((item) => (
                <li key={item.versionId}>
                  <Link href={item.path} className={styles.additionItem}>
                    <span className={styles.additionCover} aria-hidden="true">
                      <b>{item.titleAr}</b>
                    </span>
                    <span className={styles.additionText}>
                      <small>{AVAILABILITY_LABEL[item.contentAvailability]}</small>
                      <strong>{item.titleAr}</strong>
                      <span>{item.authorAr}</span>
                      <em>
                        توثيق السجل:{" "}
                        {new Date(item.checkedAt).toLocaleDateString("ar", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </em>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </article>

          <article className={styles.journeyPanel}>
            <header className={styles.panelHead}>
              <h2>
                <Route size={15} aria-hidden="true" /> مساري التعليمي
              </h2>
            </header>
            <p className={styles.journeyLead}>
              {resumeTarget?.path ? (
                <Link href={resumeTarget.path} className={styles.resumeLink}>
                  تابع القراءة: {resumeTarget.locationAr || resumeTarget.titleAr}
                </Link>
              ) : (
                "لا يوجد موضع قراءة محفوظ بعد."
              )}
            </p>
            {resumePercent !== null ? (
              <div
                className={styles.progressBar}
                role="progressbar"
                aria-label="تقدم القراءة المحلي"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={resumePercent}
              >
                <div style={{ width: `${resumePercent}%` }} />
              </div>
            ) : null}
            <ol className={styles.journeyList} data-visual="home-learning-journey">
              {recentJourney.slice(0, 2).map((event) => (
                <li key={event.id}>
                  {event.path ? <Link href={event.path}>{event.label}</Link> : <span>{event.label}</span>}
                  <small>
                    {event.kind === "visit" ? "زيارة" : event.kind === "bookmark" ? "حفظ" : "ملاحظة"}
                  </small>
                </li>
              ))}
              {recentJourney.length === 0 ? (
                <li className={styles.journeyEmpty}>لا نشاط مسجّل على هذا الجهاز بعد.</li>
              ) : null}
            </ol>
            <footer className={styles.journeyFooter}>
              <span>
                <Heart size={13} aria-hidden="true" /> {favorites.length} محفوظات
              </span>
              <span>
                <StickyNote size={13} aria-hidden="true" /> {notes.length} ملاحظات
              </span>
              <span>
                <Compass size={13} aria-hidden="true" /> {Object.keys(visits).length} أبواب زرتها
              </span>
              <em>مسار تعلّم محايد على هذا الجهاز — ليس تقييمًا للعبادة</em>
            </footer>
            <button type="button" className={styles.ctaPrimary} onClick={() => setPanel("journey")}>
              استكشف المسارات <span aria-hidden="true">←</span>
            </button>
          </article>
        </section>

        {/* ------------------------------------------- in-composition panel */}
        {aboutOpen ? (
          <div
            className={styles.aboutPanel}
            role="dialog"
            aria-modal="true"
            aria-label="التعريف بالمنصة"
            ref={aboutRef}
            tabIndex={-1}
          >
            <div className={styles.aboutCard}>
              <header className={styles.panelHead}>
                <h2>التعريف بالمنصة</h2>
                <button type="button" onClick={() => setAboutOpen(false)} aria-label="إغلاق">
                  <X size={16} />
                </button>
              </header>
              <p>
                بوابة معرفية واحدة تجمع القرآن والسنة والسيرة والتراث: كل رقم فيها مقيس من السجلات
                المحكومة، وكل مادة مرتبطة بمصدرها وحالة مراجعتها وحقوقها.
              </p>
              <p className={styles.aboutNote}>
                {seerahProgress?.completed !== null && seerahProgress?.completed !== undefined
                  ? `السيرة: ${seerahProgress.completed} من ${seerahProgress.total ?? "—"} فصلًا على هذا الجهاز`
                  : "لا يوجد عدد مقروء مسجل في السيرة على هذا الجهاز."}
              </p>
              {daily ? (
                <blockquote className={styles.dailyVerse} dir="rtl" lang="ar">
                  {daily.arabic}
                  <footer>
                    سورة {daily.surahName} · الآية {daily.ayah}
                  </footer>
                </blockquote>
              ) : (
                <p className={styles.aboutNote}>جارٍ تحميل آية اليوم من المصحف المحلي…</p>
              )}
              <div className={styles.aboutActions}>
                <Link href="/quran" className={styles.ctaPrimary} onClick={() => setAboutOpen(false)}>
                  افتح المصحف
                </Link>
                <button type="button" className={styles.ctaSecondary} onClick={() => setAboutOpen(false)}>
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </SectionEntry3D>
  );
}
