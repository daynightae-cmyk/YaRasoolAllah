import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft,
  BookOpen,
  Copy,
  ExternalLink,
  Filter,
  GraduationCap,
  Loader2,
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
  bookmarks,
  matnCopy,
  linkCopy,
  noteOpen,
  noteDraft,
  onToggleBookmark,
  onCopyMatn,
  onCopyLink,
  onNoteOpen,
  onSaveRecordNote,
  onCloseNote,
}: {
  collection: HadithCollection;
  activeSample: HadithRecord;
  activeBookmarked: boolean;
  bookmarks: string[];
  matnCopy: "idle" | "copied" | "error";
  linkCopy: "idle" | "copied" | "error";
  noteOpen: boolean;
  noteDraft: string;
  onToggleBookmark: () => void;
  onCopyMatn: () => void;
  onCopyLink: () => void;
  onNoteOpen: () => void;
  onSaveRecordNote: () => void;
  onCloseNote: () => void;
}) {
  const links = useMemo(() => establishedSeerahLinks(activeSample.id), [activeSample.id]);

  return (
    <article className={styles.readingBook} data-visual="hadith-reading-book">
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
  noteOpen,
  onCloseNote,
  onSaveRecordNote,
}: {
  activeSample: HadithRecord | null;
  noteDraft: string;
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
          value={noteDraft}
          onChange={(e) => { /* handled by parent */ }}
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

  const [q, setQ] = useState("");
  const [bookmarkFilter, setBookmarkFilter] = useState<"all" | "saved">("all");
  const [gradeFilter, setGradeFilter] = useState<"all" | "sahih" | "hasan" | "other">("all");
  const [activeSample, setActiveSample] = useState<HadithRecord | null>(null);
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

  useEffect(() => {
    if (!activeSample) return;
    recordReadingProgress({
      id: `hadith:${collection.id}:${activeSample.id}`,
      surface: "hadith",
      path: `/hadith?collection=${collection.id}&sample=${activeSample.id}`,
      titleAr: `دار ${collection.nameAr}`,
      titleEn: `${collection.nameEn} Hall`,
      locationAr: `${collection.nameAr} · حديث رقم {activeSample.hadithNumber}`,
      locationEn: `${collection.nameEn} · Hadith {activeSample.hadithNumber}`,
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
        <aside className={styles.hallSidebar} ref={listRef} aria-label="سجلات القاعة">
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
                  onClick={() => { setActiveSample(sample); studyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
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
              collection={collection}
              activeSample={activeSample}
              activeBookmarked={activeBookmarked}
              bookmarks={bookmarks}
              matnCopy={matnCopy}
              linkCopy={linkCopy}
              noteOpen={noteOpen}
              noteDraft={noteDraft}
              onToggleBookmark={toggleBookmark}
              onCopyMatn={copyMatn}
              onCopyLink={copyLink}
              onNoteOpen={() => setNoteOpen(true)}
              onSaveRecordNote={saveRecordNote}
              onCloseNote={() => setNoteOpen(false)}
            />
          ) : (
            <WelcomeBook collection={collection} samples={samples} />
          )}
        </main>
      </div>

      <NoteOverlay
        activeSample={activeSample}
        noteDraft={noteDraft}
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
