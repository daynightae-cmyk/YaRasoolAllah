import { Suspense, lazy, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "wouter";
import {
  Bell,
  BookOpen,
  ChevronDown,
  Compass,
  Gamepad2,
  Gift,
  Home,
  Library,
  Medal,
  Menu,
  MoonStar,
  Music4,
  Palette,
  PlayCircle,
  Rocket,
  Scale,
  Search,
  Sparkles,
  Star,
  Trophy,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { AneesMascot } from "@/visual-golden/components/assistant/AneesMascot";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import layout from "./layout.json";
import styles from "./KidsWorldScene.module.css";

const Anees3D = lazy(() =>
  import("@/visual-golden/components/assistant/Anees3D").then((module) => ({ default: module.Anees3D })),
);

/**
 * The world companion is a progressive upgrade: the 2D mascot is the same
 * character and is on screen immediately, and the WebGL charm replaces it only
 * once the visitor has actually used the companion. Opening the children's
 * world therefore never waits on — or pays for — the Three.js engine, which is
 * by far the largest asset this route could pull.
 *
 * The upgrade is deliberately never triggered from a pointer-down: swapping the
 * element mid-press cancels the browser's click, which would swallow the very
 * tap that opens the assistant.
 */
function DeferredAnees3D({ size, calm, ariaLabel }: { size: number; calm?: boolean; ariaLabel?: string }) {
  const [upgrade, setUpgrade] = useState(false);

  const mascot = (
    <AneesMascot size={Math.round(size * 0.92)} calm={calm} winged={size >= 64} ariaLabel={ariaLabel} />
  );

  return (
    <span onClick={() => setUpgrade(true)} onFocus={() => setUpgrade(true)} style={{ display: "contents" }}>
      {upgrade ? (
        <Suspense fallback={mascot}>
          <Anees3D size={size} calm={calm} ariaLabel={ariaLabel} />
        </Suspense>
      ) : (
        mascot
      )}
    </span>
  );
}

type KidsToolId = "craft" | "challenge";

export interface KidsWorldMetrics {
  /** Distinct adaptations this device has actually opened. */
  opened: number;
  /** Registered adaptations in the governed registry. */
  total: number;
  /** Real local quiz rounds. */
  quizSessions: number;
  /** Real local craft completions. */
  craftDone: number;
  /** Real local challenge streak. */
  challengeStreak: number;
}

interface KidsWorldSceneProps {
  metrics: KidsWorldMetrics;
  /** The reference dashboard is the hub; deeper worlds reuse the same chrome. */
  showStage?: boolean;
  /**
   * The deeper content opens inside the stage as an overlay panel. When false
   * the panel is unmounted from the layout, so the approved reference stays
   * the whole section and the page never scrolls.
   */
  deepOpen?: boolean;
  /** Deeper hub sections and in-page worlds render under the dashboard. */
  children?: ReactNode;
  onHome: () => void;
  onStart: () => void;
  onQuiz: () => void;
  onTool: (tool: KidsToolId) => void;
  onGuide: () => void;
  onAchievements: () => void;
  onTv: () => void;
}

interface NavItem {
  id: string;
  labelAr: string;
  labelEn: string;
  Icon: LucideIcon;
  href?: string;
  run?: () => void;
  active?: boolean;
}

/** Arcade portal identity - the band colour is measured from the reference. */
interface ArcadePortal {
  id: string;
  labelAr: string;
  labelEn: string;
  art: string;
  bandA: string;
  bandB: string;
  href?: string;
  run?: () => void;
}

function openAssistant() {
  window.dispatchEvent(new Event("yra:assistant-open"));
}

/** The golden mosque crown that sits over the kids logo column. */
function LogoCrown() {
  return (
    <svg className={styles.logoCrown} viewBox="0 0 96 74" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="kids-crown-gold" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#fff4cd" />
          <stop offset="0.42" stopColor="#f4c869" />
          <stop offset="1" stopColor="#a06c1d" />
        </linearGradient>
      </defs>
      <path
        d="M48 3c9 7 15.5 14 15.5 22.4 0 5-2.7 8.8-6.6 10.8H39.1c-3.9-2-6.6-5.8-6.6-10.8C32.5 17 39 10 48 3Z"
        fill="url(#kids-crown-gold)"
      />
      <path d="M30 37h36c0 6.6-2 11.6-5 14H35c-3-2.4-5-7.4-5-14Z" fill="url(#kids-crown-gold)" opacity="0.92" />
      <path d="M12 40h8v20h-8zM76 40h8v20h-8z" fill="url(#kids-crown-gold)" opacity="0.85" />
      <path d="M8 59h80v5H8z" fill="url(#kids-crown-gold)" opacity="0.8" />
      <circle cx="48" cy="31" r="2.6" fill="#06251f" stroke="url(#kids-crown-gold)" strokeWidth="1.1" />
      <path d="M48 34v6" stroke="url(#kids-crown-gold)" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M14 34c4-4 8-4 12 0M82 34c-4-4-8-4-12 0" stroke="url(#kids-crown-gold)" strokeWidth="1.4" fill="none" opacity="0.7" />
    </svg>
  );
}

/** Small brand crest used in the top bar. */
function Crest() {
  return (
    <svg className={styles.crest} viewBox="0 0 44 46" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="kids-crest-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2c4" />
          <stop offset="0.45" stopColor="#f3c467" />
          <stop offset="1" stopColor="#a86f22" />
        </linearGradient>
      </defs>
      <path
        d="M22 3c2.6 4.6 6.7 6 6.7 10.1 0 2.3-1.4 3.9-3.5 4.6h6.4c2.9 0 5.2 2.2 5.2 5v2.1H7.2v-2.1c0-2.8 2.3-5 5.2-5h6.4c-2.1-.7-3.5-2.3-3.5-4.6C15.3 9 19.4 7.6 22 3Z"
        fill="url(#kids-crest-gold)"
      />
      <path d="M22 24c5.7 0 10.3 4 10.3 8.9H11.7C11.7 28 16.3 24 22 24Z" fill="url(#kids-crest-gold)" />
      <path d="M5 22h4v14H5zM33 22h4v14h-4z" fill="url(#kids-crest-gold)" opacity="0.85" />
      <path d="M3 37h38v3H3z" fill="url(#kids-crest-gold)" opacity="0.7" />
      <circle cx="22" cy="37" r="2.4" fill="#04211d" stroke="url(#kids-crest-gold)" strokeWidth="1.2" />
    </svg>
  );
}

function JourneyRing({ percent }: { percent: number }) {
  return (
    <span
      className={styles.ring}
      style={{ "--journey": `${Math.max(0, Math.min(100, percent))}%` } as CSSProperties}
      aria-hidden="true"
    >
      <b>{percent}%</b>
    </span>
  );
}

export function KidsWorldScene({
  metrics,
  showStage = true,
  deepOpen = true,
  children,
  onHome,
  onStart,
  onQuiz,
  onTool,
  onGuide,
  onAchievements,
  onTv,
}: KidsWorldSceneProps) {
  const lang = useInstitution((state) => state.lang);
  const setLang = useInstitution((state) => state.setLang);
  const theme = useInstitution((state) => state.theme);
  const setTheme = useInstitution((state) => state.setTheme);
  const [panel, setPanel] = useState<"search" | "notices" | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const ar = lang === "ar";
  const t = (arText: string, enText: string) => (ar ? arText : enText);

  const total = Math.max(1, metrics.total);
  const percent = Math.min(100, Math.round((metrics.opened / total) * 100));
  const points =
    metrics.opened * 12 + metrics.quizSessions * 6 + metrics.craftDone * 4 + metrics.challengeStreak * 8;
  const level =
    points >= 240
      ? t("نجم الواحة", "Oasis Star")
      : points >= 120
        ? t("حكيم الواحة", "Oasis Sage")
        : points >= 40
          ? t("مستكشف السيرة", "Seerah Explorer")
          : t("مستكشف مبتدئ", "New Explorer");

  const topNav: NavItem[] = [
    { id: "home", labelAr: "الرئيسية", labelEn: "Home", Icon: Home, href: "/" },
    { id: "library", labelAr: "المكتبة", labelEn: "Library", Icon: Library, href: "/library" },
    { id: "kids", labelAr: "عالم الأطفال", labelEn: "Kids World", Icon: Users, run: onHome, active: true },
    { id: "games", labelAr: "الألعاب التعليمية", labelEn: "Learning Games", Icon: Gamepad2, run: onQuiz },
    { id: "lessons", labelAr: "الدروس المرئية", labelEn: "Video Lessons", Icon: PlayCircle, href: "/noor" },
    { id: "activities", labelAr: "الأنشطة والتحديات", labelEn: "Activities", Icon: Palette, run: () => onTool("challenge") },
    { id: "awards", labelAr: "الإنجازات", labelEn: "Achievements", Icon: Medal, run: onAchievements },
  ];

  const sideNav: NavItem[] = [
    { id: "s-home", labelAr: "الرئيسية", labelEn: "Home", Icon: Home, run: onHome, active: true },
    { id: "s-prophets", labelAr: "قصص الأنبياء", labelEn: "Prophets' Stories", Icon: BookOpen, href: "/kids/library" },
    { id: "s-seerah", labelAr: "السيرة النبوية", labelEn: "The Seerah", Icon: MoonStar, href: "/seerah" },
    { id: "s-quran", labelAr: "القرآن للأطفال", labelEn: "Quran for Kids", Icon: BookOpen, href: "/quran" },
    { id: "s-games", labelAr: "الألعاب التعليمية", labelEn: "Learning Games", Icon: Gamepad2, run: onQuiz },
    { id: "s-craft", labelAr: "الأنشطة الإبداعية", labelEn: "Creative Activities", Icon: Palette, run: () => onTool("craft") },
    { id: "s-nasheed", labelAr: "الأناشيد والأدعية", labelEn: "Songs & Duas", Icon: Music4, href: "/audio" },
    { id: "s-values", labelAr: "القيم والأخلاق", labelEn: "Values & Manners", Icon: Scale, href: "/character" },
    { id: "s-awards", labelAr: "التحديات والإنجازات", labelEn: "Challenges", Icon: Trophy, run: onAchievements },
    { id: "s-parents", labelAr: "دليل ولي الأمر", labelEn: "Parent guide", Icon: Users, run: onGuide },
  ];

  // Eight portals, each with the measured reference band colour and a real
  // destination: a governed route or a live in-page action. Two of the eight
  // are in-page (games, crafts) and two open local tools; none is decorative.
  const arcade: ArcadePortal[] = [
    {
      id: "quran",
      labelAr: "القرآن للأطفال",
      labelEn: "Quran for Kids",
      art: layout.artTiles.arcadeIcons.files[0],
      bandA: "#1d6f33",
      bandB: "#0c3a1b",
      href: "/quran",
    },
    {
      id: "prophets",
      labelAr: "قصص الأنبياء",
      labelEn: "Prophets' Stories",
      art: layout.artTiles.arcadeIcons.files[1],
      bandA: "#274e8f",
      bandB: "#142a52",
      href: "/kids/library",
    },
    {
      id: "seerah",
      labelAr: "السيرة النبوية",
      labelEn: "The Seerah",
      art: layout.artTiles.arcadeIcons.files[2],
      bandA: "#b3852e",
      bandB: "#63430f",
      href: "/seerah",
    },
    {
      id: "games",
      labelAr: "الألعاب التعليمية",
      labelEn: "Learning Games",
      art: layout.artTiles.arcadeIcons.files[3],
      bandA: "#4d2a86",
      bandB: "#26124f",
      run: onQuiz,
    },
    {
      id: "craft",
      labelAr: "الأنشطة الإبداعية",
      labelEn: "Creative Activities",
      art: layout.artTiles.arcadeIcons.files[4],
      bandA: "#8f2a56",
      bandB: "#46102c",
      run: () => onTool("craft"),
    },
    {
      id: "values",
      labelAr: "القيم والأخلاق",
      labelEn: "Values & Manners",
      art: layout.artTiles.arcadeIcons.files[5],
      bandA: "#5c2114",
      bandB: "#2e0f08",
      href: "/character",
    },
    {
      id: "nasheed",
      labelAr: "الأناشيد والأدعية",
      labelEn: "Songs & Duas",
      art: layout.artTiles.arcadeIcons.files[6],
      bandA: "#5b2a9c",
      bandB: "#2c0f56",
      href: "/audio",
    },
    {
      id: "challenge",
      labelAr: "التحديات والإنجازات",
      labelEn: "Challenges",
      art: layout.artTiles.arcadeIcons.files[7],
      bandA: "#7c5a17",
      bandB: "#3c2a06",
      run: () => onTool("challenge"),
    },
  ];

  const destinations = useMemo(() => {
    const seen = new Set<string>();
    const all: Array<{ label: string; labelAr: string; href: string }> = [];
    for (const item of [...sideNav, ...topNav, ...arcade]) {
      if (!item.href || seen.has(item.href)) continue;
      seen.add(item.href);
      all.push({ label: item.labelEn, labelAr: item.labelAr, href: item.href });
    }
    all.push({ label: "3D Story Garden", labelAr: "حديقة الحكايات", href: "/kids/library" });
    all.push({ label: "Living Seerah World", labelAr: "عالم السيرة الحي", href: "/seerah/world" });
    all.push({ label: "Interactive Atlas", labelAr: "الأطلس التفاعلي", href: "/atlas" });
    return all;
  }, [sideNav, topNav, arcade]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return destinations.slice(0, 8);
    return destinations.filter(
      (item) => item.label.toLowerCase().includes(needle) || item.labelAr.includes(query.trim()),
    );
  }, [destinations, query]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPanel(null);
      setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (panel === "search") {
      const timer = window.setTimeout(() => searchRef.current?.focus(), 40);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [panel]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [sidebarOpen]);

  const renderNavItem = (item: NavItem, variant: "top" | "side") => {
    const Icon = item.Icon;
    const className = variant === "top" ? styles.topLink : styles.sideLink;
    const activeClass = item.active ? (variant === "side" ? styles.sideActive : styles.topActive) : "";
    const content = (
      <>
        <Icon size={variant === "side" ? 18 : 16} aria-hidden="true" />
        <span>{ar ? item.labelAr : item.labelEn}</span>
      </>
    );
    if (item.href) {
      return (
        <Link
          key={item.id}
          href={item.href}
          className={`${className} ${activeClass}`}
          aria-current={item.active ? "page" : undefined}
          data-kids-nav={item.id}
        >
          {content}
        </Link>
      );
    }
    return (
      <button
        key={item.id}
        type="button"
        className={`${className} ${activeClass}`}
        onClick={() => {
          setPanel(null);
          item.run?.();
        }}
        data-kids-nav={item.id}
      >
        {content}
      </button>
    );
  };

  return (
    <section className={styles.scene} data-kids-reference="REF-05" data-lang={ar ? "ar" : "en"} aria-labelledby="kids-reference-title">
      <h1 id="kids-reference-title" className={styles.srOnly}>
        عالم الأطفال الإسلامي - واحة تعلّم القرآن والسيرة والقيم
      </h1>

      <header className={styles.topbar}>
        <LogoColumn />

        <Link href="/" className={styles.brand} aria-label="YaRasoolAllah - الصفحة الرئيسية">
          <Crest />
          <span className={styles.brandText}>
            <strong>YA RASOOL ALLAH</strong>
            <span className={styles.takbir} lang="ar" aria-hidden="true">ﷺ</span>
            <small>The Living Seerah</small>
          </span>
        </Link>

        <nav className={styles.topNav} aria-label={ar ? "التنقل الرئيسي" : "Primary navigation"}>
          {topNav.map((item) => renderNavItem(item, "top"))}
        </nav>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.iconButton}
            aria-label={t("ابحث في المنصة", "Search the platform")}
            aria-expanded={panel === "search"}
            onClick={() => setPanel((value) => (value === "search" ? null : "search"))}
          >
            <Search size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.iconButton}
            aria-label={t("الإشعارات", "Notifications")}
            aria-expanded={panel === "notices"}
            onClick={() => setPanel((value) => (value === "notices" ? null : "notices"))}
          >
            <Bell size={18} aria-hidden="true" />
            <span className={styles.bellDot} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.avatar}
            onClick={onAchievements}
            aria-label={t("ملفي وإنجازاتي", "My profile and achievements")}
          >
            <UserRound size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.langButton}
            onClick={() => setLang(ar ? "en" : "ar")}
            aria-label={t("التبديل إلى الإنجليزية", "Switch to Arabic")}
          >
            <span>{ar ? "AR" : "EN"}</span>
            <ChevronDown size={11} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.moonButton}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label={t("تبديل الوضع الليلي", "Toggle the night theme")}
            aria-pressed={theme === "dark"}
          >
            <MoonStar size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.menuButton}
            aria-label={t("القائمة", "Menu")}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>
      </header>

      {panel ? (
        <div className={styles.panel} role="dialog" aria-modal="false" aria-label={panel === "search" ? t("بحث", "Search") : t("إشعارات", "Notifications")}>
          <div className={styles.panelHead}>
            <strong>{panel === "search" ? t("ابحث في عالم الأطفال", "Search the kids world") : t("الإشعارات", "Notifications")}</strong>
            <button type="button" className={styles.panelClose} onClick={() => setPanel(null)} aria-label={t("إغلاق", "Close")}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          {panel === "search" ? (
            <>
              <input
                ref={searchRef}
                className={styles.searchInput}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("اكتب اسم قسم أو رحلة…", "Type a section or journey…")}
                aria-label={t("بحث", "Search")}
              />
              <ul className={styles.searchList}>
                {results.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={styles.searchResult} onClick={() => setPanel(null)}>
                      <Compass size={15} aria-hidden="true" />
                      <span>{ar ? item.labelAr : item.label}</span>
                    </Link>
                  </li>
                ))}
                {results.length === 0 ? (
                  <li className={styles.emptyState}>{t("لا نتائج مطابقة على هذا الجهاز.", "No matching destination on this device.")}</li>
                ) : null}
              </ul>
            </>
          ) : (
            <div className={styles.emptyState}>
              <Star size={18} aria-hidden="true" />
              <p>{t("لا إشعارات جديدة.", "No new notifications.")}</p>
              <small>{t("تقدمك وشاراتك محفوظة على هذا الجهاز فقط.", "Your progress and badges stay on this device only.")}</small>
            </div>
          )}
        </div>
      ) : null}

      <div className={styles.body}>
        <aside
          className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ""}`}
          aria-label={t("تنقل عالم الأطفال", "Kids world navigation")}
        >
          <button
            type="button"
            className={styles.sideClose}
            onClick={() => setSidebarOpen(false)}
            aria-label={t("إغلاق القائمة", "Close menu")}
          >
            <X size={17} aria-hidden="true" />
          </button>
          <div className={styles.sideLogo}>
            <svg className={styles.logoArch} viewBox="0 0 150 118" aria-hidden="true" focusable="false">
              <defs>
                <linearGradient id="kids-arch-gold" x1="0" y1="0" x2="0.6" y2="1">
                  <stop offset="0" stopColor="#fff0c0" />
                  <stop offset="0.5" stopColor="#e8b95c" />
                  <stop offset="1" stopColor="#9a671c" />
                </linearGradient>
              </defs>
              <path
                d="M75 4c-32 0-58 24-58 54v44c0 6 4 10 10 10h96c6 0 10-4 10-10V58C133 28 107 4 75 4Z"
                fill="rgba(4, 48, 33, 0.92)"
                stroke="url(#kids-arch-gold)"
                strokeWidth="2"
              />
              <path
                d="M75 12c-28 0-50 20-50 46v45c0 3 2 5 5 5h90c3 0 5-2 5-5V58c0-26-22-46-50-46Z"
                fill="none"
                stroke="rgba(255, 226, 160, 0.34)"
                strokeWidth="1"
              />
            </svg>
            <img className={styles.logoKids} src={layout.artTiles.logoKids.file} alt="" width={112} height={102} loading="lazy" decoding="async" />
            <strong>{t("عالم الأطفال", "Islamic Kids")}</strong>
            <small>{t("Islamic Kids", "عالم الأطفال")}</small>
          </div>
          <nav className={styles.sideNav}>{sideNav.map((item) => renderNavItem(item, "side"))}</nav>
          <img className={styles.sideMosque} src={layout.artTiles.sidebarMosque.file} alt="" loading="lazy" decoding="async" />
        </aside>

        {sidebarOpen ? <button type="button" className={styles.scrim} aria-label={t("إغلاق القائمة", "Close menu")} onClick={() => setSidebarOpen(false)} /> : null}

        <div className={styles.mainCol} data-panel={deepOpen ? "open" : "closed"}>
          {showStage ? (
          <div className={styles.canvas}>
          <div className={styles.hero}>
            <img className={styles.heroArt} src={layout.artTiles.hero.file} alt="" loading="eager" decoding="async" />
            <div className={styles.heroShade} aria-hidden="true" />
          </div>

          <div className={styles.rail} aria-hidden="true">
            <img src={layout.artTiles.rightRail.file} alt="" loading="lazy" decoding="async" />
          </div>

          <button
            type="button"
            className={styles.aneesOrb}
            onClick={openAssistant}
            aria-label={t("تحدث مع أنيس", "Talk to Anees")}
            data-kids-anees="true"
          >
            <DeferredAnees3D size={128} calm ariaLabel={t("أنيس، رفيق التعلم", "Anees, your learning companion")} />
            <span className={styles.aneesTag}>
              <Sparkles size={12} aria-hidden="true" /> {t("أنيس", "Anees")}
            </span>
          </button>

          <div className={styles.journeyCard} data-kids-slot="journey">
            <div className={styles.journeyTop}>
              <strong>{t("رحلتي التعليمية", "My learning journey")}</strong>
              <img src={layout.artTiles.journeyAvatar.file} alt="" width={84} height={64} loading="lazy" decoding="async" />
            </div>
            <div className={styles.journeyBody}>
              <JourneyRing percent={percent} />
              <div className={styles.journeyMeta}>
                <span className={styles.journeyBar} aria-hidden="true">
                  <i style={{ width: `${percent}%` }} />
                </span>
                <small>
                  {t("المستوى:", "Level:")} <b>{level}</b>
                </small>
                <small className={styles.journeyCount}>
                  {metrics.opened} / {metrics.total} {t("قصة مفتوحة", "stories opened")}
                </small>
              </div>
            </div>
          </div>

          <div className={styles.arcadeRow} role="list" aria-label={t("بوابات التعلم", "Learning portals")}>
            {arcade.map((card) => {
              const inner = (
                <>
                  <span className={styles.arcadeArt}>
                    <img src={card.art} alt="" loading="lazy" decoding="async" />
                  </span>
                  <span className={styles.arcadeLabel}>{ar ? card.labelAr : card.labelEn}</span>
                </>
              );
              const style = { "--band-a": card.bandA, "--band-b": card.bandB } as CSSProperties;
              return card.href ? (
                <Link key={card.id} href={card.href} className={styles.arcadeCard} style={style} role="listitem" data-kids-card={card.id}>
                  {inner}
                </Link>
              ) : (
                <button
                  key={card.id}
                  type="button"
                  className={styles.arcadeCard}
                  style={style}
                  role="listitem"
                  onClick={card.run}
                  data-kids-card={card.id}
                >
                  {inner}
                </button>
              );
            })}
          </div>

          <div className={styles.sideBloom} aria-hidden="true">
            <img src={layout.artTiles.sideBloom.file} alt="" loading="lazy" decoding="async" />
          </div>

          <div className={styles.bottomRow}>
            <Link
              href="/seerah/world?scene=badr-valley&view=landmark"
              className={`${styles.bottomCard} ${styles.bottomAdventure}`}
              data-kids-card="adventure"
            >
              <span className={styles.bottomCopy}>
                <span className={styles.bottomKicker}><Compass size={14} aria-hidden="true" /> {t("مغامرة اليوم", "Today's adventure")}</span>
                <strong>{t("اكتشف غزوة بدر", "Explore the Battle of Badr")}</strong>
                <small>{t("رحلة تفاعلية في أحداث الغزوة", "An interactive journey through the campaign")}</small>
                <span className={styles.bottomCta}>{t("ابدأ المغامرة", "Start the adventure")}</span>
              </span>
              <span className={styles.bottomArt}>
                <img src={layout.artTiles.bottomArt.adventure.file} alt="" loading="lazy" decoding="async" />
              </span>
            </Link>

            <button
              type="button"
              className={`${styles.bottomCard} ${styles.bottomActivity}`}
              onClick={() => onTool("craft")}
              data-kids-card="activity"
            >
              <span className={styles.bottomCopy}>
                <span className={styles.bottomKicker}><Palette size={14} aria-hidden="true" /> {t("نشاط مميز", "Featured activity")}</span>
                <strong>{t("أنشطة الواحة اليدوية", "Hands-on crafts")}</strong>
                <small>{t("لعبة بناء وتعلّم محلية", "A local build-and-learn game")}</small>
                <span className={styles.bottomCta}>{t("العب الآن", "Play now")}</span>
              </span>
              <span className={styles.bottomArt}>
                <img src={layout.artTiles.bottomArt.activity.file} alt="" loading="lazy" decoding="async" />
              </span>
            </button>

            <button
              type="button"
              className={`${styles.bottomCard} ${styles.bottomVideo}`}
              onClick={onTv}
              data-kids-card="video"
            >
              <span className={styles.bottomCopy}>
                <span className={styles.bottomKicker}><PlayCircle size={14} aria-hidden="true" /> {t("فيديو جديد", "New video")}</span>
                <strong>{t("قصة الهجرة إلى المدينة", "The Hijrah story")}</strong>
                <small>{t("مناسبة للأطفال", "Made for children")}</small>
                <span className={styles.bottomCta}>{t("شاهد الآن", "Watch now")}</span>
              </span>
              <span className={styles.bottomArt}>
                <img src={layout.artTiles.bottomArt.video.file} alt="" loading="lazy" decoding="async" />
              </span>
            </button>

            <button
              type="button"
              className={`${styles.bottomCard} ${styles.bottomWeekly}`}
              onClick={onQuiz}
              data-kids-card="weekly"
            >
              <span className={styles.bottomCopy}>
                <span className={styles.bottomKicker}><Trophy size={14} aria-hidden="true" /> {t("تحدي الأسبوع", "Weekly challenge")}</span>
                <strong>{t("اختبر السيرة النبوية", "Test your Seerah")}</strong>
                <small>{t("10 أسئلة ممتعة", "10 playful questions")}</small>
                <span className={styles.bottomCta}>{t("ابدأ التحدي", "Start the challenge")}</span>
              </span>
              <span className={styles.bottomArt}>
                <img src={layout.artTiles.bottomArt.weekly.file} alt="" loading="lazy" decoding="async" />
              </span>
            </button>
          </div>

          <div className={styles.floor} aria-hidden="true">
            <img src={layout.artTiles.floor.file} alt="" loading="lazy" decoding="async" />
          </div>

          <nav className={styles.dock} aria-label={t("شريط التعلم", "Learning dock")}>
            <button type="button" className={styles.dockItem} onClick={onAchievements} data-kids-dock="rank">
              <Compass size={19} aria-hidden="true" />
              <span>{t("رتبتي", "My rank")}</span>
            </button>
            <button type="button" className={styles.dockItem} onClick={onAchievements} data-kids-dock="gifts">
              <Gift size={19} aria-hidden="true" />
              <span>{t("الجوائز", "Rewards")}</span>
            </button>
            <button type="button" className={`${styles.dockItem} ${styles.dockPrimary}`} onClick={onStart} data-kids-dock="start">
              <span className={styles.dockRocket}><Rocket size={24} aria-hidden="true" /></span>
              <span>{t("ابدأ التعلم", "Start learning")}</span>
            </button>
            <Link href="/kids/library" className={styles.dockItem} data-kids-dock="library">
              <BookOpen size={19} aria-hidden="true" />
              <span>{t("مكتبتي", "My library")}</span>
            </Link>
            <button type="button" className={styles.dockItem} onClick={onAchievements} data-kids-dock="badges">
              <Trophy size={19} aria-hidden="true" />
              <span>{t("إنجازاتي", "My badges")}</span>
            </button>
          </nav>

          </div>
          ) : null}
          {children ? (
            <div className={styles.deep} data-kids-panel="deep" hidden={!deepOpen}>
              {children}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** The 175px logo column that crowns the kids sidebar (crown + medallion). */
function LogoColumn() {
  return (
    <Link href="/kids" className={styles.logoColumn} aria-label="عالم الأطفال الإسلامي - Islamic Kids">
      <LogoCrown />
    </Link>
  );
}
