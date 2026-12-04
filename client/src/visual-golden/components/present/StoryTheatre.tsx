import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  Link2,
  Volume2,
  VolumeX,
  BookOpen,
  Clock3,
  Minus,
  Plus,
  Sparkles,
  Compass,
  PencilLine,
  Search,
} from "lucide-react";
import type { KidsAdaptationSource } from "@/visual-golden/services/kids";
import { kidsReviewStatusLabel } from "@/visual-golden/services/kids";
import {
  KIDS_ART_DIRECTIONS,
  KIDS_NARRATIVE_KIND_LABELS,
  type KidsStoryActivityKind,
  type KidsStoryContent,
} from "@shared/kids-stories";
import styles from "./present.module.css";

interface Props {
  title: string;
  en?: string;
  image: string;
  content: KidsStoryContent;
  ageBand?: string;
  readingLevelLabel?: string;
  minutesLabel?: string;
  wordCount?: number;
  adaptationLabel?: string;
  editorialStatus?: string;
  reviewStatus?: string;
  depictionPolicy?: string;
  sourceCount?: number;
  sources?: KidsAdaptationSource[];
  position?: { index: number; total: number };
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
}

const FONT_KEY = "yra-kids-reader-font-v1";
const POS_KEY = "yra-kids-reader-pos-v1";
const FONT_STEPS = [0.95, 1.05, 1.18, 1.32, 1.48];

const ACTIVITY_META: Record<KidsStoryActivityKind, { labelAr: string; icon: typeof Search }> = {
  notice: { labelAr: "لاحظ", icon: Search },
  think: { labelAr: "فكّر", icon: Compass },
  make: { labelAr: "اصنع", icon: PencilLine },
};

function readFontStep(): number {
  if (typeof window === "undefined") return 1;
  const raw = Number.parseInt(window.localStorage.getItem(FONT_KEY) ?? "", 10);
  return Number.isInteger(raw) && raw >= 0 && raw < FONT_STEPS.length ? raw : 1;
}

function readPositions(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(POS_KEY) ?? "{}") as Record<string, unknown>;
    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 1) result[key] = value;
    }
    return result;
  } catch {
    return {};
  }
}

