import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { countKidsCompletedActivities, KIDS_PROGRESS_UPDATED_EVENT } from "@/core/kids-progress";
import {
  Puzzle,
  Palette,
  Lightbulb,
  Star,
  BookOpen,
  Users,
  FileText,
  ExternalLink,
  Film,
  Heart,
  Leaf,
  ShieldCheck,
  BadgeCheck,
  ArrowLeft,
  GraduationCap,
  ScrollText,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  Cloud,
  Rainbow,
  Music,
  Laugh,
  Wand2,
  Flower,
  Wind,
  Compass,
  Trophy,
} from "lucide-react";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import { ColoringStudio } from "@/visual-golden/components/unique/ColoringStudio";
import { KidsQuizGarden } from "@/visual-golden/components/unique/KidsQuizGarden";
import {
  KidsLightCaravan,
  KidsValuesGarden,
  KidsWisdomHouse,
} from "@/visual-golden/components/unique/KidsGames";
import {
  KidsLocalTool,
  kidsChallengeStreak,
  kidsCraftDoneCount,
  type KidsLocalToolId,
} from "@/visual-golden/components/unique/KidsLocalTools";
import { StoryTheatre } from "@/visual-golden/components/present/StoryTheatre";
import type { KidsTVRoomHandle } from "@/visual-golden/components/kids-tv/KidsTVRoom";
import { KidsWorldScene } from "@/visual-golden/components/reference/kids/KidsWorldScene";
import { KidsFeaturedStories } from "@/visual-golden/components/kids/KidsFeaturedStories";
import { KidsFamilyActivities } from "@/visual-golden/components/kids/KidsFamilyActivities";
import {
  KIDS_COUNTS,
  KIDS_STORIES,
  KIDS_TOPICS,
  ageBandLabel,
  countDistinctSeenKidsAdaptations,
  hasThreeStoryKidsBadge,
  isRegisteredKidsAdaptationId,
  kidsAdaptationPosition,
  kidsAdaptationSources,
  kidsTopicForAdaptation,
  type KidsStory,
  type KidsTopicId,
} from "@/visual-golden/services/kids";
import { KIDS_VIDEO_COUNT } from "@/visual-golden/services/kids-media/catalog-count.generated";
import styles from "./KidsPage.module.css";
import { PARENT_DISCOVERY_SOURCES } from "@shared/kids-media-governance";

const SEEN_KEY = "kids-seen-adaptations-v1";
const QUIZ_KEY = "kids-quiz-sessions-v1";

/**
 * The reviewed-media catalog is a 13MB generated module. It must never ride
 * along with the children's landing route, so the shelf is code-split and
 * mounted only after the visitor explicitly opens it.
 */
const MediaLibrarySection = lazy(() =>
  import("@/visual-golden/components/media/MediaLibrarySection").then((module) => ({
    default: module.MediaLibrarySection,
  })),
);

/**
 * The TV owns the playable catalog (~670KB of generated data). It mounts only
 * when the visitor opens the stories world, so the landing route stays light.
 */
const KidsTVRoom = lazy(() =>
  import("@/visual-golden/components/kids-tv/KidsTVRoom").then((module) => ({
    default: module.KidsTVRoom,
  })),
);

const AGE_BANDS = ["6-8", "9-12", "13-15"] as const;
type AgeBandFilter = "all" | (typeof AGE_BANDS)[number];

/**
 * The hub is a single landing screen; every portal opens an in-page "world".
 * No new routes are added — the four worlds are rendered from this page and
 * toggled with the `hidden` attribute so deep content stays mounted.
 */
type KidsWorld = "hub" | "stories" | "games" | "family" | "achievements";

/** Joyful ambient particles — deterministic, reduced-motion safe, purely decorative. */
const JOY_PARTICLES = 18;
const JOY_SEED = 0x5ea1f3a7;
function joyRng(seed: number): () => number {
  let v = seed >>> 0;
  return () => {
    v = (v + 0x6d2b79f5) >>> 0;
    let t = v;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function safeReadSeen(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === "string");
  } catch {
    return [];
  }
}

/** Fail-closed: only a non-negative integer count survives storage. */
function safeReadQuizSessions(): number {
  try {
    const raw = localStorage.getItem(QUIZ_KEY);
    if (!raw) return 0;
    const parsed: unknown = Number(raw);
    if (typeof parsed !== "number" || !Number.isInteger(parsed) || parsed < 0) return 0;
    return parsed;
  } catch {
    return 0;
  }
}

/** Magical ambient background — floating sparkles, gentle drift, respect reduced motion. */
function JoyfulAmbient({ reduced }: { reduced: boolean }) {
  const rng = useMemo(() => joyRng(JOY_SEED), []);
  const particles = useMemo(() => {
    const out: Array<{ x: number; y: number; size: number; hue: number; delay: number; duration: number; driftX: number; driftY: number; icon: number }> = [];
    const icons = [0, 1, 2, 3, 4, 5]; // star, heart, flower, butterfly, sparkle, music
    for (let i = 0; i < JOY_PARTICLES; i += 1) {
      out.push({
        x: 5 + rng() * 90,
        y: 10 + rng() * 80,
        size: 18 + rng() * 24,
        hue: rng() * 60 + 280, // pink to purple to blue
        delay: rng() * 4,
        duration: 12 + rng() * 18,
        driftX: (rng() - 0.5) * 30,
        driftY: -(20 + rng() * 40),
        icon: Math.floor(rng() * icons.length),
      });
    }
    return out;
  }, [rng]);

  if (reduced) return null;

  const Icons = [
    <Star key="star" aria-hidden="true" />,
    <Heart key="heart" aria-hidden="true" />,
    <Flower key="flower" aria-hidden="true" />,
    <Wind key="wind" aria-hidden="true" />,
    <Sparkles key="sparkles" aria-hidden="true" />,
    <Music key="music" aria-hidden="true" />,
  ];

  return (
    <div className={styles.joyAmbient} aria-hidden="true">
      {particles.map((p, i) => (
        <span
          key={i}
          className={styles.joyParticle}
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            fontSize: `${p.size}px`,
            color: `hsl(${p.hue}, 75%, 70%)`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            "--driftX": `${p.driftX}px`,
            "--driftY": `${p.driftY}px`,
          } as React.CSSProperties}
        >
          {Icons[p.icon]}
        </span>
      ))}
    </div>
  );
}

/** Decorative SVG shapes for the joyful 3D hero — original paths, no bitmap. */
function HeroBalloon() {
  return (
    <svg viewBox="0 0 64 100" aria-hidden="true" focusable="false">
      <path d="M32 4C18 4 8 15 8 30c0 17 13 30 24 34 11-4 24-17 24-34C56 15 46 4 32 4Z" fill="currentColor" />
      <ellipse cx="23" cy="24" rx="6" ry="9" fill="#ffffff" opacity="0.45" />
      <path d="M32 64c-2 6-6 9-6 13 0 3 3 4 6 4s6-1 6-4c0-4-4-7-6-13Z" fill="currentColor" opacity="0.85" />
      <path d="M32 81c3 5 2 11-1 15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

function HeroStar() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.6 6.1 20.7l1.2-6.6L2.5 9.5l6.6-.9L12 2.5Z" fill="currentColor" />
    </svg>
  );
}

