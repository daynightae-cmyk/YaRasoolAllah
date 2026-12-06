import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import {
  ArrowLeft,
  BookOpen,
  Copy,
  ExternalLink,
  Filter,
  GraduationCap,
  Loader2,
  Menu,
  Minus,
  Plus,
  Bookmark,
  BookmarkCheck,
  Search,
  ShieldCheck,
  Star,
  Tag,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { IsnadChain } from "@/visual-golden/components/unique/IsnadChain";
import { copyTextToClipboard } from "@/visual-golden/pages/HadithPage";
import type { HadithCollection, HadithRecord } from "@/visual-golden/services/hadith";
import {
  COLLECTIONS,
  LOCAL_SAMPLES,
  getCollection,
  searchSamples,
  buildHadithShareText,
  buildHadithDeepLink,
  establishedSeerahLinks,
  samplesForCollection,
} from "@/visual-golden/services/hadith";
import styles from "./HadithCollectionHall.module.css";

const BOOKMARK_KEY = "hadith-hall-bookmarks-v1";

interface ReaderPreferences {
  fontSize?: number;
  lastSampleId?: string;
}

function safeReadPreferences(collectionId: string): ReaderPreferences {
  try {
    const raw = localStorage.getItem(`hadith-reader-preferences-v1:${collectionId}`);
    return raw ? (JSON.parse(raw) as ReaderPreferences) : {};
  } catch {
    return {};
  }
}

function safeReadBookmarks(): string[] {
  try {
    const raw = localStorage.getItem(BOOKMARK_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

interface Props {
  collection: HadithCollection;
  samples: HadithRecord[];
  onClose: () => void;
}

function ReadingBook({
  collection,
  activeSample,
  activeBookmarked,
  matnCopy,
  linkCopy,
  fontSize,
  onFontSizeChange,
  position,
  total,
  onPrevious,
  onNext,
  onToggleBookmark,
  onCopyMatn,
  onCopyLink,
  onNoteOpen,
}: {
  collection: HadithCollection;
  activeSample: HadithRecord;
  activeBookmarked: boolean;
  matnCopy: "idle" | "copied" | "error";
  linkCopy: "idle" | "copied" | "error";
  fontSize: number;
  onFontSizeChange: (delta: number) => void;
  position: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
  onToggleBookmark: () => void;
  onCopyMatn: () => void;
  onCopyLink: () => void;
  onNoteOpen: () => void;
}) {
  const links = useMemo(() => establishedSeerahLinks(activeSample.id), [activeSample.id]);

  return (
    <article
      className={styles.readingBook}
      data-visual="hadith-reading-book"
      style={{ "--reader-font-size": `${fontSize}px` } as CSSProperties}
    >
      <div className={styles.bookHeader}>
        <div className={styles.bookIdentity}>
          <span className={styles.bookBadge}>عينة تطوير — قيد المراجعة التحريرية</span>
          <h2>{collection.nameAr} · حديث رقم {activeSample.hadithNumber}</h2>
          <div className={styles.bookMeta}>
            <span><BookOpen size={12} aria-hidden="true" /> {activeSample.bookNameAr}</span>
            <span><Tag size={12} aria-hidden="true" /> {activeSample.chapterNameAr}</span>
            <span><GraduationCap size={12} aria-hidden="true" /> {activeSample.gradeAr}</span>
            <span><ShieldCheck size={12} aria-hidden="true" /> المصدر: {activeSample.gradeSource}</span>
          </div>
        </div>
        <div className={styles.bookTools}>
          <button
            type="button"
            className={`${styles.toolBtn} ${activeBookmarked ? styles.toolActive : ""}`}
            onClick={onToggleBookmark}
            aria-pressed={activeBookmarked}
          >
            {activeBookmarked ? <BookmarkCheck size={14} aria-hidden="true" /> : <Bookmark size={14} aria-hidden="true" />}
            <span>{activeBookmarked ? "محفوظ" : "حفظ"}</span>
          </button>
          <button type="button" className={styles.toolBtn} onClick={onCopyMatn} aria-live="polite">
            {matnCopy === "copied" ? <ShieldCheck size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            <span>{matnCopy === "copied" ? "تم النسخ" : "نسخ المتن"}</span>
          </button>
          <button type="button" className={styles.toolBtn} onClick={onCopyLink}>
            {linkCopy === "copied" ? <ShieldCheck size={14} aria-hidden="true" /> : <ExternalLink size={14} aria-hidden="true" />}
            <span>{linkCopy === "copied" ? "تم النسخ" : "نسخ الرابط"}</span>
          </button>
          <button type="button" className={styles.toolBtn} onClick={onNoteOpen}>
            <GraduationCap size={14} aria-hidden="true" /> ملاحظة
          </button>
        </div>
      </div>

      <div className={styles.readerToolbar} aria-label="أدوات قراءة الكتاب">
        <div className={styles.readerNavigation}>
          <button type="button" onClick={onPrevious} disabled={position <= 0} aria-label="السجل السابق">
            <ChevronRight size={16} aria-hidden="true" /> السابق
          </button>
          <span aria-live="polite">{position + 1} / {total}</span>
          <button type="button" onClick={onNext} disabled={position >= total - 1} aria-label="السجل التالي">
            التالي <ChevronLeft size={16} aria-hidden="true" />
          </button>
        </div>
        <div className={styles.fontControls} aria-label="حجم خط القراءة">
          <button type="button" onClick={() => onFontSizeChange(-1)} disabled={fontSize <= 16} aria-label="تصغير الخط">
            <Minus size={14} aria-hidden="true" /> A
          </button>
          <span>{fontSize}</span>
          <button type="button" onClick={() => onFontSizeChange(1)} disabled={fontSize >= 32} aria-label="تكبير الخط">
            A <Plus size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className={styles.bookPages}>
        <div className={styles.bookPage} data-page="matn">
          <div className={styles.pageNumber} aria-hidden="true">المتن</div>
          <p className={styles.matnText} dir="rtl" lang="ar">{activeSample.textAr}</p>
        </div>
        <div className={styles.bookPage} data-page="isnad">
          <div className={styles.pageNumber} aria-hidden="true">الإسناد</div>
          <IsnadChain
            narrator={activeSample.narratorAr}
            collection={collection.nameAr}
          />
        </div>
      </div>

      <div className={styles.bookFooter}>
        <p className={styles.provenance}>
          <strong>المراجعة التحريرية:</strong> {activeSample.editorialReviewStatus} ·
          <strong>المنشأ:</strong> {activeSample.provenance}
        </p>
        <p className={styles.provenance}>
          <strong>موضوع سيرة مرتبط:</strong> {activeSample.relatedSeerahTopic ?? "غير مذكور"} ·
          <strong>آية قرآنية:</strong> {activeSample.relatedQuranAyah ?? "غير مذكورة"}
        </p>

        <div className={styles.seerahLinks}>
          <strong>روابط السيرة النبوية (مؤكدة من القاعدة):</strong>
          {links.length > 0 ? (
            <ul>
              {links.map((link) => (
                <li key={link.eventId}>
                  <Link href={link.href}>{link.titleAr}</Link>
                  <span>{link.noteAr}</span>
                </li>
              ))}
            </ul>
          ) : (
            <span className={styles.noLinks}>لا روابط سيرة مؤكدة لهذا السجل.</span>
          )}
        </div>
      </div>
    </article>
  );
}

function WelcomeBook({ collection, samples }: { collection: HadithCollection; samples: HadithRecord[] }) {
  return (
    <div className={styles.welcomeBook} data-visual="hadith-welcome-book">
      <div className={styles.welcomeCover}>
        <ShieldCheck size={48} aria-hidden="true" />
        <h2>{collection.nameAr}</h2>
        <p>{collection.descriptionAr}</p>
      </div>
      <div className={styles.welcomeContent}>
        <div className={styles.welcomeStat}>
          <strong>{collection.totalHadithCount.toLocaleString("ar-EG")}</strong>
          <span>حديثاً في المصنف الكامل</span>
        </div>
        <div className={styles.welcomeStat}>
          <strong>{samples.length}</strong>
          <span>عينات تطوير محلية متاحة للقراءة</span>
        </div>
        <p className={styles.welcomeNote}>
          اضغط على أي سجل في القائمة لفتح قاعة القراءة. كل نص مُرفق بدرجة، راوٍ، مصدر، وتنبيه واضح:
          <strong>هذه عينات تطويرية قيد المراجعة — ليست متنًا إنتاجيًا مكتملًا.</strong>
        </p>
        <Link href="/library" className={styles.welcomeLink}>
          <BookOpen size={16} aria-hidden="true" /> استكشف كتالوج المكتبة الكامل
        </Link>
      </div>
    </div>
  );
}

function NoteOverlay({
  activeSample,
  noteDraft,
  onNoteDraftChange,
  noteOpen,
  onCloseNote,
  onSaveRecordNote,
}: {
  activeSample: HadithRecord | null;
  noteDraft: string;
  onNoteDraftChange: (value: string) => void;
  noteOpen: boolean;
  onCloseNote: () => void;
  onSaveRecordNote: () => void;
}) {
  if (!noteOpen || !activeSample) return null;

  return (
    <div className={styles.noteOverlay} onClick={onCloseNote} role="dialog" aria-modal="true" aria-labelledby="note-title">
      <div className={styles.noteCard} onClick={(e) => e.stopPropagation()}>
        <h3 id="note-title">ملاحظة دراسية</h3>
        <textarea
          aria-label="ملاحظة دراسية"
          value={noteDraft}
          onChange={(e) => onNoteDraftChange(e.target.value)}
          placeholder="اكتب ملاحظتك هنا... ستحفظ مع نص الحديث المرجعي."
          rows={6}
        />
        <div className={styles.noteActions}>
          <button type="button" className={styles.btnGhost} onClick={onCloseNote}>إلغاء</button>
          <button type="button" className={styles.btnPrimary} onClick={onSaveRecordNote}>حفظ الملاحظة</button>
        </div>
      </div>
    </div>
  );
}

export function HadithCollectionHall({ collection, samples, onClose }: Props) {
  const recordReadingProgress = useInstitution((state) => state.recordReadingProgress);
  const addNote = useInstitution((state) => state.addNote);
  const [initialPreferences] = useState(() => safeReadPreferences(collection.id));

  const [q, setQ] = useState("");
  const [bookmarkFilter, setBookmarkFilter] = useState<"all" | "saved">("all");
  const [gradeFilter, setGradeFilter] = useState<"all" | "sahih" | "hasan" | "other">("all");
  const [activeSample, setActiveSample] = useState<HadithRecord | null>(() =>
    samples.find((sample) => sample.id === initialPreferences.lastSampleId) ?? null,
  );
  const [fontSize, setFontSize] = useState(() =>
    Math.min(32, Math.max(16, initialPreferences.fontSize ?? 20)),
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bookmarks, setBookmarks] = useState<string[]>(() => safeReadBookmarks());
  const [matnCopy, setMatnCopy] = useState<"idle" | "copied" | "error">("idle");
  const [linkCopy, setLinkCopy] = useState<"idle" | "copied" | "error">("idle");
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const studyRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filteredSamples = useMemo(() => {
    let base = samples;
    if (q) base = searchSamples(q, collection.id);
    if (bookmarkFilter === "saved") base = base.filter((s) => bookmarks.includes(s.id));
    if (gradeFilter !== "all") {
      base = base.filter((s) => {
        const g = s.gradeAr;
        if (gradeFilter === "sahih") return g.includes("صحيح");
        if (gradeFilter === "hasan") return g.includes("حسن");
        return !g.includes("صحيح") && !g.includes("حسن");
      });
    }
    return base;
  }, [samples, q, bookmarkFilter, gradeFilter, bookmarks]);

  const activeBookmarked = activeSample ? bookmarks.includes(activeSample.id) : false;
  const activeIndex = activeSample ? filteredSamples.findIndex((sample) => sample.id === activeSample.id) : -1;

  useEffect(() => {
    try {
      localStorage.setItem(
        `hadith-reader-preferences-v1:${collection.id}`,
        JSON.stringify({ fontSize, lastSampleId: activeSample?.id ?? null }),
      );
    } catch {
      // Reading remains fully functional when storage is unavailable.
    }
  }, [activeSample?.id, collection.id, fontSize]);

  useEffect(() => {
    if (!activeSample) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const index = filteredSamples.findIndex((sample) => sample.id === activeSample.id);
      const next = filteredSamples[index + (event.key === "ArrowLeft" ? 1 : -1)];
      if (!next) return;
      event.preventDefault();
      setActiveSample(next);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeSample, filteredSamples]);

  function goRelative(delta: number) {
    const index = filteredSamples.findIndex((sample) => sample.id === activeSample?.id);
    const next = filteredSamples[index + delta];
    if (next) setActiveSample(next);
  }

  useEffect(() => {
    if (!activeSample) return;
    recordReadingProgress({
      id: `hadith:${collection.id}:${activeSample.id}`,
      surface: "hadith",
      path: `/hadith?collection=${collection.id}&sample=${activeSample.id}`,
      titleAr: `دار ${collection.nameAr}`,
      titleEn: `${collection.nameEn} Hall`,
      locationAr: `${collection.nameAr} · حديث رقم ${activeSample.hadithNumber}`,
      locationEn: `${collection.nameEn} · Hadith ${activeSample.hadithNumber}`,
      completed: null,
      total: null,
      unitAr: "حديثًا",
      unitEn: "records",
    });
  }, [activeSample, collection, recordReadingProgress]);

  const toggleBookmark = () => {
    if (!activeSample) return;
    const next = activeBookmarked
      ? bookmarks.filter((id) => id !== activeSample.id)
      : [...bookmarks, activeSample.id];
    setBookmarks(next);
    try {
      localStorage.setItem(BOOKMARK_KEY, JSON.stringify(next));
    } catch { /* in-memory only */ }
  };

  const copyMatn = async () => {
    if (!activeSample) return;
    setMatnCopy("idle");
    const ok = await copyTextToClipboard(buildHadithShareText(activeSample, collection.nameAr));
    setMatnCopy(ok ? "copied" : "error");
  };

  const copyLink = async () => {
    if (!activeSample) return;
    setLinkCopy("idle");
    let absolute = buildHadithDeepLink(activeSample.id, collection.id);
    try { absolute = new URL(absolute, window.location.href).toString(); } catch { /* keep relative */ }
    const ok = await copyTextToClipboard(absolute);
    setLinkCopy(ok ? "copied" : "error");
  };

  const saveRecordNote = () => {
    if (!activeSample) return;
    const body = noteDraft.trim();
    if (!body) return;
    addNote(
      `${collection.nameAr} · حديث ${activeSample.hadithNumber}`,
      `${body}\n\n${buildHadithShareText(activeSample, collection.nameAr)}`,
    );
    setNoteDraft("");
    setNoteOpen(false);
  };

  return (
    <div className={styles.hall} data-collection={collection.id} data-visual="hadith-collection-hall">
      <header className={styles.hallHeader}>
        <button
          type="button"
          className={styles.mobileMenu}
          onClick={() => setSidebarOpen((value) => !value)}
          aria-expanded={sidebarOpen}
          aria-controls="hadith-hall-sidebar"
          aria-label={sidebarOpen ? "إغلاق فهرس السجلات" : "فتح فهرس السجلات"}
        >
          {sidebarOpen ? <ArrowLeft size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
        </button>
        <button type="button" className={styles.backBtn} onClick={onClose} aria-label="العودة للكتب">
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <div className={styles.hallIdentity}>
          <ShieldCheck size={22} aria-hidden="true" className={styles.hallSeal} />
          <div>
            <h1>{collection.nameAr}</h1>
            <p className={styles.hallCompiler}>{collection.compiler} (ت {collection.deathHijri}هـ)</p>
          </div>
        </div>
        <div className={styles.hallMeta}>
          <span className={styles.hallStat}><Star size={14} aria-hidden="true" /> {collection.totalHadithCount.toLocaleString("ar-EG")} حديثاً — عدد ببليوغرافي</span>
          <span className={styles.hallStat}><BookOpen size={14} aria-hidden="true" /> {samples.length} عينات تطوير محلية</span>
        </div>
      </header>

      <div className={styles.hallBody}>
        <aside
          id="hadith-hall-sidebar"
          className={`${styles.hallSidebar} ${sidebarOpen ? styles.hallSidebarOpen : ""}`}
          ref={listRef}
          aria-label="سجلات القاعة"
        >
          <div className={styles.searchBar}>
            <Search size={16} aria-hidden="true" />
            <label htmlFor="hall-search" style={VISUALLY_HIDDEN_LABEL_STYLE}>البحث داخل القاعة</label>
            <input
              id="hall-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`ابحث في ${collection.nameAr}: النص، الراوي، الباب، رقم الحديث...`}
            />
          </div>

          <div className={styles.filterChips} role="group" aria-label="تصفية السجلات">
            <button type="button" className={bookmarkFilter === "saved" ? styles.chipOn : ""} onClick={() => setBookmarkFilter("saved")}>
              <Bookmark size={13} aria-hidden="true" /> المحفوظة ({bookmarks.filter((id) => samples.some((s) => s.id === id)).length})
            </button>
            <button type="button" className={gradeFilter === "sahih" ? styles.chipOn : ""} onClick={() => setGradeFilter("sahih")}>
              <ShieldCheck size={13} aria-hidden="true" /> الصحيح
            </button>
            <button type="button" className={gradeFilter === "hasan" ? styles.chipOn : ""} onClick={() => setGradeFilter("hasan")}>
              <GraduationCap size={13} aria-hidden="true" /> الحسن
            </button>
            <button type="button" className={gradeFilter === "other" ? styles.chipOn : ""} onClick={() => setGradeFilter("other")}>
              <Tag size={13} aria-hidden="true" /> غيرها
            </button>
            <button type="button" className={styles.chipReset} onClick={() => { setQ(""); setBookmarkFilter("all"); setGradeFilter("all"); }}>
              <RotateCcw size={13} aria-hidden="true" /> إعادة تعيين
            </button>
          </div>

          <div className={styles.sampleList}>
            {filteredSamples.length === 0 ? (
              <p className={styles.emptyState}>لا سجلات مطابقة للتصفية الحالية.</p>
            ) : (
              filteredSamples.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  className={`${styles.sampleItem} ${activeSample?.id === sample.id ? styles.sampleActive : ""} ${bookmarks.includes(sample.id) ? styles.sampleBookmarked : ""}`}
                  onClick={() => {
                    setActiveSample(sample);
                    setSidebarOpen(false);
                    studyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  aria-pressed={activeSample?.id === sample.id}
                >
                  <span className={styles.sampleNumber}>حديث {sample.hadithNumber}</span>
                  <span className={styles.sampleBook}>{sample.bookNameAr}</span>
                  <span className={styles.sampleChapter}>{sample.chapterNameAr}</span>
                  <span className={styles.sampleGrade}>{sample.gradeAr}</span>
                  {bookmarks.includes(sample.id) && <BookmarkCheck size={12} aria-hidden="true" className={styles.bookmarkIcon} />}
                </button>
              ))
            )}
          </div>
        </aside>

        <main className={styles.hallMain} ref={studyRef} aria-label="قاعة القراءة">
          {activeSample ? (
            <ReadingBook
              key={activeSample.id}
              collection={collection}
              activeSample={activeSample}
              activeBookmarked={activeBookmarked}
              matnCopy={matnCopy}
              linkCopy={linkCopy}
              fontSize={fontSize}
              onFontSizeChange={(delta) => setFontSize((value) => Math.min(32, Math.max(16, value + delta)))}
              position={Math.max(0, activeIndex)}
              total={filteredSamples.length}
              onPrevious={() => goRelative(-1)}
              onNext={() => goRelative(1)}
              onToggleBookmark={toggleBookmark}
              onCopyMatn={copyMatn}
              onCopyLink={copyLink}
              onNoteOpen={() => setNoteOpen(true)}
            />
          ) : (
            <WelcomeBook collection={collection} samples={samples} />
          )}
        </main>
      </div>

      <NoteOverlay
        activeSample={activeSample}
        noteDraft={noteDraft}
        onNoteDraftChange={setNoteDraft}
        noteOpen={noteOpen}
        onCloseNote={() => setNoteOpen(false)}
        onSaveRecordNote={saveRecordNote}
      />
    </div>
  );
}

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
