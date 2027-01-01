import { useEffect, useMemo, useState } from "react";
import { Link, useRoute } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Heart,
  Link2,
  Scale,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import { SectionHead } from "@/visual-golden/components/shared/SectionHead";
import { WHO_IS_MUHAMMAD_CHAPTERS, type HumanityChapter } from "@/data/whoIsMuhammadData";
import { searchBasirah, buildLocalIndex, type BasirahRecord } from "@/visual-golden/services/basirah";
import { MishkatNoor } from "@/visual-golden/components/who-is-muhammad/MishkatNoor";
import { IsnadThread } from "@/visual-golden/components/who-is-muhammad/IsnadThread";
import { ThresholdArrival } from "@/visual-golden/components/who-is-muhammad/ThresholdArrival";
import styles from "./WhoIsMuhammadPage.module.css";

export function WhoIsMuhammadPage({ defaultChapterId }: { defaultChapterId?: string } = {}) {
  const { recordVisit } = useInstitution((state) => state);
  const [, params] = useRoute("/who-is-muhammad/:chapter");
  const [selectedEvidence, setSelectedEvidence] = useState<{ title: string; source: string } | null>(null);
  const [readChapters, setReadChapters] = useState<string[]>(() => {
    try { const raw = localStorage.getItem("who-is-muhammad-read-v1"); return raw ? JSON.parse(raw) : []; } catch { return []; }
  });
  // «المدخل»: the threshold arrival shows once per session on the landing
  // route (no :chapter param); a deep link lands straight in the journey.
  const [arrivalOpen, setArrivalOpen] = useState<boolean>(() => {
    if (params?.chapter || defaultChapterId) return false;
    try { return sessionStorage.getItem("who-is-muhammad-arrival-v1") !== "1"; } catch { return true; }
  });

  const closeArrival = () => {
    setArrivalOpen(false);
    try { sessionStorage.setItem("who-is-muhammad-arrival-v1", "1"); } catch { /* private mode */ }
  };

  const activeChapterId = params?.chapter || defaultChapterId || WHO_IS_MUHAMMAD_CHAPTERS[0].id;
  const activeChapterIndex = WHO_IS_MUHAMMAD_CHAPTERS.findIndex((c) => c.id === activeChapterId);
  const unknownChapterId = params?.chapter && activeChapterIndex === -1 ? params.chapter : null;
  const activeChapter = activeChapterIndex !== -1 ? WHO_IS_MUHAMMAD_CHAPTERS[activeChapterIndex] : WHO_IS_MUHAMMAD_CHAPTERS[0];

  const localIndex = useMemo(() => buildLocalIndex(), []);
  const relatedKnowledge = useMemo(() => {
    const key = activeChapter.titleAr.split(" ")[0];
    return searchBasirah(localIndex, key, "all").slice(0, 6);
  }, [activeChapter.titleAr, localIndex]);

  const prevChapter = activeChapterIndex > 0 ? WHO_IS_MUHAMMAD_CHAPTERS[activeChapterIndex - 1] : null;
  const nextChapter = activeChapterIndex < WHO_IS_MUHAMMAD_CHAPTERS.length - 1 ? WHO_IS_MUHAMMAD_CHAPTERS[activeChapterIndex + 1] : null;
  const totalRead = readChapters.length;
  const totalChapters = WHO_IS_MUHAMMAD_CHAPTERS.length;
  const percent = Math.round((readChapters.length / totalChapters) * 100);

  const toggleRead = (id: string) => {
    try {
      const raw = localStorage.getItem("who-is-muhammad-read-v1");
      const current: string[] = raw ? JSON.parse(raw) : [];
      const next = current.includes(id) ? current.filter((v: string) => v !== id) : [...current, id];
      localStorage.setItem("who-is-muhammad-read-v1", JSON.stringify(next));
    } catch { }
  };

  useEffect(() => {
    recordVisit("/who-is-muhammad", "من هو محمد ﷺ؟");
  }, [recordVisit]);

  return (
    <div className={styles.page} data-visual="who-is-muhammad">
      {/* «المدخل»: the silent-night threshold. An overlay on the governed page —
          it never replaces the chapters, and «تخطَّ» is available from the start. */}
      {arrivalOpen ? <ThresholdArrival onEnter={closeArrival} /> : null}

      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          {unknownChapterId && (
            <div className={styles.unknownNotice} role="status">
              الفصل المطلوب «{unknownChapterId}» غير موجود — يُعرض الفصل الأول بدلاً منه.
            </div>
          )}
          <p className={styles.kick}><Sparkles size={15} aria-hidden="true" /> مسار تعريفي جامع للإنسانية</p>
          <h1>من هو محمد بن عبد الله ﷺ؟</h1>
          <p className={styles.lead}>
            رحلة استكشافية موجهة لكل إنسان باحث عن المعرفة المجردة، تعتمد الروايات المحققة
            والمصادر الأصلية دون أي تجسيد، وتكشف سيرة نبي الرحمة في سياقها التاريخي الحقيقي.
          </p>
          <div className={styles.progressLine} role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <div className={styles.progressTrack}><span style={{ width: `${percent}%` }} /></div>
            <span>{readChapters.length} / {WHO_IS_MUHAMMAD_CHAPTERS.length} — {percent}%</span>
          </div>
        </div>
        <div className={styles.heroArt} aria-hidden>
          <img src={worldPlateForWing("seerah").plate} alt="" />
          <div className={styles.heroShade} />
        </div>
      </header>

      {/* «مشكاة النور»: the alcove walk over the same twelve governed
          chapters — light as the metaphor, no depiction, no invented text. */}
      <MishkatNoor
        chapters={WHO_IS_MUHAMMAD_CHAPTERS}
        activeChapter={activeChapter}
        readChapters={readChapters}
      />

      <main className={styles.main}>
        <div className={styles.layout}>
          {/* Chapter navigation rail */}
          <nav className={styles.chapterRail} aria-label="فصول الرحلة المعرفية">
            <header className={styles.railHeader}>
              <div className={styles.railTitle}>
                <span className={styles.railSubtitle}>فصول الرحلة المعرفية</span>
                <span className={styles.railProgress}>الفصل {activeChapter.order} من {WHO_IS_MUHAMMAD_CHAPTERS.length}</span>
              </div>
              <div className={styles.railProgressBar} role="progressbar" aria-valuenow={Math.round((activeChapter.order / WHO_IS_MUHAMMAD_CHAPTERS.length) * 100)} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${(activeChapter.order / WHO_IS_MUHAMMAD_CHAPTERS.length) * 100}%` }} />
              </div>
            </header>
            <ul className={styles.chapterList} role="list" aria-label="فصول السيرة">
              {WHO_IS_MUHAMMAD_CHAPTERS.map((ch) => {
                const isActive = ch.id === activeChapter.id;
                return (
                  <li key={ch.id}>
                    <Link
                      href={`/who-is-muhammad/${ch.id}`}
                      className={`${styles.chapterLink} ${isActive ? styles.active : ""} ${readChapters.includes(ch.id) ? styles.read : ""}`}
                      aria-current={isActive ? "page" : undefined}
                    >
                      <span className={styles.chapterNumber}>0{ch.order}</span>
                      <div className={styles.chapterInfo}>
                        <h4>{ch.titleAr}</h4>
                        <p>{ch.subtitleAr}</p>
                      </div>
                      {isActive && <span className={styles.activeIndicator} aria-hidden="true" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className={styles.railFooter}>
              <span>{WHO_IS_MUHAMMAD_CHAPTERS.length} فصلاً تعريفياً</span>
              <span className={styles.railPercent}>{Math.round((activeChapter.order / WHO_IS_MUHAMMAD_CHAPTERS.length) * 100)}%</span>
            </div>
          </nav>

          {/* Active chapter reading room */}
          <article className={styles.readingRoom} aria-labelledby="chapter-title">
            <header className={styles.roomHeader}>
              {unknownChapterId && (
                <div className={styles.unknownNotice} role="status">
                  الفصل المطلوب «{unknownChapterId}» غير موجود — يُعرض الفصل الأول بدلاً منه.
                </div>
              )}
              <div className={styles.roomHeaderTop}>
                <span className={styles.roomBadge}>الفصل {activeChapter.order} من {WHO_IS_MUHAMMAD_CHAPTERS.length}</span>
                <div className={styles.roomTags}>
                  {activeChapter.valuesHighlighted.map((val) => (
                    <span key={val} className={styles.valueChip}>{val}</span>
                  ))}
                </div>
              </div>
              <h2 id="chapter-title" className={styles.roomTitle}>{activeChapter.titleAr}</h2>
              <p className={styles.roomSubtitle}>{activeChapter.subtitleAr}</p>
              <div className={styles.roomMeta}>
                <span><BookOpen size={13} aria-hidden="true" /> {activeChapter.summaryAr.split(" ").length} كلمة تقريباً</span>
                <span><Heart size={13} aria-hidden="true" /> قراءة ميسرة</span>
                <span><Scale size={13} aria-hidden="true" /> مصادر موثقة</span>
              </div>
            </header>

            {/* Beginner/Discover summary */}
            <div className={styles.summaryCard} data-visual="chapter-summary">
              <div className={styles.summaryLabel}><Sparkles size={14} aria-hidden="true" /> الموجز الميسر (مستوى الاستكشاف)</div>
              <p>{activeChapter.summaryAr}</p>
              <p className={styles.summaryEn} dir="ltr" lang="en">{activeChapter.summaryEn}</p>
            </div>

            {/* Full narrative — each paragraph that an evidence record supports
                carries a «خيط السند» marker that opens the golden thread to
                that record. A paragraph with no evidence carries no marker. */}
            <div className={styles.narrative} data-visual="chapter-narrative">
              {activeChapter.fullNarrativeAr.split("\n\n").map((para, i) => {
                const threadEvidence = activeChapter.coreEvidence
                  .map((evidence, evidenceIndex) => ({ evidence, evidenceIndex }))
                  .filter(({ evidence }) => evidence.narrativeParagraph === i);
                return (
                  <p key={i} data-narrative-paragraph={i}>
                    {para}
                    {threadEvidence.length > 0 ? (
                      <span className={styles.narrativeThread} data-narrative-thread={i}>
                        <Link2 size={13} aria-hidden />
                        <a
                          href="#isnad-thread"
                          className={styles.narrativeThreadLink}
                          aria-label={`خيط السند: ${threadEvidence.length} من الأدلة تدعم هذه الفقرة`}
                        >
                          خيط السند ({threadEvidence.length})
                        </a>
                      </span>
                    ) : null}
                  </p>
                );
              })}
            </div>

            {/* Historical context */}
            <section className={styles.contextSection} aria-labelledby="context-title">
              <h3 id="context-title"><ShieldCheck size={14} aria-hidden="true" /> السياق التاريخي والجغرافي</h3>
              <p>{activeChapter.historicalContextAr}</p>
            </section>

            {/* Related knowledge from Basirah */}
            {relatedKnowledge.length > 0 && (
              <section className={styles.relatedSection} aria-labelledby="related-title">
                <h3 id="related-title"><BookOpen size={14} aria-hidden="true" /> معرفة ذات صلة (من بصيرة)</h3>
                <ul className={styles.relatedList}>
                  {relatedKnowledge.map((record) => (
                    <li key={record.id}>
                      <Link href={`/basirah?q=${encodeURIComponent(record.titleAr)}`}>
                        <strong>{record.titleAr}</strong>
                        <span>{record.scope}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* «خيط السند» — the golden thread: every reported sentence traced
                to its book, its location, its grade, and a way into the treasury. */}
            <IsnadThread chapter={activeChapter} />

            {/* Sources & Evidence */}
            <section className={styles.sourcesSection} aria-labelledby="sources-title">
              <h3 id="sources-title"><ShieldCheck size={14} aria-hidden="true" /> المصادر الأولية والأدلة</h3>
              <ul className={styles.sourcesList}>
                {activeChapter.coreEvidence.map((src, i) => (
                  <li key={i}>
                    <span className={styles.sourceType}>{src.source}</span>
                    <span className={styles.sourceRef}>
                      {src.compilerOrWork} — {src.reference}{" "}
                      ({src.status === "verified"
                        ? "موثّق"
                        : src.status === "multiple_sourced"
                          ? "متعدد المصادر"
                          : src.status === "historically_approximate"
                            ? "تقريبي تاريخيًا"
                            : "قيد المراجعة"})
                    </span>
                  </li>
                ))}
              </ul>
              <p className={styles.sourcesNote}>
                المصادر أعلاه هي المراجع الأولية المعتمدة في بناء هذا الفصل.
                لا يُعرض أي محتوى كحقيقة قطعية دون سند.
              </p>
            </section>

            {/* Navigation */}
            <footer className={styles.roomFooter}>
              <button
                type="button"
                className={styles.navBtn}
                onClick={() => { if (prevChapter) window.location.href = `/who-is-muhammad/${prevChapter.id}`; }}
                disabled={!prevChapter}
              >
                <ArrowRight size={16} aria-hidden="true" /> الفصل السابق
              </button>
              <div className={styles.footerProgress}>
                <span>الفصل {activeChapter.order} من {WHO_IS_MUHAMMAD_CHAPTERS.length}</span>
                <div className={styles.footerProgressBar} role="progressbar" aria-valuenow={Math.round((activeChapter.order / WHO_IS_MUHAMMAD_CHAPTERS.length) * 100)} aria-valuemin={0} aria-valuemax={100}>
                  <span style={{ width: `${(activeChapter.order / WHO_IS_MUHAMMAD_CHAPTERS.length) * 100}%` }} />
                </div>
              </div>
              <button
                type="button"
                className={styles.navBtn}
                onClick={() => { if (nextChapter) window.location.href = `/who-is-muhammad/${nextChapter.id}`; }}
                disabled={!nextChapter}
              >
                الفصل التالي <ArrowLeft size={16} aria-hidden="true" />
              </button>
            </footer>

            {/* Mark as read */}
            <div className={styles.readToggle}>
              <button
                type="button"
                className={`${styles.markBtn} ${readChapters.includes(activeChapter.id) ? "marked" : ""}`}
                onClick={() => {
                  try {
                    const raw = localStorage.getItem("who-is-muhammad-read-v1");
                    const current: string[] = raw ? JSON.parse(raw) : [];
                    const next = current.includes(activeChapter.id)
                      ? current.filter((v: string) => v !== activeChapter.id)
                      : [...current, activeChapter.id];
                    localStorage.setItem("who-is-muhammad-read-v1", JSON.stringify(next));
                  } catch { }
                }}
              >
                <Check size={14} aria-hidden="true" />
                {readChapters.includes(activeChapter.id) ? "تمت القراءة" : "علِّم كمقروء"}
              </button>
            </div>
          </article>
        </div>
      </main>
    </div>
  );
}