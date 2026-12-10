import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import {
  BookOpen,
  ChevronLeft,
  ExternalLink,
  FileText,
  Info,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import {
  canReadTextInside,
  type CatalogPayload,
  type CatalogWork,
} from "@/visual-golden/services/catalog-library";
import {
  availabilityLabel,
  availabilityState,
  categoryLabel,
  formatLabel,
  rightsLabel,
  type LibraryUiLanguage,
} from "@/visual-golden/services/library-catalog-presentation";
import { CoverOrnament } from "./CoverOrnament";
import { workCoverIdentity } from "./workCoverIdentity";
import {
  loadDirectBookPage,
  type DirectReaderPayload,
} from "@/visual-golden/services/direct-book-reader";
import styles from "./LibraryWorkDetail.module.css";

interface Props {
  work: CatalogWork;
  payload: CatalogPayload;
  related: CatalogWork[];
  onOpenReader: (work: CatalogWork) => void;
}

const copy = {
  ar: {
    back: "العودة إلى المكتبة",
    record: "سجل فهرسي موثق",
    recordEyebrow: "من فهرس المؤسسة",
    availability: "الإتاحة",
    readable: "نسخة داخلية مؤهلة للقراءة",
    metadataOnly: "بيانات فهرستية فقط",
    readAction: "فتح غرفة القراءة",
    sourceAction: "فتح نسخة المصدر",
    noReader:
      "لا توجد نسخة رقمية اجتازت مراجعة النسخة والحقوق لهذا العمل؛ السجل متاح للتوثيق فقط، ولم نضف نسخة غير موثقة.",
    lendingNote: "قراءة داخلية داخل المنصة فقط؛ لا توجد إعارة رقمية أو نسخ مصطنعة.",
    previewTitle: "معاينة داخل الصفحة",
    previewBody: "أول مقطعين من النسخة المحكومة نفسها التي تفتحها غرفة القراءة — لا نص بديل ولا مُولّد.",
    previewAction: "اعرض المعاينة",
    previewLoading: "جارٍ تحميل المعاينة…",
    previewError: "تعذّر تحميل المعاينة الآن. غرفة القراءة تبقى الخيار الكامل.",
    previewSegments: "مقطع",
    editorialCover: "غلاف تحريري — لا يوجد غلاف مرقّمن لهذا العمل",
    factsTitle: "بيانات العمل",
    category: "القسم",
    subcategory: "القسم الفرعي",
    language: "لغة الأصل",
    death: "وفاة المؤلف",
    editions: "الطبعات الموصولة",
    versions: "النسخ الرقمية",
    tabsLabel: "أقسام سجل العمل",
    tabRecord: "السجل",
    tabProvenance: "التوثيق",
    descriptionTitle: "عن هذا العمل",
    descriptionMissing:
      "لا يحمل هذا السجل وصفًا تحريريًا منشورًا في إصدار الفهرس، ولا نضيف وصفًا غير موثّق. ما تراه هنا مستخرج حرفيًا من بيانات المصدر.",
    provenanceTitle: "المصدر والتوثيق",
    dataSource: "مصدر البيانات",
    catalogVersion: "إصدار الفهرس",
    review: "حالة المراجعة",
    reviewValue: "فهرسة آلية موثقة؛ المراجعة الببليوغرافية مستمرة",
    rights: "حقوق الاستخدام",
    provider: "الجهة الحافظة",
    format: "صيغة النسخة",
    workId: "معرّف العمل",
    openitiUri: "معرّف OpenITI",
    digitalId: "معرّف النسخة الرقمية",
    relatedTitle: "أعمال من القسم نفسه",
    relatedBody: "سجلات حقيقية من الإصدار الحالي للفهرس، وليست اقتراحات مولّدة.",
    relatedAction: "فتح السجل",
    unknownTitle: "عنوان غير متاح",
    unknownAuthor: "المؤلف غير مثبت في السجل",
    unknown: "غير معلومة",
    languageArabic: "العربية",
    languagePersian: "الفارسية",
    unitWork: "عمل",
  },
  en: {
    back: "Back to Library",
    record: "Governed catalog record",
    recordEyebrow: "From the institution catalog",
    availability: "Availability",
    readable: "Governed in-app reading copy",
    metadataOnly: "Catalog metadata only",
    readAction: "Open Reading Chamber",
    sourceAction: "Open source copy",
    noReader:
      "No digital copy has cleared version and rights review for this work. The record is documentation only; no unverified copy was attached.",
    lendingNote: "In-platform reading only; no digital lending and no fabricated copies.",
    previewTitle: "Preview on this page",
    previewBody: "The first two segments of the same governed copy the reading chamber opens — no substitute or generated text.",
    previewAction: "Show preview",
    previewLoading: "Loading preview…",
    previewError: "The preview could not load right now. The reading chamber remains the full option.",
    previewSegments: "segment",
    editorialCover: "Editorial cover — no digitized cover exists for this work",
    factsTitle: "Work facts",
    category: "Subject",
    subcategory: "Subcategory",
    language: "Original language",
    death: "Author's death",
    editions: "Linked editions",
    versions: "Digital versions",
    tabsLabel: "Work record sections",
    tabRecord: "Record",
    tabProvenance: "Provenance",
    descriptionTitle: "About this work",
    descriptionMissing:
      "This catalog release carries no published editorial description for the work, and we do not invent one. Everything shown is taken verbatim from the source record.",
    provenanceTitle: "Source and provenance",
    dataSource: "Data source",
    catalogVersion: "Catalog release",
    review: "Review state",
    reviewValue: "Verified machine cataloguing; bibliographic review continues",
    rights: "Usage rights",
    provider: "Holding provider",
    format: "Digital format",
    workId: "Work ID",
    openitiUri: "OpenITI URI",
    digitalId: "Digital version ID",
    relatedTitle: "More works in this subject",
    relatedBody: "Real records from the current catalog release, not generated suggestions.",
    relatedAction: "Open record",
    unknownTitle: "Title unavailable",
    unknownAuthor: "Author not established in this record",
    unknown: "Unknown",
    languageArabic: "Arabic",
    languagePersian: "Persian",
    unitWork: "works",
  },
} as const;

function languageLabel(language: string | null, lang: LibraryUiLanguage): string {
  const c = copy[lang === "ar" ? "ar" : "en"];
  const key = (language ?? "").trim().toLowerCase();
  if (key === "ara" || key === "arabic" || key === "ar") return c.languageArabic;
  if (key === "per" || key === "fa" || key === "fas" || key === "persian") return c.languagePersian;
  return language || c.unknown;
}

function WorkCover({
  work,
  lang,
  size,
}: {
  work: CatalogWork;
  lang: LibraryUiLanguage;
  size: "hero" | "related";
}) {
  const c = copy[lang === "ar" ? "ar" : "en"];
  const identity = workCoverIdentity(work);
  const title =
    (lang === "ar" ? work.titleAr || work.titleEn : work.titleEn || work.titleAr) ||
    c.unknownTitle;
  const author =
    (lang === "ar" ? work.authorAr || work.authorEn : work.authorEn || work.authorAr) ||
    c.unknownAuthor;
  const vars = {
    "--cover-base": identity.base,
    "--cover-deep": identity.deep,
    "--cover-gild": identity.gild,
    "--cover-accent": identity.accent,
  } as CSSProperties;

  return (
    <div className={`${styles.cover} ${size === "related" ? styles.coverSmall : ""}`} style={vars}>
      <span className={styles.coverSpine} aria-hidden />
      <span className={styles.coverGild} aria-hidden />
      <span className={styles.coverOrnament} aria-hidden>
        <CoverOrnament identity={identity} />
      </span>
      <span className={styles.coverPlate}>
        <span className={styles.coverTitle}>{title}</span>
        <span className={styles.coverAuthor}>{author}</span>
      </span>
    </div>
  );
}

export function LibraryWorkDetail({ work, payload, related, onOpenReader }: Props) {
  const lang = useInstitution((state) => state.lang);
  const uiLang: LibraryUiLanguage = lang === "ar" ? "ar" : "en";
  const c = copy[uiLang];
  const [tab, setTab] = useState<"record" | "provenance">("record");

  const title =
    (uiLang === "ar" ? work.titleAr || work.titleEn : work.titleEn || work.titleAr) ||
    c.unknownTitle;
  const author =
    (uiLang === "ar" ? work.authorAr || work.authorEn : work.authorEn || work.authorAr) ||
    c.unknownAuthor;
  const governed = canReadTextInside(work);
  const availability = availabilityState(work.digital, work.versionCount, governed);
  const number = useMemo(() => new Intl.NumberFormat(uiLang === "ar" ? "ar-EG" : "en-US"), [uiLang]);
  const sourceLink = work.digital?.itemUrl ?? work.sourceUrl;

  // In-page preview (P0-10 §5.2): the first two segments of the governed
  // copy, fetched on demand. Every record already shows its full card
  // (facts + provenance), so the "no empty book" contract is met for the
  // non-governed works without inventing content for them.
  const [preview, setPreview] = useState<DirectReaderPayload | null>(null);
  const [previewState, setPreviewState] = useState<"idle" | "loading" | "error">("idle");

  useEffect(() => {
    setPreview(null);
    setPreviewState("idle");
  }, [work.id]);

  const openPreview = async () => {
    if (previewState === "loading") return;
    setPreviewState("loading");
    try {
      const payload = await loadDirectBookPage({ workId: work.id, limit: 2 });
      setPreview(payload);
      setPreviewState("idle");
    } catch {
      setPreview(null);
      setPreviewState("error");
    }
  };

  useEffect(() => {
    setTab("record");
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [work.id]);

  return (
    <div className={styles.page} data-visual="library-work-detail" dir={uiLang === "ar" ? "rtl" : "ltr"}>
      <div className={styles.ambient} aria-hidden />

      <header className={styles.topline}>
        <Link href="/library" className={styles.back}>
          <ChevronLeft size={17} aria-hidden className={styles.backIcon} /> {c.back}
        </Link>
        <span className={styles.recordBadge}>
          <ShieldCheck size={14} aria-hidden /> {c.record}
        </span>
      </header>

      <section className={styles.stage} aria-labelledby="catalog-work-title">
        <div className={styles.stageGlow} aria-hidden />
        <div className={styles.coverStage}>
          <WorkCover work={work} lang={uiLang} size="hero" />
          <p className={styles.coverCaption}>
            <Sparkles size={14} aria-hidden /> {c.editorialCover}
          </p>
        </div>

        <div className={styles.identity}>
          <span className={styles.subject}>{categoryLabel(work.category, uiLang)}</span>
          <h1 id="catalog-work-title" className={styles.title}>{title}</h1>
          <p className={styles.author}>{author}</p>

          <dl className={styles.facts} aria-label={c.factsTitle}>
            <div>
              <dt>{c.category}</dt>
              <dd>{categoryLabel(work.category, uiLang)}</dd>
            </div>
            <div>
              <dt>{c.death}</dt>
              <dd>{work.deathHijri ? `${work.deathHijri} ${uiLang === "ar" ? "هـ" : "AH"}` : c.unknown}</dd>
            </div>
            <div>
              <dt>{c.language}</dt>
              <dd>{languageLabel(work.language, uiLang)}</dd>
            </div>
            <div>
              <dt>{c.versions}</dt>
              <dd>{number.format(work.versionCount)}</dd>
            </div>
            <div>
              <dt>{c.editions}</dt>
              <dd>{number.format(work.editionCount)}</dd>
            </div>
          </dl>

          <div className={styles.actions}>
            {governed ? (
              <button type="button" className={styles.primary} onClick={() => onOpenReader(work)}>
                <BookOpen size={17} aria-hidden /> {c.readAction}
              </button>
            ) : (
              <span className={styles.primaryDisabled}>
                <FileText size={17} aria-hidden /> {c.metadataOnly}
              </span>
            )}
            {sourceLink ? (
              <a className={styles.secondary} href={sourceLink} target="_blank" rel="noopener noreferrer">
                {c.sourceAction} <ExternalLink size={15} aria-hidden />
              </a>
            ) : null}
          </div>

          {!governed ? <p className={styles.notice}>{c.noReader}</p> : null}
        </div>

        <aside className={styles.availability} aria-label={c.availability}>
          <h2>
            <Layers size={16} aria-hidden /> {c.availability}
          </h2>
          <span className={`${styles.state} ${styles[`state_${availability}`]}`}>
            {availabilityLabel(availability, uiLang)}
          </span>
          <p className={styles.stateLine}>
            {governed ? c.readable : c.metadataOnly}
          </p>
          <p className={styles.lendingNote}>{c.lendingNote}</p>
          <dl className={styles.availabilityFacts}>
            <div>
              <dt>{c.versions}</dt>
              <dd>{number.format(work.versionCount)}</dd>
            </div>
            <div>
              <dt>{c.editions}</dt>
              <dd>{number.format(work.editionCount)}</dd>
            </div>
            {work.subcategory ? (
              <div>
                <dt>{c.subcategory}</dt>
                <dd>{work.subcategory}</dd>
              </div>
            ) : null}
            {work.digital ? (
              <div>
                <dt>{c.format}</dt>
                <dd>{formatLabel(work.digital.format, uiLang)}</dd>
              </div>
            ) : null}
            {work.digital ? (
              <div>
                <dt>{c.rights}</dt>
                <dd>{rightsLabel(work.digital.rights, uiLang)}</dd>
              </div>
            ) : null}
          </dl>
        </aside>
      </section>

      <section className={styles.recordPanel} aria-label={c.tabsLabel}>
        <div className={styles.tabs} role="tablist" aria-label={c.tabsLabel}>
          <button
            type="button"
            role="tab"
            id="work-tab-record"
            aria-selected={tab === "record"}
            aria-controls="work-panel-record"
            className={tab === "record" ? styles.tabOn : ""}
            onClick={() => setTab("record")}
          >
            <FileText size={15} aria-hidden /> {c.tabRecord}
          </button>
          <button
            type="button"
            role="tab"
            id="work-tab-provenance"
            aria-selected={tab === "provenance"}
            aria-controls="work-panel-provenance"
            className={tab === "provenance" ? styles.tabOn : ""}
            onClick={() => setTab("provenance")}
          >
            <Info size={15} aria-hidden /> {c.tabProvenance}
          </button>
        </div>

        {tab === "record" ? (
          <div id="work-panel-record" role="tabpanel" aria-labelledby="work-tab-record" className={styles.panelBody}>
            <h2>{c.descriptionTitle}</h2>
            <p>{c.descriptionMissing}</p>
            <div className={styles.recordGrid}>
              <div>
                <small>{c.dataSource}</small>
                <strong>{work.source}</strong>
              </div>
              <div>
                <small>{c.catalogVersion}</small>
                <strong>{payload.sourceVersion}</strong>
              </div>
              <div>
                <small>{c.review}</small>
                <strong>{c.reviewValue}</strong>
              </div>
            </div>
          </div>
        ) : (
          <div id="work-panel-provenance" role="tabpanel" aria-labelledby="work-tab-provenance" className={styles.panelBody}>
            <h2>{c.provenanceTitle}</h2>
            <dl className={styles.provenance}>
              <div><dt>{c.dataSource}</dt><dd>{work.source}</dd></div>
              <div><dt>{c.catalogVersion}</dt><dd>{payload.sourceVersion}</dd></div>
              <div><dt>{c.rights}</dt><dd>{payload.rightsNotice}</dd></div>
              <div><dt>{c.workId}</dt><dd dir="ltr">{work.id}</dd></div>
              {work.openitiUri ? <div><dt>{c.openitiUri}</dt><dd dir="ltr">{work.openitiUri}</dd></div> : null}
              {work.digital ? <div><dt>{c.digitalId}</dt><dd dir="ltr">{work.digital.id}</dd></div> : null}
              {work.digital ? <div><dt>{c.provider}</dt><dd>{work.digital.provider}</dd></div> : null}
            </dl>
          </div>
        )}
      </section>

      {/* In-page preview: real governed text for the works that carry it, and
          nothing invented for those that do not. */}
      {governed ? (
        <section className={styles.preview} data-visual="library-work-preview" aria-labelledby="work-preview-title">
          <header>
            <h2 id="work-preview-title">{c.previewTitle}</h2>
            <p>{c.previewBody}</p>
          </header>
          {preview ? (
            <div className={styles.previewBody} lang="ar" dir="rtl">
              {preview.reader.segments.map((segment) => (
                <p key={segment.index}>{segment.text}</p>
              ))}
              <small>
                {preview.reader.segments.length} {c.previewSegments} ·{" "}
                {number.format(preview.reader.totalSegments)} · {preview.version.versionId}
              </small>
            </div>
          ) : previewState === "loading" ? (
            <p role="status">{c.previewLoading}</p>
          ) : previewState === "error" ? (
            <p role="status">{c.previewError}</p>
          ) : (
            <button type="button" className={styles.secondary} onClick={() => void openPreview()}>
              <FileText size={15} aria-hidden /> {c.previewAction}
            </button>
          )}
        </section>
      ) : null}

      {related.length > 0 ? (
        <section className={styles.related} aria-labelledby="work-related-title">
          <header>
            <div>
              <h2 id="work-related-title">{c.relatedTitle}</h2>
              <p>{c.relatedBody}</p>
            </div>
          </header>
          <div className={styles.relatedStrip}>
            {related.map((item) => {
              const itemTitle =
                (uiLang === "ar" ? item.titleAr || item.titleEn : item.titleEn || item.titleAr) ||
                c.unknownTitle;
              const itemAuthor =
                (uiLang === "ar" ? item.authorAr || item.authorEn : item.authorEn || item.authorAr) ||
                c.unknownAuthor;
              return (
                <Link
                  key={item.id}
                  href={`/library/work/${encodeURIComponent(item.id)}`}
                  className={styles.relatedCard}
                >
                  <WorkCover work={item} lang={uiLang} size="related" />
                  <span className={styles.relatedText}>
                    <strong>{itemTitle}</strong>
                    <small>{itemAuthor}</small>
                    <span>{item.deathHijri ? `${item.deathHijri} ${uiLang === "ar" ? "هـ" : "AH"}` : c.unknown}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
