import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import {
  ChevronRight,
  ChevronLeft,
  BookOpenCheck,
  Map,
  Database,
  ScrollText,
  Compass,
  ArrowLeft,
  Clapperboard,
  Users,
} from "lucide-react";
import { art } from "@/visual-golden/mock/art";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";
import { WingStart } from "@/visual-golden/components/shared/WingStart";
import {
  CHAPTERS,
  CATEGORIES,
  SEERAH_CONTENT_STATUS,
  SEERAH_COUNTS,
  buildSeerahSelectionUrl,
  chooseSeerahChapter,
  chooseSeerahEvent,
  getRelatedChapters,
  resolveSeerahSelection,
  stationCountLabel,
  type SeerahSelection,
} from "@/visual-golden/services/seerah";
import { getSeerahScene } from "@/visual-golden/services/seerah-scene";
import { getGhazawatScene, listGhazawatScenes } from "@/visual-golden/services/seerah-ghazawat";
import { hydrateSeerahEventById } from "@/visual-golden/services/seerah-database";
import { workRegistry } from "@shared/knowledge-registry";
import { ATLAS_COUNTS } from "@/visual-golden/services/atlas";
import { RELATIONSHIP_GROUPS, RELATIONSHIP_PEOPLE } from "@/visual-golden/data/relationships";
import { chapterWorldPlate, eventWorldPlate } from "@/visual-golden/services/seerah-worlds";
import { ChapterEnvironment } from "@/visual-golden/components/seerah/ChapterEnvironment";
import { GhazawatEnvironment } from "@/visual-golden/components/seerah/GhazawatEnvironment";
import { SeerahChapterStage } from "@/visual-golden/components/seerah/SeerahChapterStage";
import { ChapterGateway } from "@/visual-golden/components/seerah/ChapterGateway";
import { SeerahJourneyTheatre } from "@/visual-golden/components/seerah/SeerahJourneyTheatre";
import { SeerahPortalCrossroads } from "@/visual-golden/components/seerah/SeerahPortalCrossroads";
import { SeerahTravelPassport } from "@/visual-golden/components/seerah/SeerahTravelPassport";
import { SEERAH_JOURNEY_STOPS } from "@/visual-golden/services/seerah-journey";
import {
  SEERAH_GRAPH,
  SEERAH_GRAPH_COUNTS,
  SEERAH_GRAPH_DEFERRED,
  SEERAH_GRAPH_EDGE_LABELS,
  getSeerahEventNode,
  type SeerahGraphEventNode,
} from "@/visual-golden/services/seerah-graph";
import styles from "./SeerahPage.module.css";

const READ_KEY = "seerah-read-chapters-v1";

