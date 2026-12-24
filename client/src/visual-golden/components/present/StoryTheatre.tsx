import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Star,
  Bookmark,
  BookmarkCheck,
  Play,
  RotateCcw,
  ListTree,
} from "lucide-react";
import type { KidsAdaptationSource } from "@/visual-golden/services/kids";
import { kidsReviewStatusLabel } from "@/visual-golden/services/kids";
import {
  KIDS_ART_DIRECTIONS,
  KIDS_NARRATIVE_KIND_LABELS,
  type KidsStoryActivityKind,
  type KidsStoryContent,
} from "@shared/kids-stories";
import {
  STORY_BOOKMARK_KEY,
  STORY_PAGE_KEY,
  STORY_COVER,
  clampStoryPage,
  parseStoryBookmark,
  parseStoryPages,
  scenePageIndex,
  storyPageAt,
  storyPageCount,
  storyProgressPercent,
} from "@/visual-golden/services/story-engine";
import { StoryStage } from "./StoryStage";
import { resolveScenePlate } from "@/visual-golden/services/story-scene-plates";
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

function bookmarkKey(title: string): string {
  return `${STORY_BOOKMARK_KEY}:${title}`;
}

function readBookmark(title: string): { page: number; at: number } | null {
  if (typeof window === "undefined") return null;
  try {
    return parseStoryBookmark(window.localStorage.getItem(bookmarkKey(title)));
  } catch {
    return null;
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
  const sceneCount = content.scenes.length;
  const totalPages = storyPageCount(sceneCount);
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(STORY_COVER);
  const [resumePage, setResumePage] = useState<number | null>(null);
  const [bookmark, setBookmark] = useState<{ page: number; at: number } | null>(null);
  const [turn, setTurn] = useState<"next" | "prev" | "still">("still");
  const [fontStep, setFontStep] = useState<number>(() => readFontStep());
  const [speaking, setSpeaking] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [arabicVoiceReady, setArabicVoiceReady] = useState(false);
  const [speechError, setSpeechError] = useState(false);
  const [rate, setRate] = useState(1);

  const shellRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const pageRef = useRef<HTMLDivElement | null>(null);
  const restoredRef = useRef(false);
  const onCloseRef = useRef(onClose);

  const current = storyPageAt(page, sceneCount);
  const scene = current.kind === "scene" ? content.scenes[current.sceneIndex] : null;
  // Opt-in per-scene plate: null (the shipped default) keeps today's StoryStage.
  const scenePlate = current.kind === "scene" ? resolveScenePlate(content.adaptationId, current.sceneIndex) : null;
  const progress = storyProgressPercent(page, sceneCount);
  const artDirection = KIDS_ART_DIRECTIONS[content.illustration.direction];
  const narrativeKind = KIDS_NARRATIVE_KIND_LABELS[content.narrativeKind];

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  /* Restore this device's page for this story. The cover always shows first;
     the saved page is offered as an explicit, labelled continuation. */
  useEffect(() => {
    let saved: number | null = null;
    try {
      saved = parseStoryPages(window.localStorage.getItem(STORY_PAGE_KEY))[title] ?? null;
    } catch {
      saved = null;
    }
    const clamped = typeof saved === "number" ? clampStoryPage(saved, sceneCount) : STORY_COVER;
    setResumePage(clamped > STORY_COVER ? clamped : null);
    setBookmark(readBookmark(title));
    setPage(STORY_COVER);
    setTurn("still");
    restoredRef.current = true;
  }, [title, sceneCount, totalPages]);

  useEffect(() => {
    if (!restoredRef.current) return;
    try {
      const pages = parseStoryPages(window.localStorage.getItem(STORY_PAGE_KEY));
      pages[title] = page;
      window.localStorage.setItem(STORY_PAGE_KEY, JSON.stringify(pages));
    } catch {
      // Storage may be disabled; the reader still works without resume.
    }
  }, [page, title]);

  useEffect(() => {
    const t = requestAnimationFrame(() => setOpen(true));
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (e: globalThis.KeyboardEvent) => {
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

  const goToPage = useCallback(
    (next: number) => {
      setPage((previous) => {
        const target = clampStoryPage(next, sceneCount);
        if (target === previous) return previous;
        setTurn(target > previous ? "next" : "prev");
        return target;
      });
    },
    [sceneCount],
  );

  // Every page starts at the top of the reader; page changes never leave the
  // child halfway down a previous scene.
  useEffect(() => {
    const shell = shellRef.current;
    if (shell) shell.scrollTop = 0;
  }, [page]);

  // Keyboard page turns: in an Arabic book, "next" is to the left.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) return;
        if ((tag === "BUTTON" || tag === "A") && (e.key === " " || e.key === "PageDown" || e.key === "PageUp")) {
          return;
        }
      }
      if (e.key === "ArrowLeft" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        setPage((previous) => {
          const next = clampStoryPage(previous + 1, sceneCount);
          if (next !== previous) setTurn("next");
          return next;
        });
      } else if (e.key === "ArrowRight" || e.key === "PageUp") {
        e.preventDefault();
        setPage((previous) => {
          const next = clampStoryPage(previous - 1, sceneCount);
          if (next !== previous) setTurn("prev");
          return next;
        });
      } else if (e.key === "Home") {
        e.preventDefault();
        setPage(STORY_COVER);
      } else if (e.key === "End") {
        e.preventDefault();
        setPage(totalPages - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sceneCount, totalPages]);

  const changeFont = (direction: -1 | 1) => {
    setFontStep((currentStep) => {
      const next = Math.min(FONT_STEPS.length - 1, Math.max(0, currentStep + direction));
      try {
        window.localStorage.setItem(FONT_KEY, String(next));
      } catch {
        // Ignore storage failures; the control still works for this session.
      }
      return next;
    });
  };

  const toggleBookmark = () => {
    const at = Date.now();
    try {
      if (bookmark && bookmark.page === page) {
        window.localStorage.removeItem(bookmarkKey(title));
        setBookmark(null);
        return;
      }
      window.localStorage.setItem(bookmarkKey(title), JSON.stringify({ page, at }));
      setBookmark({ page, at });
    } catch {
      // A disabled storage must not break reading; the in-memory value is kept.
      setBookmark(bookmark && bookmark.page === page ? null : { page, at });
    }
  };

  /* Accessible read-aloud: the device's own speech engine reads the SAME
     governed text shown on screen — never a generated recording. Strictly
     opt-in (no autoplay), stops on close, and degrades to a visible note when
     the device offers no Arabic-capable voice. */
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

  // A different story or page stops any ongoing reading - voice never bleeds.
  useEffect(() => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
    setSpeechError(false);
  }, [title, page]);

  const readAloudText = [title, ...content.scenes.map((scene) => `${scene.headingAr}. ${scene.bodyAr}`)].join(". ");
  const speechText = scene ? `${scene.headingAr}. ${scene.bodyAr}` : readAloudText;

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
    utterance.text = speechText;
    utterance.rate = rate;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => {
      setSpeaking(false);
      setSpeechError(true);
    };
    synth.cancel();
    synth.speak(utterance);
    setSpeaking(true);
  };

  const chapters = useMemo(
    () => [
      { page: STORY_COVER, label: "الغلاف" },
      ...content.scenes.map((item, index) => ({
        page: scenePageIndex(index, sceneCount),
        label: item.headingAr,
      })),
      { page: totalPages - 1, label: "الختام" },
    ],
    [content.scenes, sceneCount, totalPages],
  );

  const tools = (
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
            aria-label={speaking ? "إيقاف قراءة الحكاية" : "قراءة الحكاية بصوت الجهاز"}
          >
            {speaking ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
            {speaking ? "إيقاف القراءة" : scene ? "اقرأ هذا المشهد" : "اقرأ الحكاية كاملة"}
          </button>
        ) : (
          <span className={styles.readAloudNote}>
            {speechSupported
              ? "لا يوجد صوت عربي في محرك النطق بجهازك - يمكنك قراءة النص بنفسك."
              : "القراءة الصوتية غير مدعومة على هذا الجهاز - يمكنك القراءة بنفسك."}
          </span>
        )}
        <span className={styles.readAloudNote}>
          الصوت من محرك النطق في جهازك، وليس تسجيلًا معتمدًا. لا تشغيل تلقائي.
          {scene ? " يقرأ المشهد الحالي فقط." : " يقرأ النص الكامل للحكاية."}
        </span>
        {speechError ? (
          <span role="alert" className={styles.readAloudNote}>
            تعذر تشغيل الصوت على هذا الجهاز - يمكنك متابعة القراءة بالنص.
          </span>
        ) : null}
      </div>
      {speechSupported && arabicVoiceReady ? (
        <label className={styles.speedControl}>
          <span>سرعة السرد</span>
          <select value={rate} onChange={(event) => setRate(Number(event.target.value))}>
            <option value={0.85}>هادئة</option>
            <option value={1}>عادية</option>
            <option value={1.15}>أسرع قليلًا</option>
          </select>
        </label>
      ) : null}
    </div>
  );

  return createPortal(
    <div
      ref={shellRef}
      className={`${styles.theatre} ${open ? styles.theatreOpen : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} — حكاية للقراءة`}
      data-reader-level={content.readingLevel}
      data-story-page={page}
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
            <span className={styles.readerProgressLabel} aria-live="polite">
              {current.kind === "scene"
                ? `المشهد ${current.sceneIndex + 1} من ${sceneCount} · ${progress}%`
                : `${progress}%`}
            </span>
            <button
              type="button"
              className={styles.bookmarkToggle}
              onClick={toggleBookmark}
              aria-pressed={bookmark?.page === page}
              aria-label={bookmark?.page === page ? "إزالة علامة هذا الموضع" : "حفظ علامة عند هذا الموضع"}
              title="علامة قراءة على هذا الجهاز"
            >
              {bookmark?.page === page ? (
                <BookmarkCheck size={16} aria-hidden="true" />
              ) : (
                <Bookmark size={16} aria-hidden="true" />
              )}
            </button>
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
            aria-label="نسبة التقدم في الحكاية"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <span className={styles.readerProgressBar} style={{ width: `${progress}%` }} />
          </div>
        </header>

        <div
          ref={pageRef}
          className={`${styles.readerPage} ${turn === "next" ? styles.turnNext : turn === "prev" ? styles.turnPrev : ""}`}
          key={`${title}-${page}`}
        >
          {current.kind === "cover" ? (
            <section className={styles.cover} aria-labelledby="story-cover-title">
              <figure className={styles.coverPlate}>
                <img src={image} alt={content.illustration.altAr} decoding="async" />
                <figcaption>
                  <span>{artDirection.labelAr}</span> · لوحة أصلية لهذه الحكاية، بلا أشخاص
                </figcaption>
              </figure>
              <div className={styles.coverText}>
                <p className={styles.readerEyebrow}>{narrativeKind}</p>
                <h1 id="story-cover-title">{title}</h1>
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
                  <li>{sceneCount} مشاهد</li>
                </ul>

                <div className={styles.coverActions}>
                  <button type="button" className={styles.primaryAction} onClick={() => goToPage(scenePageIndex(0, sceneCount))}>
                    <Play size={16} aria-hidden="true" /> افتح الحكاية
                  </button>
                  {resumePage !== null ? (
                    <button type="button" className={styles.secondaryAction} onClick={() => goToPage(resumePage)}>
                      <RotateCcw size={15} aria-hidden="true" />{" "}
                      {resumePage === totalPages - 1
                        ? "متابعة إلى الختام"
                        : `متابعة من المشهد ${storyPageAt(resumePage, sceneCount).sceneIndex + 1}`}
                    </button>
                  ) : null}
                  {resumePage !== null ? (
                    <button type="button" className={styles.ghostAction} onClick={() => goToPage(STORY_COVER)}>
                      من البداية
                    </button>
                  ) : null}
                </div>

                {resumePage !== null ? (
                  <p className={styles.readerResume} role="status">
                    محفوظ على هذا الجهاز موضع سابق. المتابعة اختيارية، ولا تعني أنك أكملت الحكاية.
                  </p>
                ) : null}
                {bookmark ? (
                  <p className={styles.readerResume} role="status">
                    <BookmarkCheck size={14} aria-hidden="true" /> توجد علامة محفوظة عند{" "}
                    {bookmark.page === STORY_COVER
                      ? "الغلاف"
                      : bookmark.page === totalPages - 1
                        ? "الختام"
                        : `المشهد ${storyPageAt(bookmark.page, sceneCount).sceneIndex + 1}`}
                    .{" "}
                    <button type="button" className={styles.inlineAction} onClick={() => goToPage(bookmark.page)}>
                      اذهب إليها
                    </button>
                  </p>
                ) : null}

                <p className={styles.readerIntro}>
                  <Sparkles size={15} aria-hidden="true" />
                  <span>
                    <strong>لماذا هذا المستوى؟</strong> {content.readingLevelRationaleAr}
                  </span>
                </p>
                {tools}
              </div>
            </section>
          ) : current.kind === "scene" && scene ? (
            <section className={styles.scenePage} aria-labelledby="story-scene-title">
              <div className={styles.stageFrame} data-visual="kids-story-stage">
                {scenePlate ? (
                  <figure className={styles.scenePlate} data-scene-plate={scenePlate.artId}>
                    <img src={scenePlate.file} alt={scenePlate.altAr} decoding="async" />
                  </figure>
                ) : (
                  <StoryStage
                    direction={content.illustration.direction}
                    sceneIndex={current.sceneIndex}
                    sceneCount={sceneCount}
                  />
                )}
                <div className={styles.stageCaption}>
                  <span>{artDirection.labelAr}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    المشهد {current.sceneIndex + 1} / {sceneCount}
                  </span>
                </div>
              </div>
              <div className={styles.sceneText} style={{ ["--reader-font" as string]: `${FONT_STEPS[fontStep]}rem` }}>
                <p className={styles.sceneKicker}>
                  <span aria-hidden="true">{String(current.sceneIndex + 1).padStart(2, "0")}</span>
                  {scene.headingAr}
                </p>
                <h2 id="story-scene-title">{scene.headingAr}</h2>
                <p className={styles.sceneBody} dir="rtl">
                  {scene.bodyAr}
                </p>
                {tools}
              </div>
            </section>
          ) : (
            <section className={styles.finale} aria-labelledby="story-finale-title">
              <div className={styles.finaleHead}>
                <p className={styles.readerEyebrow}>
                  <Star size={14} aria-hidden="true" /> ختام الحكاية
                </p>
                <h2 id="story-finale-title">{title}</h2>
                <p className={styles.finaleLine}>{content.hookAr}</p>
                <div className={styles.finaleActions}>
                  <button type="button" className={styles.secondaryAction} onClick={() => goToPage(STORY_COVER)}>
                    <RotateCcw size={15} aria-hidden="true" /> أغلق الحكاية وارجع للغلاف
                  </button>
                </div>
              </div>

              <section className={styles.readerActivities} aria-labelledby="reader-activities-title">
                <h3 id="reader-activities-title">بعد الحكاية</h3>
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
                <h3 id="reader-provenance-title">
                  <ShieldCheck size={16} aria-hidden="true" /> من أين جاءت الحكاية؟
                </h3>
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

              {sources?.length ? (
                <div className={styles.sourcePanel} data-visual="kids-source-panel">
                  <div className={styles.sourcePanelHead}>
                    <Link2 size={15} aria-hidden="true" />
                    <strong>المصادر: خزانة المعرفة</strong>
                  </div>
                  <p>
                    التكييف الأصلي لا يستبدل المصدر. هذه مدخلات المصادر المسجّلة لهذه الحكاية وحدود
                    المعرفة وحالة المراجعة المعلنة.
                  </p>
                  <ul>
                    {sources.map((source) => (
                      <li key={source.sourceId}>
                        <span>{source.titleAr}</span>
                        <small dir="ltr">{source.sourceId}</small>
                      </li>
                    ))}
                  </ul>
                  <p className={styles.sourcePanelNote}>
                    خزانة المصادر العامة متاحة عبر «بوابة ولي الأمر» في شريط الأطفال.
                  </p>
                </div>
              ) : null}
            </section>
          )}
        </div>

        <nav className={styles.storyPager} aria-label="التنقل بين صفحات الحكاية" data-visual="kids-story-pager">
          <button
            type="button"
            onClick={() => goToPage(page - 1)}
            disabled={page === STORY_COVER}
            aria-label="الصفحة السابقة"
          >
            <ArrowRight size={15} aria-hidden="true" /> السابق
          </button>
          <div className={styles.chapterRail} role="group" aria-label="فصول الحكاية">
            {chapters.map((chapter, index) => (
              <button
                key={`${chapter.page}-${chapter.label}`}
                type="button"
                aria-current={page === chapter.page ? "page" : undefined}
                aria-label={
                  index === 0 ? "الغلاف" : index === chapters.length - 1 ? "الختام" : `المشهد ${index}: ${chapter.label}`
                }
                className={page === chapter.page ? styles.chapterOn : undefined}
                onClick={() => goToPage(chapter.page)}
              >
                {index === 0 ? <ListTree size={13} aria-hidden="true" /> : index === chapters.length - 1 ? <Star size={13} aria-hidden="true" /> : index}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => goToPage(page + 1)}
            disabled={page === totalPages - 1 || (current.kind === "finale" && !onNext)}
            aria-label="الصفحة التالية"
          >
            التالي <ArrowLeft size={15} aria-hidden="true" />
          </button>
        </nav>

        {position && position.total > 1 ? (
          <div className={styles.theatreNav} aria-label="التنقل بين حكايات المجموعة" data-visual="kids-theatre-nav">
            <button type="button" onClick={onPrevious} disabled={!onPrevious} aria-label="الحكاية السابقة">
              <ArrowRight size={14} aria-hidden="true" /> السابقة
            </button>
            <span className={styles.theatreNavLabel}>
              <small>حكايات المجموعة</small>
              <b>
                {position.index + 1} / {position.total}
              </b>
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
