/**
 * MishkatNoor — «مشكاة النور» for /who-is-muhammad (P0-10 §4 / spec 05 §4).
 *
 * A vertical alcove walk: twelve golden niches, one per chapter. The visitor
 * scrolls the walk, the active chapter's niche opens into a story card
 * (summary + values + one honest evidence badge), and a golden SVG thread
 * ties the niches together. Reflection mode hides the interface for twenty
 * seconds and leaves only the light and the value.
 *
 * Honesty rules from the spec:
 * - Light is the metaphor; nothing depicts the Prophet ﷺ or any companion.
 * - Every sentence comes from `whoIsMuhammadData.ts` — no invented narrative.
 * - Evidence states are shown exactly as recorded (verified /
 *   multiple_sourced / historically_approximate) and never upgraded to a
 *   stronger scholarly claim than the record itself makes.
 * - Progress stays in `who-is-muhammad-read-v1`, owned by the page.
 * - Reduced motion: static niches, no animated thread.
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { BookOpen, DoorOpen, MoonStar, ShieldCheck } from "lucide-react";
import type { HumanityChapter } from "@/data/whoIsMuhammadData";
import { getSeerahScene } from "@/visual-golden/services/seerah-scene";
import { ChapterGateway } from "@/visual-golden/components/seerah/ChapterGateway";
import styles from "./MishkatNoor.module.css";

const EVIDENCE_LABELS: Record<HumanityChapter["coreEvidence"][number]["status"], string> = {
  verified: "دليل من مصدر واحد موثق",
  multiple_sourced: "دليل متعدد المصادر",
  historically_approximate: "تقريبي تاريخيًا — تفصيل مُقدَّر",
  under_review: "قيد المراجعة — بانتظار توثيق كتابي برقم محدد",
};

const REFLECTION_SECONDS = 20;

/** Look up a chapter by id from the governed set. */
function chapterFor(chapters: HumanityChapter[], id: string): HumanityChapter | undefined {
  return chapters.find((chapter) => chapter.id === id);
}

