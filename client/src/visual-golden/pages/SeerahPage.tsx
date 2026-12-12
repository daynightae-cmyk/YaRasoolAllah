/**
 * SeerahPage — the one-viewport living hub (approved reference 07_seerah).
 *
 * Composition, right to left / top to bottom:
 *  - cinematic hero: identity, four service doors, two entry CTAs, measured
 *    ledger (local editorial counts only — never the reference's ambitions);
 *  - chapter rail with index chips and an all-chapters door;
 *  - journey band: the ten canonical stops as an interactive path;
 *  - chapter detail: station list, cinematic plate, chapter identity, and the
 *    chapter's measured context and editorial keys;
 *  - explore rail into the governed surfaces.
 *
 * The page owns one viewport. Dense secondary material lives in real dialogs
 * (journey theatre, travel passport, chapter reader) instead of growing the
 * page into a 7000px scroll. Every number and every link resolves against
 * the canonical registries; nothing is invented for the composition.
 */

import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useLocation, useSearch } from "wouter";
import {
  ArrowLeft,
  AudioLines,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Database,
  FileText,
  Flag,
  Footprints,
  Home,
  Hourglass,
  Landmark,
  Layers,
  ListTree,
  Map,
  MapPinned,
  MoonStar,
  Mountain,
  Play,
  Route,
  ScrollText,
  Shield,
  Sparkles,
  X,
} from "lucide-react";
import { art } from "@/visual-golden/mock/art";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import {
  CHAPTERS,
  SEERAH_COUNTS,
  buildSeerahSelectionUrl,
  resolveSeerahSelection,
} from "@/visual-golden/services/seerah";
import { getSeerahScene } from "@/visual-golden/services/seerah-scene";
import { listGhazawatScenes } from "@/visual-golden/services/seerah-ghazawat";
import { ATLAS_COUNTS } from "@/visual-golden/services/atlas";
import { chapterWorldPlate } from "@/visual-golden/services/seerah-worlds";
import { seerahWorldPlate } from "@/visual-golden/services/seerah-worlds";
import {
  SEERAH_LIVE_STAGES,
  liveStageHref,
  type SeerahLiveStage,
} from "@/visual-golden/services/seerah-live";
import { SEERAH_JOURNEY_STOPS } from "@/visual-golden/services/seerah-journey";
import { SeerahJourneyTheatre } from "@/visual-golden/components/seerah/SeerahJourneyTheatre";
import { SeerahTravelPassport } from "@/visual-golden/components/seerah/SeerahTravelPassport";
import styles from "./SeerahPage.module.css";

const READ_KEY = "seerah-read-chapters-v1";
const DEFAULT_HUB_CHAPTER = "prophethood-beginning";

