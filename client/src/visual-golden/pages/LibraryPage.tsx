import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { Boxes, LibraryBig, LoaderCircle, X } from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { LibraryHub } from "@/visual-golden/components/library/LibraryHub";
import { CatalogShelfHall } from "@/visual-golden/components/library/CatalogShelfHall";
import { LibraryCatalog } from "@/visual-golden/components/library/LibraryCatalog";
import { CatalogReadingChamber } from "@/visual-golden/components/library/CatalogReadingChamber";
import { LibraryLivingShelf } from "@/visual-golden/components/library/LibraryLivingShelf";
import { LibraryWorkDetail } from "@/visual-golden/components/library/LibraryWorkDetail";
import {
  LibraryCategoryChips,
  type LibraryCategoryChip,
} from "@/visual-golden/components/library/LibraryCategoryChips";
import {
  LibraryCollections,
  type LibraryCollectionCard,
} from "@/visual-golden/components/library/LibraryCollections";
import { ManuscriptGallery } from "@/visual-golden/components/library/ManuscriptGallery";
import { ManuscriptReader } from "@/visual-golden/components/library/ManuscriptReader";
import { MANUSCRIPT_SOURCES, type ManuscriptSource } from "@/visual-golden/services/iiif";
import {
  LibraryDomainShelves,
  type DomainGateway,
} from "@/visual-golden/components/library/LibraryDomainShelves";
import { SectionEntry3D } from "@/visual-golden/components/entry/SectionEntry3D";
import { InteriorScene3D } from "@/visual-golden/components/three/InteriorScene3D";
import { getInteriorScene } from "@/visual-golden/services/interior-scenes";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import {
  isLowCapacityDevice,
  readDeviceCapacitySignals,
} from "@/visual-golden/lib/institution/device-capacity";
import {
  canReadTextInside,
  catalogCapabilityReport,
  loadFullLibraryCatalog,
  type CatalogPayload,
  type CatalogWork,
} from "@/visual-golden/services/catalog-library";
import { categoryLabel } from "@/visual-golden/services/library-catalog-presentation";
import { MEDIA_DISCOVERY_STATUS } from "@/visual-golden/data/media-discovery-status.generated";
import styles from "./LibraryPage.module.css";

// Keep the engine out of the Library route chunk. The deep-reader route and
// the DOM shelves never request Three.js; only the explicit 3D view does.
const Library3D = lazy(() =>
  import("@/visual-golden/components/library/Library3D").then((module) => ({
    default: module.Library3D,
  })),
);

type LibraryView = "library3d" | "shelves" | "catalog";

const DOMAIN_GATEWAYS: DomainGateway[] = [
  {
    category: "A-القرآن وعلومه",
    titleAr: "القرآن وعلومه",
    titleEn: "Qur'an and its sciences",
    hintAr: "المصحف والتفسير وعلوم الوحي",
    hintEn: "Mushaf, exegesis, and revelation studies",
    mark: "١",
  },
  {
    category: "B-التفسير",
    titleAr: "التفسير",
    titleEn: "Exegesis",
    hintAr: "كتب التفسير ومدارس المفسرين",
    hintEn: "Tafsir works and exegetical traditions",
    mark: "٢",
  },
  {
    category: "C-الحديث النبوي",
    titleAr: "الحديث وعلومه",
    titleEn: "Hadith and its sciences",
    hintAr: "المجاميع والأبواب والرواية",
    hintEn: "Collections, chapters, and transmission",
    mark: "٣",
  },
  {
    category: "D-السيرة النبوية",
    titleAr: "السيرة النبوية",
    titleEn: "Prophetic biography",
    hintAr: "العصور والأحداث والرحلات",
    hintEn: "Eras, events, and journeys",
    mark: "٤",
  },
  {
    category: "J-الفقه",
    titleAr: "الفقه",
    titleEn: "Jurisprudence",
    hintAr: "العبادات والمعاملات والمذاهب",
    hintEn: "Worship, transactions, and schools",
    mark: "٥",
  },
  {
    category: "K-أصول الفقه والقواعد",
    titleAr: "أصول الفقه",
    titleEn: "Legal theory",
    hintAr: "الأصول والقواعد والمناهج",
    hintEn: "Usul, maxims, and methods",
    mark: "٦",
  },
  {
    category: "I-العقيدة",
    titleAr: "العقيدة",
    titleEn: "Creed",
    hintAr: "أصول الاعتقاد وشروحها",
    hintEn: "Foundations and commentaries",
    mark: "٧",
  },
  {
    category: "P-اللغة العربية",
    titleAr: "اللغة والأدب",
    titleEn: "Arabic language and literature",
    hintAr: "اللغة والشعر والبلاغة",
    hintEn: "Language, poetry, and rhetoric",
    mark: "٨",
  },
];

