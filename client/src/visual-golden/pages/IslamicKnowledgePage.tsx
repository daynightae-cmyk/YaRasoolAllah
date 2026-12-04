import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  BookOpen,
  GraduationCap,
  Search,
  ShieldCheck,
  Star,
  Tag,
  Target,
  BookMarked,
  Sparkles,
  Filter,
  Scale,
  Heart,
  ExternalLink,
  Check,
} from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";
import {
  ISLAMIC_KNOWLEDGE_DATA,
  ISLAMIC_KNOWLEDGE_PENDING_REVIEW,
  ISLAMIC_KNOWLEDGE_COUNTS,
  ISLAMIC_KNOWLEDGE_PROVENANCE,
  type KnowledgeItem,
} from "@/data/islamicKnowledgeData";
import {
  ALL_ISLAMIC_CONTENT,
  ISLAMIC_CONTENT_DISCLOSURE,
  type IslamicContentItem,
} from "@/data/islamicContent";
import styles from "./IslamicKnowledgePage.module.css";

const CATEGORIES = [
  { id: "all", label: "الكل", icon: BookOpen },
  { id: "aqeedah", label: "العقيدة", icon: ShieldCheck },
  { id: "fiqh", label: "الفقه", icon: Scale },
  { id: "hadith", label: "الحديث", icon: BookMarked },
  { id: "quran", label: "القرآن", icon: BookOpen },
  { id: "seerah", label: "السيرة", icon: Target },
  { id: "ethics", label: "الأخلاق والآداب", icon: Heart },
  { id: "worship", label: "العبادات", icon: Star },
  { id: "pillars", label: "الأركان", icon: Star },
  { id: "knowledge", label: "معرفة إسلامية", icon: GraduationCap },
] as const;

type CategoryId = typeof CATEGORIES[number]["id"];

function mapToKnowledgeItem(item: IslamicContentItem): KnowledgeItem {
  return {
    id: item.id,
    title: item.titleAr,
    description: item.summaryAr,
    category: item.category,
    difficulty: item.difficulty,
    readTime: item.readTimeMinutes,
    tags: item.tags,
    content: item.contentAr,
    relatedTopics: item.relatedIds,
    sourceIds: [item.source],
    reviewStatus: item.reviewStatus === "verified" ? "reviewed" : "pending_review",
    reviewNote: item.reviewNote ?? "",
  };
}

const verifiedItems = ALL_ISLAMIC_CONTENT.filter((i) => i.reviewStatus === "verified").map(mapToKnowledgeItem);
const pendingItems = ISLAMIC_KNOWLEDGE_PENDING_REVIEW;
const KNOWLEDGE_ITEMS: KnowledgeItem[] = [...verifiedItems, ...pendingItems];