export function StoryTheatre({
  title,
  en,
  image,
  content,
  ageBand,
  readingLevelLabel,
  minutesLabel,
  wordCount,
  adaptationLabel,
  editorialStatus,
  reviewStatus,
  depictionPolicy,
  sourceCount,
  sources,
  position,
  onPrevious,
  onNext,
  onClose,
}: Props) {
  const [open, setOpen] = useState(false);
  const [fontStep, setFontStep] = useState<number>(() => readFontStep());
  const [progress, setProgress] = useState(0);
  const [resumeAvailable, setResumeAvailable] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [arabicVoiceReady, setArabicVoiceReady] = useState(false);
  const [speechError, setSpeechError] = useState(false);

  const shellRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const lastSaveRef = useRef(0);
  const progressRef = useRef(0);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const t = requestAnimationFrame(() => setOpen(true));
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (e.key === "Tab") {
        const root = shellRef.current;
        if (!root) return;
        const focusables = root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(t);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  // Restore the reader to where this device left off — a real measured ratio,
  // not a claim of completed reading.
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const saved = readPositions()[title];
    if (saved && saved > 0.01) {
      requestAnimationFrame(() => {
        shell.scrollTop = saved * Math.max(1, shell.scrollHeight - shell.clientHeight);
        progressRef.current = Math.min(100, Math.round(saved * 100));
        setProgress(progressRef.current);
        setResumeAvailable(true);
      });
    } else {
      shell.scrollTop = 0;
      progressRef.current = 0;
      setProgress(0);
      setResumeAvailable(false);
    }
  }, [title]);

  const handleScroll = useCallback(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const max = Math.max(1, shell.scrollHeight - shell.clientHeight);
    const ratio = Math.min(1, Math.max(0, shell.scrollTop / max));
    const percent = Math.round(ratio * 100);
    if (percent !== progressRef.current) {
      progressRef.current = percent;
      setProgress(percent);
    }
    const now = Date.now();
    if (now - lastSaveRef.current < 400) return;
    lastSaveRef.current = now;
    try {
      const positions = readPositions();
      positions[title] = ratio;
      window.localStorage.setItem(POS_KEY, JSON.stringify(positions));
    } catch {
      // Storage can be disabled; reading still works, only resume is skipped.
    }
  }, [title]);

  const changeFont = (direction: -1 | 1) => {
    setFontStep((current) => {
      const next = Math.min(FONT_STEPS.length - 1, Math.max(0, current + direction));
      try {
        window.localStorage.setItem(FONT_KEY, String(next));
      } catch {
        // Ignore storage failures; the control still works for this session.
      }
      return next;
    });
  };

  // Accessible read-aloud: the device's own speech engine reads the SAME
  // governed text shown on screen - never a generated recording. Strictly
  // opt-in (no autoplay), stops on close, and degrades to a visible note when
  // the device offers no Arabic-capable voice. Some engines load voices
  // asynchronously, so we watch voiceschanged too.
  useEffect(() => {
    if (!("speechSynthesis" in window)) {
      setSpeechSupported(false);
      return;
    }
    setSpeechSupported(true);
    const synth = window.speechSynthesis;
    const detect = () => {
      setArabicVoiceReady(synth.getVoices().some((voice) => voice.lang.toLowerCase().startsWith("ar")));
    };
    detect();
    synth.addEventListener?.("voiceschanged", detect);
    return () => {
      synth.removeEventListener?.("voiceschanged", detect);
      synth.cancel();
      setSpeaking(false);
    };
  }, []);

  // A different story stops any ongoing reading - voice never bleeds across items.
  useEffect(() => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
    setSpeechError(false);
  }, [title]);

  const readAloudText = [title, ...content.scenes.map((scene) => `${scene.headingAr}. ${scene.bodyAr}`)].join(". ");

  const toggleReadAloud = () => {
    if (!speechSupported || !arabicVoiceReady) return;
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    setSpeechError(false);
    const utterance = new SpeechSynthesisUtterance(readAloudText);
    utterance.lang = "ar";
    const arabicVoice = synth.getVoices().find((voice) => voice.lang.toLowerCase().startsWith("ar"));
    if (!arabicVoice) {
      // The voice list changed under us - stay honest rather than mispronounce.
      setArabicVoiceReady(false);
      return;
    }
    utterance.voice = arabicVoice;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => {
      setSpeaking(false);
      setSpeechError(true);
    };
    synth.cancel();
    synth.speak(utterance);
    setSpeaking(true);
  };

  const artDirection = KIDS_ART_DIRECTIONS[content.illustration.direction];
  const narrativeKind = KIDS_NARRATIVE_KIND_LABELS[content.narrativeKind];

  return createPortal(
    <div
      ref={shellRef}
      className={`${styles.theatre} ${open ? styles.theatreOpen : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} — حكاية للقراءة`}
      onScroll={handleScroll}
      data-reader-level={content.readingLevel}
    >
      <div className={styles.curtain} aria-hidden>
        <div className={styles.curtainL} />
        <div className={styles.curtainR} />
      </div>

      <div className={styles.readerShell}>
        <header className={styles.readerTop}>
          <div className={styles.readerTopLine}>
            <span className={styles.readerKicker}>
              <BookOpen size={15} aria-hidden="true" /> حكاية من واحة الأطفال
            </span>
            <span className={styles.readerProgressLabel}>
              {progress}% مقروء
            </span>
            <button
              ref={closeRef}
              type="button"
              className={styles.readerClose}
              onClick={onClose}
              aria-label="إغلاق الحكاية"
            >
              <X size={17} aria-hidden="true" /> إغلاق
            </button>
          </div>
          <div
            className={styles.readerProgress}
            role="progressbar"
            aria-label="نسبة التقدم في قراءة الحكاية"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <span className={styles.readerProgressBar} style={{ width: `${progress}%` }} />
          </div>
        </header>

        <div className={styles.readerHero}>
          <figure className={styles.readerHeroFigure}>
            <img src={image} alt={content.illustration.altAr} decoding="async" />
            <figcaption>
              <span>{artDirection.labelAr}</span> · لوحة أصلية منشأة بالذكاء الاصطناعي لهذه الحكاية
            </figcaption>
          </figure>
          <div className={styles.readerHeroText}>
            <p className={styles.readerEyebrow}>{narrativeKind}</p>
            <h1>{title}</h1>
            {en ? <p className={styles.readerEn} dir="ltr">{en}</p> : null}
            <p className={styles.readerHook}>{content.hookAr}</p>
            <ul className={styles.readerChips} aria-label="بيانات الحكاية">
              {readingLevelLabel ? (
                <li>
                  <BookOpen size={14} aria-hidden="true" /> {readingLevelLabel}
                </li>
              ) : null}
              {minutesLabel ? (
                <li>
                  <Clock3 size={14} aria-hidden="true" /> {minutesLabel}
                </li>
              ) : null}
              {ageBand ? <li>{ageBand}</li> : null}
              {typeof wordCount === "number" ? <li>{wordCount} كلمة</li> : null}
            </ul>
            {resumeAvailable ? (
              <p className={styles.readerResume} role="status">
                استعدنا موضع القراءة المحفوظ على هذا الجهاز. يمكنك المتابعة من حيث توقفت.
              </p>
            ) : null}
            <div className={styles.readerTools} data-visual="kids-reader-tools">
              <div className={styles.fontControl} role="group" aria-label="حجم خط الحكاية">
                <button
                  type="button"
                  onClick={() => changeFont(-1)}
                  disabled={fontStep === 0}
                  aria-label="تصغير خط الحكاية"
                >
                  <Minus size={14} aria-hidden="true" /> أ
                </button>
                <span aria-live="polite">حجم الخط</span>
                <button
                  type="button"
                  onClick={() => changeFont(1)}
                  disabled={fontStep === FONT_STEPS.length - 1}
                  aria-label="تكبير خط الحكاية"
                >
                  أ <Plus size={14} aria-hidden="true" />
                </button>
              </div>
              <div className={styles.readAloud} data-visual="kids-read-aloud">
                {speechSupported && arabicVoiceReady ? (
                  <button
                    type="button"
                    onClick={toggleReadAloud}
                    aria-pressed={speaking}
                    aria-label={speaking ? "إيقاف قراءة الحكاية" : "قراءة الحكاية كاملة بصوت الجهاز"}
                  >
                    {speaking ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
                    {speaking ? "إيقاف القراءة" : "اقرأ الحكاية"}
                  </button>
                ) : (
                  <span className={styles.readAloudNote}>
                    {speechSupported
                      ? "لا يوجد صوت عربي في محرك النطق بجهازك - يمكنك قراءة النص بنفسك."
                      : "القراءة الصوتية غير مدعومة على هذا الجهاز - يمكنك القراءة بنفسك."}
                  </span>
                )}
                <span className={styles.readAloudNote}>
                  الصوت من محرك النطق في جهازك، وليس تسجيلًا معتمدًا. لا تشغيل تلقائي. يقرأ النص الكامل للحكاية.
                </span>
                {speechError ? (
                  <span role="alert" className={styles.readAloudNote}>
                    تعذر تشغيل الصوت على هذا الجهاز - يمكنك متابعة القراءة بالنص.
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <div
          className={styles.readerBody}
          style={{ ["--reader-font" as string]: `${FONT_STEPS[fontStep]}rem` }}
        >
          <p className={styles.readerIntro}>
            <Sparkles size={15} aria-hidden="true" />
            <span>
              <strong>لماذا هذا المستوى؟</strong> {content.readingLevelRationaleAr}
            </span>
          </p>

          {content.scenes.map((scene, index) => (
            <article key={`${scene.headingAr}-${index}`} className={styles.readerScene} data-scene={index + 1}>
              <h2>
                <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                {scene.headingAr}
              </h2>
              <p>{scene.bodyAr}</p>
            </article>
          ))}

          <section className={styles.readerActivities} aria-labelledby="reader-activities-title">
            <h2 id="reader-activities-title">بعد الحكاية</h2>
            <p>ثلاثة أنشطة قصيرة: واحد لتلاحظ، وواحد لتفكر، وواحد لتصنع.</p>
            <ul>
              {content.activities.map((activity, index) => {
                const meta = ACTIVITY_META[activity.kind];
                const Icon = meta.icon;
                return (
                  <li key={`${activity.kind}-${index}`} className={styles.activityCard}>
                    <span className={styles.activityKind}>
                      <Icon size={14} aria-hidden="true" /> {meta.labelAr}
                    </span>
                    <p>{activity.promptAr}</p>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className={styles.readerProvenance} aria-labelledby="reader-provenance-title">
            <h2 id="reader-provenance-title">
              <ShieldCheck size={16} aria-hidden="true" /> من أين جاءت الحكاية؟
            </h2>
            <p>{content.provenanceNoteAr}</p>
            <p className={styles.readerProvenanceMeta}>
              {narrativeKind} · {artDirection.noteAr}
            </p>
            <p className="muted" style={{ fontSize: "0.8rem" }}>
              الوسائط المعتمدة (فيديو/صوت) غير متوفرة بعد - لا يوجد فيلم أو تسجيل معتمد لهذه الحكاية.
            </p>
            <p className="muted" style={{ fontSize: "0.78rem", display: "flex", gap: 4, alignItems: "center" }}>
              <ShieldCheck size={13} aria-hidden="true" />
              {adaptationLabel === "platform_original_not_a_direct_quote"
                ? "تكييف أصلي من المنصة - ليس اقتباسًا حرفيًا من مصدر"
                : "تكييف أصلي"}
              {editorialStatus ? ` · التحرير: ${kidsReviewStatusLabel(editorialStatus)}` : ""}
              {reviewStatus ? ` · المراجعة العلمية: ${kidsReviewStatusLabel(reviewStatus)}` : ""}
            </p>
            {depictionPolicy ? (
              <p className="muted" style={{ fontSize: "0.78rem" }}>
                سياسة التصوير: لا تصوير للنبي ﷺ ولا للصحابة
                {typeof sourceCount === "number" ? ` · ${sourceCount} مصادر مسجلة` : ""}
              </p>
            ) : null}
          </section>
        </div>

        {sources?.length ? (
          <div className={styles.theatreFooter}>
            <div className={styles.sourcePanel} data-visual="kids-source-panel">
              <div className={styles.sourcePanelHead}>
                <Link2 size={15} aria-hidden="true" />
                <strong>المصادر: خزانة المعرفة</strong>
              </div>
              <p>
                التكييف الأصلي لا يستبدل المصدر. يمكنك التحقق من كل مدخل في خزانة المصادر، ورؤية حدود
                المعرفة وحالة المراجعة.
              </p>
              <ul>
                {sources.map((source) => (
                  <li key={source.sourceId}>
                    <span>{source.titleAr}</span>
                    <small dir="ltr">{source.sourceId}</small>
                  </li>
                ))}
              </ul>
              <a className={styles.sourceLink} href="/sources">
                فتح خزانة المصادر
              </a>
            </div>
          </div>
        ) : null}

        {position && position.total > 1 ? (
          <div className={styles.theatreNav} aria-label="التنقل بين حكايات المجموعة" data-visual="kids-theatre-nav">
            <button type="button" onClick={onPrevious} disabled={!onPrevious} aria-label="الحكاية السابقة">
              <ArrowRight size={14} aria-hidden="true" /> السابقة
            </button>
            <span>
              {position.index + 1} / {position.total}
            </span>
            <button type="button" onClick={onNext} disabled={!onNext} aria-label="الحكاية التالية">
              التالية <ArrowLeft size={14} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
