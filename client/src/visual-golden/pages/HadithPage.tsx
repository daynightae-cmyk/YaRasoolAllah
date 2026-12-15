import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import {
  Search,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  ShieldCheck,
  Database,
  Copy,
  Link2,
  Check,
  ScrollText,
  NotebookPen,
  Boxes,
  Lamp,
  Layers,
  LibraryBig,
  Users,
  Tags,
  ArrowLeft,
  RotateCcw,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  PanelTopOpen,
  PanelTopClose,
} from "lucide-react";
import { art } from "@/visual-golden/mock/art";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";
import { WingStart } from "@/visual-golden/components/shared/WingStart";
import chamber from "@/visual-golden/components/shared/ReferenceChamber.module.css";
import { IsnadChain } from "@/visual-golden/components/unique/IsnadChain";
import { getInteriorScene } from "@/visual-golden/services/interior-scenes";
import p from "@/visual-golden/components/present/present.module.css";
import {
  COLLECTIONS,
  HADITH_COUNTS,
  LOCAL_SAMPLES,
  buildHadithDeepLink,
  buildHadithShareText,
  establishedSeerahLinks,
  getCollection,
  getHadithCorpusStatus,
  searchSamples,
  samplesForCollection,
  type HadithCorpusStatus,
} from "@/visual-golden/services/hadith";
import { HadithCollectionHall } from "@/visual-golden/components/hadith/HadithCollectionHall";
import { CircularShelf } from "@/visual-golden/components/hadith/CircularShelf";
import { HadithCorpusShelf } from "@/visual-golden/components/hadith/HadithCorpusShelf";
import { loadCorpusIndex, corpusCollectionId, type CorpusIndex } from "@/visual-golden/services/hadith-corpus";
import { HadithWisdomHall } from "@/visual-golden/components/reference/hadith/HadithWisdomHall";
import styles from "./HadithPage.module.css";

// Three.js stays out of the initial chunk: the archive loads only when the
// visitor opts into the immersive study environment (directive §4.F).
const HadithArchive3D = lazy(() =>
  import("@/visual-golden/components/hadith/HadithArchive3D").then((module) => ({
    default: module.HadithArchive3D,
  })),
);

type CopyState = "idle" | "copied" | "error";
type CorpusState =
  | { state: "loading" }
  | { state: "ready"; payload: HadithCorpusStatus }
  | { state: "error"; message: string };

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy textarea path below.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

const BOOKMARK_KEY = "hadith-sample-bookmarks-v1";
const VISUALLY_HIDDEN_LABEL_STYLE = {
  position: "absolute",
  width: "1px",
  height: "1px",
  padding: 0,
  margin: "-1px",
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
} as const;

