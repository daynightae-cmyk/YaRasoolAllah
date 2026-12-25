/**
 * B12 «طريق الصلاة» — /mihrab/service/prayer
 *
 * Owner reference «لوحة طريق الصلاة التعليمية الإسلامية.png»:
 *  - hero: the golden arch over the luminous path, «طريق الصلاة» and
 *    «تعلّم خطوة بخطوة»;
 *  - «الخطوة الحالية» panel: badge, step title + description, number
 *    «X / N», السابق / التالي, listen button (speechSynthesis) — the current
 *    step is the first incomplete step of the governed 10-step dataset;
 *  - the card row: «تعلّمت الوضوء» ring, «أركان الصلاة» (required steps),
 *    «الواجبات والسنن» (required vs optional), «أذكار الصلاة» (الفاتحة from
 *    the corpus), «المصادر» (honest provenance), «إعادة المسار»;
 *  - the bottom row: «اختبار معرفتك» (quiz built from the dataset order),
 *    «المذهب» / provenance disclosure, «رحلتك في التعلم» (progress bar).
 *
 * Honesty: steps come verbatim from `client/src/data/prayerGuideData.ts`
 * (legacy baseline, review pending — disclosed); progress is the shared
 * `yra-prayer-guide-progress-v1` ledger sanitised against the dataset; no
 * invented rulings, no photos of people.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  PRAYER_GUIDE_COUNTS,
  PRAYER_GUIDE_PROVENANCE,
  PRAYER_GUIDE_STEPS,
  type PrayerStep,
} from "@/data/prayerGuideData";
import {
  PRAYER_PROGRESS_KEY,
  groupPrayerSteps,
  neighbourPrayerStepId,
  prayerProgressPercent,
  sanitizePrayerProgress,
} from "@/visual-golden/services/worship-tools";
import { getQuranChapterVerses } from "@/services/quranService";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-prayer.module.css";

const TOTAL = PRAYER_GUIDE_STEPS.length;

function loadCompleted(): string[] {
  try {
    const raw = localStorage.getItem(PRAYER_PROGRESS_KEY);
    if (!raw) return [];
    return sanitizePrayerProgress(JSON.parse(raw));
  } catch {
    return [];
  }
}

function saveCompleted(ids: string[]): void {
  try {
    localStorage.setItem(PRAYER_PROGRESS_KEY, JSON.stringify(ids));
  } catch {
    /* storage unavailable */
  }
}