export function IslamicKnowledgePage() {
  const { recordVisit } = useInstitution((state) => state);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("all");
  const [selectedItem, setSelectedItem] = useState<KnowledgeItem | null>(null);
  const [readItems, setReadItems] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("islamic-knowledge-read-v1");
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  });

  useEffect(() => {
    recordVisit("/islamic-knowledge", "المعرفة الإسلامية");
  }, [recordVisit]);

  const filteredItems = useMemo(() =>
    KNOWLEDGE_ITEMS.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) return false;
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    }),
    [selectedCategory, searchQuery]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of KNOWLEDGE_ITEMS) counts[item.category] = (counts[item.category] ?? 0) + 1;
    return counts;
  }, []);

  const totalRead = readItems.length;
  const totalItems = KNOWLEDGE_ITEMS.length;
  const percent = totalItems > 0 ? Math.round((totalRead / totalItems) * 100) : 0;

  const toggleRead = (id: string) => {
    setReadItems((current) => {
      const next = current.includes(id)
        ? current.filter((v) => v !== id)
        : [...current, id];
      try { localStorage.setItem("islamic-knowledge-read-v1", JSON.stringify(next)); } catch { }
      return next;
    });
  };

  return (
    <div className={styles.page} data-visual="islamic-knowledge">
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kick}><ShieldCheck size={15} aria-hidden="true" /> موسوعة المعرفة الإسلامية</p>
          <h1>المعرفة الإسلامية الشاملة</h1>
          <p className={styles.lead}>
            فهرس المعرفة الإسلامية الموثقة — موادّ تُعرض مع مصدرها وحالة مراجعتها بوضوح.
            لا يُعرض أي عنصر كحقيقة قطعية ما لم يحمل حالة "موثق · مصدر مذكور".
          </p>
          <div className={styles.disclosure} data-visual="review-disclosure">
            <p className={styles.disclosureHead}>حالة المحتوى</p>
            <p>
              مواد منشورة بعد المراجعة: <b>{ISLAMIC_KNOWLEDGE_COUNTS.published}</b> ·
              مسودات موروثة بانتظار المراجعة: <b>{ISLAMIC_KNOWLEDGE_COUNTS.pendingReview}</b> ·
              {ISLAMIC_KNOWLEDGE_PROVENANCE.note}
            </p>
          </div>
          <div className={styles.progressLine} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <div className={styles.progressTrack}><span style={{ width: `${percent}%` }} /></div>
            <span>{totalRead} / {totalItems} — {percent}%</span>
          </div>
        </div>
        <div className={styles.heroArt} aria-hidden>
          <img src={worldPlateForWing("library").plate} alt="" />
          <div className={styles.heroShade} />
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.toolbar}>
          <div className={styles.searchBox}>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث في المعرفة الإسلامية: العنوان، الوصف، الوسوم..."
              aria-label="البحث في المعرفة الإسلامية"
            />
          </div>
          <div className={styles.categoryChips} role="group" aria-label="تصفية حسب التصنيف">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`${styles.chip} ${selectedCategory === cat.id ? styles.chipActive : ""}`}
                onClick={() => setSelectedCategory(cat.id)}
                aria-pressed={selectedCategory === cat.id}
              >
                <cat.icon size={14} aria-hidden="true" />
                {cat.label}
                <span className={styles.chipCount}>{categoryCounts[cat.id] ?? 0}</span>
              </button>
            ))}
          </div>
        </div>

        <section className={styles.itemsGrid} aria-label="مواد المعرفة">
          {filteredItems.length === 0 ? (
            <p className={styles.empty}>لا توجد مواد مطابقة للتصفية الحالية.</p>
          ) : (
            filteredItems.map((item) => (
              <article
                key={item.id}
                className={`${styles.itemCard} ${item.reviewStatus === "pending_review" ? styles.pending : ""} ${readItems.includes(item.id) ? styles.read : ""} ${styles[item.difficulty]}`}
                onClick={() => setSelectedItem(item)}
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedItem(item); }}}
              >
                <header className={styles.itemHeader}>
                  <span className={`${styles.statusBadge} ${item.reviewStatus === "pending_review" ? styles.pendingBadge : styles.reviewedBadge}`}>
                    {item.reviewStatus === "pending_review" ? "مسودة / قيد المراجعة" : "موثق · مصدر مذكور"}
                  </span>
                  <span className={`${styles.difficultyBadge} ${styles[item.difficulty]}`}>
                    {item.difficulty === "beginner" ? "مبتدئ" : item.difficulty === "intermediate" ? "متوسط" : "متقدم"}
                  </span>
                </header>
                <h3 className={styles.itemTitle}>{item.title}</h3>
                <p className={styles.itemDesc}>{item.description}</p>
                <div className={styles.itemMeta}>
                  <span><BookOpen size={12} aria-hidden="true" /> {item.readTime} دقيقة</span>
                  <span><Tag size={12} aria-hidden="true" /> {item.category}</span>
                </div>
                <footer className={styles.itemFooter}>
                  <span className={readItems.includes(item.id) ? styles.readBadge : styles.unreadBadge}>
                    {readItems.includes(item.id) ? "✓ قرئت" : "اقرأ"}
                  </span>
                  <div className={styles.tagList}>
                    {item.tags.slice(0, 3).map((t, i) => <span key={i} className={styles.tag}>{t}</span>)}
                  </div>
                </footer>
              </article>
            ))
          )}
        </section>

        <section className={styles.noteSection}>
          <p className={styles.note}>
            <ShieldCheck size={14} aria-hidden="true" />
            <strong>أمانة علمية:</strong> {ISLAMIC_CONTENT_DISCLOSURE.honesty}
          </p>
        </section>
      </main>

      {selectedItem && (
        <div className={styles.overlay} onClick={() => setSelectedItem(null)} role="dialog" aria-modal="true" aria-labelledby="item-detail-title">
          <article className={styles.detailCard}>
            <header className={styles.detailHeader}>
              <div className={styles.detailBadges}>
                <span className={`${styles.statusBadge} ${selectedItem.reviewStatus === "pending_review" ? styles.pendingBadge : styles.reviewedBadge}`}>
                  {selectedItem.reviewStatus === "pending_review" ? "مسودة / قيد المراجعة" : "موثق · مصدر مذكور"}
                </span>
                <span className={`${styles.difficultyBadge} ${styles[selectedItem.difficulty]}`}>
                  {selectedItem.difficulty === "beginner" ? "مبتدئ" : selectedItem.difficulty === "intermediate" ? "متوسط" : "متقدم"}
                </span>
              </div>
              <h2 id="item-detail-title" className={styles.detailTitle}>{selectedItem.title}</h2>
              <button type="button" className={styles.closeBtn} onClick={() => setSelectedItem(null)} aria-label="إغلاق">✕</button>
            </header>

            <div className={styles.detailContent}>
              <section className={styles.detailSection}>
                <h3><BookOpen size={14} aria-hidden="true" /> المحتوى</h3>
                <div className={styles.detailText}>
                  {selectedItem.content.split("\n\n").map((para, i) => <p key={i}>{para}</p>)}
                </div>
              </section>

              <section className={styles.detailSection}>
                <h3><Target size={14} aria-hidden="true" /> المواضيع ذات الصلة</h3>
                <ul>
                  {selectedItem.relatedTopics.map((t, i) => <li key={i}>{t}</li>)}
                </ul>
              </section>

              <section className={styles.detailSection}>
                <h3><ShieldCheck size={14} aria-hidden="true" /> المصادر والمراجعة</h3>
                <p className={styles.sourceRef}>المصدر: {selectedItem.sourceIds.join(", ")}</p>
                <p className={styles.reviewNote}>{selectedItem.reviewNote}</p>
              </section>
            </div>

            <footer className={styles.detailFooter}>
              <button
                type="button"
                className={`${styles.markBtn} ${readItems.includes(selectedItem.id) ? styles.marked : ""}`}
                onClick={() => toggleRead(selectedItem.id)}
              >
                <Check size={14} aria-hidden="true" />
                {readItems.includes(selectedItem.id) ? "تمت القراءة" : "علِّم كمقروء"}
              </button>
            </footer>
          </article>
        </div>
      )}
    </div>
  );
}