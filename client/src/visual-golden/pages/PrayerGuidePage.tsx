import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CircleDot,
  Compass,
  Footprints,
  HeartHandshake,
  MoonStar,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import {
  PRAYER_GUIDE_COUNTS,
  PRAYER_GUIDE_PROVENANCE,
  PRAYER_GUIDE_STEPS,
  type PrayerStep,
} from "@/data/prayerGuideData";
import {
  PRAYER_CATEGORY_META,
  PRAYER_PROGRESS_KEY,
  groupPrayerSteps,
  neighbourPrayerStepId,
  prayerProgressPercent,
  sanitizePrayerProgress,
} from "@/visual-golden/services/worship-tools";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import styles from "./PrayerGuidePage.module.css";

const PLATE = worldPlateForWing("practice").plate;

function readProgress(): string[] {
  try {
    const raw = localStorage.getItem(PRAYER_PROGRESS_KEY);
    if (!raw) return [];
    return sanitizePrayerProgress(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeProgress(ids: string[]) {
  try {
    localStorage.setItem(PRAYER_PROGRESS_KEY, JSON.stringify(ids));
  } catch {
    /* storage may be unavailable; the path still works for this session */
  }
}

function stepById(id: string): PrayerStep {
  return PRAYER_GUIDE_STEPS.find((step) => step.id === id) ?? PRAYER_GUIDE_STEPS[0];
}

export function PrayerGuidePage() {
  const [completed, setCompleted] = useState<string[]>(() => readProgress());
  const [activeId, setActiveId] = useState<string>(() => {
    const saved = readProgress();
    const next = PRAYER_GUIDE_STEPS.find((step) => !saved.includes(step.id));
    return (next ?? PRAYER_GUIDE_STEPS[0]).id;
  });

  const groups = useMemo(() => groupPrayerSteps(), []);
  const activeStep = stepById(activeId);
  const activeIndex = PRAYER_GUIDE_STEPS.findIndex((step) => step.id === activeStep.id);
  const activeGroup = groups.find((group) => group.category === activeStep.category);
  const activeGroupIndex = groups.findIndex((group) => group.category === activeStep.category);
  const percent = prayerProgressPercent(completed);
  const completedCount = PRAYER_GUIDE_STEPS.filter((step) => completed.includes(step.id)).length;
  const isActiveDone = completed.includes(activeStep.id);
  const nextStep = stepById(neighbourPrayerStepId(activeStep.id, 1));
  const firstIncomplete = PRAYER_GUIDE_STEPS.find((step) => !completed.includes(step.id)) ?? PRAYER_GUIDE_STEPS[0];

  const goTo = (id: string) => {
    setActiveId(id);
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 980px)").matches) {
      window.setTimeout(() => {
        document.getElementById("prayer-stage")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 40);
    }
  };

  const toggleStep = (id: string) => {
    setCompleted((current) => {
      const next = current.includes(id)
        ? current.filter((value) => value !== id)
        : sanitizePrayerProgress([...current, id]);
      writeProgress(next);
      return next;
    });
  };

  return (
    <div className={styles.page} data-visual="prayer-guide">
      <div className={styles.aurora} aria-hidden />

      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>
            <Sparkles size={15} aria-hidden /> محراب الصلاة
          </p>
          <h1>خريطة عملية لخطوات الصلاة</h1>
          <p className={styles.lead}>
            مسار تعلّمي يجمع خطوات الصلاة في أربعة محاور، من الطهارة والنية إلى التسليم،
            مع حفظ تقدّمك على هذا الجهاز وبيان واضح لحالة مراجعة المحتوى.
          </p>
          <ul className={styles.heroChips} aria-label="ملخص المسار">
            <li><Footprints size={14} aria-hidden /> {PRAYER_GUIDE_COUNTS.steps} خطوات</li>
            <li><CircleDot size={14} aria-hidden /> {groups.length} محاور</li>
            <li><ShieldCheck size={14} aria-hidden /> {PRAYER_GUIDE_COUNTS.pendingReview} قيد المراجعة</li>
          </ul>
          <div className={styles.heroActions}>
            <button type="button" className={styles.primaryAction} onClick={() => goTo(firstIncomplete.id)}>
              <Target size={16} aria-hidden />
              {completedCount === PRAYER_GUIDE_STEPS.length ? "أعد فتح المسار" : "ابدأ من حيث توقفت"}
            </button>
            <Link href="/qibla-compass" className={styles.ghostAction}>
              <Compass size={16} aria-hidden /> مرصد القبلة
            </Link>
          </div>
          <div className={styles.progressLine}>
            <div className={styles.progressTrack} role="img" aria-label={`أنجزت ${completedCount} من ${PRAYER_GUIDE_STEPS.length} خطوات`}>
              <span style={{ width: `${percent}%` }} />
            </div>
            <span>{completedCount} من {PRAYER_GUIDE_STEPS.length}</span>
          </div>
        </div>

        <aside className={styles.mihrab} aria-label="المحراب: الخطوة الحالية">
          <div className={styles.arch}>
            <img src={PLATE} alt="" aria-hidden />
            <div className={styles.archVeil} aria-hidden />
            <div className={styles.archOrnament} aria-hidden />
            <div className={styles.archContent}>
              <span className={styles.archKicker}>المحراب</span>
              <b>{activeStep.order}</b>
              <strong>{activeStep.title}</strong>
              <small>{activeGroup?.meta.titleAr}</small>
            </div>
          </div>
          <div className={styles.archFooter}>
            <span>الخطوة {activeIndex + 1} من {PRAYER_GUIDE_STEPS.length}</span>
            <span>{isActiveDone ? "تم إنجازها" : "لم تُنجز بعد"}</span>
          </div>
        </aside>
      </header>

      <div className={styles.layout}>
        <section className={styles.stage} id="prayer-stage" aria-labelledby="prayer-step-title">
          <div className={styles.stageTop}>
            <span className={styles.stageNumber} aria-hidden>{activeStep.order}</span>
            <div className={styles.stageTitles}>
              <p>{activeGroup?.meta.titleAr} · المحور {activeGroupIndex + 1}</p>
              <h2 id="prayer-step-title">{activeStep.title}</h2>
            </div>
            <span className={activeStep.isRequired ? styles.badgeRequired : styles.badgeSunnah}>
              {activeStep.isRequired ? "خطوة أساسية" : "سنة مؤكدة"}
            </span>
          </div>

          <p className={styles.stageDesc}>{activeStep.description}</p>

          {activeStep.arabicText ? (
            <p className={styles.arabicText} lang="ar" dir="rtl">{activeStep.arabicText}</p>
          ) : null}

          <div className={styles.stageMeta}>
            <span>الخطوة {activeIndex + 1} من {PRAYER_GUIDE_STEPS.length}</span>
            <span>التالي: {nextStep.title}</span>
          </div>

          <div className={styles.reviewNote}>
            <ShieldCheck size={18} aria-hidden />
            <p>{activeStep.reviewNote}</p>
          </div>

          <div className={styles.stageActions}>
            <button
              type="button"
              className={isActiveDone ? styles.doneAction : styles.completeAction}
              aria-pressed={isActiveDone}
              onClick={() => toggleStep(activeStep.id)}
            >
              <Check size={16} aria-hidden />
              {isActiveDone ? "تم الإنجاز" : "علّم كمنجز"}
            </button>
            <button
              type="button"
              className={styles.stepNav}
              onClick={() => goTo(neighbourPrayerStepId(activeStep.id, -1))}
            >
              <ArrowRight size={16} aria-hidden /> السابق
            </button>
            <button
              type="button"
              className={styles.stepNav}
              onClick={() => goTo(neighbourPrayerStepId(activeStep.id, 1))}
            >
              التالي <ArrowLeft size={16} aria-hidden />
            </button>
          </div>
        </section>

        <aside className={styles.rail} aria-label="خريطة خطوات الصلاة">
          <header className={styles.railHead}>
            <div className={styles.railRing} role="img" aria-label={`نسبة الإنجاز ${percent} بالمئة`}>
              <svg viewBox="0 0 120 120" aria-hidden>
                <circle cx="60" cy="60" r="52" className={styles.ringTrack} />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  className={styles.ringBar}
                  style={{ strokeDasharray: `${(percent / 100) * 326.7} 326.7` }}
                />
              </svg>
              <span>{percent}%</span>
            </div>
            <div>
              <p className={styles.railKicker}><MoonStar size={14} aria-hidden /> مسارك</p>
              <h2>خطوات الصلاة</h2>
              <p>{completedCount} من {PRAYER_GUIDE_STEPS.length} خطوات محفوظة على هذا الجهاز</p>
            </div>
          </header>

          <div className={styles.railGroups}>
            {groups.map((group) => (
              <section key={group.category} className={styles.railGroup}>
                <header>
                  <h3>{group.meta.titleAr}</h3>
                  <span>{group.steps.length}</span>
                </header>
                <p>{group.meta.hintAr}</p>
                <ul>
                  {group.steps.map((step) => {
                    const done = completed.includes(step.id);
                    const active = step.id === activeStep.id;
                    return (
                      <li key={step.id}>
                        <button
                          type="button"
                          className={`${styles.stepButton} ${active ? styles.stepButtonOn : ""} ${done ? styles.stepButtonDone : ""}`}
                          aria-current={active ? "step" : undefined}
                          onClick={() => goTo(step.id)}
                        >
                          <span className={styles.stepMark} aria-hidden>
                            {done ? <Check size={13} /> : step.order}
                          </span>
                          <span className={styles.stepLabel}>{step.title}</span>
                          {step.isRequired ? <span className={styles.stepRequired}>أساسية</span> : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          <button type="button" className={styles.resetRail} onClick={() => {
            setCompleted([]);
            writeProgress([]);
          }}>
            <RotateCcw size={14} aria-hidden /> تصفير تقدّم المسار
          </button>
        </aside>
      </div>

      <section className={styles.map} aria-labelledby="prayer-map-title">
        <header className={styles.sectionHead}>
          <div>
            <p className={styles.kicker}><BookOpen size={15} aria-hidden /> خريطة المسار</p>
            <h2 id="prayer-map-title">أربعة محاور، مسار واحد</h2>
          </div>
          <p>كل محور يجمع الخطوات التي تنتمي إليه في البيانات المحكومة، مع الحفاظ على ترتيب أرقامها.</p>
        </header>
        <div className={styles.mapGrid}>
          {groups.map((group, index) => {
            const done = group.steps.filter((step) => completed.includes(step.id)).length;
            return (
              <button
                key={group.category}
                type="button"
                className={styles.mapCard}
                onClick={() => goTo(group.steps[0].id)}
              >
                <span className={styles.mapIndex} aria-hidden>{index + 1}</span>
                <strong>{group.meta.titleAr}</strong>
                <small>{group.meta.hintAr}</small>
                <span className={styles.mapMeta}>أُنجز {done} من {group.steps.length}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className={styles.lower}>
        <section className={styles.provenance} aria-labelledby="prayer-provenance-title">
          <header>
            <ShieldCheck size={18} aria-hidden />
            <h2 id="prayer-provenance-title">مصدر المحتوى وحالة المراجعة</h2>
          </header>
          <p>{PRAYER_GUIDE_PROVENANCE.note}</p>
          <dl>
            <div><dt>الأصل</dt><dd>{PRAYER_GUIDE_PROVENANCE.origin}</dd></div>
            <div><dt>تاريخ الاستيراد</dt><dd>{PRAYER_GUIDE_PROVENANCE.importedAt}</dd></div>
            <div><dt>حالة المراجعة</dt><dd>قيد المراجعة العلمية</dd></div>
            <div><dt>الخطوات</dt><dd>{PRAYER_GUIDE_COUNTS.steps} خطوة، منها {PRAYER_GUIDE_COUNTS.pendingReview} بانتظار التوثيق</dd></div>
          </dl>
        </section>

        <section className={styles.related} aria-labelledby="prayer-related-title">
          <header>
            <HeartHandshake size={18} aria-hidden />
            <h2 id="prayer-related-title">أدوات مرتبطة</h2>
          </header>
          <Link href="/daily#daily-prayer" className={styles.relatedLink}>
            <span><Compass size={18} aria-hidden /> مواقيت الصلاة الحقيقية</span>
            <small>من مرصد العبادة اليومي، عبر مزوّد المواقيت</small>
          </Link>
          <Link href="/qibla-compass" className={styles.relatedLink}>
            <span><Compass size={18} aria-hidden /> اتجاه القبلة</span>
            <small>حساب هندسي من إحداثيات موقعك</small>
          </Link>
          <Link href="/digital-tasbih" className={styles.relatedLink}>
            <span><Sparkles size={18} aria-hidden /> مسبحة النور</span>
            <small>عدّاد ذكر خاص يُحفظ على هذا الجهاز</small>
          </Link>
        </section>
      </div>
    </div>
  );
}