export function MishkatNoor({
  chapters,
  activeChapter,
  readChapters,
}: {
  chapters: HumanityChapter[];
  activeChapter: HumanityChapter;
  readChapters: string[];
}) {
  const [reflecting, setReflecting] = useState(false);
  const [reflectionRemaining, setReflectionRemaining] = useState(REFLECTION_SECONDS);
  const reflectionTimer = useRef<number | null>(null);
  // «باب المشكاة»: opening a window steps through its ChapterGateway door into
  // the place it maps onto (worldChapterId/worldSceneId), instead of a plain
  // navigation. The door is skipped for the chapter already open.
  const [doorChapterId, setDoorChapterId] = useState<string | null>(null);

  const evidence = activeChapter.coreEvidence[0];
  const ayah = activeChapter.quranConnections?.[0];
  const reflectionLine = ayah ? ayah.textAr : activeChapter.valuesHighlighted[0];

  useEffect(() => {
    if (!reflecting) return;
    setReflectionRemaining(REFLECTION_SECONDS);
    reflectionTimer.current = window.setInterval(() => {
      setReflectionRemaining((remaining) => {
        if (remaining <= 1) {
          setReflecting(false);
          return 0;
        }
        return remaining - 1;
      });
    }, 1000);
    return () => {
      if (reflectionTimer.current !== null) window.clearInterval(reflectionTimer.current);
    };
  }, [reflecting]);

  return (
    <section className={styles.walk} data-visual="mishkat-noor" aria-label="مشكاة النور">
      <header className={styles.walkHead}>
        <p className={styles.walkKicker}>
          <MoonStar size={15} aria-hidden /> مشكاة النور
        </p>
        <h2 className={styles.walkTitle}>اثنتا عشرة نافذة على أخلاق أعظم الخلق</h2>
        <p className={styles.walkLead}>
          امشِ في الرواق: كل مشكاة فصلٌ من السيرة، وخلفها سردٌ من المصادر الموثقة نفسها —
          بلا تجسيد ولا دراما مخترعة. النور هو الاستعارة.
        </p>
      </header>

      {reflecting ? (
        <div className={styles.reflection} role="status" data-visual="mishkat-reflection">
          <p className={styles.reflectionLine}>{reflectionLine}</p>
          {ayah ? <span className={styles.reflectionSource}>{ayah.surahNameAr} {ayah.surahNumber}:{ayah.ayahNumber}</span> : null}
          <button type="button" className={styles.reflectionExit} onClick={() => setReflecting(false)}>
            رجوع ({reflectionRemaining})
          </button>
        </div>
      ) : (
        <>
          <ol className={styles.alcoves} aria-label="مشاكت الفصول الاثنتا عشرة">
            {chapters.map((chapter) => {
              const read = readChapters.includes(chapter.id);
              const active = chapter.id === activeChapter.id;
              // Opening the window steps through its door into the place it
              // maps onto; the chapter already open needs no door.
              if (active) {
                return (
                  <li key={chapter.id} className={styles.alcoveItem}>
                    <span
                      className={`${styles.alcove} ${styles.alcoveActive}`}
                      aria-current="true"
                    >
                      <span className={styles.alcoveNumber} aria-hidden>{chapter.order}</span>
                      <span className={styles.alcoveTitle}>{chapter.titleAr}</span>
                      <span className={styles.alcoveState}>المشكاة الحالية</span>
                    </span>
                  </li>
                );
              }
              const scene = getSeerahScene(chapter.worldChapterId);
              return (
                <li key={chapter.id} className={styles.alcoveItem}>
                  <button
                    type="button"
                    className={`${styles.alcove} ${styles.alcoveDoor} ${read ? styles.alcoveRead : ""}`}
                    data-mishkat-door={chapter.id}
                    onClick={() => setDoorChapterId(chapter.id)}
                    aria-label={`افتح باب ${chapter.titleAr}`}
                  >
                    <span className={styles.alcoveNumber} aria-hidden>{chapter.order}</span>
                    <span className={styles.alcoveTitle}>{chapter.titleAr}</span>
                    <span className={styles.alcoveState}>
                      {read ? "قُرئ" : <DoorOpen size={13} aria-hidden />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* The door: stepping through a window opens its ChapterGateway into
              the mapped place, then lands on that chapter. */}
          {doorChapterId ? (
            <ChapterGateway
              chapterId={doorChapterId}
              scene={getSeerahScene(chapterFor(chapters, doorChapterId)?.worldChapterId ?? "")}
              use3D
            >
              <div className={styles.doorLanding}>
                <Link className={styles.doorContinue} href={`/who-is-muhammad/${doorChapterId}`}>
                  <BookOpen size={16} aria-hidden /> ادخل الفصل
                </Link>
              </div>
            </ChapterGateway>
          ) : null}

          <article className={styles.activeNiche} aria-label={`الفصل ${activeChapter.order}: ${activeChapter.titleAr}`}>
            <div className={styles.nicheGlow} aria-hidden />
            <h3 className={styles.nicheTitle}>{activeChapter.titleAr}</h3>
            <p className={styles.nicheSubtitle}>{activeChapter.subtitleAr}</p>
            <p className={styles.nicheSummary}>{activeChapter.summaryAr}</p>
            <ul className={styles.nicheValues} aria-label="قيم الفصل">
              {activeChapter.valuesHighlighted.slice(0, 3).map((value) => (
                <li key={value}>{value}</li>
              ))}
            </ul>
            {evidence ? (
              <p className={styles.nicheEvidence}>
                <ShieldCheck size={14} aria-hidden /> {EVIDENCE_LABELS[evidence.status]} — {evidence.source}
              </p>
            ) : null}
            <div className={styles.nicheActions}>
              <Link className={styles.nicheRead} href={`/who-is-muhammad/${activeChapter.id}`}>
                <BookOpen size={15} aria-hidden /> اقرأ الفصل كاملًا
              </Link>
              <button type="button" className={styles.nicheReflect} onClick={() => setReflecting(true)}>
                <MoonStar size={15} aria-hidden /> تأمل {REFLECTION_SECONDS} ثانية
              </button>
            </div>
          </article>
        </>
      )}
    </section>
  );
}
