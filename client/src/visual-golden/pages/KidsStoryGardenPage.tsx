import { lazy, Suspense, useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Gamepad2,
  ListTree,
  Loader2,
  MoonStar,
  Palette,
  Puzzle,
  ShieldCheck,
  Sparkles,
  Star,
  Trees,
} from "lucide-react";
import { StoryTheatre } from "@/visual-golden/components/present/StoryTheatre";
import { GardenLightCanopy } from "@/visual-golden/components/kids-library/GardenLightCanopy";
import { ColoringStudio } from "@/visual-golden/components/unique/ColoringStudio";
import { KidsQuizGarden } from "@/visual-golden/components/unique/KidsQuizGarden";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import {
  KIDS_STORIES,
  ageBandLabel,
  countDistinctSeenKidsAdaptations,
  isRegisteredKidsAdaptationId,
  kidsAdaptationPosition,
  kidsAdaptationSources,
  type KidsStory,
  type KidsTopic,
} from "@/visual-golden/services/kids";
import {
  buildKidsStoryGarden,
  gardenStoryOfTheDay,
} from "@/visual-golden/services/kids-story-garden";
import styles from "./KidsStoryGardenPage.module.css";

const KidsStoryGarden3D = lazy(() =>
  import("@/visual-golden/components/kids-library/KidsStoryGarden3D").then((module) => ({
    default: module.KidsStoryGarden3D,
  })),
);

const SEEN_KEY = "kids-seen-adaptations-v1";

function safeReadSeen(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (value): value is string =>
        typeof value === "string" && isRegisteredKidsAdaptationId(value),
    );
  } catch {
    return [];
  }
}

type ActivityKind = "quiz" | "coloring";

