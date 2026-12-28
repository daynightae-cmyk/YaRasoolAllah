import { useMemo, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import {
  BookOpen,
  Check,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Vibrate,
} from "lucide-react";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import {
  TASBIH_PRESETS,
  TASBIH_TARGETS,
  tasbihBeadLit,
  tasbihPresetFor,
  tasbihProgress,
} from "@/visual-golden/services/worship-tools";
import styles from "./DigitalTasbihPage.module.css";

const BEADS = 33;

export function DigitalTasbihPage() {
  const tasbih = useInstitution((state) => state.tasbih);
  const setTasbih = useInstitution((state) => state.setTasbih);
  const [target, setTarget] = useState<number>(33);
  const [pulse, setPulse] = useState(0);

  const activePreset = useMemo(() => tasbihPresetFor(tasbih.dhikr), [tasbih.dhikr]);
  const currentText = activePreset?.textAr ?? tasbih.dhikr ?? TASBIH_PRESETS[0].textAr;
  const progress = tasbihProgress(tasbih.count, target);
  const lit = tasbihBeadLit(tasbih.count, target, BEADS);
  const percent = Math.round((lit / BEADS) * 100);

  const increment = () => {
    setTasbih((current) => ({ count: current.count + 1 }));
    setPulse((value) => value + 1);
    try {
      navigator.vibrate?.(10);
    } catch {
      /* vibration is a progressive enhancement */
    }
  };

  const decrement = () => {
    setTasbih((current) => ({ count: Math.max(0, current.count - 1) }));
  };

  const reset = () => {
    setTasbih({ count: 0 });
  };

  const selectPreset = (preset: (typeof TASBIH_PRESETS)[number]) => {
    setTasbih({ dhikr: preset.textAr });
    setTarget(preset.target);
  };

  return (
    <div className={styles.page} data-visual="digital-tasbih">
      <div className={styles.backdrop} aria-hidden>
        <div className={styles.aurora} />
      </div>
      <div className={styles.motes} aria-hidden>
        {Array.from({ length: 9 }, (_, index) => (
          <span key={index} style={{ "--i": index } as CSSProperties} />
        ))}
      </div>

      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>
            <Sparkles size={15} aria-hidden /> مسبحة النور
          </p>
          <h1>اذكر الله… تطمئن القلوب</h1>
          <p className={styles.lead}>
            مسبحة رقمية تحفظ عدّك وذكرك على هذا الجهاز، مع أهداف جلسة تختارها أنت،
            وحبّات نور تتقدّم مع كل تسبيح. لا أرقام ثواب، ولا مقارنة، ولا بيانات تُرسل.
          </p>
          <ul className={styles.heroChips} aria-label="ملخص المسبحة">
            <li><Target size={14} aria-hidden /> أهداف 33 و99 و100</li>
            <li><Check size={14} aria-hidden /> حفظ محلي</li>
            <li><Vibrate size={14} aria-hidden /> اهتزاز خفيف</li>
          </ul>
          <div className={styles.heroActions}>
            <button
              type="button"
              className={styles.primaryAction}
              onClick={() => document.getElementById("tasbih-presets")?.scrollIntoView({ behavior: "smooth" })}
            >
              <BookOpen size={16} aria-hidden /> اختر ذكرك
            </button>
            <Link href="/prayer-guide" className={styles.ghostAction}>
              <Sparkles size={16} aria-hidden /> محراب الصلاة
            </Link>
          </div>
        </div>

        <div className={styles.orbWrap}>
          <div
            className={styles.orb}
            style={{ "--p": percent } as CSSProperties}
            data-pulse={pulse}
          >
            <div className={styles.orbHalo} aria-hidden />
            <div className={styles.orbProgress} aria-hidden />
            <div className={styles.beadRing} aria-hidden>
              {Array.from({ length: BEADS }, (_, index) => (
                <span
                  key={index}
                  className={styles.beadSlot}
                  style={{ "--angle": `${(index * 360) / BEADS}deg` } as CSSProperties}
                >
                  <i className={index < lit ? styles.beadLit : styles.bead} />
                </span>
              ))}
            </div>
            <button
              type="button"
              className={styles.orbButton}
              onClick={increment}
              aria-label={`تسبيح ${currentText} — العدد ${tasbih.count}`}
            >
              <span className={styles.orbKicker}>
                {activePreset ? "ذكر مختار" : "ذكرك الحالي"}
              </span>
              <span className={styles.orbCount} key={tasbih.count}>{tasbih.count}</span>
              <span className={styles.orbHint}>اضغط للتسبيح</span>
            </button>
          </div>

          <p className={styles.orbText} lang="ar" dir="rtl">{currentText}</p>
          {activePreset ? (
            <p className={styles.orbTranslation} lang="en" dir="ltr">{activePreset.translation}</p>
          ) : (
            <p className={styles.orbTranslation} lang="ar" dir="rtl">
              اختر ذكرًا من القائمة لإظهار التعريب المختصر.
            </p>
          )}

          <div className={styles.orbStats}>
            <div><span>الدورة</span><strong>{progress.progress} / {target}</strong></div>
            <div><span>اللفات</span><strong>{progress.rounds}</strong></div>
            <div><span>المتبقي</span><strong>{progress.remaining}</strong></div>
          </div>
        </div>
      </header>

      <div className={styles.layout}>
        <section className={styles.presets} id="tasbih-presets" aria-labelledby="tasbih-presets-title">
          <header className={styles.sectionHead}>
            <div>
              <p className={styles.kicker}><Sparkles size={15} aria-hidden /> أذكار المسبحة</p>
              <h2 id="tasbih-presets-title">اختر ذكرك</h2>
            </div>
            <p>كل ذكر يظهر بالعربية، ومعه تعريب إنجليزي مختصر من صياغة المنصة.</p>
          </header>

          {!activePreset ? (
            <div className={styles.currentCard}>
              <span>ذكرك الحالي</span>
              <strong lang="ar" dir="rtl">{currentText}</strong>
              <small>ليس من الأذكار المختارة أدناه؛ اختر ذكرًا لإظهار التعريب المختصر.</small>
            </div>
          ) : null}

          <div className={styles.presetGrid}>
            {TASBIH_PRESETS.map((preset) => {
              const selected = activePreset?.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={selected ? styles.presetOn : styles.preset}
                  aria-pressed={selected}
                  onClick={() => selectPreset(preset)}
                >
                  <span className={styles.presetArabic} lang="ar" dir="rtl">{preset.textAr}</span>
                  <span className={styles.presetTranslation} lang="en" dir="ltr">{preset.translation}</span>
                  <span className={styles.presetMeta}>الهدف {preset.target}</span>
                </button>
              );
            })}
          </div>

          <p className={styles.caveat}>
            التعريب الإنجليزي صياغة مختصرة للمنصة بجانب الذكر العربي، وليس ترجمة منشورة
            معتمدة لمجموعة أذكار محكومة. لا يعرض التطبيق أرقامًا للثواب أو القبول.
          </p>
        </section>

        <aside className={styles.controls} aria-labelledby="tasbih-controls-title">
          <header className={styles.sectionHead}>
            <div>
              <p className={styles.kicker}><Target size={15} aria-hidden /> جلسة الذكر</p>
              <h2 id="tasbih-controls-title">اضبط جلستك</h2>
            </div>
          </header>

          <div className={styles.targetGroup} role="group" aria-label="هدف الجلسة">
            {TASBIH_TARGETS.map((value) => (
              <button
                key={value}
                type="button"
                className={value === target ? styles.targetOn : styles.target}
                aria-pressed={value === target}
                onClick={() => setTarget(value)}
              >
                {value}
              </button>
            ))}
          </div>

          <div className={styles.controlRow}>
            <button type="button" className={styles.stepButton} onClick={decrement} aria-label="إنقاص العدد">
              <Minus size={16} aria-hidden /> إنقاص
            </button>
            <button type="button" className={styles.stepButton} onClick={increment} aria-label="زيادة العدد">
              <Plus size={16} aria-hidden /> زيادة
            </button>
            <button type="button" className={styles.resetButton} onClick={reset}>
              <RotateCcw size={16} aria-hidden /> تصفير
            </button>
          </div>

          <div className={styles.sessionStats}>
            <div><span>إجمالي العدّاد</span><strong>{tasbih.count}</strong></div>
            <div><span>اللفات المكتملة</span><strong>{progress.rounds}</strong></div>
            <div><span>هدف الجلسة</span><strong>{target}</strong></div>
          </div>

          <div className={styles.controlNote}>
            <Vibrate size={15} aria-hidden />
            <p>اهتزاز خفيف عند التسبيح إن كان جهازك يدعمه؛ يمكن تعطيله من إعدادات النظام.</p>
          </div>
          <div className={styles.controlNote}>
            <Target size={15} aria-hidden />
            <p>هدف الجلسة اختيار شخصي لتنظيم الذكر، وليس حكمًا شرعيًا ولا مقياسًا للقبول.</p>
          </div>
        </aside>
      </div>

      <section className={styles.guidance} aria-labelledby="tasbih-guidance-title">
        <header>
          <Sparkles size={17} aria-hidden />
          <h2 id="tasbih-guidance-title">مع الذكر</h2>
        </header>
        <div className={styles.guidanceGrid}>
          <article>
            <strong>حضور القلب</strong>
            <p>الذكر ليس مسابقة أرقام؛ اجعل قلبك حاضرًا مع كل لفظ، والعدّاد أداة تنظيم لا غاية.</p>
          </article>
          <article>
            <strong>على هذا الجهاز</strong>
            <p>يُحفظ عدّك وذكرك في متصفحك فقط، ولا يُرسل إلى خادم. مسح بيانات المتصفح يمسح الجلسة.</p>
          </article>
          <article>
            <strong>بلا أرقام ثواب</strong>
            <p>لا يعرض التطبيق أرقامًا للثواب أو القبول؛ العدد يحفظ إيقاع جلستك ويساعدك على الاستمرار.</p>
          </article>
        </div>
      </section>

      <section className={styles.tools} aria-labelledby="tasbih-tools-title">
        <header>
          <BookOpen size={17} aria-hidden />
          <h2 id="tasbih-tools-title">أدوات مرتبطة</h2>
        </header>
        <div className={styles.toolGrid}>
          <Link href="/daily#daily-adhkar" className={styles.toolLink}>
            <Sparkles size={18} aria-hidden />
            <span>أذكار اليوم</span>
            <small>من مرصد العبادة اليومي</small>
          </Link>
          <Link href="/qibla-compass" className={styles.toolLink}>
            <Target size={18} aria-hidden />
            <span>مرصد القبلة</span>
            <small>اتجاه القبلة من موقعك</small>
          </Link>
          <Link href="/prayer-guide" className={styles.toolLink}>
            <BookOpen size={18} aria-hidden />
            <span>محراب الصلاة</span>
            <small>محاور الصلاة الأربعة</small>
          </Link>
        </div>
      </section>
    </div>
  );
}