function safeReadBookmarks(): string[] {
  try {
    const raw = localStorage.getItem(BOOKMARK_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function initialHadithSelection() {
  try {
    const params = new URLSearchParams(window.location.search);
    const requestedSampleId = params.get("sample");
    const requestedSample = requestedSampleId
      ? LOCAL_SAMPLES.find((sample) => sample.id === requestedSampleId) ?? null
      : null;
    const requestedCollection = params.get("collection");
    const validRequestedCollection =
      requestedCollection && COLLECTIONS.some((collection) => collection.id === requestedCollection)
        ? requestedCollection
        : null;
    return {
      activeId: requestedSample?.id ?? LOCAL_SAMPLES[0]?.id ?? "",
      collectionId: requestedSample?.collectionId ?? validRequestedCollection ?? "all",
    };
  } catch {
    return {
      activeId: LOCAL_SAMPLES[0]?.id ?? "",
      collectionId: "all" as const,
    };
  }
}

export function HadithPage() {
  const initial = useMemo(initialHadithSelection, []);
  const collectionId = initial.collectionId;
  const [activeId, setActiveId] = useState(initial.activeId);
  const [bookmarks, setBookmarks] = useState<string[]>(() => safeReadBookmarks());
  const [matnCopy, setMatnCopy] = useState<CopyState>("idle");
  const [linkCopy, setLinkCopy] = useState<CopyState>("idle");
  const [corpusState, setCorpusState] = useState<CorpusState>({ state: "loading" });
  const [corpusIndex, setCorpusIndex] = useState<CorpusIndex | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  // Deep link /hadith?archive=1 opens the archive hall directly (the unified
  // station log links straight into the immersive surface).
  const [archiveOpen, setArchiveOpen] = useState(
    () => new URLSearchParams(window.location.search).get("archive") === "1",
  );
  const [archiveFailed, setArchiveFailed] = useState(false);
  const [archiveLamp, setArchiveLamp] = useState(true);
  // Collection hall state — when a collection is selected, show its dedicated hall.
  const [openHallId, setOpenHallId] = useState<string | null>(null);
  // Secondary surface: advanced study tools (isnad, scope, halls, notes).
  // Kept mounted at all times so reading progress and note drafts survive the
  // landing's compact composition.
  const [toolsOpen, setToolsOpen] = useState(false);
  const recordReadingProgress = useInstitution((state) => state.recordReadingProgress);
  const addNote = useInstitution((state) => state.addNote);

  const results = useMemo(() => searchSamples("", collectionId), [collectionId]);
  const active = results.find((sample) => sample.id === activeId) ?? results[0] ?? null;
  const activeCollection = active ? getCollection(active.collectionId) : null;
  const activeBookmarked = active ? bookmarks.includes(active.id) : false;
  const seerahLinks = useMemo(() => active ? establishedSeerahLinks(active.id) : [], [active]);

  // Honest ledger numbers: the bibliographic sum is a sum of published
  // counts, never presented as local corpus size. Narrator count is derived
  // from the actual local registry — nothing typed by hand.
  const bibliographicTotal = useMemo(
    () => COLLECTIONS.reduce((sum, collection) => sum + collection.totalHadithCount, 0),
    [],
  );
  const narratorCount = useMemo(
    () => new Set(LOCAL_SAMPLES.map((sample) => sample.narratorAr)).size,
    [],
  );

  // The gallery can route a collection that has no development sample (the
  // Muwatta batch) straight into the governed corpus shelf, which already owns
  // every book and record. No second reader is created.
  useEffect(() => {
    const controller = new AbortController();
    loadCorpusIndex(controller.signal)
      .then((index) => {
        if (!controller.signal.aborted) setCorpusIndex(index);
      })
      .catch(() => {
        // The shelf itself reports a corpus load failure; the gallery keeps its
        // bibliographic cards.
      });
    return () => controller.abort();
  }, []);

  const openCollection = (collectionId: string) => {
    const sampleCount = LOCAL_SAMPLES.filter((sample) => sample.collectionId === collectionId).length;
    if (sampleCount > 0) {
      setOpenHallId(collectionId);
      return;
    }
    const corpusId = corpusCollectionId(collectionId);
    if (!corpusIndex?.collections.some((entry) => entry.id === corpusId)) return;
    document.getElementById("hadith-corpus-shelf")?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.dispatchEvent(new CustomEvent("yra:hadith-open-collection", { detail: corpusId }));
  };
  const studyRef = useRef<HTMLDivElement | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);

  // A different record closes any open note draft — notes belong to a record.
  useEffect(() => {
    setNoteOpen(false);
    setNoteDraft("");
  }, [active?.id]);

  useEffect(() => {
    if (!active) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("sample", active.id);
      if (active.collectionId) url.searchParams.set("collection", active.collectionId);
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // URL synchronization is a convenience; the archive must still work.
    }

    recordReadingProgress({
      id: `hadith:${active.id}`,
      surface: "hadith",
      path: `/hadith?sample=${encodeURIComponent(active.id)}${active.collectionId ? `&collection=${encodeURIComponent(active.collectionId)}` : ""}`,
      titleAr: "دار الحديث",
      titleEn: "Hadith Hall",
      locationAr: `${activeCollection?.nameAr ?? "سجل محلي"} · حديث رقم ${active.hadithNumber}`,
      locationEn: `${activeCollection?.nameEn ?? "Local record"} · Hadith ${active.hadithNumber}`,
      completed: null,
      total: null,
      unitAr: "سجلًا",
      unitEn: "records",
    });
  }, [active, activeCollection, recordReadingProgress]);

  useEffect(() => {
    const controller = new AbortController();
    getHadithCorpusStatus(controller.signal)
      .then((payload) => {
        if (!controller.signal.aborted) setCorpusState({ state: "ready", payload });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setCorpusState({
          state: "error",
          message: error instanceof Error ? error.message : "تعذر تحميل حالة مزودي الحديث.",
        });
      });
    return () => controller.abort();
  }, []);

  const toggleBookmarkFor = (sampleId: string) => {
    const next = bookmarks.includes(sampleId)
      ? bookmarks.filter((id) => id !== sampleId)
      : [...bookmarks, sampleId];
    setBookmarks(next);
    try {
      localStorage.setItem(BOOKMARK_KEY, JSON.stringify(next));
    } catch {
      // bookmark remains in-memory
    }
  };

  const toggleBookmark = () => {
    if (!active) return;
    toggleBookmarkFor(active.id);
  };

  const copyMatn = async () => {
    if (!active || !activeCollection) return;
    setMatnCopy("idle");
    const ok = await copyTextToClipboard(buildHadithShareText(active, activeCollection.nameAr));
    setMatnCopy(ok ? "copied" : "error");
  };

  const copyLink = async () => {
    if (!active) return;
    setLinkCopy("idle");
    let absolute = buildHadithDeepLink(active.id, active.collectionId);
    try {
      absolute = new URL(absolute, window.location.href).toString();
    } catch {
      // Keep the relative deep link if the absolute URL cannot be built.
    }
    const ok = await copyTextToClipboard(absolute);
    setLinkCopy(ok ? "copied" : "error");
  };

  const saveRecordNote = () => {
    if (!active || !activeCollection) return;
    const body = noteDraft.trim();
    if (!body) return;
    // The note carries the governed share text so the saved note keeps the
    // record's identity, grading attribution and development-sample label.
    addNote(
      `${activeCollection.nameAr} · حديث ${active.hadithNumber}`,
      `${body}\n\n${buildHadithShareText(active, activeCollection.nameAr)}`,
    );
    setNoteDraft("");
    setNoteOpen(false);
  };

  // Portals (the chapter rail and the feed cards) open the mounted study
  // drawer on the SAME route. The drawer sits below the browse band, so a
  // portal must bring its record into view — otherwise the "other world"
  // opens off-screen and the click reads as a no-op.
  const reveal = (target: HTMLElement | null) => {
    window.requestAnimationFrame(() => {
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const openStudyTools = () => {
    setToolsOpen(true);
    reveal(drawerRef.current);
  };

  const openArchiveSurface = () => {
    if (archiveAvailable) setArchiveOpen(true);
    else openStudyTools();
  };

  const openNotesSurface = () => {
    setToolsOpen(true);
    window.requestAnimationFrame(() => {
      setNoteOpen(true);
      studyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const archiveScene = useMemo(() => getInteriorScene("hadith-archive"), []);
  const archiveAvailable = !!archiveScene && !archiveFailed;
  const showArchive = archiveOpen && archiveAvailable;

  return (
    <div className={styles.page}>
      {showArchive && archiveScene ? (
        <Suspense fallback={<div className={styles.archiveLoading} role="status">جارٍ تهيئة دار الحديث ثلاثية الأبعاد…</div>}>
          <HadithArchive3D
            scene={archiveScene}
            lampOn={archiveLamp}
            onExit={() => setArchiveOpen(false)}
            onUnavailable={() => {
              setArchiveFailed(true);
              setArchiveOpen(false);
            }}
            overlay={
              <div className={styles.archiveCard} data-visual="hadith-archive-record">
                {active && activeCollection ? (
                  <>
                    <div className={styles.archiveCardHead}>
                      <strong>
                        {activeCollection.nameAr} · حديث {active.hadithNumber}
                      </strong>
                      <span className={styles.archiveSample}>عينة تطوير — قيد المراجعة التحريرية</span>
                    </div>
                    <p className={styles.archiveMatn} dir="rtl" lang="ar">
                      {active.textAr}
                    </p>
                    <p className={styles.archiveMeta}>
                      {active.bookNameAr} · {active.chapterNameAr} · الراوي: {active.narratorAr}
                    </p>
                    <p className={styles.archiveMeta}>
                      الدرجة: {active.gradeAr} · المصدر: {active.gradeSource}
                    </p>
                    <div className={styles.archiveRecords} role="tablist" aria-label="السجلات المحلية">
                      {results.map((sample) => (
                        <button
                          key={sample.id}
                          type="button"
                          role="tab"
                          aria-selected={sample.id === active.id}
                          className={sample.id === active.id ? styles.archiveRecordOn : ""}
                          onClick={() => setActiveId(sample.id)}
                        >
                          {getCollection(sample.collectionId)?.nameAr} · {sample.hadithNumber}
                        </button>
                      ))}
                    </div>
                    <div className={styles.archiveCardTools}>
                      <button type="button" className={activeBookmarked ? styles.archiveToolOn : ""} onClick={toggleBookmark}>
                        {activeBookmarked ? <BookmarkCheck size={13} aria-hidden /> : <Bookmark size={13} aria-hidden />}
                        {activeBookmarked ? "محفوظ" : "حفظ"}
                      </button>
                      <button type="button" onClick={copyMatn} aria-live="polite">
                        {matnCopy === "copied" ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
                        {matnCopy === "copied" ? "تم النسخ" : "نسخ المتن"}
                      </button>
                      <button
                        type="button"
                        className={archiveLamp ? styles.archiveToolOn : ""}
                        onClick={() => setArchiveLamp((value) => !value)}
                      >
                        <Lamp size={13} aria-hidden /> {archiveLamp ? "إطفاء المصباح" : "إضاءة المصباح"}
                      </button>
                      <a href="https://dorar.net/hadith" target="_blank" rel="noopener noreferrer">
                        البحث والتحقق <ExternalLink size={12} aria-hidden />
                      </a>
                      <button type="button" onClick={() => setArchiveOpen(false)}>
                        الأرشيف الكامل والفهرس
                      </button>
                    </div>
                  </>
                ) : (
                  <p className={styles.archiveMeta}>لا توجد سجلات محلية مطابقة للبحث الحالي.</p>
                )}
              </div>
            }
          />
        </Suspense>
      ) : null}

      {/* The approved 04-HADITH-HALL reference composition owns the page:
          its top bar, sidebar, gate row and action bar are live DOM. The real
          governed corpus reader is mounted directly below it; the legacy
          four-sample browse deck was superseded by the full edition shelf. */}
      <div className={showArchive ? styles.archiveHidden : undefined}>
        <HadithWisdomHall
          onArchive={openArchiveSurface}
          onStudyTools={openStudyTools}
          onNotes={openNotesSurface}
        >
          <div className={styles.referenceStage}>
            <HadithCorpusShelf />
          </div>

      {/* ============================================================
          COLLECTION HALL — dedicated reading hall for a selected book
          ============================================================ */}
      {openHallId ? (
        (() => {
          const hallCollection = getCollection(openHallId);
          if (!hallCollection) return null;
          const hallSamples = samplesForCollection(openHallId);
          return (
            <HadithCollectionHall
              key={openHallId}
              collection={hallCollection}
              samples={hallSamples}
              onClose={() => setOpenHallId(null)}
            />
          );
        })()
      ) : (
        <>

      {/* ============================================================
          SECONDARY SURFACE — advanced study tools. Everything that is
          not needed to browse on the landing lives here, mounted and
          reachable, so the primary screen stays one composition.
          ============================================================ */}
      <section ref={drawerRef} className={styles.studyDrawer} aria-label="أدوات الدراسة المتقدمة">
        <button
          type="button"
          className={styles.studyToggle}
          aria-expanded={toolsOpen}
          aria-controls="hadith-study-drawer"
          onClick={() => setToolsOpen((value) => !value)}
        >
          {toolsOpen ? <PanelTopClose size={18} aria-hidden="true" /> : <PanelTopOpen size={18} aria-hidden="true" />}
          <GraduationCap size={18} aria-hidden="true" />
          <span>أدوات الدراسة المتقدمة</span>
          <small>الإسناد · النطاق · القاعات · الملاحظات · الدار ثلاثية الأبعاد</small>
        </button>
        <div id="hadith-study-drawer" className={styles.studyDrawerBody} hidden={!toolsOpen}>

          {archiveAvailable && !showArchive ? (
            <button
              type="button"
              className={styles.archiveEnter}
              data-visual="hadith-archive-enter"
              onClick={() => setArchiveOpen(true)}
            >
              <Boxes size={15} aria-hidden /> ادخل دار الحديث ثلاثية الأبعاد — دراسة وتخريج
            </button>
          ) : null}

          <WingStart label="ابدأ الدراسة في دار الحديث" actions={[
            { title: "ابحث عن حديث", en: "Search hadith", description: "بحث في متن الطبعة الكامل", icon: Search, target: "hadith-corpus-shelf", image: art.arches },
            { title: "تصفح المصنفات", en: "Hadith collections", description: "سبع مجموعات و٣٥٬٩٨٢ حديثًا", icon: LibraryBig, target: "hadith-corpus-shelf", image: art.shelves },
            { title: "اقرأ وادرس", en: "Read and study", description: "المتن الكامل وأدوات الدراسة", icon: BookOpen, target: "hadith-corpus-shelf", image: art.mushafOpen },
            { title: "دار الكتب", en: "Library", description: "تصفح كتالوج المكتبة", icon: LibraryBig, href: "/library", image: art.library },
            { title: "مصادر الحديث", en: "Source archive", description: "فهرس المصادر", icon: ShieldCheck, href: "/sources", image: art.bookStack },
            { title: "أدوات البحث", en: "Research tools", description: "البحث في فهارس المؤسسة", icon: Search, href: "/basirah", image: art.lantern },
          ]} />
          <img className={chamber.desk} src="/visual-golden/art/hadith-reference-desk.webp" alt="" />
          <nav className={styles.actionBand} data-visual="hadith-action-band" aria-label="أدوات الدراسة في دار الحديث">
            <button type="button" onClick={() => document.getElementById("hadith-corpus-shelf")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              <BookOpen size={16} aria-hidden="true" />
              <span>استعراض الأحاديث</span>
              <small>Browse Hadiths</small>
            </button>
            <button type="button" onClick={() => { document.getElementById("hadith-corpus-shelf")?.scrollIntoView({ behavior: "smooth", block: "start" }); window.dispatchEvent(new Event("yra:hadith-search")); }}>
              <Search size={16} aria-hidden="true" />
              <span>بحث متقدم</span>
              <small>Advanced Search</small>
            </button>
            <button type="button" onClick={() => { document.getElementById("hadith-corpus-shelf")?.scrollIntoView({ behavior: "smooth", block: "start" }); window.dispatchEvent(new Event("yra:hadith-books")); }}>
              <Tags size={16} aria-hidden="true" />
              <span>تصفية حسب الموضوع</span>
              <small>Filter by Theme</small>
            </button>
            <button type="button" onClick={() => studyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              <Layers size={16} aria-hidden="true" />
              <span>دراسة الإسناد</span>
              <small>Analyze Isnad</small>
            </button>
            <button type="button" onClick={() => { document.getElementById("hadith-corpus-shelf")?.scrollIntoView({ behavior: "smooth", block: "start" }); window.dispatchEvent(new Event("yra:hadith-bookmarks")); }}>
              <Bookmark size={16} aria-hidden="true" />
              <span>قائمة المفضلة</span>
              <small>My Collection</small>
            </button>
            <button type="button" onClick={() => { setNoteOpen(true); studyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
              <NotebookPen size={16} aria-hidden="true" />
              <span>ملاحظات ودراسات</span>
              <small>Notes &amp; Studies</small>
            </button>
          </nav>

          {/* COLLECTIONS GALLERY — the seven collections as an
              emerald-and-gold circular shelf (arc on wide screens,
              an upright stack on narrow screens). */}
          <div id="hadith-collections" className={styles.shelfSection} data-visual="hadith-collection-gallery">
            <SectionHead title="مصنفات الحديث" en="Hadith Collections" href="/library" />
            <CircularShelf
              collections={COLLECTIONS}
              localCountFor={(collectionId) =>
                LOCAL_SAMPLES.filter((sample) => sample.collectionId === collectionId).length
              }
              corpusCountFor={(collectionId) =>
                corpusIndex?.collections.find((entry) => entry.id === corpusCollectionId(collectionId))
                  ?.hadithCount ?? 0
              }
              onOpen={openCollection}
            />
          </div>

          <section className={styles.scopeSection}>
            <article className={styles.scopePanel} data-visual="hadith-corpus-scope">
              <SectionHead title="نطاق المحتوى الحالي" en="Corpus scope" />
              {corpusState.state === "loading" ? (
                <p className={styles.scopeStatus} role="status">جارٍ التحقق من سجلات مزودي الحديث...</p>
              ) : corpusState.state === "error" ? (
                <p className={styles.scopeStatus} role="alert">
                  تعذر تحميل حالة المزودين: {corpusState.message}. النطاق المحلي يظل {HADITH_COUNTS.localSamples} سجلات قيد المراجعة.
                </p>
              ) : (
                <>
                  <p className={styles.scopeSummary}>
                    <strong>{corpusState.payload.localSampleCount}</strong> سجلات محلية · {" "}
                    <strong>{corpusState.payload.collectionCount}</strong> مصنفات ببليوغرافية ·{" "}
                    المجموع الببليوغرافي <strong>{bibliographicTotal.toLocaleString("ar-EG")}</strong> ·{" "}
                    رواة العينات <strong>{narratorCount.toLocaleString("ar-EG")}</strong>
                  </p>
                  <p className={styles.scopeBlocker}>
                    العدد الكلي للمصنف ليس حجم المتن المحلي؛ فالمجموع الببليوغرافي مجموع أعداد
                    منشورة، لا حجم ما تملكه المنصة. المتن المتاح فعليًا في رفّ الحديث أعلاه منقول
                    حرفيًا من طبعة موثّقة، وما لم يُنقل بعد يبقى خارج الرفّ بلا بديل مُختلق.
                  </p>
                  <ul className={styles.providerList} aria-label="حالة مزودي الحديث">
                    {corpusState.payload.providers.map((provider) => (
                      <li key={provider.providerId} data-provider-state={provider.integrationState}>
                        <div>
                          <strong>{provider.provider}</strong>
                          <span>{provider.message}</span>
                          <small>{provider.rightsState} · {provider.contentAvailability}</small>
                        </div>
                        <span className={styles.providerState}>
                          {provider.integrationState === "credential_blocked" ? "محجوب: يحتاج بيانات اعتماد" : "مرجع خارجي فقط"}
                        </span>
                        <a href={provider.canonicalUrl} target="_blank" rel="noreferrer">
                          فتح السجل <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </article>
          </section>

          <div className={styles.row} ref={studyRef}>
            <article className={styles.hotd}>
              <SectionHead
                title={active ? `السجل المحلي: ${activeCollection?.nameAr ?? ""}` : "السجل المحلي"}
                en={active ? `Hadith ${active.hadithNumber} · development sample` : "Local sample"}
              />
              {active && activeCollection ? (
                <>
                  <div className={p.parchment}>
                    <blockquote style={{ margin: 0 }}>
                      نص عينة تطويرية منسوبة للحديث، قيد مراجعة النقل والتخريج:
                      <br />
                      {active.textAr}
                    </blockquote>
                    <p style={{ margin: "0.6rem 0 0", fontSize: "0.8rem" }}>
                      {active.bookNameAr} · {active.chapterNameAr} · حديث رقم {active.hadithNumber}
                    </p>
                    <p style={{ margin: "0.4rem 0 0", fontSize: "0.8rem", opacity: 0.85 }}>
                      الراوي: {active.narratorAr}
                    </p>
                    <div className={p.seal}>عينة تطوير</div>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem", marginTop: "0.8rem", fontSize: "0.78rem" }}>
                    <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
                      <Database size={13} /> الترجمة التطويرية (إنجليزية):
                    </span>
                    <p className="muted" dir="ltr" style={{ margin: 0, textAlign: "left" }}>
                      {active.textEn}
                    </p>
                    <span>
                      الدرجة: {active.gradeAr} · المصدر: {active.gradeSource}
                    </span>
                    <span>مقيّم الدرجة: {active.gradeAssessor ?? "غير مذكور في السجل — لم يُخترع"}</span>
                    <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
                      <ShieldCheck size={13} /> المراجعة التحريرية: {active.editorialReviewStatus === "editorial_review_pending" ? "قيد المراجعة التحريرية" : active.editorialReviewStatus}
                    </span>
                    <span>الإتاحة: عينة تطوير محلية — ليست متنًا إنتاجيًا</span>
                    <span className="muted">المنشأ: {active.provenance}</span>
                  </div>

                  <p className="muted" style={{ margin: "0.85rem 0 0.35rem", fontSize: "0.78rem" }}>
                    الراوي المسجل — السلسلة الكاملة غير متوفرة كبنية بيانات
                  </p>
                  <IsnadChain narrator={active.narratorAr} collection={activeCollection.nameAr} />

                  {seerahLinks.length > 0 || active.relatedSeerahTopic || active.relatedQuranAyah ? (
                    <div className={styles.crossLinks} data-visual="hadith-cross-links">
                      <span className={styles.crossLinksTitle}>
                        <ScrollText size={13} aria-hidden="true" /> روابط مثبتة في البيانات
                      </span>
                      {seerahLinks.map((link) => (
                        <Link key={link.eventId} href={link.href} className={styles.crossLink}>
                          <strong>السيرة: {link.titleAr}</strong>
                          <small>{link.noteAr}</small>
                        </Link>
                      ))}
                      {active.relatedSeerahTopic ? (
                        <span className={styles.crossTopic}>
                          موضوع سيري مسجل: {active.relatedSeerahTopic}
                        </span>
                      ) : null}
                      {active.relatedQuranAyah ? (
                        <span className={styles.crossTopic}>
                          صلة قرآنية مسجلة: {active.relatedQuranAyah}
                        </span>
                      ) : null}
                    </div>
                  ) : null}

                  <div className={styles.actions}>
                    <button type="button" className={activeBookmarked ? styles.on : ""} onClick={toggleBookmark}>
                      {activeBookmarked ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}{" "}
                      {activeBookmarked ? "محفوظ محليًا" : "حفظ محلي"}
                    </button>
                    <button
                      type="button"
                      data-visual="hadith-note"
                      className={noteOpen ? styles.on : ""}
                      aria-expanded={noteOpen}
                      onClick={() => setNoteOpen((value) => !value)}
                    >
                      <NotebookPen size={14} /> ملاحظة على السجل
                    </button>
                    <button type="button" onClick={copyMatn} aria-live="polite">
                      {matnCopy === "copied" ? <Check size={14} /> : <Copy size={14} />}{" "}
                      {matnCopy === "copied" ? "تم نسخ المتن" : matnCopy === "error" ? "تعذر النسخ" : "نسخ المتن"}
                    </button>
                    <button type="button" onClick={copyLink} aria-live="polite">
                      {linkCopy === "copied" ? <Check size={14} /> : <Link2 size={14} />}{" "}
                      {linkCopy === "copied" ? "تم نسخ الرابط" : linkCopy === "error" ? "تعذر نسخ الرابط" : "نسخ رابط السجل"}
                    </button>
                    <a href="https://dorar.net/hadith" target="_blank" rel="noopener noreferrer" className={styles.sourceLink}>
                      ابحث في الموسوعة الحديثية لدى الدرر السنية <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  </div>
                  {noteOpen ? (
                    <div className={styles.notePanel} data-visual="hadith-note-panel">
                      <label htmlFor="hadith-record-note">ملاحظة شخصية على هذا السجل — تُحفظ محليًا وليست تخريجًا أو حكمًا</label>
                      <textarea
                        id="hadith-record-note"
                        value={noteDraft}
                        onChange={(event) => setNoteDraft(event.target.value)}
                        placeholder="اكتب ملاحظتك… يُرفق بها نص السجل وبيانات درجته كما هي."
                        rows={3}
                      />
                      <div className={styles.noteActions}>
                        <button type="button" disabled={!noteDraft.trim()} onClick={saveRecordNote}>حفظ الملاحظة</button>
                        <button type="button" onClick={() => setNoteOpen(false)}>إلغاء</button>
                      </div>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="muted">لا توجد سجلات محلية مطابقة للبحث الحالي.</p>
              )}
            </article>

            <article className={styles.panel}>
              <SectionHead title="السجلات المحلية المتاحة" en={`${results.length} local records`} />
              <div className={styles.topics} style={{ gridTemplateColumns: "1fr" }}>
                {results.map((sample) => {
                  const collection = getCollection(sample.collectionId);
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      className={active?.id === sample.id ? styles.on : ""}
                      onClick={() => setActiveId(sample.id)}
                      style={{ textAlign: "start" }}
                    >
                      {collection?.nameAr} · حديث {sample.hadithNumber} — {sample.chapterNameAr}
                    </button>
                  );
                })}
                {results.length === 0 ? <p className="muted">لا نتائج محلية لهذا البحث.</p> : null}
              </div>
            </article>

            <article className={styles.panel}>
              <SectionHead title="تنبيه الأرشيف" en="Corpus honesty" />
              <p className="muted" style={{ fontSize: "0.8rem", lineHeight: 1.9 }}>
                الأعداد المعروضة على بطاقات المصنفات هي أعداد ببليوغرافية معروفة للمصنف، وليست حجم
                المتن المحلي. المتاح محليًا هو {HADITH_COUNTS.localSamples} سجلات تطويرية فقط، كل
                منها قيد المراجعة التحريرية، ولا تُقدَّم على أنها المتن الكامل لأي مصنف.
              </p>
              <p className="muted" style={{ fontSize: "0.8rem", lineHeight: 1.9 }}>
                رابط الدرر السنية يفتح المصدر الخارجي للبحث والتحقق، ولا يعني اعتماد نص العينة المحلية أو درجتها.
              </p>
            </article>
          </div>
        </div>
      </section>
        </>
      )}

        </HadithWisdomHall>
      </div>
    </div>
  );
}