export function KidsStoryGardenPage() {
  const layout = useMemo(() => buildKidsStoryGarden(), []);
  const storyOfTheDay = useMemo(() => gardenStoryOfTheDay(KIDS_STORIES), []);
  const [seen, setSeen] = useState<string[]>(() => safeReadSeen());
  const [activeStoryId, setActiveStoryId] = useState("");
  const [activity, setActivity] = useState<ActivityKind | null>(null);
  const recordReadingProgress = useInstitution((state) => state.recordReadingProgress);

  const current = KIDS_STORIES.find((story) => story.adaptationId === activeStoryId) ?? null;
  const currentSources = useMemo(() => (current ? kidsAdaptationSources(current) : []), [current]);
  const currentPosition = useMemo(
    () =>
      current
        ? kidsAdaptationPosition(current.adaptationId)
        : { index: -1, total: KIDS_STORIES.length },
    [current],
  );
  const seenCount = useMemo(() => countDistinctSeenKidsAdaptations(seen), [seen]);

  useEffect(() => {
    if (!current) return;
    recordReadingProgress({
      id: "kids-library",
      surface: "kids",
      path: "/kids/library",
      titleAr: "حديقة الحكايات",
      titleEn: "Story Garden",
      locationAr: current.titleAr,
      locationEn: current.adaptationLabel,
      completed: seenCount,
      total: layout.bookCount,
      unitAr: "حكاية",
      unitEn: "stories",
    });
  }, [current, layout.bookCount, recordReadingProgress, seenCount]);

  const markSeen = (adaptationId: string) => {
    if (!isRegisteredKidsAdaptationId(adaptationId)) return;
    setSeen((previous) => {
      if (previous.includes(adaptationId)) return previous;
      const next = [...previous, adaptationId];
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify(next));
      } catch {
        // Seen state remains in memory for this session.
      }
      return next;
    });
  };

  const openStory = (story: KidsStory) => {
    markSeen(story.adaptationId);
    setActiveStoryId(story.adaptationId);
    setActivity(null);
  };

  const openRelativeStory = (offset: number) => {
    if (KIDS_STORIES.length === 0) return;
    const base = currentPosition.index >= 0 ? currentPosition.index : 0;
    const nextIndex = (base + offset + KIDS_STORIES.length) % KIDS_STORIES.length;
    const next = KIDS_STORIES[nextIndex];
    if (next) openStory(next);
  };

  const openActivity = (topic: KidsTopic) => {
    if (topic.activity === "quiz") setActivity("quiz");
    else if (topic.activity === "coloring") setActivity("coloring");
  };

  const scrollToIndex = () => {
    document.getElementById("kids-garden-index")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className={styles.page}>
      <div className={styles.aurora} aria-hidden="true" />

      <header className={styles.hero}>
        <GardenLightCanopy />
        <div className={styles.heroIntro}>
          <Link href="/kids" className={styles.backLink}>
            <ArrowRight size={15} aria-hidden="true" />
            واحة الأطفال
          </Link>
          <span className={styles.eyebrow}>
            <Sparkles size={13} aria-hidden="true" />
            حديقة الحكايات
          </span>
          <h1>اثنتا عشرة بوابة حول شجرة واحدة</h1>
          <p className={styles.lead}>
            جناح ليلي لكل موضوع من موضوعات عالم الأطفال، ورفوف حقيقية تحمل
            حكايات الفهرس المحكوم. دُر حول الشجرة، افتح جناحًا، واقرأ حكاية
            كاملة في مسرح القصة.
          </p>
          <div className={styles.heroActions}>
            <button type="button" className={styles.primaryAction} onClick={scrollToIndex}>
              <ListTree size={16} aria-hidden="true" />
              فهرس الحكايات الكامل
            </button>
            <span className={styles.localNote}>
              <ShieldCheck size={14} aria-hidden="true" />
              تقدّمك محلي على هذا الجهاز فقط
            </span>
          </div>

          {/* Four luminous story gates visible immediately above the fold —
              real kiosk entries from the governed garden model, never cards
              floating in empty space. */}
          <div className={styles.gateRail} aria-label="بوابات الحكايات">
            {layout.kiosks
              .filter((kiosk) => kiosk.books.length > 0)
              .slice(0, 4)
              .map((kiosk) => (
                <button
                  key={kiosk.topic.id}
                  type="button"
                  className={styles.gatePortal}
                  style={{ "--topic-accent": kiosk.palette.accentCss } as CSSProperties}
                  onClick={() => openStory(kiosk.books[0].story)}
                >
                  <span className={styles.gateArch} aria-hidden="true" />
                  <span className={styles.gateTitle}>{kiosk.topic.labelAr}</span>
                  <small>{kiosk.books.length} حكاية</small>
                </button>
              ))}
          </div>
        </div>

        <aside className={styles.ledger} aria-label="أرقام الحديقة">
          <div className={styles.ledgerRow}>
            <span className={styles.ledgerLabel}>أجنحة الحديقة</span>
            <strong>{layout.kioskCount.toLocaleString("ar-EG")}</strong>
          </div>
          <div className={styles.ledgerRow}>
            <span className={styles.ledgerLabel}>حكايات على الرفوف</span>
            <strong>{layout.bookCount.toLocaleString("ar-EG")}</strong>
          </div>
          <div className={styles.ledgerRow}>
            <span className={styles.ledgerLabel}>فُتحت على هذا الجهاز</span>
            <strong>
              {seenCount.toLocaleString("ar-EG")}
              <small> / {layout.bookCount.toLocaleString("ar-EG")}</small>
            </strong>
          </div>
          <div className={styles.ledgerBar} aria-hidden="true">
            <span
              style={{
                width: `${Math.round((seenCount / Math.max(1, layout.bookCount)) * 100)}%`,
              }}
            />
          </div>
          <p className={styles.ledgerFoot}>
            كل حكاية في الفهرس تكييف أصلي للمنصة، والمراجعة العلمية معلّقة.
          </p>
        </aside>
      </header>

      {storyOfTheDay ? (
        <section className={styles.today} aria-labelledby="kids-garden-today">
          <div className={styles.todayMark}>
            <MoonStar size={18} aria-hidden="true" />
          </div>
          <div className={styles.todayBody}>
            <span className={styles.todayEyebrow}>حكاية اليوم</span>
            <h2 id="kids-garden-today">{storyOfTheDay.titleAr}</h2>
            <p>{storyOfTheDay.summaryAr}</p>
          </div>
          <div className={styles.todayMeta}>
            <span>{ageBandLabel(storyOfTheDay.ageBand)}</span>
            <button type="button" onClick={() => openStory(storyOfTheDay)}>
              <BookOpen size={15} aria-hidden="true" />
              افتح الحكاية
            </button>
          </div>
        </section>
      ) : null}

      <section className={styles.stageSection} aria-labelledby="kids-garden-stage">
        <div className={styles.sectionHead}>
          <div>
            <span className={styles.sectionEyebrow}>
              <Trees size={13} aria-hidden="true" />
              المشهد الحي
            </span>
            <h2 id="kids-garden-stage">الحديقة ثلاثية الأبعاد</h2>
            <p>
              الأجنحة والرفوف والكتب كلها من بيانات الفهرس؛ النجوم والفراشات
              وإضاءة الفوانيس زخرفية.
            </p>
          </div>
          <span className={styles.stageHint}>
            <Compass size={13} aria-hidden="true" />
            اسحب · قرّب · اضغط
          </span>
        </div>

        <Suspense
          fallback={
            <div className={styles.stageFallback} role="status">
              <Loader2 size={20} className={styles.spin} aria-hidden="true" />
              <span>تُهيَّأ الحديقة…</span>
            </div>
          }
        >
          <KidsStoryGarden3D
            paused={Boolean(current) || activity !== null}
            seenIds={seen}
            storyOfTheDay={storyOfTheDay}
            onOpenStory={openStory}
            onOpenActivity={openActivity}
          />
        </Suspense>
      </section>

      <section className={styles.index} id="kids-garden-index" aria-labelledby="kids-garden-index-title">
        <div className={styles.sectionHead}>
          <div>
            <span className={styles.sectionEyebrow}>
              <ListTree size={13} aria-hidden="true" />
              الفهرس الكامل
            </span>
            <h2 id="kids-garden-index-title">كل الأجنحة وكل الحكايات</h2>
            <p>
              نفس المحتوى يعمل دون WebGL: {layout.kioskCount} جناحًا و
              {" "}
              {layout.bookCount} حكاية مسجلة، مع الأنشطة المحلية.
            </p>
          </div>
        </div>

        <div className={styles.topicGrid}>
          {layout.kiosks.map((kiosk) => {
            const topic = kiosk.topic;
            return (
              <article
                key={topic.id}
                className={styles.topicCard}
                data-wide={kiosk.bookCount > 8}
                style={{ "--topic-accent": kiosk.palette.accentCss } as CSSProperties}
              >
                <header className={styles.topicHead}>
                  <span className={styles.topicDot} aria-hidden="true" />
                  <div className={styles.topicTitles}>
                    <h3>{topic.labelAr}</h3>
                    <span className={styles.topicCount}>
                      {kiosk.bookCount > 0
                        ? `${kiosk.bookCount.toLocaleString("ar-EG")} حكاية`
                        : "لا حكايات مسجلة"}
                    </span>
                  </div>
                  {topic.activity ? (
                    <button
                      type="button"
                      className={styles.topicActivity}
                      onClick={() => openActivity(topic)}
                    >
                      {topic.activity === "quiz" ? (
                        <Puzzle size={14} aria-hidden="true" />
                      ) : (
                        <Palette size={14} aria-hidden="true" />
                      )}
                      {topic.activity === "quiz" ? "جولة الألغاز" : "مرسم التلوين"}
                    </button>
                  ) : null}
                </header>

                <p className={styles.topicDescription}>{topic.descriptionAr}</p>

                {kiosk.books.length > 0 ? (
                  <ul className={styles.storyList}>
                    {kiosk.books.map((book) => {
                      const storySeen = seen.includes(book.story.adaptationId);
                      return (
                        <li key={book.story.adaptationId}>
                          <button
                            type="button"
                            className={styles.storyChip}
                            data-seen={storySeen}
                            onClick={() => openStory(book.story)}
                          >
                            <span className={styles.storyChipTitle}>{book.story.titleAr}</span>
                            <small>
                              {ageBandLabel(book.story.ageBand)} · {book.story.readingMinutesLabel}
                              {storySeen ? " · فُتحت" : ""}
                            </small>
                            <BookOpen size={13} aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className={styles.emptyTopic}>
                    لا تكييفات مسجلة في هذا الجناح بعد. النشاط المحلي متاح من
                    الزر أعلاه، ولا ندّعي وجود حكاية غير مسجلة.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className={styles.governance} aria-labelledby="kids-garden-governance">
        <ShieldCheck size={18} aria-hidden="true" />
        <div>
          <h2 id="kids-garden-governance">حدود المحتوى</h2>
          <p>
            كل الحكايات تكييفات أصلية للمنصة من فهرس تكييفات الأطفال المحكوم،
            وكلها موسومة بمراجعة علمية معلّقة. لكل حكاية لوحة أصلية منشأة
            بالذكاء الاصطناعي ومراجعة بصريًا، بلا أشخاص، ومسجلة ببصمة SHA-256 في
            بيان الأصول. لا يصوّر المشهد النبي ﷺ ولا أي شخصية محددة، والنجوم
            والفراشات والعمارة زخرفية لا تحمل ادعاءً تاريخيًا.
          </p>
        </div>
        <span className={styles.governanceTag}>
          <Star size={13} aria-hidden="true" />
          no_prophetic_depiction
        </span>
      </section>

      {current ? (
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
          onClose={() => setActiveStoryId("")}
        />
      ) : null}

      {activity === "quiz" ? <KidsQuizGarden onClose={() => setActivity(null)} /> : null}
      {activity === "coloring" ? <ColoringStudio onClose={() => setActivity(null)} /> : null}

      <p className={styles.footNote}>
        <Gamepad2 size={13} aria-hidden="true" />
        الأنشطة المحلية لا تُرسل شيئًا إلى خادم، والقراءة لا تُحتسب إلا عند فتح
        الحكاية على هذا الجهاز.
      </p>
    </div>
  );
}
