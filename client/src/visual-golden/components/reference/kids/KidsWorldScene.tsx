import { Suspense, lazy, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "wouter";
import {  BookOpen,  Compass,
  Gamepad2,
  Gift,
  Home,  MoonStar,
  Music4,
  Palette,
  PlayCircle,
  Rocket,
  Scale,  Sparkles,  Trophy,  Users,  type LucideIcon,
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



  const renderSection = (item: NavItem) => {
    const Icon = item.Icon;
    const content = (
      <>
        <Icon size={17} aria-hidden="true" />
        <span>{ar ? item.labelAr : item.labelEn}</span>
      </>
    );
    if (item.href) {
      return (
        <Link
          key={item.id}
          href={item.href}
          className={`${styles.sectionLink} ${item.active ? styles.sectionActive : ""}`}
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
        className={`${styles.sectionLink} ${item.active ? styles.sectionActive : ""}`}
        onClick={item.run}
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



      <nav className={styles.sectionBar} aria-label={t("أقسام عالم الأطفال", "Kids world sections")}>
        {sideNav.map((item) => renderSection(item))}
      </nav>

      <div className={styles.body}>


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
