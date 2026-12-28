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
  Users,
  Clapperboard,
  X,
} from "lucide-react";
import { art } from "@/visual-golden/mock/art";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import { SeerahRealismLayer } from "@/visual-golden/components/seerah/SeerahRealismLayer";
import {
  CHAPTERS,
  SEERAH_CONTENT_STATUS,
  SEERAH_COUNTS,
  buildSeerahSelectionUrl,
  chooseSeerahEvent,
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
import {
  SEERAH_GRAPH,
  SEERAH_GRAPH_COUNTS,
  SEERAH_GRAPH_DEFERRED,
  getSeerahEventNode,
  type SeerahGraphEventNode,
} from "@/visual-golden/services/seerah-graph";
import { workRegistry } from "@shared/knowledge-registry";
import { RELATIONSHIP_GROUPS, RELATIONSHIP_PEOPLE } from "@/visual-golden/data/relationships";
import { SeerahJourneyTheatre } from "@/visual-golden/components/seerah/SeerahJourneyTheatre";
import { SeerahTravelPassport } from "@/visual-golden/components/seerah/SeerahTravelPassport";
import styles from "./SeerahPage.module.css";

const READ_KEY = "seerah-read-chapters-v1";

/**
 * The governed works behind the Seerah material. The registry is the only
 * source of the digital-version state: a work whose digital version is not
 * pinned says so, instead of borrowing an identifier from a similar work.
 */
const SEERAH_GOVERNED_WORK_IDS = [
  "work-ibn-hisham-sira",
  "work-ibn-sad-tabaqat",
  "work-waqidi-maghazi",
  "work-sadi-tafsir",
];
const SEERAH_GOVERNED_WORKS = workRegistry.filter((work) =>
  SEERAH_GOVERNED_WORK_IDS.includes(work.workId),
);

function findGraphEvent(key: string): SeerahGraphEventNode | null {
  return SEERAH_GRAPH.events.find((event) => event.key === key) ?? null;
}

function safeReadRead(): string[] {
  try {
    const raw = localStorage.getItem(READ_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

/**
 * RailImage — an image in a horizontal rail that is only fetched once its
 * card sits inside the rail's visible window. `loading="lazy"` still
 * downloads every card that shares the viewport's vertical band, so a phone
 * pulled ~2 MB of off-screen chapter art on first paint. An
 * IntersectionObserver (which honours the rail's own clipping) gates the
 * request instead; the card keeps its box and loads as it scrolls in.
 */
function RailImage({ src, className }: { src: string; className?: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [wanted, setWanted] = useState(false);
  useEffect(() => {
    if (wanted) return;
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setWanted(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setWanted(true);
          observer.disconnect();
        }
      },
      { rootMargin: "180px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [wanted]);
  return (
    <img
      ref={ref}
      src={wanted ? src : undefined}
      alt=""
      className={className}
      loading="lazy"
      decoding="async"
    />
  );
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

  const selection = useMemo(() => resolveSeerahSelection(CHAPTERS, search), [search]);
  const index = Math.max(0, CHAPTERS.findIndex((chapter) => chapter.id === selection.chapterId));
  const chapter = CHAPTERS[index] ?? CHAPTERS[0];
  const events = chapter.timelineEvents ?? [];
  const selectedEvent = events.find((event) => event.id === selection.eventId) ?? null;
  const eventNode = selectedEvent ? getSeerahEventNode(chapter.id, selectedEvent.id) : undefined;
  const place = eventNode?.place ?? null;
  const previousEvent = eventNode?.previousKey ? findGraphEvent(eventNode.previousKey) : null;
  const nextEvent = eventNode?.nextKey ? findGraphEvent(eventNode.nextKey) : null;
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
      eventId: selection.eventId,
    });
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (canonicalUrl !== currentUrl) navigate(canonicalUrl, { replace: true });
  }, [chapter.id, navigate, search, selection.eventId]);

  // Reading progress stays measured from the local ledger; the resume target
  // carries the selected station so "continue" returns to the same event.
  useEffect(() => {
    recordReadingProgress({
      id: "seerah",
      surface: "seerah",
      path: buildSeerahSelectionUrl(window.location.href, selection),
      titleAr: "السيرة النبوية",
      titleEn: "Prophetic Biography",
      locationAr: selectedEvent
        ? `الفصل ${chapter.order}: ${chapter.title} · ${selectedEvent.title}`
        : `الفصل ${chapter.order}: ${chapter.title}`,
      locationEn: `Chapter ${chapter.order}: ${chapter.title}`,
      completed: readCount,
      total: CHAPTERS.length,
      unitAr: "فصلًا",
      unitEn: "chapters",
    });
  }, [chapter.id, chapter.order, chapter.title, selectedEvent?.id, selectedEvent?.title, selection, readCount, recordReadingProgress]);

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

  // The selected station is URL-driven like the rest of the Seerah surface: a
  // station click writes `?chapter=…&event=…`, so the detail is shareable,
  // resumable and returns from the Atlas unchanged.
  const selectEvent = useCallback(
    (eventId: string) => {
      navigate(
        buildSeerahSelectionUrl(
          window.location.href,
          chooseSeerahEvent(CHAPTERS, chapter.id, eventId),
        ),
      );
    },
    [chapter.id, navigate],
  );

  const openChapter = (eventIndex: number | null = null) => {
    if (eventIndex !== null && events[eventIndex]) {
      selectEvent(events[eventIndex].id);
      return;
    }
    setOverlay({ kind: "chapter", eventIndex: null });
  };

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
      className={`${styles.page} ${selectedEvent ? styles.pageScroll : ""}`}
      data-visual="seerah-hub"
      dir="rtl"
      lang="ar"
    >
      <SeerahRealismLayer profileId={`chapter-${chapter.id}`} reducedMotion={effectiveMotion === "reduced"} />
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
      <section key={chapter.id} className={styles.chapterDetail} data-visual="seerah-chapter-detail">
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
          <ol className={styles.stationList} aria-label="محطات الفصل">
            {events.slice(0, 5).map((event, eventIndex) => (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => openChapter(eventIndex)}
                  aria-pressed={selectedEvent?.id === event.id}
                >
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

        {selectedEvent ? (
          <div className={styles.eventStage} data-visual="seerah-event-stage">
            <article
              className={styles.eventDetail}
              aria-label="تفاصيل المحطة المختارة"
              aria-live="polite"
            >
              <header className={styles.eventHead}>
                <div>
                  <span className={styles.eventLabel}>بيئة المكان — مشهد توضيحي غير تاريخي</span>
                  <h3 data-visual="seerah-event-title">{selectedEvent.title}</h3>
                  <p className={styles.eventEra}>{selectedEvent.date}</p>
                </div>
                <div className={styles.eventExits}>
                  {place ? (
                    <Link
                      href={`/atlas?place=${encodeURIComponent(place.nodeId)}`}
                      className={styles.eventLink}
                    >
                      <Map size={13} aria-hidden /> {place.name} في الأطلس
                    </Link>
                  ) : null}
                  <Link
                    href={`/seerah/database?event=${encodeURIComponent(selectedEvent.id)}`}
                    className={styles.eventLink}
                  >
                    <Database size={13} aria-hidden /> سجل المحطة الكامل
                  </Link>
                </div>
              </header>

              <p className={styles.eventText}>{selectedEvent.description}</p>
              <dl className={styles.eventFacts}>
                <div>
                  <dt>التاريخ الوارد</dt>
                  <dd>{selectedEvent.date}</dd>
                </div>
                <div>
                  <dt>دقة التاريخ</dt>
                  <dd>غير موثقة في بيانات المحطة</dd>
                </div>
                <div>
                  <dt>الموضع المذكور</dt>
                  <dd>{selectedEvent.location || "غير مسجل"}</dd>
                </div>
              </dl>

              {place ? null : (
                <p className={styles.eventCaveat}>
                  الموضع «{eventNode?.locationText ?? "غير مسجل"}» خارج المواضع التخطيطية المعتمدة، فلا رابط خريطة له.
                </p>
              )}

              {eventNode ? (
                <section
                  className={styles.graph}
                  data-visual="seerah-event-graph"
                  aria-label="علاقات المحطة المسجلة"
                >
                  <h3>علاقات المحطة في البنية التحريرية المحلية</h3>
                  <ul className={styles.graphList} data-graph-relations>
                    <li>
                      <span>الفصل الحاوي</span>
                      <strong>
                        مرحلة {chapter.order} · {chapter.title}
                      </strong>
                    </li>
                    <li>
                      <span>الموضع</span>
                      <strong>
                        {eventNode.place
                          ? `${eventNode.place.name} · موضع تخطيطي`
                          : "غير مرتبط بموضع تخطيطي"}
                      </strong>
                    </li>
                    <li>
                      <span>الترتيب داخل الفصل</span>
                      <strong>
                        {previousEvent ? "تسبقها محطة مسجّلة" : "أول محطة في الفصل"}
                        {" · "}
                        {nextEvent ? "يليها محطة مسجّلة" : "آخر محطة في الفصل"}
                      </strong>
                    </li>
                    <li>
                      <span>فصول مرتبطة مسجّلة</span>
                      <strong>{SEERAH_GRAPH_COUNTS.chapters} فصلًا في الشبكة المسجّلة</strong>
                    </li>
                  </ul>
                  <div className={styles.graphNav}>
                    {previousEvent ? (
                      <button
                        type="button"
                        className={styles.graphButton}
                        onClick={() => selectEvent(previousEvent.eventId)}
                      >
                        <ChevronRight size={13} aria-hidden /> {previousEvent.title}
                      </button>
                    ) : null}
                    {nextEvent ? (
                      <button
                        type="button"
                        className={styles.graphButton}
                        onClick={() => selectEvent(nextEvent.eventId)}
                      >
                        {nextEvent.title} <ChevronLeft size={13} aria-hidden />
                      </button>
                    ) : null}
                  </div>
                  <p className={styles.graphLabel}>
                    الروابط أعلاه مبنية على الترتيب السردي المسجّل للمحطات — ترتيب سردي لا تقويم تاريخي.
                  </p>
                  <div className={styles.graphDeferred} data-graph-deferred>
                    <h4>علاقات غير مسجّلة في البنية الحالية</h4>
                    <ul>
                      {SEERAH_GRAPH_DEFERRED.map((relation) => (
                        <li key={relation.kind}>
                          <strong>{relation.label}</strong>
                          <span>{relation.reason}</span>
                        </li>
                      ))}
                    </ul>
                    <p>
                      {SEERAH_GRAPH_COUNTS.events} محطة · {SEERAH_GRAPH_COUNTS.edges} علاقة مسجّلة ·{" "}
                      {SEERAH_GRAPH_COUNTS.deferredKinds} أنواع علاقات مؤجّلة
                    </p>
                  </div>
                </section>
              ) : null}
            </article>
          </div>
        ) : null}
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
                  <RailImage src={card.image} className={styles.exploreImage} />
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
          <Link href="/relationships" className={styles.exploreCard}>
            <span className={styles.exploreImageWrap}>
              <RailImage src={seerahWorldPlate("makkah-before-islam")} className={styles.exploreImage} />
              <span className={styles.exploreImageShade} aria-hidden />
            </span>
            <span className={styles.exploreCopy}>
              <span className={styles.exploreLabel}>
                <Users size={13} aria-hidden />
                الشخصيات والعلاقات
              </span>
              <small>
                {RELATIONSHIP_PEOPLE.length} شخصية في {RELATIONSHIP_GROUPS.length} مجموعات — خريطة نصّية بلا تصوير
              </small>
            </span>
          </Link>
          <Link href="/noor" className={styles.exploreCard}>
            <span className={styles.exploreImageWrap}>
              <RailImage src={seerahWorldPlate("hira")} className={styles.exploreImage} />
              <span className={styles.exploreImageShade} aria-hidden />
            </span>
            <span className={styles.exploreCopy}>
              <span className={styles.exploreLabel}>
                <Clapperboard size={13} aria-hidden />
                مسرح النور
              </span>
              <small>قاعة مستقلة للمواد المرئية الموثقة وحالة حقوقها ومراجعتها</small>
            </span>
          </Link>
          <Link href="/seerah/aws" className={styles.exploreCard} data-visual="seerah-explore-aws">
            <span className={styles.exploreImageWrap}>
              <RailImage src={seerahWorldPlate("madinah-walk")} className={styles.exploreImage} />
              <span className={styles.exploreImageShade} aria-hidden />
            </span>
            <span className={styles.exploreCopy}>
              <span className={styles.exploreLabel}>
                <Users size={13} aria-hidden />
                قبيلة الأوس
              </span>
              <small>أعلامها وأحداثها ومصادرها من سجل القاعدة نفسه — بلا نسب مُختلق</small>
            </span>
          </Link>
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
                      <p className={styles.readerNotice}>{SEERAH_CONTENT_STATUS.noticeAr}</p>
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
                        <dl className={styles.readerFacts}>
                          <div>
                            <dt>التاريخ الوارد</dt>
                            <dd>{events[overlay.eventIndex].date}</dd>
                          </div>
                          <div>
                            <dt>دقة التاريخ</dt>
                            <dd>غير موثقة في بيانات المحطة</dd>
                          </div>
                          <div>
                            <dt>الموضع المذكور</dt>
                            <dd>{events[overlay.eventIndex].location || "غير مسجل"}</dd>
                          </div>
                        </dl>
                        <div className={styles.readerActions}>
                          <button
                            type="button"
                            className={styles.readerBack}
                            onClick={() => setOverlay({ kind: "chapter", eventIndex: null })}
                          >
                            <ArrowLeft size={14} aria-hidden /> كل محطات الفصل
                          </button>
                          {place ? (
                            <Link
                              href={`/atlas?place=${encodeURIComponent(place.nodeId)}`}
                              className={styles.readerLink}
                            >
                              <Map size={14} aria-hidden /> {place.name} في الأطلس
                            </Link>
                          ) : null}
                          <Link href="/seerah/database" className={styles.readerLink}>
                            <Database size={14} aria-hidden /> قاعدة السيرة
                          </Link>
                        </div>

                        {place ? null : (
                          <p className={styles.eventCaveat}>
                            الموضع «{eventNode?.locationText ?? "غير مسجل"}» خارج المواضع التخطيطية المعتمدة، فلا رابط خريطة له.
                          </p>
                        )}

                        {eventNode ? (
                          <section
                            className={styles.graph}
                            data-visual="seerah-event-graph"
                            aria-label="علاقات المحطة المسجلة"
                          >
                            <h3>علاقات المحطة في البنية التحريرية المحلية</h3>
                            <ul className={styles.graphList} data-graph-relations>
                              <li>
                                <span>الفصل الحاوي</span>
                                <strong>
                                  مرحلة {chapter.order} · {chapter.title}
                                </strong>
                              </li>
                              <li>
                                <span>الموضع</span>
                                <strong>
                                  {eventNode.place
                                    ? `${eventNode.place.name} · موضع تخطيطي`
                                    : "غير مرتبط بموضع تخطيطي"}
                                </strong>
                              </li>
                              <li>
                                <span>الترتيب داخل الفصل</span>
                                <strong>
                                  المحطة {overlay.eventIndex + 1} من {events.length}
                                </strong>
                              </li>
                            </ul>
                            <p className={styles.graphLabel}>
                              الروابط أعلاه مبنية على الترتيب السردي المسجّل للمحطات — ترتيب سردي لا تقويم تاريخي.
                            </p>
                            <div className={styles.graphDeferred} data-graph-deferred>
                              <h4>علاقات غير مسجّلة في البنية الحالية</h4>
                              <ul>
                                {SEERAH_GRAPH_DEFERRED.map((relation) => (
                                  <li key={relation.kind}>
                                    <strong>{relation.label}</strong>
                                    <span>{relation.reason}</span>
                                  </li>
                                ))}
                              </ul>
                              <p>
                                {SEERAH_GRAPH_COUNTS.events} محطة · {SEERAH_GRAPH_COUNTS.edges} علاقة مسجّلة ·{" "}
                                {SEERAH_GRAPH_COUNTS.deferredKinds} أنواع علاقات مؤجّلة
                              </p>
                            </div>
                          </section>
                        ) : null}
                      </article>
                    ) : (
                      <>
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
                        <section
                          className={styles.governedWorks}
                          data-visual="seerah-governed-works"
                          aria-label="أعمال السيرة والمراجع المحكومة"
                        >
                          <h3>مصادر العمل</h3>
                          <p className={styles.governedNote}>
                            حالة النسخة الرقمية من سجل الأعمال المحكوم؛ العمل الذي لم تُثبت نسخته
                            الرقمية يظهر بلا مُعرِّف بدل استعارة مُعرِّف من عمل مشابه.
                          </p>
                          <ul className={styles.governedWorkList}>
                            {SEERAH_GOVERNED_WORKS.map((work) => (
                              <li key={work.workId}>
                                <Link href="/sources">
                                  <small dir="ltr">{work.openitiWorkUri ?? "لا نسخة رقمية معتمدة"}</small>
                                  <strong>{work.titleAr}</strong>
                                  <span>{work.authorAr}</span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </section>
                      </>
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