function safeReadRead(): string[] {
  try {
    const raw = localStorage.getItem(READ_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

/** The icon language of the journey path (never figurative people). */
const STAGE_ICONS = [Home, Mountain, MoonStar, Shield, Route, Compass, Landmark, Hourglass, Flag, Sparkles];

/** A smooth SVG path through the stop coordinates (viewBox 0 0 100 100). */
function smoothJourneyPath(points: ReadonlyArray<readonly [number, number]>): string {
  if (points.length === 0) return "";
  const command = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  let d = `M ${command(points[0][0], points[0][1])}`;
  for (let i = 1; i < points.length; i += 1) {
    const [x, y] = points[i];
    const [prevX, prevY] = points[i - 1];
    const midX = (prevX + x) / 2;
    const midY = (prevY + y) / 2;
    d += ` Q ${command(prevX, prevY)} ${command(midX, midY)}`;
  }
  const last = points[points.length - 1];
  d += ` T ${command(last[0], last[1])}`;
  return d;
}

const JOURNEY_POINTS: ReadonlyArray<readonly [number, number]> = SEERAH_LIVE_STAGES.map(
  (_, index) => {
    // RTL reading order: station 01 enters from the right and the road runs
    // left towards the final stop, matching the Arabic composition.
    const x = 95 - (90 / Math.max(1, SEERAH_LIVE_STAGES.length - 1)) * index;
    const y = 50 + Math.sin(index * 1.18 + 0.6) * 13;
    return [x, y] as const;
  },
);
const JOURNEY_PATH_D = smoothJourneyPath(JOURNEY_POINTS);

type Overlay =
  | { kind: "journey" }
  | { kind: "passport" }
  | { kind: "chapter"; eventIndex: number | null };

interface ExploreCard {
  key: string;
  titleAr: string;
  noteAr: string;
  href: string;
  image: string;
  icon: typeof BookOpenCheck;
  visual?: string;
}

export function SeerahPage() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const recordReadingProgress = useInstitution((state) => state.recordReadingProgress);
  const effectiveMotion = useEffectiveMotion();
  const motionSafe = effectiveMotion === "reduced";
  const railRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);

  const [read, setRead] = useState<string[]>(() => safeReadRead());
  const [overlay, setOverlay] = useState<Overlay | null>(null);

  const selection = useMemo(
    () => resolveSeerahSelection(CHAPTERS, search, DEFAULT_HUB_CHAPTER),
    [search],
  );
  const index = Math.max(0, CHAPTERS.findIndex((chapter) => chapter.id === selection.chapterId));
  const chapter = CHAPTERS[index] ?? CHAPTERS[0];
  const events = chapter.timelineEvents ?? [];
  const chapterStage: SeerahLiveStage | null =
    SEERAH_LIVE_STAGES.find((stage) => stage.stop.chapterId === chapter.id) ?? null;
  const chapterScene = getSeerahScene(chapter.id);
  const chapterWorldHref = chapterStage
    ? liveStageHref(chapterStage)
    : `/seerah/world?scene=${encodeURIComponent(chapterScene?.worldSceneId ?? "desert-camp")}`;
  const chapterPlate =
    (chapterStage ? seerahWorldPlate(chapterStage.stop.id) : null) ??
    chapterWorldPlate(chapter.id) ??
    `/${art.sceneMakkah.replace(/^\/+/, "")}`;
  const placeAr = events.find((event) => event.location)?.location ?? "";
  const dateAr = events[0]?.date ?? "";
  const firstStage = SEERAH_LIVE_STAGES[0];
  const journeyInitialIndex = useMemo(() => {
    const requested = new URLSearchParams(search).get("journey");
    if (!requested) return 0;
    const found = SEERAH_LIVE_STAGES.findIndex((stage) => stage.stop.id === requested);
    return found >= 0 ? found : 0;
  }, [search]);

  const readCount = CHAPTERS.filter((item) => read.includes(item.id)).length;
  const isRead = read.includes(chapter.id);

  // The hub must fill exactly the space under the real rendered shell header.
  // A static --header-height var drifted by a couple of pixels (font metrics,
  // breakpoints) and produced page scroll, so the height is measured instead.
  const pageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = pageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    // el sits somewhere inside main#main-content; the shell header is a
    // direct child of mainArea (main's parent).
    const main = el.closest("main");
    const header = main?.parentElement?.querySelector(":scope > header");
    if (!header) return;
    const apply = () => {
      const h = header.getBoundingClientRect().height;
      if (h > 0) el.style.setProperty("--hub-header-h", `${Math.round(h)}px`);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  // Keep the URL's chapter/event selection canonical (event is cleared here:
  // the hub reads a chapter, the event drawer carries the station).
  useEffect(() => {
    const renderedParams = new URLSearchParams(search);
    const currentParams = new URLSearchParams(window.location.search);
    if (renderedParams.toString() !== currentParams.toString()) return;
    const canonicalUrl = buildSeerahSelectionUrl(window.location.href, {
      chapterId: chapter.id,
      eventId: "",
    });
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (canonicalUrl !== currentUrl) navigate(canonicalUrl, { replace: true });
  }, [chapter.id, navigate, search]);

  // Reading progress stays measured from the local ledger.
  useEffect(() => {
    recordReadingProgress({
      id: "seerah",
      surface: "seerah",
      path: `/seerah?chapter=${encodeURIComponent(chapter.id)}`,
      titleAr: "السيرة النبوية",
      titleEn: "Prophetic Biography",
      locationAr: `الفصل ${chapter.order}: ${chapter.title}`,
      locationEn: `Chapter ${chapter.order}: ${chapter.title}`,
      completed: readCount,
      total: CHAPTERS.length,
      unitAr: "فصلًا",
      unitEn: "chapters",
    });
  }, [chapter.id, chapter.order, chapter.title, readCount, recordReadingProgress]);

  // Bring the active chapter chip into view without scrolling the page.
  useEffect(() => {
    const rail = railRef.current;
    const active = rail?.querySelector<HTMLElement>(`[data-chapter-id="${chapter.id}"]`);
    if (!rail || !active) return;
    const target = active.offsetLeft - (rail.clientWidth - active.clientWidth) / 2;
    rail.scrollTo({ left: target, behavior: motionSafe ? "auto" : "smooth" });
  }, [chapter.id, motionSafe]);

  // Dialog keyboard contract: Escape closes, the page never traps focus.
  useEffect(() => {
    if (!overlay) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOverlay(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlay]);

  const selectChapter = useCallback(
    (chapterId: string) => {
      navigate(`/seerah?chapter=${encodeURIComponent(chapterId)}`);
    },
    [navigate],
  );

  const toggleRead = useCallback(() => {
    setRead((current) => {
      const next = current.includes(chapter.id)
        ? current.filter((id) => id !== chapter.id)
        : [...current, chapter.id];
      try {
        localStorage.setItem(READ_KEY, JSON.stringify(next));
      } catch {
        // Progress remains in memory when storage is unavailable.
      }
      return next;
    });
  }, [chapter.id]);

  const scrollRail = (direction: number) => {
    railRef.current?.scrollBy({ left: direction * 300, behavior: motionSafe ? "auto" : "smooth" });
  };

  const openJourney = () => setOverlay({ kind: "journey" });
  const openPassport = () => setOverlay({ kind: "passport" });
  const openChapter = (eventIndex: number | null = null) =>
    setOverlay({ kind: "chapter", eventIndex });

  const exploreCards: ExploreCard[] = [
    {
      key: "sources",
      titleAr: "المصادر والمراجع",
      noteAr: "أعمال محكومة ومراجعة",
      href: "/sources",
      image: seerahWorldPlate("makkah-before-islam"),
      icon: ScrollText,
    },
    {
      key: "atlas",
      titleAr: "الخرائط والمسارات",
      noteAr: `${ATLAS_COUNTS.nodes} موضعًا تخطيطيًا`,
      href: "/atlas",
      image: seerahWorldPlate("hijrah-overview"),
      icon: Map,
    },
    {
      key: "battles",
      titleAr: "الرحلات والغزوات",
      noteAr: `${listGhazawatScenes().length} مشهدًا`,
      href: "/seerah/database",
      image: seerahWorldPlate("badr"),
      icon: Shield,
    },
    {
      key: "database",
      titleAr: "قاعدة السيرة الزمنية",
      noteAr: `${SEERAH_COUNTS.timelineEvents} محطة مسجّلة`,
      href: "/seerah/database",
      image: seerahWorldPlate("badr-timeline"),
      icon: Database,
    },
    {
      key: "world",
      titleAr: "معالم السيرة",
      noteAr: `${SEERAH_LIVE_STAGES.length} محطات حية`,
      href: "/seerah/world",
      image: seerahWorldPlate("madinah-walk"),
      icon: Landmark,
      visual: "seerah-explore-world",
    },
    {
      key: "studies",
      titleAr: "مقالات ودراسات",
      noteAr: "قراءات في السيرة",
      href: "/basirah",
      image: seerahWorldPlate("fath-makkah"),
      icon: BookOpenCheck,
    },
    {
      key: "audio",
      titleAr: "الصوت والتلاوات",
      noteAr: "استماع وتلاوة",
      href: "/audio",
      image: seerahWorldPlate("hira"),
      icon: AudioLines,
    },
  ];

  return (
    <div
      ref={pageRef}
      className={styles.page}
      data-visual="seerah-hub"
      dir="rtl"
      lang="ar"
    >
      {/* ================= HERO ================= */}
      <header className={styles.hero} data-visual="seerah-hero">
        <img
          className={styles.heroPlate}
          src="/visual-golden/art/worlds/seerah.webp"
          alt=""
          aria-hidden="true"
        />
        <div className={styles.heroShade} aria-hidden="true" />
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <p className={styles.heroKicker}>
              <span className={styles.heroRule} aria-hidden />
              رحلة تفاعلية في
            </p>
            <h1 className={styles.heroTitle}>السيرة النبوية</h1>
            <p className={styles.heroLead}>
              رحلة زمنية معرفية في حياة النبي محمد ﷺ ودعوته ورسالة الإسلام،
              من مكة إلى المدينة، ومن بداية الوحي إلى إكمال الرسالة.
            </p>

            <ul className={styles.heroServices} aria-label="أبواب السيرة">
              <li>
                <Link href="/seerah/database">
                  <Database size={14} aria-hidden />
                  <span>مواقف معبّرة</span>
                  <small>خطوط الزمان</small>
                </Link>
              </li>
              <li>
                <Link href="/atlas">
                  <Map size={14} aria-hidden />
                  <span>خرائط وتصاميم</span>
                  <small>المواضع والمسارات</small>
                </Link>
              </li>
              <li>
                <Link href="/sources">
                  <ScrollText size={14} aria-hidden />
                  <span>مصادر موثقة</span>
                  <small>أعمال ومراجع</small>
                </Link>
              </li>
              <li>
                <Link href="/basirah">
                  <BookOpenCheck size={14} aria-hidden />
                  <span>مقالات ودراسات</span>
                  <small>قراءات معرفية</small>
                </Link>
              </li>
            </ul>

            <div className={styles.heroCtas}>
              {firstStage ? (
                <Link href={liveStageHref(firstStage)} className={styles.heroPrimary}>
                  <Compass size={16} aria-hidden />
                  <span>ابدأ رحلة السيرة</span>
                  <ChevronLeft size={16} aria-hidden />
                </Link>
              ) : null}
              <button
                type="button"
                className={styles.heroGhost}
                onClick={openJourney}
                aria-label="نبذة عن الرحلة السينمائية"
              >
                <Route size={16} aria-hidden />
                <span>مسار الرحلة</span>
              </button>
            </div>
          </div>

          <aside className={styles.heroLedger} aria-label="إحصاءات البنية المحلية للسيرة">
            <dl className={styles.ledgerGrid}>
              <div>
                <BookOpenCheck size={17} aria-hidden />
                <dd>{SEERAH_COUNTS.chapters}</dd>
                <dt>فصلًا رئيسيًا</dt>
              </div>
              <div>
                <Database size={17} aria-hidden />
                <dd>{SEERAH_COUNTS.timelineEvents}</dd>
                <dt>حدثًا موثقًا</dt>
              </div>
              <div>
                <MapPinned size={17} aria-hidden />
                <dd>{SEERAH_JOURNEY_STOPS.length}</dd>
                <dt>مسارات ومراحل</dt>
              </div>
              <div>
                <Layers size={17} aria-hidden />
                <dd>{SEERAH_COUNTS.categories}</dd>
                <dt>أقسام معرفية</dt>
              </div>
            </dl>
            <div className={styles.ledgerFoot}>
              <button type="button" className={styles.ledgerButton} onClick={openPassport}>
                <Footprints size={13} aria-hidden /> جواز المسافر
              </button>
              <span className={styles.ledgerProgress}>
                {readCount} / {CHAPTERS.length} مقروءة
              </span>
              <span className={styles.ledgerNote}>
                الأعداد من البنية التحريرية المحلية، لا من تقويم تاريخي محسوب.
              </span>
            </div>
          </aside>
        </div>
      </header>

      {/* ================= CHAPTER RAIL ================= */}
      <nav className={styles.chapterRail} aria-label="فصول السيرة">
        <button
          type="button"
          className={styles.railArrow}
          onClick={() => scrollRail(260)}
          aria-label="الفصول السابقة"
        >
          <ChevronRight size={16} aria-hidden />
        </button>
        <div className={styles.railScroll} ref={railRef}>
          <button type="button" className={styles.allChapters} onClick={() => openChapter()}>
            <ListTree size={15} aria-hidden />
            <span>جميع الفصول</span>
            <small>{SEERAH_COUNTS.timelineEvents} محطة في القاعدة</small>
          </button>
          {CHAPTERS.map((item) => {
            const active = item.id === chapter.id;
            return (
              <button
                key={item.id}
                type="button"
                data-chapter-id={item.id}
                className={`${styles.chapterChip} ${active ? styles.chapterChipActive : ""}`}
                onClick={() => selectChapter(item.id)}
                aria-current={active ? "true" : undefined}
                aria-label={`الفصل ${item.order}: ${item.title}`}
              >
                <span className={styles.stageIndex}>{String(item.order).padStart(2, "0")}</span>
                <span className={styles.chapterChipTitle}>{item.title}</span>
                <span className={styles.chapterChipCount}>
                  {item.timelineEvents?.length ?? 0}
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className={styles.railArrow}
          onClick={() => scrollRail(-260)}
          aria-label="الفصول التالية"
        >
          <ChevronLeft size={16} aria-hidden />
        </button>
      </nav>

      {/* ================= JOURNEY BAND ================= */}
      <section className={styles.journeyBand} data-visual="seerah-journey-band">
        <div className={styles.bandImage} aria-hidden />
        <div className={styles.bandShade} aria-hidden />
        <div className={styles.bandInner}>
          <div className={styles.bandIntro}>
            <h2 className={styles.bandTitle}>
              <Compass size={18} aria-hidden /> مسار الرحلة
            </h2>
            <p className={styles.bandText}>
              تتبّع محطات السيرة على خطٍّ تفاعلي: من مكة قبل البعثة إلى الفتح؛
              كل محطة تفتح بيئتها الحية وقراءتها المسجلة. {SEERAH_JOURNEY_STOPS.length} محطات رحلة مسجّلة.
            </p>
            <button type="button" className={styles.bandCta} onClick={openJourney}>
              <Route size={14} aria-hidden />
              عرض الخريطة التفاعلية
            </button>
          </div>

          <div className={styles.bandPath}>
            <svg
              className={styles.pathSvg}
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden
            >
              <path d={JOURNEY_PATH_D} className={styles.pathGlow} vectorEffect="non-scaling-stroke" />
              <path d={JOURNEY_PATH_D} className={styles.pathDash} vectorEffect="non-scaling-stroke" />
            </svg>
            {SEERAH_LIVE_STAGES.map((stage, stageIndex) => {
              const Icon = STAGE_ICONS[stageIndex % STAGE_ICONS.length];
              const [x, y] = JOURNEY_POINTS[stageIndex];
              return (
                <button
                  key={stage.stop.id}
                  type="button"
                  className={styles.pathNode}
                  style={{ left: `${x}%`, top: `${y}%` }}
                  onClick={() => navigate(liveStageHref(stage))}
                  title={stage.stop.titleAr}
                  aria-label={`${stage.stop.titleAr} — افتح المحطة`}
                >
                  <span className={styles.nodeIcon}>
                    <Icon size={15} aria-hidden />
                  </span>
                  <span className={styles.nodeLabel}>{stage.stop.titleAr}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= CHAPTER DETAIL ================= */}
      {/* Column order follows the approved reference, read right to left:
          context card → chapter narrative → environment media → station list. */}
      <section className={styles.chapterDetail} data-visual="seerah-chapter-detail">
        <aside className={styles.chapterSide}>
          <section className={styles.sideCard}>
            <h3>
              <Sparkles size={14} aria-hidden /> سياق الفصل
            </h3>
            <p>{chapter.details.split("\n\n")[0]}</p>
          </section>
          <section className={styles.sideCard}>
            <h3>
              <BookOpenCheck size={14} aria-hidden /> مفاتيح الفصل
            </h3>
            <ul className={styles.keyList}>
              {chapter.keywords.slice(0, 5).map((keyword) => (
                <li key={keyword}>{keyword}</li>
              ))}
            </ul>
          </section>
        </aside>

        <article className={styles.chapterInfo}>
          <p className={styles.chapterKicker}>الفصل {String(chapter.order).padStart(2, "0")}</p>
          <h2 className={styles.chapterTitle}>{chapter.title}</h2>
          <p className={styles.chapterDesc}>{chapter.description}</p>
          <dl className={styles.chapterStats}>
            <div>
              <dt>المدة</dt>
              <dd>{dateAr || "سياق الفصل"}</dd>
            </div>
            <div>
              <dt>المكان</dt>
              <dd>{placeAr || "مكة والمدينة"}</dd>
            </div>
            <div>
              <dt>الأحداث</dt>
              <dd>{events.length} أحداث</dd>
            </div>
          </dl>
          <div className={styles.chapterActions}>
            <Link href={chapterWorldHref} className={styles.chapterPrimary}>
              <Compass size={15} aria-hidden />
              <span>متابعة الفصل</span>
              <ChevronLeft size={15} aria-hidden />
            </Link>
            <button type="button" className={styles.chapterGhost} onClick={() => openChapter()}>
              <FileText size={15} aria-hidden /> ملخص الفصل
            </button>
          </div>
          <button
            type="button"
            className={`${styles.readToggle} ${isRead ? styles.readToggleOn : ""}`}
            onClick={toggleRead}
            aria-pressed={isRead}
          >
            <CheckCircle2 size={14} aria-hidden />
            {isRead ? "تمت القراءة محليًا" : "وسم الفصل كمقروء"}
          </button>
        </article>

        <figure className={styles.chapterMedia} ref={mediaRef}>
          <img src={chapterPlate} alt="" className={styles.mediaImage} loading="lazy" />
          <div className={styles.mediaShade} aria-hidden />
          <span className={styles.mediaChip}>
            <Landmark size={12} aria-hidden /> معرض المعالم · {events.length || 1}
          </span>
          <button
            type="button"
            className={styles.mediaPlay}
            onClick={() => navigate(chapterWorldHref)}
            aria-label={`افتح بيئة ${chapter.title} الحية`}
          >
            <Play size={20} aria-hidden fill="currentColor" />
          </button>
          <figcaption className={styles.mediaCaption}>
            <span>{chapter.title}</span>
            <small>بيئة ثلاثية الأبعاد توضيحية — ليست تصويرًا تاريخيًا.</small>
          </figcaption>
        </figure>

        <article className={styles.stationPanel} aria-label="محطات الفصل">
          <header className={styles.panelHead}>
            <h3>في هذا الفصل</h3>
            <span>{events.length} محطات</span>
          </header>
          <ol className={styles.stationList}>
            {events.slice(0, 5).map((event, eventIndex) => (
              <li key={event.id}>
                <button type="button" onClick={() => openChapter(eventIndex)}>
                  <span className={styles.stationIndex}>{String(eventIndex + 1).padStart(2, "0")}</span>
                  <span className={styles.stationTitle}>{event.title}</span>
                  <ChevronLeft size={13} aria-hidden />
                </button>
              </li>
            ))}
            {events.length === 0 ? <li className={styles.stationEmpty}>لا محطات مسجّلة لهذا الفصل بعد.</li> : null}
          </ol>
          <button type="button" className={styles.panelButton} onClick={() => openChapter()}>
            <ListTree size={14} aria-hidden /> عرض تفاصيل الفصل
          </button>
        </article>
      </section>

      {/* ================= EXPLORE RAIL ================= */}
      <section className={styles.exploreRail} data-visual="seerah-explore-rail">
        <header className={styles.exploreHead}>
          <div>
            <p className={styles.exploreKicker}>
              <Footprints size={13} aria-hidden /> استكشف مع الرحلة
            </p>
            <h2>أبواب أخرى من السيرة</h2>
          </div>
          <div className={styles.exploreArrows} aria-hidden>
            <span className={styles.exploreArrow}>
              <ChevronRight size={15} />
            </span>
            <span className={styles.exploreArrow}>
              <ChevronLeft size={15} />
            </span>
          </div>
        </header>
        <div className={styles.exploreGrid}>
          {exploreCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.key}
                href={card.href}
                className={styles.exploreCard}
                data-visual={card.visual}
              >
                <span className={styles.exploreImageWrap}>
                  <img src={card.image} alt="" className={styles.exploreImage} loading="lazy" />
                  <span className={styles.exploreImageShade} aria-hidden />
                </span>
                <span className={styles.exploreCopy}>
                  <span className={styles.exploreLabel}>
                    <Icon size={13} aria-hidden />
                    {card.titleAr}
                  </span>
                  <small>{card.noteAr}</small>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ================= DIALOGS ================= */}
      {overlay
        ? createPortal(
            <div
              className={styles.overlay}
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setOverlay(null);
              }}
            >
              <div
                className={`${styles.dialog} ${overlay.kind === "journey" ? styles.dialogWide : ""}`}
                role="dialog"
                aria-modal="true"
                aria-label={
                  overlay.kind === "journey"
                    ? "مسار الرحلة السينمائي"
                    : overlay.kind === "passport"
                      ? "جواز المسافر"
                      : `الفصل ${chapter.order}: ${chapter.title}`
                }
                id={overlay.kind === "journey" ? "seerah-journey-theatre" : undefined}
                data-overlay={overlay.kind}
              >
                <button
                  type="button"
                  className={styles.dialogClose}
                  onClick={() => setOverlay(null)}
                  aria-label="إغلاق"
                  autoFocus
                >
                  <X size={18} aria-hidden />
                </button>

                {overlay.kind === "journey" ? (
                  <div className={styles.theatreHost}>
                    <SeerahJourneyTheatre initialIndex={journeyInitialIndex} />
                  </div>
                ) : null}

                {overlay.kind === "passport" ? (
                  <div className={styles.passportHost}>
                    <SeerahTravelPassport />
                  </div>
                ) : null}

                {overlay.kind === "chapter" ? (
                  <div className={styles.reader}>
                    <header className={styles.readerHead}>
                      <p>الفصل {String(chapter.order).padStart(2, "0")}</p>
                      <h2>{chapter.title}</h2>
                      <span>
                        {events.length} محطات مسجّلة{placeAr ? ` · ${placeAr}` : ""}
                      </span>
                    </header>

                    {overlay.eventIndex !== null && events[overlay.eventIndex] ? (
                      <article className={styles.readerEvent}>
                        <h3>{events[overlay.eventIndex].title}</h3>
                        <p className={styles.readerMeta}>
                          {events[overlay.eventIndex].date}
                          {events[overlay.eventIndex].location
                            ? ` · ${events[overlay.eventIndex].location}`
                            : ""}
                        </p>
                        <p>{events[overlay.eventIndex].description}</p>
                        <div className={styles.readerActions}>
                          <button
                            type="button"
                            className={styles.readerBack}
                            onClick={() => setOverlay({ kind: "chapter", eventIndex: null })}
                          >
                            <ArrowLeft size={14} aria-hidden /> كل محطات الفصل
                          </button>
                          <Link href="/seerah/database" className={styles.readerLink}>
                            <Database size={14} aria-hidden /> قاعدة السيرة
                          </Link>
                        </div>
                      </article>
                    ) : (
                      <ol className={styles.readerList}>
                        {events.map((event, eventIndex) => (
                          <li key={event.id}>
                            <button
                              type="button"
                              onClick={() => setOverlay({ kind: "chapter", eventIndex })}
                            >
                              <span className={styles.readerIndex}>
                                {String(eventIndex + 1).padStart(2, "0")}
                              </span>
                              <span className={styles.readerCopy}>
                                <strong>{event.title}</strong>
                                <small>{event.date}</small>
                              </span>
                              <ChevronLeft size={15} aria-hidden />
                            </button>
                          </li>
                        ))}
                        {events.length === 0 ? (
                          <li className={styles.readerEmpty}>لا محطات مسجّلة لهذا الفصل بعد.</li>
                        ) : null}
                      </ol>
                    )}

                    <footer className={styles.readerFoot}>
                      <button
                        type="button"
                        className={`${styles.readToggle} ${isRead ? styles.readToggleOn : ""}`}
                        onClick={toggleRead}
                        aria-pressed={isRead}
                      >
                        <CheckCircle2 size={14} aria-hidden />
                        {isRead ? "تمت القراءة محليًا" : "وسم الفصل كمقروء"}
                      </button>
                      <Link href={chapterWorldHref} className={styles.readerLink}>
                        <Compass size={14} aria-hidden /> افتح البيئة الحية
                      </Link>
                    </footer>
                  </div>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

SeerahPage.displayName = "SeerahPage";
