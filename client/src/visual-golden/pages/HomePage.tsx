import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Moon,
  Sparkles,
  Calendar,
  Headphones,
  FileText,
  Bookmark,
  Search,
  Compass,
  Feather,
  Library,
  Users,
  Sun,
  ShieldCheck,
} from "lucide-react";
import { art } from "@/visual-golden/mock/art";
import { apiUrl } from "@/lib/api-origin";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { SectionEntry3D } from "@/visual-golden/components/entry/SectionEntry3D";
import {
  readingProgressPercent,
  readingResumeTarget,
} from "@/visual-golden/lib/institution/reading-progress";
import { ViewSwitcher, type ViewMode } from "@/visual-golden/components/present/ViewSwitcher";
import {
  getDailyVerse,
  getQuranChapters,
  type DailyVerse,
  type QuranChapter,
} from "@/services/quranService";
import { discoveryFacts, recentCatalogAdditions } from "@/visual-golden/services/discovery";
import { SEERAH_COUNTS } from "@/visual-golden/services/seerah";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import styles from "./HomePage.module.css";

const gateways = [
  {
    to: "/seerah" as const,
    title: "السيرة النبوية",
    en: "Prophetic Biography",
    desc: "رحلة سردية موثقة في حياة النبي ﷺ من مولده إلى وفاته",
    enDesc: "A sourced narrative journey through the Prophet's life ﷺ",
    img: worldPlateForWing("seerah").plate,
    icon: Compass,
    color: "amber",
  },
  {
    to: "/quran" as const,
    title: "القرآن الكريم",
    en: "The Qur'an",
    desc: "المصحف العربي، القراءة، البحث، والتفسير بالسياق النبوي",
    enDesc: "Arabic text, reading, search and prophetic-context tafsir",
    img: worldPlateForWing("quran").plate,
    icon: BookMarked,
    color: "teal",
  },
  {
    to: "/hadith" as const,
    title: "السنة والحديث",
    en: "Sunnah & Hadith",
    desc: "فهرس المصادر وسجلات محلية قيد المراجعة والتوثيق",
    enDesc: "Source catalog and local records under review",
    img: worldPlateForWing("hadith").plate,
    icon: Feather,
    color: "cyan",
  },
  {
    to: "/library" as const,
    title: "مكتبة الرفوف",
    en: "Library on Shelves",
    desc: "أرفف تفاعلية للكتب والمصادر التراثية والمعاصرة",
    enDesc: "Interactive shelves of classical and modern Islamic texts",
    img: worldPlateForWing("library").plate,
    icon: Library,
    color: "violet",
  },
  {
    to: "/atlas" as const,
    title: "الأطلس التاريخي",
    en: "Historical Atlas",
    desc: "مواضع ومسارات تخطيطية للسيرة النبوية",
    enDesc: "Schematic places and routes through the Seerah",
    img: worldPlateForWing("atlas").plate,
    icon: Sun,
    color: "rose",
  },
  {
    to: "/kids" as const,
    title: "الأسرة والطفل",
    en: "Family & Children",
    desc: "مساحة آمنة تربوية بلا تجسيد تحبب الأجيال في رسول الله ﷺ",
    enDesc: "A secure, ad-free world nurturing the love of the Prophet ﷺ",
    img: worldPlateForWing("kids").plate,
    icon: Users,
    color: "rose",
  },
  {
    to: "/audio" as const,
    title: "ستوديو التلاوات",
    en: "Recitation Studio",
    desc: "تلاوات حقيقية من مزوّد موثّق مع تحكم كامل بالاستماع",
    enDesc: "Real recitations from a governed provider with full playback control",
    img: worldPlateForWing("audio").plate,
    icon: Headphones,
    color: "teal",
  },
  {
    to: "/daily" as const,
    title: "محراب اليوم",
    en: "Daily Sanctuary",
    desc: "مواقيت الصلاة والذكر والتقويم الهجري حسب المكان",
    enDesc: "Prayer times, adhkar and Hijri calendar by location",
    img: worldPlateForWing("daily").plate,
    icon: Moon,
    color: "emerald",
  },
  {
    to: "/sources" as const,
    title: "خزانة المصادر",
    en: "Sources Vault",
    desc: "الأصول، الحقوق، المزودون، وضمانات النزاهة العلمية",
    enDesc: "Origins, rights, providers and editorial integrity",
    img: worldPlateForWing("sources").plate,
    icon: ShieldCheck,
    color: "slate",
  },
];