function HeroSparkle() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 1c.8 6 4.2 9.4 10.2 10.2C16.2 12 12.8 15.4 12 21.4 11.2 15.4 7.8 12 1.8 11.2 7.8 10.4 11.2 7 12 1Z" fill="currentColor" />
    </svg>
  );
}

function HeroHeart() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 21s-8-5-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 6-8 11-8 11Z" fill="currentColor" />
    </svg>
  );
}

function HeroCloud() {
  return (
    <svg viewBox="0 0 64 40" aria-hidden="true" focusable="false">
      <path d="M18 34a12 12 0 0 1-1-24 15 15 0 0 1 28 4 10 10 0 0 1-2 20H18Z" fill="currentColor" />
    </svg>
  );
}

type HeroShapeKind = "balloon" | "star" | "sparkle" | "heart" | "cloud";

/**
 * Layered parallax scene for the kids hero. Every shape is a real DOM element
 * placed on its own depth plane (translateZ) inside the hero's perspective, so
 * the garden reads as a joyful 3D diorama rather than a flat banner. Purely
 * decorative: aria-hidden, pointer-events none, and depth-only when the user
 * asks for reduced motion.
 */
const HERO_SHAPES: Array<{
  kind: HeroShapeKind;
  x: number;
  y: number;
  z: number;
  size: number;
  hue: number;
  delay: number;
  dur: number;
  drift: number;
}> = [
  { kind: "balloon", x: 7, y: 56, z: 90, size: 54, hue: 350, delay: 0, dur: 9, drift: 14 },
  { kind: "balloon", x: 18, y: 68, z: 30, size: 40, hue: 196, delay: 1.6, dur: 11, drift: -12 },
  { kind: "star", x: 30, y: 13, z: 70, size: 30, hue: 45, delay: 0.4, dur: 8, drift: 10 },
  { kind: "sparkle", x: 12, y: 30, z: 60, size: 26, hue: 285, delay: 1.1, dur: 10, drift: -8 },
  { kind: "heart", x: 40, y: 66, z: 50, size: 26, hue: 330, delay: 0.8, dur: 9, drift: 12 },
  { kind: "cloud", x: 33, y: 38, z: 20, size: 62, hue: 200, delay: 2, dur: 12, drift: 16 },
  { kind: "star", x: 23, y: 50, z: 80, size: 22, hue: 50, delay: 1.3, dur: 7, drift: -10 },
  { kind: "sparkle", x: 45, y: 24, z: 40, size: 20, hue: 270, delay: 0.2, dur: 9, drift: 9 },
];

function HeroScene({ reduced }: { reduced: boolean }) {
  return (
    <div className={styles.heroScene} data-reduced={reduced ? "true" : "false"} aria-hidden="true">
      <span className={styles.heroSun} aria-hidden="true" />
      <svg
        className={styles.heroArches}
        viewBox="0 0 600 320"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M40 320V150a90 90 0 0 1 180 0v170Z" fill="none" stroke="currentColor" strokeWidth="10" opacity="0.5" />
        <path d="M250 320V190a70 70 0 0 1 140 0v130Z" fill="none" stroke="currentColor" strokeWidth="10" opacity="0.4" />
        <path d="M420 320V160a80 80 0 0 1 160 0v160Z" fill="none" stroke="currentColor" strokeWidth="10" opacity="0.45" />
      </svg>
      {HERO_SHAPES.map((shape, index) => (
        <span
          key={index}
          className={styles.heroShape}
          data-kind={shape.kind}
          style={{
            left: `${shape.x}%`,
            top: `${shape.y}%`,
            width: `${shape.size}px`,
            height: `${shape.size}px`,
            color: `hsl(${shape.hue} 82% 62%)`,
            "--z": `${shape.z}px`,
            "--drift": `${shape.drift}px`,
            "--delay": `${shape.delay}s`,
            "--dur": `${shape.dur}s`,
          } as React.CSSProperties}
        >
          {shape.kind === "balloon" ? (
            <HeroBalloon />
          ) : shape.kind === "star" ? (
            <HeroStar />
          ) : shape.kind === "sparkle" ? (
            <HeroSparkle />
          ) : shape.kind === "heart" ? (
            <HeroHeart />
          ) : (
            <HeroCloud />
          )}
        </span>
      ))}
    </div>
  );
}

/** Shared back control for every world view. */
function WorldBack({ onBack }: { onBack: () => void }) {
  return (
    <div className={styles.worldHead}>
      <button type="button" className={styles.worldBack} onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" /> العودة إلى عالم الأطفال
      </button>
    </div>
  );
}

/**
 * The declared safety commitments. Rendered compact in the hub and in full in
 * the family world from the same source so the wording can never drift. This
 * is a set of design commitments — never a content-safety certificate.
 */
function KidsSafetyBand({ compact = false }: { compact?: boolean }) {
  return (
    <section
      className={compact ? `${styles.safetyBand} ${styles.safetyBandCompact}` : styles.safetyBand}
      data-visual="kids-safety-band"
      aria-label="التزامات واحة الأطفال"
    >
      <div className={styles.safetyCopy}>
        <p className={styles.safetyKicker}><ShieldCheck size={16} aria-hidden="true" /> محتوى آمن للأطفال</p>
        <h2>التزاماتنا قبل أن يبدأ طفلك</h2>
        <ul className={styles.safetyList}>
          <li><BadgeCheck size={16} aria-hidden="true" /> تكييفات تعليمية أصلية، وشخصيات افتراضية لا تُنسب إلى وقائع دينية</li>
          <li><BadgeCheck size={16} aria-hidden="true" /> بلا تجسيد للنبي صلى الله عليه وسلم ولا للصحابة</li>
          <li><BadgeCheck size={16} aria-hidden="true" /> لا تشغيل تلقائي: الصوت والقراءة الصوتية اختياريان وبصوت الجهاز</li>
          <li><BadgeCheck size={16} aria-hidden="true" /> لا إعلانات ولا تتبّع داخل مسرح الأطفال، واسم القناة ومصدرها ظاهران مع كل فيديو</li>
          <li><BadgeCheck size={16} aria-hidden="true" /> أفلام السيرة من إنتاج المنصة، والفيديوهات الخارجية باسم قناتها</li>
        </ul>
        <p className={styles.safetyNote}>
          هذه التزامات تصميمية معلنة، وليست شهادة سلامة محتوى. راجعوا كل مادة قبل مشاركتها مع أطفالكم.
        </p>
      </div>
      <div className={styles.safetyArt} aria-hidden="true">
        <ShieldCheck size={58} />
      </div>
    </section>
  );
}

