/**
 * IsnadThread — «خيط السند» (the golden thread of narration).
 *
 * The differentiating feature of the living-knowledge platform: every reported
 * sentence in a chapter can be traced to its book. This component renders each
 * piece of core evidence as a golden thread that opens into a record card:
 *
 *   - the source (book + compiler),
 *   - the location (book/volume/page or hadith number),
 *   - the grade and the scholars' ruling on it,
 *   - the original Arabic text,
 *   - a "خذني إلى الكتاب" (take me to the book) action that deep-links into
 *     the sources treasury (/sources?source=<sourceId>) when a governed
 *     registry entry exists for the work.
 *
 * Honesty rules (from the platform red lines):
 * - Nothing is invented: every field comes from `whoIsMuhammadData.ts`.
 * - The grade/ruling is shown exactly as recorded; `under_review` is shown as
 *   «قيد المراجعة» and never upgraded to a scholarly verdict.
 * - When no governed registry entry backs a work, the button says the record
 *   is awaiting registration rather than linking somewhere false.
 * - No depiction of any person; the thread is light, not a figure.
 */
import { useState } from "react";
import { BookOpen, ExternalLink, Link2, ScrollText, ShieldCheck } from "lucide-react";
import type { HumanityChapter } from "@/data/whoIsMuhammadData";
import { resolveIsnadSourceId } from "@/visual-golden/services/isnad-thread";
import styles from "./IsnadThread.module.css";

type Evidence = HumanityChapter["coreEvidence"][number];

const STATUS_LABELS: Record<Evidence["status"], string> = {
  verified: "موثّق",
  multiple_sourced: "متعدد المصادر",
  historically_approximate: "تقريبي تاريخيًا",
  under_review: "قيد المراجعة",
};

const STATUS_CLASS: Record<Evidence["status"], string> = {
  verified: styles.statusVerified,
  multiple_sourced: styles.statusMultiple,
  historically_approximate: styles.statusApproximate,
  under_review: styles.statusReview,
};

export function IsnadThread({ chapter }: { chapter: HumanityChapter }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="isnad-thread" className={styles.thread} data-visual="isnad-thread" aria-label="خيط السند">
      <header className={styles.threadHead}>
        <h3 className={styles.threadTitle}>
          <Link2 size={16} aria-hidden /> خيط السند
        </h3>
        <p className={styles.threadLead}>
          كل خبر له طريق يعود إلى أصله. المس أي خيط ليظهر كتابه وموضعه ودرجته.
        </p>
      </header>

      <ol className={styles.threads} aria-label={`أدلة الفصل ${chapter.order}`}>
        {chapter.coreEvidence.map((evidence, index) => {
          const isOpen = openIndex === index;
          const sourceId = resolveIsnadSourceId(evidence);
          const treasuryHref = sourceId ? `/sources?source=${encodeURIComponent(sourceId)}` : null;
          return (
            <li key={index} className={`${styles.threadItem} ${isOpen ? styles.threadItemOpen : ""}`}>
              <button
                type="button"
                className={styles.threadButton}
                onClick={() => setOpenIndex(isOpen ? null : index)}
                aria-expanded={isOpen}
                data-isnad-evidence={index}
              >
                <span className={styles.threadKnot} aria-hidden />
                <span className={styles.threadSource}>{evidence.source}</span>
                <span className={`${styles.threadStatus} ${STATUS_CLASS[evidence.status]}`}>
                  {STATUS_LABELS[evidence.status]}
                </span>
                <span className={styles.threadCue} aria-hidden>{isOpen ? "أغلق" : "اعرض السند"}</span>
              </button>

              {isOpen ? (
                <div className={styles.threadRecord} data-isnad-record={index}>
                  <div className={styles.recordRow}>
                    <span className={styles.recordLabel}><BookOpen size={13} aria-hidden /> المصدر</span>
                    <span className={styles.recordValue}>{evidence.compilerOrWork}</span>
                  </div>
                  <div className={styles.recordRow}>
                    <span className={styles.recordLabel}><ScrollText size={13} aria-hidden /> الموضع</span>
                    <span className={styles.recordValue} dir="auto">{evidence.reference}</span>
                  </div>
                  <div className={styles.recordRow}>
                    <span className={styles.recordLabel}><ShieldCheck size={13} aria-hidden /> الحكم</span>
                    <span className={`${styles.recordValue} ${STATUS_CLASS[evidence.status]}`}>
                      {STATUS_LABELS[evidence.status]}
                      {evidence.status === "under_review"
                        ? " — بانتظار توثيقه بكتابٍ ورقمٍ محدد قبل نشره كحقيقة"
                        : ""}
                    </span>
                  </div>
                  <div className={styles.recordText}>
                    <span className={styles.recordLabel}>النص الأصلي</span>
                    <p className={styles.recordArabic} dir="rtl" lang="ar">{evidence.textAr}</p>
                    {evidence.textEn ? (
                      <p className={styles.recordEnglish} dir="ltr" lang="en">{evidence.textEn}</p>
                    ) : null}
                  </div>
                  <div className={styles.recordActions}>
                    {treasuryHref ? (
                      <a className={styles.takeToBook} href={treasuryHref} data-isnad-treasury={index}>
                        <ExternalLink size={14} aria-hidden /> خذني إلى الكتاب
                      </a>
                    ) : (
                      <span className={styles.takeToBookPending} data-isnad-treasury-pending={index}>
                        <ShieldCheck size={14} aria-hidden /> الكتاب قيد التسجيل في الخزانة — سيُفتح هنا فور اعتماده
                      </span>
                    )}
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