const quick = [
  { to: "/quran" as const, label: "القرآن الكريم", en: "The Qur'an", icon: BookMarked },
  { to: "/daily" as const, label: "مرصد الصلاة", en: "Prayer Times", icon: Moon },
  { to: "/daily" as const, label: "الأدعية", en: "Adhkar", icon: Sparkles },
  { to: "/daily" as const, label: "التقويم الهجري", en: "Hijri Calendar", icon: Calendar },
  { to: "/audio" as const, label: "التلاوات الصوتية", en: "Qur'an Audio", icon: Headphones },
  { to: "/basirah" as const, label: "بصيرة", en: "Basirah Research", icon: Search },
  { to: "/library" as const, label: "المقالات", en: "Library", icon: FileText },
  { to: "/hadith" as const, label: "الحديث", en: "Hadith", icon: BookMarked },
];

type DeckView = "home" | "wings" | "today" | "ledger";

const decks: { id: DeckView; ar: string; en: string }[] = [
  { id: "home", ar: "الدار", en: "Home" },
  { id: "wings", ar: "الأجنحة", en: "Wings" },
  { id: "today", ar: "اليوم", en: "Today" },
  { id: "ledger", ar: "سجلّي", en: "Journal" },
];

type HomeLight = {
  key: string;
  ar: string;
  en: string;
  x: number;
  y: number;
  wash: string;
  glow: string;
  opacity: number;
};

/** Ambient light derived from the visitor's local clock — decorative only. */
function homeLightAt(hour: number): HomeLight {
  if (hour >= 5 && hour < 8) {
    return {
      key: "fajr", ar: "إضاءة الفجر", en: "First light",
      x: 82, y: 70, wash: "rgba(214, 146, 112, 0.20)", glow: "rgba(255, 194, 138, 0.36)", opacity: 0.9,
    };
  }
  if (hour >= 8 && hour < 12) {
    return {
      key: "morning", ar: "إضاءة الصباح", en: "Morning light",
      x: 74, y: 52, wash: "rgba(236, 196, 124, 0.16)", glow: "rgba(255, 224, 165, 0.30)", opacity: 0.78,
    };
  }
  if (hour >= 12 && hour < 16) {
    return {
      key: "noon", ar: "إضاءة الظهيرة", en: "Midday light",
      x: 64, y: 32, wash: "rgba(245, 226, 168, 0.12)", glow: "rgba(255, 243, 205, 0.24)", opacity: 0.7,
    };
  }
  if (hour >= 16 && hour < 19) {
    return {
      key: "asr", ar: "إضاءة العصر", en: "Afternoon light",
      x: 54, y: 58, wash: "rgba(232, 168, 104, 0.18)", glow: "rgba(255, 206, 138, 0.32)", opacity: 0.84,
    };
  }
  if (hour >= 19 && hour < 21) {
    return {
      key: "maghrib", ar: "إضاءة الغروب", en: "Evening light",
      x: 44, y: 74, wash: "rgba(196, 112, 88, 0.20)", glow: "rgba(255, 168, 112, 0.34)", opacity: 0.88,
    };
  }
  return {
    key: "night", ar: "إضاءة الليل", en: "Night light",
    x: 30, y: 82, wash: "rgba(74, 104, 156, 0.18)", glow: "rgba(146, 178, 226, 0.22)", opacity: 0.82,
  };
}