export function KidsPage() {
  const effectiveMotion = useEffectiveMotion();
  const reduced = effectiveMotion === "reduced";
  const [world, setWorld] = useState<KidsWorld>("hub");
  const [mediaShelfOpen, setMediaShelfOpen] = useState(false);
  const [theatre, setTheatre] = useState(false);
  const [coloring, setColoring] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [caravanOpen, setCaravanOpen] = useState(false);
  const [gardenOpen, setGardenOpen] = useState(false);
  const [wisdomOpen, setWisdomOpen] = useState(false);
  const [quizSessions, setQuizSessions] = useState(() => safeReadQuizSessions());
  const [seen, setSeen] = useState<string[]>(() => safeReadSeen());
  const [colorSessions, setColorSessions] = useState(0);
  const [storiesOpen, setStoriesOpen] = useState(false);
  const [activeAdaptationId, setActiveAdaptationId] = useState("");
  const [activeLocalTool, setActiveLocalTool] = useState<KidsLocalToolId | null>(null);
  // Measured local progress (real localStorage, refreshed whenever a tool closes
  // or the page mounts) so the footer never prints a fabricated count.
  const [craftDone, setCraftDone] = useState(() => kidsCraftDoneCount());
  const [challengeStreak, setChallengeStreak] = useState(() => kidsChallengeStreak());
  const [completedGames, setCompletedGames] = useState(() => countKidsCompletedActivities("games"));
  const tvRoomRef = useRef<KidsTVRoomHandle>(null);
  // Each deep-link scroll gets a token so an older pending alignment can never
  // fight a newer navigation.
  const panelScrollSession = useRef(0);
  const [activeFilmId, setActiveFilmId] = useState("");
  const [ageFilter, setAgeFilter] = useState<AgeBandFilter>("all");
  const [topicFilter, setTopicFilter] = useState<KidsTopicId | "all">("all");
  const recordReadingProgress = useInstitution((state) => state.recordReadingProgress);

  const current = KIDS_STORIES.find((story) => story.adaptationId === activeAdaptationId) ?? null;
  const currentSources = useMemo(() => (current ? kidsAdaptationSources(current) : []), [current]);
  const currentPosition = useMemo(
    () => (current ? kidsAdaptationPosition(current.adaptationId) : { index: -1, total: KIDS_STORIES.length }),
    [current],
  );
  const seenCount = useMemo(() => countDistinctSeenKidsAdaptations(seen), [seen]);
  const threeStoryEarned = useMemo(() => hasThreeStoryKidsBadge(seen), [seen]);
  // Age-appropriate navigation: the visible list narrows, the full registry
  // remains available through "الكل" and the theatre's prev/next rail.
  const visibleStories = useMemo(
    () =>
      KIDS_STORIES.filter((story) => {
        if (ageFilter !== "all" && story.ageBand !== ageFilter) return false;
        if (topicFilter !== "all" && kidsTopicForAdaptation(story.adaptationId)?.id !== topicFilter) {
          return false;
        }
        return true;
      }),
    [ageFilter, topicFilter],
  );
  const ageCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const story of KIDS_STORIES) counts.set(story.ageBand, (counts.get(story.ageBand) ?? 0) + 1);
    return counts;
  }, []);

  // Curated highlight band: a small, deterministic selection of real
  // registered adaptations. The preferred ids are real governed-registry
  // records; any gap is filled from the registry order, so the rail never
  // fabricates an entry and survives a record being renamed away.
  const featuredStories = useMemo(() => {
    const byId = new Map(KIDS_STORIES.map((story) => [story.adaptationId, story]));
    const preferred = [
      "adaptation-seerah-for-kids",
      "adaptation-prophet-nuh-child",
      "adaptation-prayer-for-child",
      "adaptation-quran-stories-child",
      "adaptation-prophet-yunus-child",
      "adaptation-mercy-at-home",
    ];
    const picked: KidsStory[] = [];
    const pickedIds = new Set<string>();
    for (const id of preferred) {
      if (picked.length >= 5) break;
      const story = byId.get(id);
      if (story && !pickedIds.has(id)) {
        picked.push(story);
        pickedIds.add(id);
      }
    }
    for (const story of KIDS_STORIES) {
      if (picked.length >= 5) break;
      if (!pickedIds.has(story.adaptationId)) {
        picked.push(story);
        pickedIds.add(story.adaptationId);
      }
    }
    return picked;
  }, []);
  const featuredStory = featuredStories[0] ?? null;
  const highlightStories = useMemo(() => featuredStories.slice(1), [featuredStories]);

  useEffect(() => {
    if (!current) return;
    recordReadingProgress({
      id: "kids",
      surface: "kids",
      path: "/kids",
      titleAr: "الأطفال والعائلة",
      titleEn: "Children and Family",
      locationAr: current.titleAr,
      locationEn: current.adaptationLabel,
      completed: seenCount,
      total: KIDS_STORIES.length,
      unitAr: "قصة",
      unitEn: "stories",
    });
  }, [current, recordReadingProgress, seenCount]);

  // When a local tool closes (or on first mount) refresh the measured counts
  // from real localStorage so the footer reflects what actually happened.
  useEffect(() => {
    setCraftDone(kidsCraftDoneCount());
    setChallengeStreak(kidsChallengeStreak());
  }, [activeLocalTool]);

  useEffect(() => {
    const refreshCompletedGames = () => setCompletedGames(countKidsCompletedActivities("games"));
    refreshCompletedGames();
    window.addEventListener(KIDS_PROGRESS_UPDATED_EVENT, refreshCompletedGames);
    window.addEventListener("storage", refreshCompletedGames);
    return () => {
      window.removeEventListener(KIDS_PROGRESS_UPDATED_EVENT, refreshCompletedGames);
      window.removeEventListener("storage", refreshCompletedGames);
    };
  }, []);

  const markSeen = (adaptationId: string) => {
    if (!isRegisteredKidsAdaptationId(adaptationId)) return;
    setSeen((prev) => {
      if (prev.includes(adaptationId)) return prev;
      const next = [...prev, adaptationId];
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify(next));
      } catch {
        // seen remains in-memory
      }
      return next;
    });
  };

  /** Open a real adaptation directly from a featured/highlight story card. */
  const openStory = (adaptationId: string) => {
    if (!isRegisteredKidsAdaptationId(adaptationId)) return;
    setActiveAdaptationId(adaptationId);
    setActiveFilmId(adaptationId);
    markSeen(adaptationId);
    setTheatre(true);
  };

  const recordQuizSession = () => {
    setQuizSessions((count) => {
      const next = count + 1;
      try {
        localStorage.setItem(QUIZ_KEY, String(next));
      } catch {
        // count remains in-memory
      }
      return next;
    });
  };

  const openCurrentStory = () => {
    if (!current) return;
    markSeen(current.adaptationId);
    setTheatre(true);
  };

  /**
   * Scroll a section that lives inside the in-stage panel. The page itself
   * never moves: the target position is measured against the panel and the
   * panel owns the scroll, so the live top bar and dock stay in place.
   */
  const scrollPanelTo = useCallback((id: string, offset = 84) => {
    const session = ++panelScrollSession.current;
    const align = () => {
      if (panelScrollSession.current !== session) return;
      const panel = document.querySelector<HTMLElement>('[data-kids-panel="deep"]');
      const target = document.getElementById(id);
      if (!panel || !target || panel.hidden) return;
      if (!target.getClientRects().length) return;
      const delta = target.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      // An instant alignment is deliberate: the target world can keep growing
      // as its media mounts, and a long smooth scroll would be interrupted by
      // that layout work. A second pass catches the settled geometry.
      panel.scrollTop = Math.max(0, panel.scrollTop + delta - offset);
    };
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        align();
        window.setTimeout(align, 260);
        window.setTimeout(align, 820);
        window.setTimeout(align, 1600);
      });
    });
  }, []);

  // Every world opens at its own top. A later deep link may scroll the panel,
  // but only after this reset, and never the document.
  useEffect(() => {
    const panel = document.querySelector<HTMLElement>('[data-kids-panel="deep"]');
    if (panel) panel.scrollTop = 0;
  }, [world]);

  /** Switch to a world - the hub "tile opens another world". */
  const openWorld = useCallback((next: KidsWorld) => {
    setWorld(next);
  }, []);

  /**
   * Start learning opens the stories world at its own top, with the shelf
   * drawer ready. Nothing jumps ahead of the child: the world header and its
   * back control are the first thing on screen.
   */
  const revealStories = useCallback(() => {
    setWorld("stories");
    setStoriesOpen(true);
  }, []);

  /**
   * "Explore all stories" from the featured band is a direct request for the
   * shelf, so it scrolls inside the panel - never the page.
   */
  const exploreStories = useCallback(() => {
    setWorld("stories");
    setStoriesOpen(true);
    scrollPanelTo("kids-adapt-grid");
  }, [scrollPanelTo]);

  /** Open the stories world pre-filtered to one governed topic. */
  const openStoriesForTopic = useCallback((topicId: KidsTopicId) => {
    setWorld("stories");
    setTopicFilter(topicId);
    setAgeFilter("all");
    setStoriesOpen(true);
    scrollPanelTo("kids-adapt-grid");
  }, [scrollPanelTo]);

  /** The parent guide lives in the family world. */
  const openFamilyGuide = useCallback(() => {
    setWorld("family");
    scrollPanelTo("parent-sources-title");
  }, [scrollPanelTo]);

  /** The local activities live in the games world. */
  const openActivities = useCallback(() => {
    setWorld("games");
    scrollPanelTo("kids-activities");
  }, [scrollPanelTo]);

  /** The TV room is in the stories world; keep the library's play target live. */
  const openTvRoom = useCallback(() => {
    setWorld("stories");
    scrollPanelTo("kids-tv-room");
  }, [scrollPanelTo]);

  /**
   * In-platform playback entry point for the discovery library: load the
   * clicked video on the in-app TV and bring it into view. The card's
   * external "المصدر" link stays for publisher attribution, but the primary
   * action never leaves the page.
   */
  const playFromGrid = useCallback((videoId: string) => {
    tvRoomRef.current?.focusVideo(videoId);
  }, []);

  /** Move to the previous/next registered adaptation and keep the theatre open. */
  const openRelativeStory = (offset: number) => {
    if (!KIDS_STORIES.length) return;
    const base = currentPosition.index >= 0 ? currentPosition.index : 0;
    const nextIndex = (base + offset + KIDS_STORIES.length) % KIDS_STORIES.length;
    const next = KIDS_STORIES[nextIndex];
    if (!next) return;
    setActiveAdaptationId(next.adaptationId);
    markSeen(next.adaptationId);
    setTheatre(true);
  };

  const badges = useMemo(
    () => [
      {
        title: "مستكشف القصص",
        en: threeStoryEarned ? `فُتحت ${seenCount} قصص محليًا ✓` : `افتح 3 قصص (${seenCount}/3 محليًا)`,
        earned: threeStoryEarned,
      },
      {
        title: "صديق التلوين",
        en: colorSessions >= 1 ? `جلسة تلوين محلية ✓` : "جرّب استوديو التلوين",
        earned: colorSessions >= 1,
      },
      {
        title: "قارئ صغير",
        en: seenCount >= 1 ? `قراءة محلية ✓` : "افتح أول قصة",
        earned: seenCount >= 1,
      },
      {
        title: "رفيق التعلّم",
        en: quizSessions >= 1 ? `جولة ألغاز مكتملة محليًا ✓ (${quizSessions})` : "أكمل جولة في حديقة الألغاز",
        earned: quizSessions >= 1,
      },
    ],
    [seenCount, threeStoryEarned, colorSessions, quizSessions],
  );

  // Eight portals — each maps to one of the four in-page worlds (or a topic
  // filter inside the stories world). No new routes are created.
  const portals: Array<{ id: string; label: string; hint: string; Icon: typeof BookOpen; onSelect: () => void }> = [
    { id: "quran", label: "القرآن للأطفال", hint: "سور وقصص للصغار", Icon: BookOpen, onSelect: () => openStoriesForTopic("quran-stories") },
    { id: "prophets", label: "قصص الأنبياء", hint: "حكايات بعبرة وعظة", Icon: Star, onSelect: () => openStoriesForTopic("prophets-stories") },
    { id: "seerah", label: "السيرة النبوية", hint: "محطات بلا تجسيد", Icon: ScrollText, onSelect: () => openStoriesForTopic("seerah-kids") },
    { id: "games", label: "الألعاب التعليمية", hint: "ألغاز وتلوين", Icon: Puzzle, onSelect: () => openWorld("games") },
    { id: "creative", label: "الأنشطة الإبداعية", hint: "اصنع ولوّن", Icon: Palette, onSelect: () => openWorld("games") },
    { id: "values", label: "القيم والأخلاق", hint: "مواقف يومية", Icon: Heart, onSelect: () => openStoriesForTopic("manners") },
    { id: "songs", label: "الأناشيد والأدعية", hint: "أذكار مبسّطة", Icon: Music, onSelect: () => openStoriesForTopic("adhkar") },
    { id: "achievements", label: "التحديات والإنجازات", hint: "شاراتك المحلية", Icon: GraduationCap, onSelect: () => openWorld("achievements") },
  ];

  // Four feature cards — every one points at real content already on the page.
  const featureCards: Array<{ id: string; label: string; hint: string; Icon: typeof BookOpen; onSelect: () => void }> = [
    {
      id: "featured-story",
      label: "قصة مميزة",
      hint: featuredStory ? featuredStory.titleAr : "من الفهرس المحكوم",
      Icon: BookOpen,
      onSelect: () => (featuredStory ? openStory(featuredStory.adaptationId) : revealStories()),
    },
    {
      id: "video",
      label: "مكتبة الفيديو",
      hint: `${KIDS_VIDEO_COUNT} حلقة متاحة`,
      Icon: Film,
      onSelect: openTvRoom,
    },
    {
      id: "activity",
      label: "نشاط اليوم",
      hint: "تحدٍّ محلي على هذا الجهاز",
      Icon: Lightbulb,
      onSelect: () => setActiveLocalTool("challenge"),
    },
    {
      id: "achievements",
      label: "إنجازاتي",
      hint: `${seenCount} قصة فُتحت محليًا`,
      Icon: GraduationCap,
      onSelect: () => openWorld("achievements"),
    },
  ];

  return (
    <div className={styles.page}>
      {/* The approved REF-05 dashboard owns the top bar, sidebar and dock and is
          the whole section: it never scrolls. Every in-page world opens inside
          it as an overlay panel, so the child keeps one continuous chrome. */}
      <KidsWorldScene
        metrics={{
          opened: seenCount,
          total: KIDS_COUNTS.adaptations,
          quizSessions,
          craftDone,
          challengeStreak,
        }}
        deepOpen={world !== "hub"}
        onHome={() => openWorld("hub")}
        onStart={revealStories}
        onQuiz={() => setQuizOpen(true)}
        onGames={openActivities}
        onTool={(tool) => setActiveLocalTool(tool)}
        onGuide={openFamilyGuide}
        onAchievements={() => openWorld("achievements")}
        onTv={openTvRoom}
      >

      {/* ===================================================================
          WORLD "stories" — featured band + full shelf + TV room + library.
          =================================================================== */}
      <section
        className={styles.world}
        hidden={world !== "stories"}
        aria-labelledby="kids-world-stories-title"
      >
        <WorldBack onBack={() => openWorld("hub")} />
        <header className={styles.worldTitleHead}>
          <h2 id="kids-world-stories-title">عالم الحكايات والمسرح</h2>
          <p>حكايات مسجّلة في الفهرس المحكوم، ومسرح نور يُشغّل كل حلقة باسم قناتها الأصلية.</p>
        </header>

        <div className={styles.worldBlock}>
          {featuredStory ? (
            <KidsFeaturedStories
              featured={featuredStory}
              highlights={highlightStories}
              onOpen={openStory}
              onExploreAll={exploreStories}
              headingId="kids-featured-stories-world-title"
            />
          ) : null}
        </div>

        <section
          className={styles.shelfBand}
          id="kids-adapt-grid"
          aria-labelledby="kids-stories-shelf-title"
          data-visual="kids-stories-shelf"
        >
          <div className={styles.shelfTop}>
            <div className={styles.shelfIntro}>
              <span className={styles.shelfKicker}>
                <BookOpen size={15} aria-hidden="true" /> رفّ الحكايات
              </span>
              <h2 id="kids-stories-shelf-title">القصص على الرفّ فوق المسرح</h2>
              <p className={styles.shelfHint}>
                افتح «القصص / Stories» لتُكشف أقسام الحكايات وتفاصيلها مع فلاتر الموضوع والعمر.
                المسرح يبقى في الأسفل دائمًا، و{KIDS_COUNTS.adaptations} تكييفًا أصليًا مسجّلًا في الفهرس المحكوم.
              </p>
            </div>
            <button
              type="button"
              className={storiesOpen ? `${styles.shelfHandle} ${styles.shelfHandleOpen}` : styles.shelfHandle}
              aria-expanded={storiesOpen}
              aria-controls="kids-stories-drawer"
              onClick={() => setStoriesOpen((open) => !open)}
            >
              <span className={styles.shelfHandleIcon} aria-hidden="true"><BookOpen size={18} /></span>
              <span className={styles.shelfHandleLabel}>
                <strong>القصص / Stories</strong>
                <small>{storiesOpen ? "إغلاق الرفّ" : `${visibleStories.length} حكاية معروضة`}</small>
              </span>
              <span className={styles.shelfHandleChevron} aria-hidden="true">
                {storiesOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </span>
            </button>
          </div>
          <div className={styles.shelfRail} aria-hidden="true" />
          <div
            id="kids-stories-drawer"
            role="region"
            aria-labelledby="kids-stories-shelf-title"
            className={storiesOpen ? `${styles.shelfDrawer} ${styles.shelfDrawerOpen}` : styles.shelfDrawer}
            hidden={!storiesOpen}
          >
            <div className={styles.drawerInner}>
              <SectionHead
                title="سلسلة تكييفات الأطفال"
                en={`Registered original adaptations · ${KIDS_COUNTS.adaptations} recorded`}
              />
              <label
                htmlFor="kids-adaptation-select"
                style={{ display: "block", marginBottom: "0.45rem", color: "var(--text-secondary)", fontSize: "0.82rem" }}
              >
                اختيار سريع للتكييف
              </label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", alignItems: "center" }}>
                <select
                  id="kids-adaptation-select"
                  value={activeAdaptationId}
                  onChange={(event) => {
                    const nextId = event.target.value;
                    if (nextId === "" || isRegisteredKidsAdaptationId(nextId)) {
                      setActiveAdaptationId(nextId);
                    }
                  }}
                  aria-describedby="kids-adaptation-help"
                  disabled={KIDS_STORIES.length === 0}
                  style={{
                    flex: "1 1 16rem",
                    minHeight: "2.75rem",
                    padding: "0.55rem 0.7rem",
                    borderRadius: "0.75rem",
                    border: "1px solid var(--border-panel)",
                    background: "var(--bg-glass-strong)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value="">— لم يُختَر تكييف بعد —</option>
                  {KIDS_STORIES.map((story) => (
                    <option key={story.adaptationId} value={story.adaptationId}>
                      {story.titleAr} · {ageBandLabel(story.ageBand)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn-gold"
                  onClick={openCurrentStory}
                  disabled={!current}
                  aria-label={current ? `فتح ${current.titleAr}` : "اختر تكييفًا أولًا"}
                >
                  افتح التكييف المختار
                </button>
              </div>
              <p id="kids-adaptation-help" className="muted" style={{ margin: "0.55rem 0 0.6rem", fontSize: "0.76rem" }}>
                الاختيار وحده لا يُحتسب فتحًا؛ تُحتسب القصة عند فتحها فعليًا من القائمة أدناه.
              </p>
              <div className={styles.ageFilter} role="group" aria-label="تصفح حسب الموضوع" data-visual="kids-topic-rail">
                <span className={styles.ageFilterLabel}>الموضوع:</span>
                <button
                  type="button"
                  className={topicFilter === "all" ? styles.ageChipActive : styles.ageChip}
                  aria-pressed={topicFilter === "all"}
                  onClick={() => setTopicFilter("all")}
                >
                  الكل ({KIDS_STORIES.length})
                </button>
                {KIDS_TOPICS.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    className={topicFilter === topic.id ? styles.ageChipActive : styles.ageChip}
                    aria-pressed={topicFilter === topic.id}
                    title={topic.descriptionAr}
                    onClick={() => setTopicFilter(topic.id)}
                  >
                    {topic.labelAr}
                  </button>
                ))}
              </div>
              <div className={styles.ageFilter} role="group" aria-label="تصفية حسب الفئة العمرية" data-visual="kids-age-filter">
                <span className={styles.ageFilterLabel}>الفئة العمرية:</span>
                <button
                  type="button"
                  className={ageFilter === "all" ? styles.ageChipActive : styles.ageChip}
                  aria-pressed={ageFilter === "all"}
                  onClick={() => setAgeFilter("all")}
                >
                  الكل ({KIDS_STORIES.length})
                </button>
                {AGE_BANDS.map((band) => (
                  <button
                    key={band}
                    type="button"
                    className={ageFilter === band ? styles.ageChipActive : styles.ageChip}
                    aria-pressed={ageFilter === band}
                    onClick={() => setAgeFilter(band)}
                  >
                    {ageBandLabel(band)} ({ageCounts.get(band) ?? 0})
                  </button>
                ))}
              </div>
              <div className={styles.filmsHallHead}>
                <span className={styles.filmsHallKicker}><BookOpen size={15} aria-hidden="true" /> حكايات الأطفال · إنتاج المنصة</span>
                <h2>مكتبة الحكايات</h2>
              </div>
              <ul className={styles.filmGrid} aria-label="حكايات الأطفال المعروضة">
                {visibleStories.map((story) => {
                  const isSeen = seen.includes(story.adaptationId);
                  const isCurrent = story.adaptationId === activeAdaptationId;
                  const topicLabel = kidsTopicForAdaptation(story.adaptationId)?.labelAr;
                  return (
                    <li key={story.adaptationId} className={styles.filmCell}>
                      <article
                        className={`${styles.filmCard} ${isSeen ? styles.filmSeen : ''} ${isCurrent ? styles.filmActive : ''}`}
                        data-seen={isSeen}
                        data-current={isCurrent}
                      >
                        <div className={styles.filmPosterWrap}>
                          <img className={styles.filmPoster} src={story.img} alt="" loading="lazy" decoding="async" />
                          <div className={styles.filmPlay} aria-hidden="true">
                            <BookOpen size={18} />
                          </div>
                          <span className={styles.seeramBadge}><Star size={12} aria-hidden="true" /> حكاية</span>
                          {story.productionLabel === "platform_original" ? (
                            <span className={styles.filmChannel} title={story.productionNote}>
                              <span className={styles.filmDot} aria-hidden="true" /> إنتاج المنصة
                            </span>
                          ) : null}
                        </div>
                        <div className={styles.filmBody}>
                          <h3>{story.titleAr}</h3>
                          <div className={styles.filmMeta}>
                            {topicLabel ? <span>{topicLabel}</span> : null}
                            <span>· {ageBandLabel(story.ageBand)}</span>
                            <span>· {story.readingLevelLabelAr}</span>
                            <span>· {story.readingMinutesLabel}</span>
                            {isSeen ? <span className={styles.adaptSeen}>· فُتحت</span> : null}
                          </div>
                          <p>{story.hookAr}</p>
                          <button
                            type="button"
                            className="btn-gold"
                            onClick={() => openStory(story.adaptationId)}
                            aria-label={`اقرأ الحكاية: ${story.titleAr}`}
                          >
                            اقرأ الحكاية
                          </button>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
              {!visibleStories.length && (
                <p className="muted" style={{ fontSize: "0.8rem" }}>
                  {KIDS_STORIES.length === 0
                    ? "لا توجد تكييفات مسجلة بعد."
                    : "لا توجد تكييفات في هذا الموضوع أو هذه الفئة العمرية بعد."}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* The TV owns the playable catalog, so it mounts when the stories
            world opens; the anchor stays in the DOM for openTvRoom scrolling. */}
        <div id="kids-tv-room" hidden={world !== "stories"}>
          {world === "stories" ? (
            <Suspense
              fallback={
                <div className={styles.mediaGateLoading} role="status">
                  يُحمَّل مسرح النور…
                </div>
              }
            >
              <KidsTVRoom ref={tvRoomRef} onReadStory={current ? openCurrentStory : undefined} />
            </Suspense>
          ) : null}
        </div>

        {!mediaShelfOpen ? (
          <section className={styles.mediaGate} data-visual="kids-media-gate">
            <div className={styles.mediaGateIcon} aria-hidden>
              <Film size={22} />
            </div>
            <div className={styles.mediaGateBody}>
              <h3>مكتبة نور للأطفال</h3>
              <p>
                فيديوهات من قنواتها الأصلية، تُشغَّل داخل المنصة عبر مشغّل يوتيوب الرسمي،
                مع اسم القناة ورابط المصدر. تُفتح عند الطلب حتى تبقى الصفحة خفيفة.
              </p>
            </div>
            <button
              type="button"
              className={styles.mediaGateButton}
              onClick={() => setMediaShelfOpen(true)}
              data-visual="kids-media-open"
            >
              افتح المكتبة
            </button>
          </section>
        ) : (
          <Suspense
            fallback={
              <div className={styles.mediaGateLoading} role="status">
                تُحمَّل مكتبة الفيديوهات…
              </div>
            }
          >
            <MediaLibrarySection
              kind="kids"
              title="مكتبة نور للأطفال"
              subtitle="فيديوهات من قنواتها الأصلية؛ تُشغَّل داخل المنصة عبر مشغّل يوتيوب الرسمي، مع اسم القناة ورابط المصدر."
              showReviewGates={false}
              onPlayInPlatform={playFromGrid}
            />
          </Suspense>
        )}
      </section>

      {/* ===================================================================
          WORLD "games" — the real local tools (quiz, coloring, craft).
          =================================================================== */}
      <section
        className={styles.world}
        hidden={world !== "games"}
        aria-labelledby="kids-world-games-title"
      >
        <WorldBack onBack={() => openWorld("hub")} />
        <header className={styles.worldTitleHead}>
          <h2 id="kids-world-games-title">عالم الألعاب والإبداع</h2>
          <p>أدوات محلية على هذا الجهاز فقط — بلا إنترنت وبلا تتبّع.</p>
        </header>

        <div className={styles.worldBlock}>
          <section className={styles.panel} id="kids-activities">
            <SectionHead title="أنشطة وتحديات" en="Activities — local tools only" />
            <div className={styles.actGrid}>
              <button type="button" onClick={() => setQuizOpen(true)} data-visual="kids-quiz-open">
                <Puzzle size={18} />
                <strong>ألغاز المصحف</strong>
                <span>أسئلة من بيانات السور الحقيقية</span>
              </button>
              <button type="button" onClick={() => setColoring(true)}>
                <Palette size={18} />
                <strong>تلوين</strong>
                <span>استوديو تفاعلي محلي</span>
              </button>
              <button type="button" onClick={() => setActiveLocalTool("craft")} data-visual="kids-craft-open">
                <Lightbulb size={18} />
                <strong>اصنع بنفسك</strong>
                <span>أفكار يدوية محلية</span>
              </button>
              <button type="button" onClick={() => setActiveLocalTool("challenge")} data-visual="kids-challenge-open">
                <Star size={18} />
                <strong>تحديات يومية</strong>
                <span>تحدٍّ واحد كل يوم</span>
              </button>
              <button type="button" onClick={() => setCaravanOpen(true)} data-visual="kids-caravan-open">
                <Compass size={18} />
                <strong>قافلة النور</strong>
                <span>لعبة مسار بثلاث محطات قيم</span>
              </button>
              <button type="button" onClick={() => setGardenOpen(true)} data-visual="kids-garden-open">
                <Flower size={18} />
                <strong>حديقة القيم</strong>
                <span>لعبة ذاكرة بأزواج القيم</span>
              </button>
              <button type="button" onClick={() => setWisdomOpen(true)} data-visual="kids-wisdom-open">
                <Puzzle size={18} />
                <strong>بيت الحكمة</strong>
                <span>تركيب زخارف بلا أي صورة لأشخاص</span>
              </button>
            </div>
          </section>
        </div>
      </section>

      {/* ===================================================================
          WORLD "family" — parent sources + parental guidance tools.
          =================================================================== */}
      <section
        className={styles.world}
        hidden={world !== "family"}
        aria-labelledby="kids-world-family-title"
      >
        <WorldBack onBack={() => openWorld("hub")} />
        <header className={styles.worldTitleHead}>
          <h2 id="kids-world-family-title">عالم الأسرة والتربية</h2>
          <p>موارد يراها الأهل، وأدوات إرشاد عام — لا ندّعي اعتمادًا علميًا أو شهادة سلامة محتوى.</p>
        </header>

        <section className={styles.parentSources} aria-labelledby="parent-sources-title">
          <div className={styles.sourcesHead}>
            <div>
              <p className={styles.sourcesEyebrow}><Film size={18} aria-hidden="true" /> اكتشف مع طفلك</p>
              <h2 id="parent-sources-title">مصادر الرسوم من الناشرين</h2>
              <p>صفحات ناشرين ليراجعها الأهل. أما الحلقات المتاحة فتُشغَّل داخل مسرح النور باسم قناتها الأصلية.</p>
            </div>
            <span className={styles.mediaState}>حلقات المسرح المتاحة: {KIDS_VIDEO_COUNT}</span>
          </div>
          <div className={styles.sourceGrid}>
            {PARENT_DISCOVERY_SOURCES.map((source, index) => (
              <article key={source.id} className={styles.sourceCard}>
                <span className={styles.sourceNumber} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span className={styles.sourceTopic}>{source.topic} · {source.language}</span>
                <h3>{source.title}</h3>
                <p>{source.note}</p>
                <a href={source.url} target="_blank" rel="noopener noreferrer"
                  aria-label={`فتح صفحة الناشر: ${source.title} (موقع خارجي)`}>
                  افتح صفحة الناشر <ExternalLink size={16} aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>
        </section>

        <div className={styles.worldBlock}>
          <KidsFamilyActivities
            onOpenFamily={() => setActiveLocalTool("family")}
            headingId="kids-family-activities-world-title"
          />
        </div>

        <div className={styles.worldBlock}>
          <section className={styles.panel}>
            <SectionHead title="دليل الوالدين" en="Parental Guidance" />
            <div className={styles.parentGrid}>
              <button type="button" onClick={() => setActiveLocalTool("tips")} data-visual="kids-tips-open">
                <BookOpen size={18} />
                <strong>نصائح تربوية</strong>
                <span>إرشاد عام للأهل</span>
              </button>
              <button type="button" onClick={() => setActiveLocalTool("family")} data-visual="kids-family-open">
                <Users size={18} />
                <strong>أنشطة عائلية</strong>
                <span>أفكار لوقت مشترك</span>
              </button>
              <button type="button" onClick={() => setActiveLocalTool("templates")} data-visual="kids-templates-open">
                <FileText size={18} />
                <strong>موارد وقوالب</strong>
                <span>قوالب قابلة للنسخ</span>
              </button>
            </div>
            <p className="muted" style={{ fontSize: "0.75rem", marginTop: "0.5rem" }}>
              {KIDS_COUNTS.adaptations} تكييفات أصلية مسجلة · بلا تجسيد للنبي ﷺ
            </p>
            <p className="muted" style={{ fontSize: "0.73rem", marginTop: "0.35rem", lineHeight: 1.8 }}>
              القصص تكييفات تعليمية أصلية وليست نصوصًا منقولة، والشخصيات التعليمية افتراضية لا تُنسب
              إلى وقائع دينية. القراءة الصوتية بصوت الجهاز اختيارية ولا تعمل تلقائيًا. لا ندّعي اعتمادًا
              علميًا أو شهادة سلامة محتوى؛ راجعوا كل مادة قبل مشاركتها مع أطفالكم.
            </p>
          </section>
        </div>

        <div className={styles.worldBlock}>
          <KidsSafetyBand />
        </div>
      </section>

      {/* ===================================================================
          WORLD "achievements" — badges + measured local stats + explore rail.
          =================================================================== */}
      <section
        className={styles.world}
        hidden={world !== "achievements"}
        aria-labelledby="kids-world-achievements-title"
      >
        <WorldBack onBack={() => openWorld("hub")} />
        <header className={styles.worldTitleHead}>
          <h2 id="kids-world-achievements-title">عالم التحديات والإنجازات</h2>
          <p>كل الأرقام مقيسة من هذا الجهاز فقط ومن الفهرس المحكوم — لا شارات مزعومة.</p>
        </header>

        <div className={styles.worldBlock}>
          <section className={styles.panel}>
            <SectionHead title="مسارات التعلّم" en="Local badges on this device" />
            <div className={styles.badges}>
              {badges.map((b) => (
                <div key={b.title} style={b.earned ? { borderColor: "var(--gold-400)" } : undefined}>
                  <Star size={18} />
                  <strong>{b.title}</strong>
                  <span>{b.en}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Quick shortcuts — the four real entry points into the governed content. */}
        <div className={styles.worldBlock}>
          <section className={styles.featureStrip} aria-label="مقتطفات مميزة">
            {featureCards.map(({ id, label, hint, Icon, onSelect }) => (
              <button key={id} type="button" className={styles.featureCard} onClick={onSelect}>
                <span className={styles.featureIcon} aria-hidden="true"><Icon size={17} /></span>
                <span className={styles.featureText}>
                  <strong>{label}</strong>
                  <small>{hint}</small>
                </span>
              </button>
            ))}
          </section>
        </div>

        <footer className={styles.stats}>
          <span>
            <b>{KIDS_COUNTS.adaptations}</b> تكييفات مسجلة في الفهرس
          </span>
          <span>
            <b>{KIDS_VIDEO_COUNT}</b> حلقات فيديو متاحة
          </span>
          <span>
            <b>{seenCount}</b> قصص فُتحت على هذا الجهاز
          </span>
          <span>
            <b>{colorSessions}</b> جلسات تلوين محلية
          </span>
          <span>
            <b>{quizSessions}</b> جولات ألغاز مكتملة محليًا
          </span>
          <span data-visual="kids-completed-games-count">
            <b>{completedGames}</b> ألعاب مكتملة على هذا الجهاز
          </span>
          <span>
            <b>{craftDone}</b> أفكار يدوية مكتملة محليًا
          </span>
          <span>
            <b>{challengeStreak}</b> يوم تحدٍّ متتابع محليًا
          </span>
        </footer>

        <section className={styles.exploreRail} data-visual="kids-explore-rail" aria-label="استكشف مع الأطفال">
          <header className={styles.exploreHead}>
            <div>
              <p className={styles.exploreKicker}><Sparkles size={15} aria-hidden="true" /> سلاسل مفضلة ومصادر</p>
              <h2>استكشف مع الأطفال</h2>
            </div>
          </header>
          <div className={styles.exploreGrid}>
            <Link href="/kids/library" className={styles.exploreCard}>
              <Sparkles size={17} aria-hidden="true" />
              <strong>حديقة الحكايات</strong>
              <small>قصص الأطفال المسجّلة في حديقة تفاعلية</small>
            </Link>
            <Link href="/seerah-kids" className={styles.exploreCard}>
              <Heart size={17} aria-hidden="true" />
              <strong>سيرة النبي صلى الله عليه وسلم</strong>
              <small>فصول ومحطات مسجّلة، بلا مواضع مساحية</small>
            </Link>
            <Link href="/quran-kids" className={styles.exploreCard}>
              <BookOpen size={17} aria-hidden="true" />
              <strong>القرآن الكريم</strong>
              <small>قراءة وسور من الفهارس المحكومة</small>
            </Link>
            <Link href="/quran-kids" className={styles.exploreCard}>
              <Sparkles size={17} aria-hidden="true" />
              <strong>عالم القرآن للأطفال — رحلة النور والحروف</strong>
              <small>جسر الآيات: رتب الكلمات وعبر النهر</small>
            </Link>
            <Link href="/prophets-kids" className={styles.exploreCard}>
              <Star size={17} aria-hidden="true" />
              <strong>عالم قصص الأنبياء — مسار الأنبياء</strong>
              <small>بطاقات أنبياء القرآن وعبرها للأطفال</small>
            </Link>
            <Link href="/seerah-kids" className={styles.exploreCard}>
              <BookOpen size={17} aria-hidden="true" />
              <strong>عالم سيرة النبي — رحلة السيرة</strong>
              <small>فصول السيرة وأحداثها الزمنية للأطفال</small>
            </Link>
            <Link href="/games-kids" className={styles.exploreCard}>
              <Puzzle size={17} aria-hidden="true" />
              <strong>عالم الألعاب التعليمية — حروف النور</strong>
              <small>جسر الحروف العربية بالترتيب الصحيح</small>
            </Link>
            <Link href="/creative-kids" className={styles.exploreCard}>
              <Palette size={17} aria-hidden="true" />
              <strong>عالم الإبداع — مرسم النور</strong>
              <small>تلوين الأشكال الهندسية والمناظر الطبيعية</small>
            </Link>
            <Link href="/values-kids" className={styles.exploreCard}>
              <Heart size={17} aria-hidden="true" />
              <strong>عالم القيم — بستان القيم</strong>
              <small>لعبة ذاكرة بالقيم الإسلامية للأطفال</small>
            </Link>
            <Link href="/sounds-kids" className={styles.exploreCard}>
              <Sparkles size={17} aria-hidden="true" />
              <strong>عالم الصوت والدعاء — حديقة الأذكار</strong>
              <small>أذكار موثقة بالمراجع للأطفال</small>
            </Link>
            <Link href="/rewards-kids" className={styles.exploreCard}>
              <Trophy size={17} aria-hidden="true" />
              <strong>عالم المكافآت — لوحة الإنجازات</strong>
              <small>نقاطك وشاراتك وتقدمك في كل عالم</small>
            </Link>
            <Link href="/hadith" className={styles.exploreCard}>
              <ScrollText size={17} aria-hidden="true" />
              <strong>الحديث الشريف</strong>
              <small>نطاق المحتوى الحالي معلن صراحة</small>
            </Link>
            <Link href="/daily" className={styles.exploreCard}>
              <Users size={17} aria-hidden="true" />
              <strong>اليوم والعبادة</strong>
              <small>تذكيرات محلية بلا أجر مزعوم</small>
            </Link>
            <Link href="/audio" className={styles.exploreCard}>
              <Film size={17} aria-hidden="true" />
              <strong>الصوت والتلاوات</strong>
              <small>استماع وتلاوة من الروافد المسجّلة</small>
            </Link>
            <Link href="/sources" className={styles.exploreCard}>
              <ShieldCheck size={17} aria-hidden="true" />
              <strong>خزانة المصادر</strong>
              <small>فهارس محكومة بقرارات حقوق وحالة تحريرية</small>
            </Link>
          </div>
          <p className={styles.exploreNote}>
            كل رابط يفتح سطحًا محكومًا داخل المنصة. موارد الناشرين تبقى في «دليل الوالدين»، والحلقات المتاحة تُشغَّل باسم قناتها.
          </p>
        </section>
      </section>
      </KidsWorldScene>

      {theatre && current ? (
        <StoryTheatre
          title={current.titleAr}
          image={current.img}
          content={current.content}
          ageBand={ageBandLabel(current.ageBand)}
          readingLevelLabel={current.readingLevelLabelAr}
          minutesLabel={current.readingMinutesLabel}
          wordCount={current.readingWordCount}
          adaptationLabel={current.adaptationLabel}
          editorialStatus={current.editorialStatus}
          reviewStatus={current.reviewStatus}
          depictionPolicy={current.depictionPolicy}
          sourceCount={current.sourceIds.length}
          sources={currentSources}
          position={currentPosition}
          onPrevious={() => openRelativeStory(-1)}
          onNext={() => openRelativeStory(1)}
          onClose={() => setTheatre(false)}
        />
      ) : null}
      {coloring ? (
        <ColoringStudio
          onClose={() => setColoring(false)}
          onSessionComplete={() => setColorSessions((count) => count + 1)}
        />
      ) : null}
      {quizOpen ? (
        <KidsQuizGarden
          onClose={() => setQuizOpen(false)}
          onSessionComplete={recordQuizSession}
        />
      ) : null}
      {caravanOpen ? <KidsLightCaravan onClose={() => setCaravanOpen(false)} /> : null}
      {gardenOpen ? <KidsValuesGarden onClose={() => setGardenOpen(false)} /> : null}
      {wisdomOpen ? <KidsWisdomHouse onClose={() => setWisdomOpen(false)} /> : null}
      {activeLocalTool ? (
        <KidsLocalTool tool={activeLocalTool} onClose={() => setActiveLocalTool(null)} />
      ) : null}
    </div>
  );
}