export function LibraryPage({ initialWorkId }: { initialWorkId?: string }) {
  const lang = useInstitution((state) => state.lang);
  const hydrated = useInstitution((state) => state.hydrated);
  const readingProgress = useInstitution((state) => state.readingProgress);
  const motion = useEffectiveMotion();
  const [lowCapacity] = useState(() =>
    isLowCapacityDevice(readDeviceCapacitySignals()),
  );
  // «قاعة المكتبة» — the walkable hall opened from the library's own door.
  const [hallOpen, setHallOpen] = useState(false);
  const libraryHallScene = useMemo(() => getInteriorScene("library-hall"), []);
  const [query, setQuery] = useState("");
  // `?view=shelves` lets the immersive hall hand the reader back to the shelves
  // instead of trapping them in the arcade after they leave the 3D view.
  const [viewChoice, setViewChoice] = useState<LibraryView | "auto">(
    initialWorkId
      ? "catalog"
      : new URLSearchParams(window.location.search).get("view") === "shelves"
        ? "shelves"
        : "auto",
  );
  const [shelfDomain, setShelfDomain] = useState<string | undefined>();
  // The approved composition is one viewport. The 3D hall, the domain shelves
  // and the manuscript gallery open inside it as panels, never below it.
  const [deepPanel, setDeepPanel] = useState<null | "hall" | "domains" | "manuscripts">(null);
  const [catalogCategory, setCatalogCategory] = useState<string | undefined>();
  const [openWork, setOpenWork] = useState<CatalogWork | null>(null);
  const [manuscript, setManuscript] = useState<ManuscriptSource | null>(null);
  const [payload, setPayload] = useState<CatalogPayload | null>(null);
  const [catalogError, setCatalogError] = useState("");
  const recordReadingProgress = useInstitution((state) => state.recordReadingProgress);

  // The complete DOM shelves are the default whenever the device is weak or
  // reduced motion is active. The 3D arcade remains available as an explicit
  // choice, but it is never required to search, browse, or read.
  const autoView: LibraryView =
    motion === "reduced" || lowCapacity ? "shelves" : "library3d";
  const view: LibraryView = viewChoice === "auto" ? autoView : viewChoice;
  const showAutoViewNote =
    hydrated && viewChoice === "auto" && autoView === "shelves";

  // One shared, memoised fetch feeds the 3D halls, the capability statement,
  // and the domain counts. The shelf and catalog views reuse the same promise,
  // so opening them never downloads the 10.7 MB catalog a second time.
  useEffect(() => {
    let active = true;
    loadFullLibraryCatalog()
      .then((data) => {
        if (!active) return;
        setPayload(data);
        setCatalogError("");
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setCatalogError(
          reason instanceof Error
            ? reason.message
            : "تعذر تحميل فهرس المكتبة.",
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const capability = useMemo(
    () => (payload ? catalogCapabilityReport(payload) : null),
    [payload],
  );

  // Real category counts derived from the loaded catalog — never illustrative
  // reference numbers. Each domain gateway's count is the number of catalogued
  // works in that category, so every entrance opens real filtered content.
  const domainCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const work of (payload?.works ?? [])) {
      if (work.category) counts[work.category] = (counts[work.category] ?? 0) + 1;
    }
    return counts;
  }, [payload]);

  // The filter strip exposes every real category in the loaded catalog, not
  // just the eight curated hero portals. Counts are tallies of catalogued works;
  // the unclassified remainder is kept last and labelled honestly. Two catalog
  // keys can share one displayed label (e.g. legacy "E-الصحابة" aliasing
  // "E-الصحابة رضي الله عنهم"); they are merged so the strip never prints the
  // same subject twice, and the larger key is the one that opens.
  const categoryChips = useMemo<LibraryCategoryChip[]>(() => {
    const byLabel = new Map<
      string,
      { key: string; label: string; count: number; unclassified: boolean }
    >();
    for (const [key, count] of Object.entries(domainCounts)) {
      if (count <= 0) continue;
      const label = categoryLabel(key, lang);
      const unclassified = key.startsWith("UNCLASSIFIED");
      const existing = byLabel.get(label);
      if (existing) {
        const previous = domainCounts[existing.key] ?? 0;
        existing.count += count;
        if (count > previous) existing.key = key;
      } else {
        byLabel.set(label, { key, label, count, unclassified });
      }
    }
    return [...byLabel.values()]
      .sort((a, b) => {
        if (a.unclassified !== b.unclassified) return a.unclassified ? 1 : -1;
        return b.count - a.count;
      })
      .map(({ key, label, count }) => ({ key, label, count }));
  }, [domainCounts, lang]);

  // "Selected collections" are real subject branches (`subcategory`) already
  // present in the catalog. Each card carries its true tally and the parent
  // domain that holds most of its works. No encyclopedia title is invented.
  const collectionCards = useMemo<LibraryCollectionCard[]>(() => {
    if (!payload) return [];
    const branches = new Map<string, { count: number; byCategory: Map<string, number> }>();
    for (const work of payload.works) {
      const subcategory = (work.subcategory ?? "").trim();
      if (!subcategory) continue;
      const entry = branches.get(subcategory) ?? { count: 0, byCategory: new Map() };
      entry.count += 1;
      const category = work.category ?? "";
      entry.byCategory.set(category, (entry.byCategory.get(category) ?? 0) + 1);
      branches.set(subcategory, entry);
    }
    return [...branches.entries()]
      .map(([subcategory, entry]) => {
        const parent = [...entry.byCategory.entries()]
          .sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
        return {
          subcategory,
          count: entry.count,
          parentLabel: categoryLabel(parent, lang),
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [payload, lang]);

  const librarySubtitle = lang === "ar"
    ? "ادخل رواق المكتبة، اختر باباً من العلوم، واقرأ عملاً حقيقياً من الفهرس."
    : "Enter the library arcade, choose a domain of knowledge, and read a real work from the catalog.";

  // LibraryHub is bilingual Arabic/English; the store UI lang also includes fr/ur,
  // and LibraryPage already renders everything as ar vs non-ar.
  const hubLang: "ar" | "en" = lang === "ar" ? "ar" : "en";

  // Entering through the hall's own exit (`?view=shelves`) is a deliberate
  // request for the shelf surface; honour it once the catalog has loaded so
  // the reader is never bounced back into the arcade they just left.
  const shelfRequested = typeof window !== "undefined"
    && new URLSearchParams(window.location.search).get("view") === "shelves";
  useEffect(() => {
    if (shelfRequested) setViewChoice("shelves");
  }, [shelfRequested]);

  const arNumber = useMemo(() => new Intl.NumberFormat("ar-EG"), []);
  const enNumber = useMemo(() => new Intl.NumberFormat("en-US"), []);

  const labels = lang === "ar"
    ? {
        title: "المكتبة الكبرى",
        subtitle: capability
          ? `${arNumber.format(capability.readableText)} عملاً نصياً مؤهلاً للقراءة داخل المنصة من ${arNumber.format(capability.works)} عملاً مصنفاً؛ و${arNumber.format(capability.catalogTextOnly)} نصاً مسجلاً في الفهرس لم يجتز مراجعة النسخة والحقوق للقراءة الداخلية، و${arNumber.format(capability.metadataOnly)} سجلاً فهرسياً فقط بلا نسخة مرفقة.`
          : "جارٍ قياس ما يمكن فتحه فعليًا من الفهرس…",
        description:
          "ادخل رواقًا ثلاثي الأبعاد، امشِ بين خزائن الكتب، واختر عملاً حقيقياً من الفهرس. الأعمال التي لها نسخة OpenITI مؤهلة فقط هي التي تُقرأ داخل المؤسسة. لا توجد تسجيلات صوتية معتمدة بعد، والمصادر تبقى موثقة كما هي.",
        search:
          "ابحث في كل الكتب والرفوف باسم الكتاب أو المؤلف أو القسم…",
        searchLabel: "بحث داخل المكتبة الكاملة",
        searchHint: "يُبحث داخل كل الرفوف",
        threeD: "المكتبة ثلاثية الأبعاد",
        threeDHint: "تجوال مكاني اختياري؛ الرفوف والبحث يعملان دونه",
        shelves: "المكتبة والرفوف",
        shelvesHint: "كل الأعمال المصنفة موزعة على أبواب وقاعات ورفوف",
        catalog: "الفهرس العلمي",
        catalogHint: "العرض الجدولي المتخصص للباحثين",
        modesLabel: "طرق استكشاف المكتبة",
        loading: "يُوقِد سراج المكتبة ويُفتح الرواق…",
        loadingHint:
          "يُحمّل الفهرس الكامل مرة واحدة، ثم يبقى في الذاكرة أثناء التنقل.",
        error: "تعذر تحميل فهرس المكتبة.",
        retry: "إعادة المحاولة",
        auto2d:
          "فُتحت الرفوف الكاملة لأن جهازك أو إعداد تقليل الحركة يفضّل عرضًا أخف. يمكنك اختيار المشهد ثلاثي الأبعاد يدويًا في أي وقت.",
        categoryFilter: "تصفية حسب القسم",
        allBooks: "جميع الكتب",
        collectionsEyebrow: "من الفهرس",
        collectionsTitle: "مجموعات مختارة",
        collectionsBody:
          "أبواب موضوعية كما هي مثبتة في فهرس المؤسسة، وأعدادها محسوبة من الأعمال المحمّلة. اختر باباً لتصفية الرفوف.",
        collectionUnit: "عمل",
        collectionAction: "تصفية المكتبة",
      }
    : {
        title: "The Grand Library",
        subtitle: capability
          ? `${enNumber.format(capability.readableText)} catalogued works have text cleared for in-app reading out of ${enNumber.format(capability.works)}; ${enNumber.format(capability.catalogTextOnly)} catalog text records have not cleared version and rights review for in-app reading, and ${enNumber.format(capability.metadataOnly)} records are catalog metadata only with nothing attached.`
          : "Measuring what the catalog can actually open…",
        description:
          "Enter a three-dimensional arcade, walk between bookcases, and choose a real catalogued work. Only works with an eligible governed OpenITI version can be read inside the institution. No approved audio recording is available yet; provenance stays exactly as recorded.",
        search: "Search every book and shelf by title, author, or subject…",
        searchLabel: "Search the complete Library",
        searchHint: "Searching every shelf",
        threeD: "3D Library",
        threeDHint: "Optional spatial browsing; shelves and search work without it",
        shelves: "Library & Shelves",
        shelvesHint: "All classified works arranged as domains, halls, and shelves",
        catalog: "Scholarly Catalog",
        catalogHint: "Specialist tabular view for researchers",
        modesLabel: "Ways to explore the Library",
        loading: "Lighting the Library lamp and opening the arcade…",
        loadingHint:
          "The complete catalog is fetched once, then kept in memory while you move.",
        error: "The Library catalog could not be loaded.",
        retry: "Try again",
        auto2d:
          "The complete shelves opened because this device or your reduced-motion setting prefers a lighter view. You can still choose the 3D arcade explicitly at any time.",
        categoryFilter: "Filter by subject",
        allBooks: "All works",
        collectionsEyebrow: "From the catalog",
        collectionsTitle: "Selected collections",
        collectionsBody:
          "Subject branches exactly as filed in the institution's catalog; counts are tallied from the loaded works. Choose one to filter the shelves.",
        collectionUnit: "works",
        collectionAction: "Filter the library",
      };

  const enterDomain = (category: string) => {
    setShelfDomain(category);
    setCatalogCategory(category);
    setViewChoice("shelves");
  };

  const browseFromScene = (category?: string) => {
    setShelfDomain(category);
    setCatalogCategory(category);
    setViewChoice("shelves");
  };

  const openReader = (work: CatalogWork) => {
    setOpenWork(work);
    recordReadingProgress({
      id: `library:${work.id}`,
      surface: "library",
      path: `/library/work/${encodeURIComponent(work.id)}`,
      titleAr: work.titleAr ?? work.titleEn ?? "عمل بلا عنوان مثبت",
      titleEn: work.titleEn ?? work.titleAr ?? "Untitled catalog work",
      locationAr: "قارئ المكتبة الداخلي",
      locationEn: "Internal Library reader",
      completed: null,
      total: null,
      unitAr: "عملًا",
      unitEn: "works",
    });
  };

  const onSearchChange = (value: string) => {
    setQuery(value);
    // The 3D arcade is a browsing surface, not a text result list. When a
    // reader starts searching, move them to the shelf results immediately.
    if (value.trim().length > 1 && view === "library3d") setViewChoice("shelves");
  };

  // A collection card filters by the real `subcategory` value it prints, using
  // the catalog's own normalized matcher. Opening one also clears any domain
  // filter so the two controls never stack into an empty result.
  const exploreCollection = (subcategory: string) => {
    setShelfDomain(undefined);
    setCatalogCategory(undefined);
    onSearchChange(subcategory);
  };

  // The chip strip is a single-select subject filter: choosing a chip clears
  // any typed search so "all works" really means all works.
  const selectCategoryChip = (category: string) => {
    setQuery("");
    enterDomain(category);
  };

  const selectAllCategoryChips = () => {
    setQuery("");
    browseFromScene();
  };

  const gateways = payload ? (
    <LibraryDomainShelves
      domains={DOMAIN_GATEWAYS}
      works={payload.works}
      onOpen={openReader}
      onEnterDomain={enterDomain}
    />
  ) : null;

  const scenePanel = (() => {
    if (view !== "library3d" || initialWorkId) return null;

    if (catalogError) {
      return (
        <section className={styles.catalogState} role="alert">
          <LibraryBig size={26} aria-hidden="true" />
          <h2>{labels.error}</h2>
          <p>{catalogError}</p>
          <button type="button" onClick={() => window.location.reload()}>
            {labels.retry}
          </button>
        </section>
      );
    }

    if (!payload) {
      return (
        <section className={styles.catalogState} role="status">
          <LoaderCircle className={styles.spinner} size={26} aria-hidden="true" />
          <h2>{labels.loading}</h2>
          <p>{labels.loadingHint}</p>
        </section>
      );
    }

    return (
      <Suspense
        fallback={
          <section className={styles.catalogState} role="status">
            <LoaderCircle className={styles.spinner} size={26} aria-hidden="true" />
            <h2>{labels.loading}</h2>
            <p>{labels.loadingHint}</p>
          </section>
        }
      >
        <Library3D
          works={payload.works}
          lang={lang}
          onOpenWork={openReader}
          onBrowseShelves={browseFromScene}
        />
      </Suspense>
    );
  })();

  const catalogContent = (
    <LibraryCatalog
      initialWorkId={initialWorkId}
      initialCategory={catalogCategory}
      query={query}
      onQueryChange={setQuery}
      canOpenReader={canReadTextInside}
      onOpenReader={(work) => openReader(work as CatalogWork)}
    />
  );

  // A deep link resolves the record against the same loaded catalog the
  // shelves use. Exact ids win; an OpenITI URI or a digital-version id is
  // accepted as the same work so old links keep working.
  const routeWork = useMemo(() => {
    if (!initialWorkId || !payload) return null;
    const needle = initialWorkId.trim();
    return payload.works.find((work) =>
      work.id === needle
      || work.openitiUri === needle
      || work.digital?.id === needle
    ) ?? null;
  }, [initialWorkId, payload]);

  // Related works are real catalog neighbours in the same subject. Governed
  // reading copies come first, then the remaining records by title; nothing is
  // generated and the current record never links to itself.
  const relatedWorks = useMemo(() => {
    if (!routeWork || !payload) return [];
    const locale = lang === "ar" ? "ar" : "en";
    return payload.works
      .filter((candidate) =>
        candidate.id !== routeWork.id
        && candidate.category === routeWork.category
        && (candidate.titleAr || candidate.titleEn)
      )
      .sort((left, right) => {
        const leftReadable = canReadTextInside(left) ? 1 : 0;
        const rightReadable = canReadTextInside(right) ? 1 : 0;
        if (leftReadable !== rightReadable) return rightReadable - leftReadable;
        return (left.titleAr || left.titleEn || "").localeCompare(
          right.titleAr || right.titleEn || "",
          locale,
        );
      })
      .slice(0, 6);
  }, [lang, payload, routeWork]);

  // A direct link to a readable work opens the book itself, not only its
  // record sheet. Closing the book lands on the record sheet, which keeps its
  // own read action; a given id auto-opens once per visit so closing is final.
  const autoOpenedWorkRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialWorkId || !routeWork) return;
    if (!canReadTextInside(routeWork)) return;
    if (autoOpenedWorkRef.current === routeWork.id) return;
    autoOpenedWorkRef.current = routeWork.id;
    openReader(routeWork);
  }, [initialWorkId, routeWork]);

  const workDetailContent = initialWorkId ? (
    payload ? (
      routeWork ? (
        <LibraryWorkDetail
          work={routeWork}
          payload={payload}
          related={relatedWorks}
          onOpenReader={openReader}
        />
      ) : (
        <section className={styles.catalogState} role="alert">
          <LibraryBig size={26} aria-hidden="true" />
          <h2>{lang === "ar" ? "السجل غير موجود" : "Record not found"}</h2>
          <p>
            {lang === "ar"
              ? "لا يوجد عمل بهذا المعرّف في إصدار الفهرس الحالي."
              : "No work with this identifier exists in the current catalog release."}
          </p>
          <Link href="/library" className={styles.retryLink}>
            {lang === "ar" ? "العودة إلى المكتبة" : "Back to Library"}
          </Link>
        </section>
      )
    ) : (
      <section className={styles.catalogState} role="status">
        <LoaderCircle className={styles.spinner} size={26} aria-hidden="true" />
        <h2>{labels.loading}</h2>
        <p>{labels.loadingHint}</p>
      </section>
    )
  ) : null;

  const libraryContent = (
    <div className={styles.page}>

      <span className={styles.aneesSeat} data-anees-park="" aria-hidden="true" />
      <LibraryHub
        lang={hubLang}
        query={query}
        onQueryChange={onSearchChange}
        placeholder={labels.search}
        searchLabel={labels.searchLabel}
        searchHint={labels.searchHint}
        subtitle={librarySubtitle}
        domains={DOMAIN_GATEWAYS}
        domainCounts={domainCounts}
        capability={capability}
        mediaTotal={MEDIA_DISCOVERY_STATUS.totalDiscoveryRecords}
        manuscriptCount={MANUSCRIPT_SOURCES.length}
        recent={readingProgress}
        view={view}
        onViewChange={(next) => setViewChoice(next)}
        onEnterDomain={enterDomain}
      />

      {!initialWorkId && payload ? (
        <>
          <LibraryCategoryChips
            categories={categoryChips}
            total={payload.works.length}
            allLabel={labels.allBooks}
            filterLabel={labels.categoryFilter}
            lang={hubLang}
            activeCategory={shelfDomain}
            onSelectAll={selectAllCategoryChips}
            onSelectCategory={selectCategoryChip}
          />
          <LibraryCollections
            collections={collectionCards}
            lang={hubLang}
            eyebrow={labels.collectionsEyebrow}
            title={labels.collectionsTitle}
            body={labels.collectionsBody}
            unit={labels.collectionUnit}
            action={labels.collectionAction}
            onExplore={exploreCollection}
          />
        </>
      ) : null}

      {!initialWorkId ? (
        <>
          {showAutoViewNote ? (
            <p className={styles.autoViewNote} role="status">
              {labels.auto2d}
            </p>
          ) : null}

          {view === "catalog" ? catalogContent : (
            payload ? (
              <LibraryLivingShelf works={payload.works} onOpen={openReader} />
            ) : null
          )}

          <nav className={styles.panelTriggers} aria-label="أقسام المكتبة">
            <button
              type="button"
              data-visual="library-hall-door"
              onClick={() => libraryHallScene && setHallOpen(true)}
              disabled={!libraryHallScene}
              aria-pressed={hallOpen}
            >
              <Boxes size={15} aria-hidden="true" />
              <strong>ادخل قاعة المكتبة</strong>
              <small>مكان للمشي بين المحطات</small>
            </button>
            <button type="button" onClick={() => setDeepPanel("hall")} aria-pressed={deepPanel === "hall"}>
              <Boxes size={15} aria-hidden="true" />
              <strong>قاعة المكتبة</strong>
              <small>الجولة ثلاثية الأبعاد والأرفف</small>
            </button>
            <button type="button" onClick={() => setDeepPanel("domains")} aria-pressed={deepPanel === "domains"}>
              <LibraryBig size={15} aria-hidden="true" />
              <strong>أرفف Domains</strong>
              <small>الكتب حسب المجال</small>
            </button>
            <button type="button" onClick={() => setDeepPanel("manuscripts")} aria-pressed={deepPanel === "manuscripts"}>
              <Boxes size={15} aria-hidden="true" />
              <strong>معرض المخطوطات</strong>
              <small>المصادر المصوّرة</small>
            </button>
          </nav>

          {/* «قاعة المكتبة»: the library's own door into its walkable hall —
              observer stations, a travel rail, and the governed disclosure.
              The DOM shelves and catalog stay the honest fallback underneath. */}
          {hallOpen && libraryHallScene ? (
            <div className={styles.hallStage} data-visual="library-hall-stage">
              <InteriorScene3D
                scene={libraryHallScene}
                lampOn
                visualId="library-hall"
                ariaLabelAr="قاعة المكتبة — بيئة للمشي بين محطات القراءة"
                badgeAr="قاعة المكتبة"
                exitLabelAr="الخروج إلى المكتبة"
                onExit={() => setHallOpen(false)}
                onUnavailable={() => setHallOpen(false)}
              />
            </div>
          ) : null}

          {deepPanel === "hall" ? (
            <div className={styles.deepPanel} role="dialog" aria-label="قاعة المكتبة">
              <header className={styles.deepHead}>
                <h2>قاعة المكتبة</h2>
                <button type="button" onClick={() => setDeepPanel(null)} aria-label="إغلاق">
                  <X size={16} aria-hidden="true" />
                </button>
              </header>
              {view === "library3d" ? (
                scenePanel
              ) : (
                <CatalogShelfHall
                  key={shelfDomain ?? "all"}
                  query={query}
                  initialCategory={shelfDomain}
                  onOpen={openReader}
                  hideDomainGrid
                />
              )}
            </div>
          ) : null}

          {deepPanel === "domains" ? (
            <div className={styles.deepPanel} role="dialog" aria-label="أرفف Domains">
              <header className={styles.deepHead}>
                <h2>أرفف Domains</h2>
                <button type="button" onClick={() => setDeepPanel(null)} aria-label="إغلاق">
                  <X size={16} aria-hidden="true" />
                </button>
              </header>
              {gateways}
            </div>
          ) : null}

          {deepPanel === "manuscripts" ? (
            <div className={styles.deepPanel} role="dialog" aria-label="معرض المخطوطات">
              <header className={styles.deepHead}>
                <h2>معرض المخطوطات</h2>
                <button type="button" onClick={() => setDeepPanel(null)} aria-label="إغلاق">
                  <X size={16} aria-hidden="true" />
                </button>
              </header>
              <ManuscriptGallery onOpen={setManuscript} />
            </div>
          ) : null}
        </>
      ) : (
        catalogContent
      )}

      {openWork ? (
        <CatalogReadingChamber
          work={openWork}
          onClose={() => setOpenWork(null)}
        />
      ) : null}
      {manuscript ? (
        <ManuscriptReader source={manuscript} onClose={() => setManuscript(null)} />
      ) : null}
    </div>
  );

  return (
    <SectionEntry3D
      wing="library"
      active={!initialWorkId}
      onEntered={() => {
        // The page is already mounted beneath the threshold; the door simply
        // reveals it once the visitor crosses into the wing.
      }}
    >
      {libraryContent}
    </SectionEntry3D>
  );
}

LibraryPage.displayName = "LibraryPage";