export function HomePage() {
  // «ساحة المدينة» is the default wings view: the city square where each wing
  // is a house seen from afar. Cards / panorama / path stay one tap away.
  const [mode, setMode] = useState<ViewMode>("city");
  const [deck, setDeck] = useState<DeckView>("home");
  const [, navigate] = useLocation();
  const [heroQ, setHeroQ] = useState("");
  const [chapters, setChapters] = useState<QuranChapter[]>([]);
  const [daily, setDaily] = useState<DailyVerse | null>(null);
  const [now, setNow] = useState(() => new Date());
  const gatewayRef = useRef<HTMLElement>(null);
  const parallaxFrame = useRef(0);
  const light = useMemo(() => homeLightAt(now.getHours()), [now]);
  const lightStyle = {
    "--home-light-x": `${light.x}%`,
    "--home-light-y": `${light.y}%`,
    "--home-light-wash": light.wash,
    "--home-light-glow": light.glow,
    "--home-light-opacity": light.opacity,
  } as CSSProperties;
  // Live reciter count from the governed provider — null until proven, never
  // a sample statistic. Failure keeps the honest "provider unavailable" state.
  const [reciterCount, setReciterCount] = useState<number | null>(null);
  const lang = useInstitution((s) => s.lang);
  const favorites = useInstitution((s) => s.favorites);
  const notes = useInstitution((s) => s.notes);
  const visits = useInstitution((s) => s.visits);
  const journey = useInstitution((s) => s.journey);
  const readingProgress = useInstitution((s) => s.readingProgress);
  const toggleFavorite = useInstitution((s) => s.toggleFavorite);
  const resumeTarget = useMemo(() => readingResumeTarget(readingProgress), [readingProgress]);
  const resumePercent = readingProgressPercent(resumeTarget);
  const seerahProgress = useMemo(
    () => readingProgress.find((entry) => entry.surface === "seerah") ?? null,
    [readingProgress],
  );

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
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => () => cancelAnimationFrame(parallaxFrame.current), []);

  const onGatewayPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = gatewayRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 12;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 8;
    cancelAnimationFrame(parallaxFrame.current);
    parallaxFrame.current = requestAnimationFrame(() => {
      el.style.setProperty("--home-parallax-x", `${x.toFixed(2)}px`);
      el.style.setProperty("--home-parallax-y", `${y.toFixed(2)}px`);
    });
  };

  const resetGatewayParallax = () => {
    const el = gatewayRef.current;
    if (!el) return;
    cancelAnimationFrame(parallaxFrame.current);
    el.style.setProperty("--home-parallax-x", "0px");
    el.style.setProperty("--home-parallax-y", "0px");
  };

  // The home is one contained workspace: it must occupy exactly the space the
  // shell leaves between the rendered header, language notice and footer.
  // A static 100dvh calc drifts by a few pixels (font metrics, notice, footer
  // wrapping), which is enough to bring document scroll back. Measured once,
  // then kept honest through ResizeObserver.
  const pageRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const main = el.closest("main");
    const area = main?.parentElement;
    if (!main || !area) return;
    const header = area.querySelector(":scope > header");
    const footer = area.querySelector(":scope > footer");
    const sibling = main.previousElementSibling;
    const notice = sibling instanceof HTMLElement && sibling !== header ? sibling : null;
    let raf = 0;
    const apply = () => {
      // At ≤1024 the shell owns a fixed mainArea height; above it the viewport
      // itself is the frame. Both paths subtract the real chrome, never a guess.
      const fixedShell = window.matchMedia("(max-width: 1024px)").matches;
      const base = fixedShell ? area.getBoundingClientRect().height : window.innerHeight;
      const available = base
        - (header?.getBoundingClientRect().height ?? 0)
        - (footer?.getBoundingClientRect().height ?? 0)
        - (notice?.getBoundingClientRect().height ?? 0);
      if (available > 240) {
        el.style.setProperty("--home-available", `${Math.floor(available) - 1}px`);
      }
    };
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(apply);
    };
    apply();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    [header, footer, notice].forEach((node) => node && observer?.observe(node));
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, []);

  const facts = discoveryFacts(chapters);
  const recentAdditions = useMemo(() => recentCatalogAdditions(4), []);
  const recentJourney = journey.slice(0, 4);
  const recentFavorites = favorites.slice(0, 3);
  const previewFor = (path: (typeof gateways)[number]["to"]) => {
    if (path === "/quran" && facts.surahs)
      return lang === "ar" ? `${facts.surahs} سورة في النص المحلي` : `${facts.surahs} chapters in the local text`;
    if (path === "/seerah" && facts.seerahChapters)
      return lang === "ar" ? `${facts.seerahChapters} فصلًا سرديًا` : `${facts.seerahChapters} narrative chapters`;
    if (path === "/library" && facts.works)
      return lang === "ar"
        ? `${facts.works} عملًا مسجلًا · ${facts.readableVersions} نسخة قابلة للقراءة`
        : `${facts.works} registered works · ${facts.readableVersions} readable editions`;
    if (path === "/audio")
      return reciterCount !== null
        ? lang === "ar"
          ? `${reciterCount} تلاوة متاحة الآن من المزوّد`
          : `${reciterCount} recitations available now from the provider`
        : lang === "ar"
          ? "التلاوات تُجلب من المزوّد عند الدخول"
          : "Recitations are fetched from the provider on entry";
    if (path === "/atlas" && facts.atlasPlaces)
      return lang === "ar" ? `${facts.atlasPlaces} موضعًا تخطيطيًا` : `${facts.atlasPlaces} schematic places`;
    if (path === "/hadith" && facts.hadithSamples)
      return lang === "ar" ? `${facts.hadithSamples} عينات محلية قيد المراجعة` : `${facts.hadithSamples} local samples under review`;
    if (path === "/daily" && daily)
      return lang === "ar" ? `آية اليوم: ${daily.surahName} · ${daily.ayah}` : `Today's verse: ${daily.surahName} · ${daily.ayah}`;
    return undefined;
  };

  const revealWings = () => {
    setDeck("wings");
    window.setTimeout(() => {
      document.getElementById("home-wings-title")?.focus({ preventScroll: true });
    }, 30);
  };

  return (
    <SectionEntry3D wing="home" variant="threshold">
    <div className={styles.page} ref={pageRef} data-home-page="1">
      <nav className={styles.deckNav} aria-label={lang === "ar" ? "أقسام الصفحة الرئيسية" : "Home sections"}>
        {decks.map((item) => (
          <button
            key={item.id}
            type="button"
            className={deck === item.id ? `${styles.deckTab} ${styles.deckTabOn}` : styles.deckTab}
            aria-pressed={deck === item.id}
            onClick={() => setDeck(item.id)}
          >
            {lang === "ar" ? item.ar : item.en}
          </button>
        ))}
      </nav>

      <div className={styles.workspace} data-deck={deck} data-home-workspace="1">
        {/* The gateway: identity, entrance actions and the live registry ticker
            share one framed block rather than a full-height standalone hero. */}
        <section
          ref={gatewayRef}
          className={`${styles.block} ${styles.gateway}`}
          data-visual="home-gateway"
          data-light={light.key}
          style={lightStyle}
          onPointerMove={onGatewayPointerMove}
          onPointerLeave={resetGatewayParallax}
          dir="rtl"
          lang="ar"
          aria-labelledby="home-hero-title"
        >
          <img className={styles.gatewayBg} src={worldPlateForWing("home").plate} alt="" />
          <img className={styles.gatewayArch} src="/visual-golden/art/home-reference-arch.webp" alt="" />
          <img className={styles.gatewayForeground} src="/visual-golden/art/home-reference-foreground.webp" alt="" />
          {/* The companion parks on the gateway's foreground art, not over a
              card or control. The span is a measurement seat only. */}
          <span className={styles.aneesSeat} data-anees-park="" aria-hidden="true" />
          <div className={styles.gatewayVeil} aria-hidden />
          <div className={styles.gatewayLight} data-light={light.key}>
            <span className={styles.gatewayLightOrb} aria-hidden="true" />
            <span>{lang === "ar" ? light.ar : light.en}</span>
          </div>
          <div className={styles.gatewayCopy}>
            <p className={styles.gatewayKicker}>
              <span className={styles.gatewayRule} aria-hidden />
              الموسوعة الحية للسيرة النبوية
              <span className={styles.gatewayRule} aria-hidden />
            </p>
            <h1 id="home-hero-title" className={`${styles.gatewayTitle} calligraphy`}>
              يا رسول الله <span className={styles.gatewaySalat}>ﷺ</span>
            </h1>
            <p className={styles.gatewayLatin}>
              YA RASOUL ALLAH ﷺ<span>The Living Seerah</span>
            </p>
            <p className={styles.gatewaySub}>
              رحلة تفاعلية شاملة في السيرة النبوية، نستكشف فيها حياة النبي ﷺ، وأحداثها، ومعالمها، ودروسها الخالدة.
            </p>
            <p className={styles.gatewayDesc} lang="en" dir="ltr">
              An immersive journey through the Seerah: its events, key places and timeless lessons.
            </p>
            <div className={styles.gatewayActions}>
              <Link href="/seerah" className={styles.gatewayPrimary}>
                ابدأ الرحلة <span aria-hidden>◀</span>
              </Link>
              <button type="button" className={styles.gatewaySecondary} onClick={revealWings}>
                <Compass size={18} aria-hidden="true" /> اكتشف المحتوى
              </button>
            </div>
            <form
              className={styles.gatewaySearch}
              onSubmit={(e) => {
                e.preventDefault();
                navigate(heroQ.trim() ? `/basirah?q=${encodeURIComponent(heroQ.trim())}` : "/basirah");
              }}
            >
              <Search size={15} aria-hidden="true" />
              <input
                value={heroQ}
                onChange={(e) => setHeroQ(e.target.value)}
                placeholder="ابحث في بصيرة: حدث، موضع، أو مصدر…"
                aria-label="البحث في بصيرة"
              />
              <button type="submit">بحث</button>
            </form>
            <p className={styles.gatewayStats}>
              <span><strong>{SEERAH_COUNTS.chapters}</strong> فصول</span>
              <span aria-hidden>·</span>
              <span><strong>{SEERAH_COUNTS.timelineEvents}</strong> محطة</span>
              <span aria-hidden>·</span>
              <span><strong>{SEERAH_COUNTS.categories}</strong> مراحل سردية</span>
            </p>
          </div>
        </section>

        {/* Verse of the day — its own block, long verses scroll inside it. */}
        <article
          className={`${styles.block} ${styles.verseBlock}`}
          data-visual="home-daily-verse"
          aria-labelledby="home-verse-title"
        >
          <img className={styles.verseArt} src={worldPlateForWing("home").plate} alt="" />
          <div className={styles.verseInner}>
            <header className={styles.blockHead}>
              <h2 id="home-verse-title" className={styles.blockTitle}>
                {lang === "ar" ? "آية اليوم" : "Verse of the day"}
                <span className={styles.blockTitleEn}>{lang === "ar" ? "Verse of the day" : "آية اليوم"}</span>
              </h2>
              <span className={styles.blockTag}>{lang === "ar" ? "تدوير يومي" : "Daily"}</span>
            </header>
            <div className={styles.verseBody}>
              {daily ? (
                <>
                  <blockquote dir="rtl" lang="ar">{daily.arabic}</blockquote>
                  <p className={styles.verseRef}>
                    سورة {daily.surahName} · الآية {daily.ayah}
                  </p>
                </>
              ) : (
                <p className={styles.verseEmpty}>
                  {lang === "ar" ? "جارٍ تحميل آية اليوم من المصحف المحلي…" : "Loading today's verse from the local mushaf…"}
                </p>
              )}
            </div>
            {daily ? (
              <div className={styles.verseActions}>
                <Link href={`/tafsir?surah=${daily.surah}&ayah=${daily.ayah}`} className={styles.verseAction}>
                  <BookOpen size={13} aria-hidden="true" /> {lang === "ar" ? "التفسير" : "Tafsir"}
                </Link>
                <Link href={`/audio?surah=${daily.surah}`} className={styles.verseAction}>
                  <Headphones size={13} aria-hidden="true" /> {lang === "ar" ? "تلاوة السورة" : "Surah audio"}
                </Link>
                <Link href={`/quran?surah=${daily.surah}&ayah=${daily.ayah}`} className={styles.verseAction}>
                  <BookMarked size={13} aria-hidden="true" /> {lang === "ar" ? "المصحف" : "Mushaf"}
                </Link>
              </div>
            ) : null}
          </div>
        </article>

        {/* Local reading progress and saved pages. */}
        <article className={`${styles.block} ${styles.continueBlock}`} aria-labelledby="home-continue-title">
          <header className={styles.blockHead}>
            <h2 id="home-continue-title" className={styles.blockTitle}>
              {lang === "ar" ? "مواصلة القراءة" : "Continue reading"}
              <span className={styles.blockTitleEn}>{lang === "ar" ? "On this device" : "على هذا الجهاز"}</span>
            </h2>
            <Link href={resumeTarget?.path ?? "/seerah"} className={styles.blockLink}>
              {lang === "ar" ? "السيرة" : "Seerah"} <ArrowLeft size={12} aria-hidden="true" />
            </Link>
          </header>
          <div className={styles.continueBody}>
            <Link href={resumeTarget?.path ?? "/seerah"} className={styles.followBtn}>
              {resumeTarget
                ? lang === "ar"
                  ? "متابعة من الموضع المحفوظ ←"
                  : "Continue from the saved position ←"
                : lang === "ar"
                  ? "ابدأ رحلة السيرة ←"
                  : "Begin the Seerah journey ←"}
            </Link>
            <div className={styles.continueMeta}>
              <img src={art.bookStack} alt="" />
              <div>
                <strong>{lang === "ar" ? "نشاط القراءة على هذا الجهاز" : "Reading activity on this device"}</strong>
                <p>
                  {lang === "ar"
                    ? seerahProgress?.completed !== null && seerahProgress?.completed !== undefined
                      ? `السيرة: ${seerahProgress.completed} من ${seerahProgress.total ?? "—"} فصلًا`
                      : "لا يوجد عدد مقروء مسجل في السيرة"
                    : seerahProgress?.completed !== null && seerahProgress?.completed !== undefined
                      ? `Seerah: ${seerahProgress.completed} of ${seerahProgress.total ?? "—"} chapters`
                      : "No read-chapter count is recorded for Seerah"}
                </p>
                <p className="muted">
                  {resumeTarget
                    ? lang === "ar"
                      ? `آخر موضع: ${resumeTarget.locationAr || resumeTarget.titleAr}`
                      : `Last position: ${resumeTarget.locationEn || resumeTarget.titleEn}`
                    : lang === "ar"
                      ? "لا يوجد موضع قراءة محفوظ بعد."
                      : "No saved reading position yet."}
                </p>
              </div>
            </div>
            {resumePercent !== null ? (
              <div
                className={styles.progressBar}
                role="progressbar"
                aria-label={lang === "ar" ? "تقدم القراءة المحلي" : "Local reading progress"}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={resumePercent}
              >
                <div style={{ width: `${resumePercent}%` }} />
              </div>
            ) : null}
            <span className={styles.pct}>
              {resumePercent !== null
                ? lang === "ar"
                  ? `${resumePercent}% من الموضع المسجل`
                  : `${resumePercent}% of the recorded position`
                : lang === "ar"
                  ? "موضع محفوظ محليًا — لا نسبة تقديرية"
                  : "Saved local position — no estimated percentage"}
            </span>
            {recentFavorites.length > 0 ? (
              <ul className={styles.favorites}>
                {recentFavorites.map((fav) => (
                  <li key={fav.id} className={styles.favoriteItem}>
                    <button
                      type="button"
                      aria-label={lang === "ar" ? "إزالة من المفضلة" : "Remove from saved"}
                      onClick={() => toggleFavorite({ id: fav.id, title: fav.title, path: fav.path })}
                    >
                      <Bookmark size={13} fill="currentColor" aria-hidden="true" />
                    </button>
                    <Link href={fav.path}>{fav.title}</Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.continueEmpty}>
                {lang === "ar" ? "لا محفوظات بعد — احفظ من أي جناح لتظهر هنا." : "Nothing saved yet — save from any wing to see it here."}
              </p>
            )}
          </div>
        </article>

        {/* Nine governed wings, one framed rail with internal scrolling. */}
        <section
          className={`${styles.block} ${styles.wingsBlock}`}
          id="knowledge-wings"
          aria-labelledby="home-wings-title"
        >
          <header className={styles.blockHead}>
            <div className={styles.wingsHeadText}>
              <h2 id="home-wings-title" className={styles.blockTitle} tabIndex={-1}>
                {lang === "ar" ? "أجنحة المعرفة" : "Knowledge wings"}
                <span className={styles.blockTitleEn}>{lang === "ar" ? "Nine doors" : "تسعة أبواب"}</span>
              </h2>
              <p className={styles.blockLead}>
                {lang === "ar"
                  ? `${facts.surahs} سورة · ${facts.ayahs} آية · ${facts.works} عملًا · ${reciterCount ?? "—"} تلاوة من المزوّد`
                  : `${facts.surahs} chapters · ${facts.ayahs} verses · ${facts.works} works · ${reciterCount ?? "—"} provider recitations`}
              </p>
            </div>
            <ViewSwitcher value={mode} onChange={setMode} lang={lang} />
          </header>

          <div className={styles.wingsViewport}>
            {mode === "cards" ? (
              <nav className={styles.wingRail} aria-label={lang === "ar" ? "أجنحة المعرفة" : "Knowledge wings"}>
                {gateways.map((g, i) => (
                  <Link key={g.to} href={g.to} className={styles.wingTile} data-accent={g.color}>
                    <img src={g.img} alt="" />
                    <span className={styles.wingShade} aria-hidden="true" />
                    <span className={styles.wingIndex}>
                      {String(i + 1).padStart(2, "0")}/{String(gateways.length).padStart(2, "0")}
                    </span>
                    <span className={styles.wingText}>
                      <strong>{lang === "ar" ? g.title : g.en}</strong>
                      <small lang={lang === "ar" ? "en" : "ar"}>{lang === "ar" ? g.en : g.title}</small>
                      {previewFor(g.to) ? <em className={styles.wingPreview}>{previewFor(g.to)}</em> : null}
                    </span>
                  </Link>
                ))}
              </nav>
            ) : null}

            {mode === "panorama" ? (
              <div className={`${styles.wingRail} ${styles.wingRailScroll}`}>
                {gateways.map((g, i) => (
                  <Link key={g.to} href={g.to} className={`${styles.wingTile} ${styles.wingTileWide}`} data-accent={g.color}>
                    <img src={g.img} alt="" />
                    <span className={styles.wingShade} aria-hidden="true" />
                    <span className={styles.wingIndex}>
                      {String(i + 1).padStart(2, "0")}/{String(gateways.length).padStart(2, "0")}
                    </span>
                    <span className={styles.wingText}>
                      <strong>{lang === "ar" ? g.title : g.en}</strong>
                      <small lang={lang === "ar" ? "en" : "ar"}>{lang === "ar" ? g.en : g.title}</small>
                      {previewFor(g.to) ? <em className={styles.wingPreview}>{previewFor(g.to)}</em> : null}
                    </span>
                  </Link>
                ))}
              </div>
            ) : null}

            {mode === "path" ? (
              <ol className={styles.pathRail}>
                {gateways.map((g, i) => (
                  <li key={g.to} className={styles.pathStep}>
                    <span className={styles.pathNum}>{i + 1}</span>
                    <Link href={g.to} className={styles.pathCard} data-accent={g.color}>
                      <img src={g.img} alt="" />
                      <span className={styles.pathShade} aria-hidden="true" />
                      <span className={styles.pathName}>{lang === "ar" ? g.title : g.en}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            ) : null}

            {/* «ساحة المدينة» — the city square: the wings are buildings seen
                from afar, with distance depth, window-light and a real way in.
                Every value comes from the governed wing registry. */}
            {mode === "city" ? (
              <div className={styles.citySquare} data-visual="home-city-square">
                <div className={styles.citySky} aria-hidden>
                  <span className={styles.cityStar} style={{ top: "14%", left: "18%" }} />
                  <span className={styles.cityStar} style={{ top: "9%", left: "52%" }} />
                  <span className={styles.cityStar} style={{ top: "20%", left: "78%" }} />
                  <span className={styles.cityHorizon} />
                </div>
                <ol className={styles.cityBuildings} aria-label={lang === "ar" ? "أجنحة المدينة" : "City wings"}>
                  {gateways.map((g, i) => {
                    // Distance depth: the first wings are nearer (larger, sharper),
                    // the last ones are across the square (smaller, hazier).
                    const depth = i / (gateways.length - 1);
                    const height = 100 - depth * 34;
                    const haze = depth * 0.36;
                    return (
                      <li key={g.to} className={styles.cityBuilding} style={{ "--city-height": `calc(var(--city-h) * ${height / 100})` } as CSSProperties}>
                        <Link
                          href={g.to}
                          className={styles.cityDoor}
                          data-accent={g.color}
                          data-depth={depth.toFixed(2)}
                          aria-label={lang === "ar" ? g.title : g.en}
                        >
                          <span className={styles.cityDome} aria-hidden />
                          <span className={styles.cityFacade} aria-hidden>
                            <span className={styles.cityWindows} aria-hidden />
                            <span className={styles.cityArch} aria-hidden />
                          </span>
                          {/* The steps from this house door to the square's street. */}
                          <span className={styles.citySteps} aria-hidden />
                          <span className={styles.cityName}>{lang === "ar" ? g.title : g.en}</span>
                          <span className={styles.cityHaze} style={{ opacity: haze }} aria-hidden />
                        </Link>
                      </li>
                    );
                  })}
                </ol>
                {/* The street: one continuous path through the square that each
                    house's steps meet — the visual thread between the wings. */}
                <span className={styles.cityStreet} aria-hidden />
                <p className={styles.cityCaption}>
                  {lang === "ar"
                    ? "المس أي بناء لتدخله — كل جناح بيت في هذه المدينة"
                    : "Tap any building to enter — every wing is a house in this city"}
                </p>
              </div>
            ) : null}
          </div>
        </section>

        {/* Four real doors plus the legacy quick links, contained in one block. */}
        <section
          className={`${styles.block} ${styles.discoverBlock}`}
          data-visual="home-discover"
          aria-labelledby="home-discover-title"
        >
          <header className={styles.blockHead}>
            <h2 id="home-discover-title" className={styles.blockTitle}>
              {lang === "ar" ? "اكتشف" : "Discover"}
              <span className={styles.blockTitleEn}>{lang === "ar" ? "Discover" : "اكتشف"}</span>
            </h2>
            <Link href="/basirah" className={styles.blockLink}>
              {lang === "ar" ? "بصيرة" : "Basirah"} <ArrowLeft size={12} aria-hidden="true" />
            </Link>
          </header>
          <div className={styles.discoverGrid}>
            <Link
              href={daily ? `/quran?surah=${daily.surah}&ayah=${daily.ayah}` : "/quran"}
              className={`${styles.discoverCard} ${styles.discoverGold}`}
            >
              <BookOpen size={16} className={styles.discoverIcon} aria-hidden="true" />
              <span>
                <strong>{lang === "ar" ? "آية اليوم" : "Today's verse"}</strong>
                <small>
                  {daily
                    ? `${daily.surahName} · ${daily.ayah}`
                    : lang === "ar"
                      ? "المصحف الموثّق"
                      : "Verified mushaf"}
                </small>
              </span>
            </Link>
            <Link href="/hadith" className={styles.discoverCard}>
              <Feather size={16} className={styles.discoverIcon} aria-hidden="true" />
              <span>
                <strong>{lang === "ar" ? "من السنة" : "From the Sunnah"}</strong>
                <small>
                  {lang === "ar" ? `${facts.hadithSamples} عينات محلية` : `${facts.hadithSamples} local samples`}
                </small>
              </span>
            </Link>
            <Link href="/seerah" className={styles.discoverCard}>
              <Compass size={16} className={styles.discoverIcon} aria-hidden="true" />
              <span>
                <strong>{lang === "ar" ? "في السيرة" : "In the Seerah"}</strong>
                <small>
                  {lang === "ar" ? `${SEERAH_COUNTS.chapters} فصلًا` : `${SEERAH_COUNTS.chapters} chapters`}
                </small>
              </span>
            </Link>
            <Link href="/library" className={styles.discoverCard}>
              <Library size={16} className={styles.discoverIcon} aria-hidden="true" />
              <span>
                <strong>{lang === "ar" ? "في المكتبة" : "On the shelves"}</strong>
                <small>
                  {lang === "ar" ? `${facts.works} عملًا` : `${facts.works} works`}
                </small>
              </span>
            </Link>
          </div>
          <nav className={styles.quickRail} aria-label={lang === "ar" ? "وصول سريع" : "Quick access"}>
            {quick.map((q) => (
              <Link key={`${q.to}-${q.label}`} href={q.to} className={styles.quickChip}>
                <q.icon size={11} aria-hidden="true" />
                {lang === "ar" ? q.label : q.en}
              </Link>
            ))}
          </nav>
        </section>

        {/* Registry additions — the list is the scroll region, never the page. */}
        <section className={`${styles.block} ${styles.additionsBlock}`} aria-labelledby="home-additions-title">
          <header className={styles.blockHead}>
            <h2 id="home-additions-title" className={styles.blockTitle}>
              {lang === "ar" ? "أحدث الإضافات" : "Latest additions"}
              <span className={styles.blockTitleEn}>{lang === "ar" ? "Verified" : "موثّقة"}</span>
            </h2>
            <Link href="/library" className={styles.blockLink}>
              {lang === "ar" ? "المكتبة" : "Library"} <ArrowLeft size={12} aria-hidden="true" />
            </Link>
          </header>
          <ul className={styles.additions} data-visual="home-recent-additions">
            {recentAdditions.map((item) => (
              <li key={item.versionId}>
                <Link href={item.path}>
                  <strong>{lang === "ar" ? item.titleAr : item.titleEn}</strong>
                  <span>{lang === "ar" ? item.authorAr : item.titleEn}</span>
                  <small>
                    {lang === "ar" ? "توثيق السجل: " : "Registry check: "}
                    {new Date(item.checkedAt).toLocaleDateString(lang === "ar" ? "ar" : "en-GB", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </small>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Private, on-device ledger — never a piety score. */}
        <section
          className={`${styles.block} ${styles.journeyBlock}`}
          data-visual="home-learning-journey"
          aria-labelledby="home-journey-title"
        >
          <header className={styles.blockHead}>
            <h2 id="home-journey-title" className={styles.blockTitle}>
              {lang === "ar" ? "سجلّك" : "Your journal"}
              <span className={styles.blockTitleEn}>{lang === "ar" ? "Private" : "خاص"}</span>
            </h2>
          </header>
          <div className={styles.journeyStats}>
            <div>
              <strong>{Object.keys(visits).length}</strong>
              <span>{lang === "ar" ? "أبواب زرتها" : "Wings visited"}</span>
            </div>
            <div>
              <strong>{favorites.length}</strong>
              <span>{lang === "ar" ? "محفوظات" : "Saved"}</span>
            </div>
            <div>
              <strong>{notes.length}</strong>
              <span>{lang === "ar" ? "ملاحظات" : "Notes"}</span>
            </div>
          </div>
          {recentJourney.length > 0 ? (
            <ol className={styles.journeyList}>
              {recentJourney.map((event) => (
                <li key={event.id}>
                  {event.path ? <Link href={event.path}>{event.label}</Link> : <span>{event.label}</span>}
                  <small>
                    {event.kind === "visit"
                      ? lang === "ar" ? "زيارة" : "Visit"
                      : event.kind === "bookmark"
                        ? lang === "ar" ? "حفظ" : "Saved"
                        : lang === "ar" ? "ملاحظة" : "Note"}
                  </small>
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.journeyEmpty}>
              {lang === "ar" ? "لا نشاط مسجل بعد — زياراتك وحفظك يظهران هنا." : "No activity yet — visits and saves appear here."}
            </p>
          )}
          <p className={styles.journeyQuote}>
            {lang === "ar"
              ? "مسار تعلّم محايد على هذا الجهاز — ليس تقييمًا للعبادة"
              : "A neutral learning path on this device — not a piety score"}
          </p>
        </section>
      </div>
    </div>
    </SectionEntry3D>
  );
}