function safeReadRead(): string[] {
  try {
    const raw = localStorage.getItem(READ_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function findEvent(key: string): SeerahGraphEventNode | null {
  return SEERAH_GRAPH.events.find((event) => event.key === key) ?? null;
}

const STAGE_ART = [
  art.sceneMakkah,
  art.sceneHira,
  art.sceneDawah,
  art.sceneHijrah,
  art.sceneMadinah,
  art.sceneBadr,
  art.sceneHajj,
  art.sceneFarewell,
];

const CATEGORY_ART = [art.sceneMakkah, art.sceneDawah, art.sceneHijrah];

/** Cinematic world plate first, then the recorded Ghazwah plate, then chapter art. */
function eventThumb(eventId: string, fallbackIndex: number): string {
  const world = eventWorldPlate(eventId);
  if (world) return world;
  const scene = getGhazawatScene(eventId);
  return scene ? art[scene.plate] : STAGE_ART[fallbackIndex % STAGE_ART.length];
}

/** Chapter rail thumbnail: cinematic world plate when available, else SVG scene. */
function chapterThumb(chapterId: string, fallbackIndex: number): string {
  return chapterWorldPlate(chapterId) ?? STAGE_ART[fallbackIndex % STAGE_ART.length];
}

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

export function SeerahPage() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const [read, setRead] = useState<string[]>(() => safeReadRead());
  const recordReadingProgress = useInstitution((state) => state.recordReadingProgress);
  const effectiveMotion = useEffectiveMotion();
  const timelineRef = useRef<HTMLDivElement>(null);
  const selection = useMemo(
    () => resolveSeerahSelection(CHAPTERS, search),
    [search],
  );

  const index = Math.max(0, CHAPTERS.findIndex((chapter) => chapter.id === selection.chapterId));
  const chapter = CHAPTERS[index] ?? CHAPTERS[0];
  const scene = getSeerahScene(chapter.id);

  // Optional cinematic journey deep link (?journey=<stop id>); read once,
  // never written back — chapter/event selection stays the URL authority.
  const journeyInitialIndex = useMemo(() => {
    const requested = new URLSearchParams(search).get("journey");
    if (!requested) return 0;
    const found = SEERAH_JOURNEY_STOPS.findIndex((stop) => stop.id === requested);
    return found >= 0 ? found : 0;
  }, [search]);

  useEffect(() => {
    const rail = timelineRef.current;
    const active = rail?.querySelector<HTMLElement>(`[data-chapter-id="${chapter.id}"]`);
    if (!rail || !active) return;
    // Horizontal only: a direct chapter link must not drag the page vertically.
    // RTL scroll offsets run from 0 downwards, so clamp on the opposite side.
    const centered = active.offsetLeft - (rail.clientWidth - active.clientWidth) / 2;
    const rtl = getComputedStyle(rail).direction === "rtl";
    rail.scrollTo({
      left: rtl ? Math.min(0, centered) : Math.max(0, centered),
      behavior: effectiveMotion === "reduced" ? "auto" : "smooth",
    });
  }, [chapter.id, effectiveMotion]);
  const related = useMemo(() => getRelatedChapters(chapter.id), [chapter.id]);
  const events = chapter.timelineEvents ?? [];
  const selectedEvent = events.find((event) => event.id === selection.eventId) ?? null;
  const ghazawatScene = selectedEvent ? getGhazawatScene(selectedEvent.id) : null;
  const eventNode = selectedEvent ? getSeerahEventNode(chapter.id, selectedEvent.id) : undefined;
  const place = eventNode?.place ?? null;
  /**
   * The chronological record behind the selected station: its recorded Quran
   * passages (resolved against the bundled Tanzil corpus), its recorded hadith
   * references and its source citations. The chapter layer cites what the
   * database records and nothing else.
   */
  const eventRecord = useMemo(
    () => (selectedEvent ? hydrateSeerahEventById(selectedEvent.id) : null),
    [selectedEvent],
  );

  const navigateToSelection = (next: SeerahSelection) => {
    navigate(buildSeerahSelectionUrl(window.location.href, next), { replace: true });
  };

  const selectChapter = (chapterId: string) => {
    navigateToSelection(chooseSeerahChapter(CHAPTERS, chapterId));
  };

  const selectEvent = (target: { chapterId: string; eventId: string }) => {
    navigateToSelection(chooseSeerahEvent(CHAPTERS, target.chapterId, target.eventId));
  };

  const previousEvent = eventNode?.previousKey ? findEvent(eventNode.previousKey) : null;
  const nextEvent = eventNode?.nextKey ? findEvent(eventNode.nextKey) : null;
  const continuedEvent = eventNode?.continuesIntoKey ? findEvent(eventNode.continuesIntoKey) : null;

  const readCount = CHAPTERS.filter((c) => read.includes(c.id)).length;
  const percent = Math.round((readCount / CHAPTERS.length) * 100);

  useEffect(() => {
    // Avoid overwriting a URL that changed between render and effect execution.
    const renderedParams = new URLSearchParams(search);
    const currentParams = new URLSearchParams(window.location.search);
    if (renderedParams.toString() !== currentParams.toString()) return;

    const canonicalUrl = buildSeerahSelectionUrl(window.location.href, selection);
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (canonicalUrl !== currentUrl) {
      navigate(canonicalUrl, { replace: true });
    }
  }, [navigate, search, selection.chapterId, selection.eventId]);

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
      locationEn: selectedEvent
        ? `Chapter ${chapter.order}: ${chapter.title} · ${selectedEvent.title}`
        : `Chapter ${chapter.order}`,
      completed: readCount,
      total: CHAPTERS.length,
      unitAr: "فصلًا",
      unitEn: "chapters",
    });
  }, [chapter.id, chapter.order, chapter.title, selectedEvent?.id, selectedEvent?.title, selection, readCount, recordReadingProgress]);

  const toggleRead = () => {
    const next = read.includes(chapter.id)
      ? read.filter((id) => id !== chapter.id)
      : [...read, chapter.id];
    setRead(next);
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(next));
    } catch {
      // progress remains in-memory
    }
  };

  const step = (delta: number) => {
    const next = Math.min(CHAPTERS.length - 1, Math.max(0, index + delta));
    selectChapter(CHAPTERS[next].id);
  };

  const paragraphs = chapter.details.split("\n\n").filter((paragraph) => paragraph.trim().length > 0);

  return (
    <div className={styles.page} dir="rtl" lang="ar">
      <SeerahPortalCrossroads>
        <h1 id="seerah-crossroads-title">السيرة النبوية</h1>
      </SeerahPortalCrossroads>
      {/* Full-page hero, as in the approved composition: a cinematic world
          plate behind the identity, a service row to real surfaces, two
          entry CTAs, and a ledger whose numbers are measured from the local
          editorial structure — never from the reference's ambition figures. */}
      <header className={styles.journeyHead} data-visual="seerah-hero">
        <img
          className={styles.heroPlate}
          src="/visual-golden/art/worlds/seerah.webp"
          alt=""
          aria-hidden="true"
        />
        <div className={styles.heroShade} aria-hidden="true" />
        <div className={styles.journeyCopy}>
          <p className={styles.journeyKicker}>
            <span className={styles.journeyRule} aria-hidden />
            رحلة تفاعلية في
          </p>
          <h2 className={styles.journeyTitle}>رحلة السيرة النبوية</h2>
          <p className={styles.journeyLead}>
            رحلة سردية في المكان والزمان: من مكة إلى المدينة، ومن الغار إلى الفتح.
            كل فصلٍ مسرحٌ قائم بذاته، وكل محطةٍ تعود إلى قاعدتها الزمنية وموضعها في الأطلس.
          </p>
          <ul className={styles.heroServices}>
            <li>
              <Link href="/seerah/database">
                <Database size={14} aria-hidden /> قاعدة السيرة الزمنية
              </Link>
            </li>
            <li>
              <Link href="/atlas">
                <Map size={14} aria-hidden /> خرائط المسار والمواضع
              </Link>
            </li>
            <li>
              <Link href="/sources">
                <ScrollText size={14} aria-hidden /> مصادر ومراجع محكومة
              </Link>
            </li>
            <li>
              <Link href="/basirah">
                <BookOpenCheck size={14} aria-hidden /> مقالات ودراسات
              </Link>
            </li>
          </ul>
          <div className={styles.heroCtas}>
            <button
              type="button"
              className={styles.heroPrimary}
              onClick={() => document.getElementById("chapter-reading")?.scrollIntoView({ behavior: "smooth" })}
            >
              <ScrollText size={15} aria-hidden /> ابدأ رحلة السيرة
            </button>
            <button
              type="button"
              className={styles.heroGhost}
              onClick={() =>
                document.getElementById("seerah-journey-theatre")?.scrollIntoView({
                  behavior: effectiveMotion === "reduced" ? "auto" : "smooth",
                })
              }
            >
              <Compass size={15} aria-hidden /> نبذة عن الرحلة السينمائية
            </button>
            <a
              href="/seerah/world"
              className={styles.heroWorld}
            >
              <Compass size={15} aria-hidden /> ادخل العالم الحي
            </a>
          </div>
        </div>
        <div className={styles.heroLedger}>
          <dl className={styles.journeyStats} aria-label="إحصاءات البنية المحلية للسيرة">
            <div>
              <dt>فصول السيرة</dt>
              <dd>{SEERAH_COUNTS.chapters}</dd>
            </div>
            <div>
              <dt>محطات مسجّلة</dt>
              <dd>{SEERAH_COUNTS.timelineEvents}</dd>
            </div>
            <div>
              <dt>محطات الرحلة</dt>
              <dd>{SEERAH_JOURNEY_STOPS.length}</dd>
            </div>
            <div>
              <dt>مراحل سردية</dt>
              <dd>{SEERAH_COUNTS.categories}</dd>
            </div>
          </dl>
          <p className={styles.heroNote}>
            الأعداد من البنية التحريرية المحلية ({readCount} من {CHAPTERS.length} فصول مقروءة على هذا الجهاز)،
            لا من تقويم تاريخي محسوب ولا حكم علمي على المادة.
          </p>
        </div>
      </header>

      {/* The travel passport: one honest progress card binding the four
          seerah gates (reading here, world, evidence room, atlas) through the
          shared visited-scenes ledger. */}
      <SeerahTravelPassport />

      {/* Governed works behind the material. The registry decides whether a
          digital version exists: a work without a pinned version says so
          plainly instead of borrowing an identifier from a similar work. */}
      <section
        className={styles.governedWorks}
        data-visual="seerah-governed-works"
        aria-label="أعمال السيرة والمراجع المحكومة"
      >
        <div className={styles.governedWorksHead}>
          <span>مصادر العمل</span>
          <strong>أعمال مرتبطة، لا شهادة صحة جماعية</strong>
          <p>
            حالة النسخة الرقمية من سجل الأعمال المحكوم؛ العمل الذي لم تُثبت نسخته الرقمية يظهر
            بلا مُعرِّف.
          </p>
        </div>
        <ul className={styles.governedWorkList}>
          {SEERAH_GOVERNED_WORKS.map((work) => (
            <li key={work.workId}>
              <Link href="/sources">
                <small dir="ltr">{work.openitiWorkUri ?? "لا نسخة رقمية معتمدة"}</small>
                <strong>{work.titleAr}</strong>
                <span>{work.authorAr}</span>
                <em>
                  {work.bibliographicStatus === "editorial_review_pending"
                    ? "سجل عمل فقط — المراجعة التحريرية معلقة"
                    : "سجل فهرسي ونسخ رقمية — المراجعة العلمية معلقة"}
                </em>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Destination portals — every arch a real link to a real route. */}
      <WingStart label="اختر طريقك في السيرة" actions={[
        { title: "فصول السيرة", description: "تصفح الفصول بالترتيب واختر محطتك", icon: BookOpenCheck, target: "seerah-chapters" },
        { title: "اقرأ الفصل", description: "النص والأحداث والمراجع المرتبطة بالفصل الحالي", icon: ScrollText, target: "chapter-reading" },
        { title: "رحلة المكان والزمان", description: "انتقل بين محطات الرحلة الموجودة", icon: Compass, target: "seerah-journey-band" },
      ]} />

      {/* Journey band: the interactive path through the recorded stops. */}
      <section id="seerah-journey-band" className={styles.journeyBand} data-visual="seerah-journey-band" aria-label="مسار الرحلة">
        <div className={styles.bandHead}>
          <div>
            <p className={styles.bandKicker}>مسار الرحلة</p>
            <h2>من مكة قبل البعثة إلى اكتمال الرسالة</h2>
            <p>
              {SEERAH_JOURNEY_STOPS.length} محطات رحلة مسجّلة على لوحات فنية — كل محطة تفتح فصلها
              وموضعها، والمسارات تخطيطية لا مساحية.
            </p>
          </div>
          <button
            type="button"
            className={styles.bandCta}
            onClick={() => document.getElementById("seerah-journey-theatre")?.scrollIntoView({ behavior: effectiveMotion === "reduced" ? "auto" : "smooth" })}
          >
            <Compass size={15} aria-hidden /> عرض الخريطة التفاعلية
          </button>
        </div>
        <div id="seerah-journey-theatre">
          <SeerahJourneyTheatre initialIndex={journeyInitialIndex} />
        </div>
      </section>

      <section className={styles.timelineWrap} id="seerah-chapters" aria-label="فصول السيرة بالترتيب السردي">
        <button type="button" className={styles.arrow} onClick={() => step(-1)} aria-label="الفصل السابق">
          <ChevronRight size={17} />
        </button>
        <div className={styles.timeline} ref={timelineRef}>
          {CHAPTERS.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className={`${styles.stage} ${i === index ? styles.stageOn : ""}`}
              onClick={() => selectChapter(c.id)}
              aria-current={i === index ? "true" : undefined}
              data-chapter-id={c.id}
            >
              <img src={chapterThumb(c.id, i)} alt="" loading="lazy" />
              <i className={styles.stageIndex} aria-hidden>{String(c.order).padStart(2, "0")}</i>
              <b>{c.title}</b>
              <span>مرحلة {c.order} · ترتيب سردي</span>
            </button>
          ))}
          <Link href="/seerah/database" className={styles.allChapters}>
            <Database size={14} aria-hidden />
            <b>جميع الفصول</b>
            <span>{SEERAH_COUNTS.timelineEvents} محطة في القاعدة</span>
          </Link>
        </div>
        <button
          type="button"
          className={styles.arrow}
          onClick={() => step(1)}
          aria-label="الفصل التالي"
        >
          <ChevronLeft size={17} />
        </button>
      </section>

      <ChapterGateway chapterId={chapter.id} scene={scene} use3D>
        <SeerahChapterStage
          chapter={chapter}
          scene={scene}
          index={index}
          total={CHAPTERS.length}
          events={events}
          selectedEventId={selectedEvent?.id}
          read={read.includes(chapter.id)}
          onSelectEvent={(eventId) => selectEvent({ chapterId: chapter.id, eventId })}
          onPrevious={() => step(-1)}
          onNext={() => step(1)}
          canPrevious={index > 0}
          canNext={index < CHAPTERS.length - 1}
        />
      </ChapterGateway>

      <ChapterEnvironment scene={scene}>
        <div className={styles.reading} id="chapter-reading" data-visual="seerah-reading">
          <div className={styles.readingMain}>
            <article className={styles.chapterArticle} aria-labelledby="chapter-reading-title">
              <div className={styles.articleMeta}>
                <span className={styles.articleBadge}>الفصل {String(chapter.order).padStart(2, "0")}</span>
                <span>{scene?.eraAr ?? "مرحلة سردية من السيرة"}</span>
                <span>{stationCountLabel(events.length)} مسجلة</span>
              </div>
              <h2 id="chapter-reading-title" className={styles.articleTitle}>
                {chapter.title}
              </h2>
              <p className={styles.articleLead}>{chapter.description}</p>
              <p className={styles.notice}>{SEERAH_CONTENT_STATUS.noticeAr}</p>

              <div className={styles.prose}>
                {paragraphs.map((paragraph, paragraphIndex) => (
                  <p key={`${chapter.id}-p-${paragraphIndex}`}>{paragraph}</p>
                ))}
              </div>

              <div className={styles.keywords} aria-label="كلمات مفتاحية">
                {chapter.keywords.slice(0, 8).map((keyword) => (
                  <span key={keyword}>{keyword}</span>
                ))}
              </div>

              <div className={styles.articleActions}>
                <button type="button" className="btn-outline" onClick={() => step(-1)} disabled={index <= 0}>
                  <ChevronRight size={13} /> الفصل السابق
                </button>
                <button type="button" className="btn-gold" onClick={toggleRead}>
                  <BookOpenCheck size={13} />{" "}
                  {read.includes(chapter.id) ? "تمت القراءة محليًا ✓" : "تعليم كمقروء محليًا"}
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => step(1)}
                  disabled={index >= CHAPTERS.length - 1}
                >
                  الفصل التالي <ChevronLeft size={13} />
                </button>
              </div>
            </article>

            {selectedEvent ? (
              <div className={styles.eventStage} data-visual="seerah-event-stage">
                <GhazawatEnvironment
                  key={selectedEvent.id}
                  scene={ghazawatScene}
                  studioHref={`/seerah/terrain?event=${encodeURIComponent(selectedEvent.id)}`}
                  plateOnly
                >
                  <header className={styles.eventHead}>
                    <div>
                      <span className={styles.eventLabel}>بيئة المكان — مشهد توضيحي غير تاريخي</span>
                      <h3 data-visual="seerah-event-title">{selectedEvent.title}</h3>
                      <p className={styles.eventEra}>
                        {ghazawatScene?.eraAr ?? selectedEvent.date}
                      </p>
                    </div>
                    <div className={styles.eventExits}>
                      {place ? (
                        <Link
                          href={`/atlas?place=${encodeURIComponent(place.nodeId)}`}
                          className={styles.eventLink}
                        >
                          <Map size={13} /> {place.name} في الأطلس
                        </Link>
                      ) : null}
                      <Link
                        href={`/seerah/database?event=${encodeURIComponent(selectedEvent.id)}`}
                        className={styles.eventLink}
                      >
                        <Database size={13} /> سجل المحطة الكامل
                      </Link>
                    </div>
                  </header>

                  <article className={styles.eventDetail} aria-live="polite" aria-label="تفاصيل المحطة المختارة">
                    <p>{selectedEvent.description}</p>
                    <dl>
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
                      <div>
                        <dt>حالة المراجعة</dt>
                        <dd>قيد الانتظار — مادة تحريرية محلية</dd>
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
                            <strong>مرحلة {chapter.order} · {chapter.title}</strong>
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
                            <strong>
                              {related.length > 0
                                ? `${related.length} فصل · ${SEERAH_GRAPH_EDGE_LABELS["chapter-relation"]}`
                                : "لا روابط مسجّلة لهذا الفصل"}
                            </strong>
                          </li>
                        </ul>
                        <div className={styles.graphNav}>
                          {previousEvent ? (
                            <button type="button" className={styles.graphButton} onClick={() => selectEvent(previousEvent)}>
                              <ChevronRight size={13} /> {previousEvent.title}
                            </button>
                          ) : null}
                          {nextEvent ? (
                            <button type="button" className={styles.graphButton} onClick={() => selectEvent(nextEvent)}>
                              {nextEvent.title} <ChevronLeft size={13} />
                            </button>
                          ) : null}
                          {continuedEvent ? (
                            <button
                              type="button"
                              className={styles.graphButton}
                              onClick={() => selectEvent(continuedEvent)}
                            >
                              <ChevronLeft size={13} /> تكملة السرد: {continuedEvent.title}
                            </button>
                          ) : null}
                        </div>
                        <p className={styles.graphLabel}>
                          الروابط أعلاه مبنية على {SEERAH_GRAPH_EDGE_LABELS["event-sequence"]} و
                          {SEERAH_GRAPH_EDGE_LABELS["chapter-continuity"]} — ترتيب سردي لا تقويم تاريخي.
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
                    {eventRecord ? (
                      <section
                        className={styles.eventCitations}
                        data-visual="seerah-event-citations"
                        aria-label="المراجع المسجلة للمحطة"
                      >
                        <h3>المراجع المسجلة لهذه المحطة</h3>
                        {eventRecord.quran.length === 0 &&
                        eventRecord.hadith.length === 0 &&
                        eventRecord.sources.length === 0 ? (
                          <p className={styles.eventCaveat}>
                            لا توجد إحالات مسجّلة لهذه المحطة في البنية التحريرية المحلية.
                          </p>
                        ) : null}

                        {eventRecord.quran.map(({ ref, verses }) => (
                          <article
                            key={`${ref.surah}:${ref.ayahStart}-${ref.ayahEnd}`}
                            className={styles.citation}
                            data-citation-kind="quran"
                          >
                            <h4>
                              سورة {ref.surah} · الآية {ref.ayahStart}
                              {ref.ayahEnd > ref.ayahStart ? `–${ref.ayahEnd}` : ""}
                            </h4>
                            {verses.length === 0 ? (
                              <p className={styles.eventCaveat}>
                                نص الموضع غير موجود في المصحف المحلي الموثق.
                              </p>
                            ) : (
                              <p className={styles.citationText} dir="rtl" lang="ar">
                                {verses[0].text}
                                {verses.length > 1 ? ` … (${verses.length} آية مسجّلة)` : ""}
                              </p>
                            )}
                            <p className={styles.citationNote}>{ref.noteAr}</p>
                            <Link
                              href={`/quran?surah=${ref.surah}&ayah=${ref.ayahStart}`}
                              className={styles.citationLink}
                            >
                              قراءة الموضع في المصحف
                            </Link>
                          </article>
                        ))}

                        {eventRecord.hadith.map((ref, index) => (
                          <article
                            key={`${ref.kind}-${index}`}
                            className={styles.citation}
                            data-citation-kind="hadith"
                          >
                            {ref.kind === "local_sample" ? (
                              <>
                                <h4>
                                  {ref.sample.bookNameAr} — {ref.sample.chapterNameAr}
                                </h4>
                                <p className={styles.citationText} dir="rtl" lang="ar">
                                  {ref.sample.textAr}
                                </p>
                                <p className={styles.citationNote}>{ref.noteAr}</p>
                                <Link href={ref.href} className={styles.citationLink}>
                                  فتح الحديث في دار الحديث
                                </Link>
                              </>
                            ) : (
                              <>
                                <h4>
                                  {ref.collectionTitleAr} — {ref.bookNameAr} · {ref.chapterNameAr}
                                </h4>
                                <p className={styles.eventCaveat}>
                                  إحالة خارجية فقط — النص ليس من العينات المحلية المحفوظة.
                                </p>
                                <p className={styles.citationNote}>{ref.noteAr}</p>
                                <Link href={ref.href} className={styles.citationLink}>
                                  فتح المجموعة في دار الحديث
                                </Link>
                              </>
                            )}
                          </article>
                        ))}

                        {eventRecord.sources.length > 0 ? (
                          <div className={styles.citationSources}>
                            <h4>مصادر المحطة</h4>
                            <ul>
                              {eventRecord.sources.map(({ source, locusAr }) => (
                                <li key={`${source.id}-${locusAr}`}>
                                  <strong>{source.titleAr}</strong>
                                  <span>{locusAr}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </section>
                    ) : null}
                    <p className={styles.eventCaveat}>
                      التواريخ من نصوص المادة التحريرية المحلية ولا تُحسَب منها تواريخ مطلقة.
                    </p>
                  </article>
                </GhazawatEnvironment>
              </div>
            ) : (
              <div className={styles.readingPrompt}>
                <Compass size={18} aria-hidden />
                <div>
                  <strong>اختر محطة من الفصل</strong>
                  <p>
                    كل محطة تفتح تفاصيلها وموضعها في الأطلس وسجلها في قاعدة السيرة، دون تجاوز حدود
                    البنية التحريرية المحلية.
                  </p>
                </div>
              </div>
            )}
          </div>

          <aside className={styles.readingSide}>
            <section className={styles.panel}>
              <SectionHead title="محطات الفصل" en="Local editorial chapter events · review pending" />
              {events.length === 0 ? (
                <p className="muted" style={{ fontSize: "0.8rem" }}>
                  لا توجد محطات في البنية التحريرية المحلية لهذا الفصل.
                </p>
              ) : (
                <ol className={styles.events} aria-label="محطات الفصل">
                  {events.map((e, eventIndex) => (
                    <li key={e.id}>
                      <button
                        type="button"
                        className={`${styles.eventButton} ${selectedEvent?.id === e.id ? styles.evOn : ""}`}
                        aria-pressed={selectedEvent?.id === e.id}
                        onClick={() => selectEvent({ chapterId: chapter.id, eventId: e.id })}
                      >
                        <span className={styles.eventThumb}>
                          <img
                            src={eventThumb(e.id, eventIndex + index)}
                            alt=""
                            loading="lazy"
                          />
                          <i aria-hidden>{String(eventIndex + 1).padStart(2, "0")}</i>
                        </span>
                        <span className={styles.eventText}>
                          <span>{e.date}</span>
                          <strong>{e.title}</strong>
                        </span>
                        <ArrowLeft size={13} className={styles.eventArrow} aria-hidden />
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className={styles.panel}>
              <SectionHead title="المراحل السردية" en="Narrative phases" />
              <div className={styles.miles}>
                {CATEGORIES.map((category, categoryIndex) => (
                  <article key={category.id}>
                    <img
                      src={CATEGORY_ART[categoryIndex % CATEGORY_ART.length]}
                      alt=""
                      loading="lazy"
                    />
                    <span>
                      {category.name} · {category.chapters.length}{" "}
                      {category.chapters.length === 1 ? "فصل" : "فصول"}
                    </span>
                  </article>
                ))}
              </div>
            </section>

            <section className={styles.panel}>
              <SectionHead title="رحلتك في تعلم السيرة" en="Local progress only" />
              <p className={styles.progressLine}>
                {readCount} من {CHAPTERS.length} فصول مقروءة محليًا
              </p>
              <div className={styles.bar}>
                <i style={{ width: `${percent}%` }} />
              </div>
              <span className={styles.progressNote}>{percent}% · تقدّم محلي على هذا الجهاز فقط</span>
            </section>

            <section className={styles.panel}>
              <SectionHead title="فصول مرتبطة" en="Related chapters" />
              <div className={styles.figures}>
                {related.length === 0 ? (
                  <span className="muted">لا توجد روابط مسجلة لهذا الفصل.</span>
                ) : (
                  related.map((r) => (
                    <button key={r.id} type="button" onClick={() => selectChapter(r.id)}>
                      فصل {r.order} · {r.title}
                    </button>
                  ))
                )}
              </div>
            </section>

            <section className={styles.panel}>
              <SectionHead title="المواقع في السيرة" en="Schematic — not GIS" href="/atlas" action="عرض الخريطة" />
              <p className="muted" style={{ fontSize: "0.8rem", lineHeight: 1.9 }}>
                المواقع المذكورة في هذا الفصل:{" "}
                {[...new Set(events.map((e) => e.location).filter(Boolean))].join(" · ") ||
                  "غير محددة كبنية مواقع"}
                . أي تمثيل بصري للمواقع تخطيطي وليس إحداثيات تاريخية دقيقة.
              </p>
            </section>
          </aside>
        </div>
      </ChapterEnvironment>


      {/* Explore rail, as in the approved composition: gateways from the
          journey into the real governed surfaces behind it. */}
      <section className={styles.exploreRail} data-visual="seerah-explore-rail" aria-label="استكشف مع الرحلة">
        <header className={styles.exploreHead}>
          <div>
            <p className={styles.bandKicker}>استكشف مع الرحلة</p>
            <h2>من السرد إلى المصدر والمكان</h2>
          </div>
          <div className={styles.exploreNav}>
            <button
              type="button"
              onClick={() => document.getElementById("seerah-chapters")?.scrollIntoView({ behavior: effectiveMotion === "reduced" ? "auto" : "smooth" })}
              aria-label="عرض الفصول"
            >
              <ChevronRight size={16} aria-hidden />
            </button>
          </div>
        </header>
        <div className={styles.exploreGrid}>
          <Link href="/sources" className={styles.exploreCard}>
            <ScrollText size={17} aria-hidden />
            <strong>المصادر والمراجع</strong>
            <small>فهارس محكومة بقرارات حقوق وحالة تحريرية مسجّلة</small>
          </Link>
          <Link href="/atlas" className={styles.exploreCard}>
            <Map size={17} aria-hidden />
            <strong>الخرائط والمسارات</strong>
            <small>{ATLAS_COUNTS.nodes} موضعًا تخطيطيًا على لوحات — بلا إحداثيات</small>
          </Link>
          <Link href="/seerah/world" className={styles.exploreCard} data-visual="seerah-explore-world">
            <Compass size={17} aria-hidden />
            <strong>المكان الحي</strong>
            <small>سبع بيئات قابلة للمشي، والانتقال بينها عبر بوابات سفر مكتوبة</small>
          </Link>
          <Link href="/relationships" className={styles.exploreCard}>
            <Users size={17} aria-hidden />
            <strong>الشخصيات والعلاقات</strong>
            <small>
              {RELATIONSHIP_PEOPLE.length} شخصية في {RELATIONSHIP_GROUPS.length} مجموعات — خريطة نصّية بلا تصوير
            </small>
          </Link>
          <Link href="/noor" className={styles.exploreCard}>
            <Clapperboard size={17} aria-hidden />
            <strong>مسرح النور</strong>
            <small>قاعة مستقلة للمواد المرئية الموثقة وحالة حقوقها ومراجعتها</small>
          </Link>
          <button
            type="button"
            className={styles.exploreCard}
            onClick={() => selectChapter("battles-conquests")}
          >
            <Compass size={17} aria-hidden />
            <strong>الرحلات والغزوات</strong>
            <small>
              {listGhazawatScenes().length} مشهدًا في الفصل
              {" "}
              {CHAPTERS.find((item) => item.id === "battles-conquests")?.order ?? 6}
            </small>
          </button>
          <Link href="/seerah/database" className={styles.exploreCard}>
            <Database size={17} aria-hidden />
            <strong>قاعدة السيرة الزمنية</strong>
            <small>{SEERAH_COUNTS.timelineEvents} محطة مسجّلة بإحالاتها</small>
          </Link>
          <Link href="/seerah/aws" className={styles.exploreCard} data-visual="seerah-explore-aws">
            <Users size={17} aria-hidden />
            <strong>قبيلة الأوس</strong>
            <small>أعلامها وأحداثها ومصادرها من سجل القاعدة نفسه — بلا نسب مُختلق</small>
          </Link>
          <Link href="/basirah" className={styles.exploreCard}>
            <BookOpenCheck size={17} aria-hidden />
            <strong>مقالات ودراسات</strong>
            <small>منصة البحث والمعرفة — ليست مفتيًا ولا تُصدر أحكامًا</small>
          </Link>
          <Link href="/audio" className={styles.exploreCard}>
            <Compass size={17} aria-hidden />
            <strong>الصوت والتلاوات</strong>
            <small>استماع وتلاوة من روافد الصوت المسجّلة</small>
          </Link>
        </div>
      </section>

      <section className={styles.closing} aria-label="متابعة الرحلة">
        <div>
          <p className={styles.closingKicker}>متابعة الرحلة</p>
          <h2>من الفصل إلى المكان، ومن المكان إلى المصدر</h2>
          <p>
            هذه البنية تحفظ الفصل بين السرد والمكان والمصدر. انتقل إلى الأطلس لترى الموضع التخطيطي،
            أو إلى القاعدة الزمنية لترى سجل الحدث وحالته ومراجعه.
          </p>
        </div>
        <div className={styles.closingActions}>
          <Link href="/seerah/world" className="btn-gold">
            <Compass size={14} /> ادخل العالم الحي
          </Link>
          <Link href="/atlas" className="btn-outline">
            <Map size={14} /> افتح الأطلس
          </Link>
          <Link href="/seerah/database" className="btn-outline">
            <Database size={14} /> قاعدة السيرة
          </Link>
        </div>
      </section>
    </div>
  );
}