export default function MihrabPrayerPathPage() {
  const [completed, setCompleted] = useState<string[]>(() => loadCompleted());
  const [activeId, setActiveId] = useState<string>(() => {
    const done = new Set(loadCompleted());
    return (PRAYER_GUIDE_STEPS.find((step) => !done.has(step.id)) ?? PRAYER_GUIDE_STEPS[0]).id;
  });
  const [fatiha, setFatiha] = useState<string>("");
  const [showSources, setShowSources] = useState(false);
  const [showRequired, setShowRequired] = useState<"all" | "required" | "optional">("all");
  const [quiz, setQuiz] = useState<{ prompt: string; options: string[]; answer: string } | null>(null);
  const [quizPick, setQuizPick] = useState<string | null>(null);
  const [quizResult, setQuizResult] = useState<"idle" | "right" | "wrong">("idle");

  const doneSet = useMemo(() => new Set(completed), [completed]);
  const activeStep = PRAYER_GUIDE_STEPS.find((step) => step.id === activeId) ?? PRAYER_GUIDE_STEPS[0];
  const activeIndex = PRAYER_GUIDE_STEPS.findIndex((step) => step.id === activeStep.id);
  const percent = prayerProgressPercent(completed);

  const persist = useCallback((next: string[]) => {
    const clean = sanitizePrayerProgress(next);
    setCompleted(clean);
    saveCompleted(clean);
  }, []);

  const toggleStep = useCallback((id: string) => {
    setCompleted((previous) => {
      const next = previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id];
      const clean = sanitizePrayerProgress(next);
      saveCompleted(clean);
      return clean;
    });
  }, []);

  const go = useCallback((direction: 1 | -1) => {
    setActiveId((previous) => neighbourPrayerStepId(previous, direction));
  }, []);

  const reset = useCallback(() => {
    persist([]);
    setActiveId(PRAYER_GUIDE_STEPS[0].id);
  }, [persist]);

  /* ---- الفاتحة من المصحف المحلي (نص موثق) ---- */
  useEffect(() => {
    let cancelled = false;
    getQuranChapterVerses(1)
      .then((verses) => {
        if (cancelled) return;
        setFatiha(verses.map((verse) => verse.arabic).join(" "));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const listen = useCallback((step: PrayerStep) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(`${step.title}. ${step.description}`);
    utterance.lang = "ar-SA";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, []);

  const listenFatiha = useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis || !fatiha) return;
    const utterance = new SpeechSynthesisUtterance(fatiha);
    utterance.lang = "ar-SA";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [fatiha]);

  const prepSteps = useMemo(
    () => PRAYER_GUIDE_STEPS.filter((step) => step.category === "preparation"),
    [],
  );
  const prepDone = prepSteps.filter((step) => doneSet.has(step.id)).length;
  const prepPercent = prepSteps.length ? Math.round((prepDone / prepSteps.length) * 100) : 0;
  const requiredCount = PRAYER_GUIDE_STEPS.filter((step) => step.isRequired).length;
  const optionalCount = TOTAL - requiredCount;

  const visibleSteps = useMemo(() => {
    if (showRequired === "required") return PRAYER_GUIDE_STEPS.filter((step) => step.isRequired);
    if (showRequired === "optional") return PRAYER_GUIDE_STEPS.filter((step) => !step.isRequired);
    return PRAYER_GUIDE_STEPS;
  }, [showRequired]);

  const startQuiz = useCallback(() => {
    const index = Math.floor(Math.random() * (TOTAL - 1));
    const current = PRAYER_GUIDE_STEPS[index];
    const nextStep = PRAYER_GUIDE_STEPS[index + 1];
    const distractors = PRAYER_GUIDE_STEPS
      .filter((step) => step.id !== nextStep.id && step.id !== current.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 2)
      .map((step) => step.title);
    const options = [nextStep.title, ...distractors].sort(() => Math.random() - 0.5);
    setQuiz({ prompt: `ما الخطوة التي تلي «${current.title}»؟`, options, answer: nextStep.title });
    setQuizPick(null);
    setQuizResult("idle");
  }, []);

  const checkQuiz = useCallback(() => {
    if (!quiz || !quizPick) return;
    setQuizResult(quizPick === quiz.answer ? "right" : "wrong");
  }, [quiz, quizPick]);

  const groups = useMemo(() => groupPrayerSteps(), []);

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-prayer" dir="rtl" lang="ar">
      {/* ---- Hero ---- */}
      <header className={styles.hero}>
        <svg className={styles.heroArt} viewBox="0 0 1200 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b12Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#03201a" />
              <stop offset="1" stopColor="#0a3a2b" />
            </linearGradient>
            <linearGradient id="b12Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe1a6" />
              <stop offset="1" stopColor="#e0902a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="260" fill="url(#b12Sky)" />
          {/* the arch */}
          <path d="M440 260V150Q440 40 600 40Q760 40 760 150V260" fill="none" stroke="url(#b12Gold)" strokeWidth="6" />
          <path d="M470 260V155Q470 70 600 70Q730 70 730 155V260" fill="none" stroke="#c9a35a" strokeWidth="2" opacity="0.6" />
          {/* the luminous path with steps */}
          <path d="M600 250 L540 200 L660 200 L560 150 L640 150 L580 100 L620 100 L600 70" fill="none" stroke="#ffd685" strokeWidth="2" opacity="0.5" />
          {[[600, 228], [570, 186], [630, 186], [582, 140], [618, 140], [600, 96]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="20" ry="8" fill="url(#b12Gold)" opacity={0.85 - i * 0.08} />
          ))}
          {/* lanterns */}
          {[300, 900].map((x) => (
            <g key={x}>
              <line x1={x} y1="0" x2={x} y2="48" stroke="#f6e3ae" strokeWidth="1.5" opacity="0.7" />
              <rect x={x - 12} y="48" width="24" height="36" rx="6" fill="#ffd685" opacity="0.85" />
            </g>
          ))}
        </svg>
        <MihrabPlate name="prayer-path-hero" position="50% 55%" />
        <div className={styles.heroText}>
          <h1>طريق الصلاة</h1>
          <p>تعلّم خطوة بخطوة</p>
        </div>
      </header>

      {/* ---- Row 1: current step + path ---- */}
      <div className={styles.topRow}>
        <section className={styles.currentPanel} aria-labelledby="prayer-current-title">
          <h2 id="prayer-current-title" className={styles.badge}>الخطوة الحالية</h2>
          <div className={styles.currentBody}>
            <span className={styles.stepIcon} aria-hidden="true">{activeIndex + 1}</span>
            <div className={styles.stepText}>
              <strong className={styles.stepTitle} data-prayer-step-title>{activeStep.title}</strong>
              <p className={styles.stepDesc} data-prayer-step-desc>{activeStep.description}</p>
            </div>
          </div>
          <div className={styles.controlsRow}>
            <button type="button" className={styles.ghostBtn} onClick={() => go(-1)} data-prayer-prev>
              ‹ السابق
            </button>
            <span className={styles.stepCounter}>{activeIndex + 1} / {TOTAL}</span>
            <button type="button" className={styles.ghostBtn} onClick={() => go(1)} data-prayer-next>
              التالي ›
            </button>
          </div>
          <div className={styles.controlsRow}>
            <button type="button" className={styles.goldBtn} onClick={() => listen(activeStep)} data-prayer-listen>
              استمع للخطوة
            </button>
            <button
              type="button"
              className={doneSet.has(activeStep.id) ? styles.doneBtn : styles.markBtn}
              onClick={() => toggleStep(activeStep.id)}
              aria-pressed={doneSet.has(activeStep.id)}
              data-prayer-toggle
            >
              {doneSet.has(activeStep.id) ? "✓ أتممت الخطوة" : "علّم الخطوة مكتملة"}
            </button>
          </div>
          <p className={styles.provenanceNote}>
            {activeStep.reviewStatus === "pending_review" ? "خطوة إرشادية عامة — التوثيق الشرعي قيد المراجعة." : "خطوة موثّقة."}
          </p>
        </section>

        <section className={styles.stepsPanel} aria-labelledby="prayer-steps-title">
          <h2 id="prayer-steps-title" className={styles.panelTitle}>خطوات الصلاة العشر</h2>
          <div className={styles.filterRow}>
            <button type="button" className={showRequired === "all" ? styles.chipActive : styles.chip} onClick={() => setShowRequired("all")} aria-pressed={showRequired === "all"}>الكل</button>
            <button type="button" className={showRequired === "required" ? styles.chipActive : styles.chip} onClick={() => setShowRequired("required")} aria-pressed={showRequired === "required"}>الفرائض</button>
            <button type="button" className={showRequired === "optional" ? styles.chipActive : styles.chip} onClick={() => setShowRequired("optional")} aria-pressed={showRequired === "optional"}>السنن</button>
          </div>
          <ol className={styles.stepList}>
            {visibleSteps.map((step) => {
              const done = doneSet.has(step.id);
              const isActive = step.id === activeStep.id;
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    className={`${styles.stepBtn} ${isActive ? styles.stepActive : ""} ${done ? styles.stepDone : ""}`}
                    onClick={() => setActiveId(step.id)}
                    aria-pressed={isActive}
                    data-prayer-item={step.id}
                  >
                    <span className={styles.stepNum}>{step.order}</span>
                    <span className={styles.stepBtnText}>
                      <strong>{step.title}</strong>
                      <small>{step.isRequired ? "فرض/ركن" : "سنة"}</small>
                    </span>
                    <span className={styles.stepState} aria-hidden="true">{done ? "✓" : ""}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      {/* ---- Row 2: the six cards ---- */}
      <div className={styles.cardsRow}>
        <section className={styles.card} aria-labelledby="prayer-wudu-title">
          <h2 id="prayer-wudu-title" className={styles.cardTitle}>تعلّمت الوضوء</h2>
          <div className={styles.miniRing} role="img" aria-label={`تقدم التحضير ${prepPercent}٪`}>
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" className={styles.ringTrack} />
              <circle cx="60" cy="60" r="52" className={styles.ringBar} style={{ strokeDasharray: `${(prepPercent / 100) * 326.7} 326.7` }} />
            </svg>
            <span>{prepPercent}٪</span>
          </div>
          <p className={styles.cardNote}>{prepDone} من {prepSteps.length} خطوات التحضير</p>
          <button type="button" className={styles.cardBtn} onClick={() => { setActiveId(prepSteps[0].id); }}>مراجعة سريعة</button>
        </section>

        <section className={styles.card} aria-labelledby="prayer-arkan-title">
          <h2 id="prayer-arkan-title" className={styles.cardTitle}>أركان الصلاة</h2>
          <p className={styles.bigNumber}>{requiredCount}</p>
          <p className={styles.cardNote}>خطوة أساسية في المسار</p>
          <button type="button" className={styles.cardBtn} onClick={() => setShowRequired("required")}>تعرف عليها</button>
        </section>

        <section className={styles.card} aria-labelledby="prayer-sunan-title">
          <h2 id="prayer-sunan-title" className={styles.cardTitle}>الواجبات والسنن</h2>
          <p className={styles.bigNumber}>{optionalCount}</p>
          <p className={styles.cardNote}>سنن مستحبة في المسار</p>
          <button type="button" className={styles.cardBtn} onClick={() => setShowRequired("optional")}>تعرف عليها</button>
        </section>

        <section className={styles.card} aria-labelledby="prayer-adhkar-title">
          <h2 id="prayer-adhkar-title" className={styles.cardTitle}>أذكار الصلاة</h2>
          <p className={styles.cardNote}>سورة الفاتحة — من المصحف الموثق</p>
          <p className={styles.fatiha} lang="ar" dir="rtl">{fatiha || "جارٍ قراءة الفاتحة…"}</p>
          <button type="button" className={styles.cardBtn} onClick={listenFatiha} disabled={!fatiha}>استمع الآن</button>
        </section>

        <section className={styles.card} aria-labelledby="prayer-sources-title">
          <h2 id="prayer-sources-title" className={styles.cardTitle}>المصادر</h2>
          <p className={styles.cardNote}>خطوات إرشادية من النسخة الأساسية — التوثيق الشرعي قيد المراجعة.</p>
          {showSources ? (
            <p className={styles.provenanceNote}>
              {PRAYER_GUIDE_PROVENANCE.note} (عدد الخطوات: {PRAYER_GUIDE_COUNTS.steps}، قيد المراجعة: {PRAYER_GUIDE_COUNTS.pendingReview}).
            </p>
          ) : null}
          <button type="button" className={styles.cardBtn} onClick={() => setShowSources((v) => !v)} aria-expanded={showSources}>
            تعرف عليها
          </button>
        </section>

        <section className={styles.card} aria-labelledby="prayer-reset-title">
          <h2 id="prayer-reset-title" className={styles.cardTitle}>إعادة المسار</h2>
          <p className={styles.cardNote}>ابدأ رحلة التعلم من جديد عند الحاجة.</p>
          <button type="button" className={styles.cardBtn} onClick={reset} data-prayer-reset>ابدأ من جديد</button>
        </section>
      </div>

      {/* ---- Row 3: quiz | provenance | progress ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.bottomCard} aria-labelledby="prayer-quiz-title">
          <h2 id="prayer-quiz-title" className={styles.panelTitle}>اختبار معرفتك</h2>
          {quiz ? (
            <>
              <p className={styles.quizPrompt}>{quiz.prompt}</p>
              <ul className={styles.quizOptions}>
                {quiz.options.map((option) => (
                  <li key={option}>
                    <button
                      type="button"
                      className={`${styles.quizOption} ${quizPick === option ? styles.quizChosen : ""}`}
                      onClick={() => { setQuizPick(option); setQuizResult("idle"); }}
                      aria-pressed={quizPick === option}
                    >
                      {option}
                    </button>
                  </li>
                ))}
              </ul>
              <div className={styles.controlsRow}>
                <button type="button" className={styles.goldBtn} onClick={checkQuiz} disabled={!quizPick}>تحقق</button>
                <button type="button" className={styles.ghostBtn} onClick={startQuiz}>سؤال آخر</button>
              </div>
              {quizResult !== "idle" ? (
                <p className={quizResult === "right" ? styles.quizRight : styles.quizWrong} role="status">
                  {quizResult === "right" ? "إجابة صحيحة — أحسنت." : `الإجابة الصحيحة: ${quiz.answer}.`}
                </p>
              ) : null}
            </>
          ) : (
            <>
              <p className={styles.quizPrompt}>ما أول خطوة في الصلاة؟</p>
              <button type="button" className={styles.goldBtn} onClick={startQuiz} data-prayer-quiz>ابدأ الاختبار</button>
            </>
          )}
        </section>

        <section className={styles.bottomCard} aria-labelledby="prayer-groups-title">
          <h2 id="prayer-groups-title" className={styles.panelTitle}>أقسام المسار</h2>
          <ul className={styles.groupList}>
            {groups.map((group) => (
              <li key={group.category}>
                <strong>{group.meta.titleAr}</strong>
                <small>{group.steps.length} خطوات</small>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.bottomCard} aria-labelledby="prayer-progress-title">
          <h2 id="prayer-progress-title" className={styles.panelTitle}>رحلتك في التعلم</h2>
          <p className={styles.cardNote}>خطوات نحو الإتقان</p>
          <div className={styles.bar} role="img" aria-label={`تقدم المسار ${percent}٪`}>
            <span style={{ inlineSize: `${percent}%` }} />
          </div>
          <p className={styles.cardNote} data-prayer-percent>{percent}٪ — {completed.length} من {TOTAL} خطوات مسجلة</p>
        </section>
      </div>

      <footer className={styles.footnote}>
        <p>محتوى موثوق .. من مصادر معتمدة</p>
        <Link href="/prayer-guide">دليل الصلاة الكامل</Link>
      </footer>
    </main>
  );
}