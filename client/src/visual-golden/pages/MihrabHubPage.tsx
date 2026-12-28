import { useMemo } from "react";
import { Link } from "wouter";
import {
  getDailyVerse,
  dailyVerseDayKey,
  type DailyVerse,
} from "@/services/quranService";
import { useEffect, useState } from "react";
import { apiUrl } from "@/lib/api-origin";
import { MihrabAudioPlayer } from "@/visual-golden/components/mihrab/MihrabAudioPlayer";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { DEFAULT_RECITER_KEY, getQuranRecitations, pickReciter, reciterKey, type QuranReciterStream } from "@/visual-golden/services/quran-recitation";
import type { ApprovedAudioLibrary } from "@shared/audio-library";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { INSTITUTION_STORE_KEY } from "@/visual-golden/lib/institution/store";
import { sanitizeHifzLedger, hifzMasteryPercent, hifzResumeTarget, lanternStateFor, type HifzLedger } from "@/visual-golden/lib/institution/hifz-ledger";
import { loadShieldStore, shieldCheckedToday } from "@/visual-golden/lib/institution/shield-store";
import { readingResumeTarget, readingProgressPercent } from "@/visual-golden/lib/institution/reading-progress";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-hub.module.css";

/**
 * «محراب النور» - /mihrab (mission §5, owner reference «واجهة القسم.webp»).
 *
 * The facade mirrors the owner's main-section composition inside ONE contained
 * block: the live hifz progress ring and the mihrab niche, today's verse leaf,
 * the five destination cards, the rail of every real section, the journey
 * strip, the activity feed, the reading resume, the governed library and the
 * permanent recitation player. Every number comes from the visitor's own
 * records (hifz ledger, shield store, institution store). No invented
 * percentages, no fabricated activity, no red; a new visitor sees an honest
 * invitation, not zeros.
 *
 * Content on this route is Arabic-only (content-language declaration).
 * No depiction of prophets, companions, angels or reciters; attribution is
 * text; the player never autoplays.
 */

/**
 * T-005 / SHL-03: only real, routed destinations are listed. Every href here
 * resolves to a page in App.tsx (no soft-404 "ضلّت القافلة الطريق" doors).
 */
const WINGS = [
  {
    id: "hifz",
    title: "رحلة الحفظ",
    color: "#1d6b4a",
    items: [
      { label: "محراب الحفظ", href: "/mihrab/hifz", note: "جلسة النور اليومية ومتابعة آخر جلسة" },
      { label: "قلاع السور", href: "/mihrab/fortress", note: "كل سورة قلعة، والآية لبنة" },
      { label: "نهر التكرار", href: "/mihrab/hifz/river", note: "خمس مراحل، تكرار، واستئناف" },
      { label: "أطلس المتشابهات", href: "/mihrab/hifz/atlas", note: "اكتشف التشابه وميّز الفروق دون تغيير النص" },
      { label: "معمل التجويد", href: "/mihrab/hifz/tajweed", note: "أحكام ملوّنة على النص الموثق مع تكرار A–B" },
      { label: "خريطة المعنى والتدبّر", href: "/mihrab/hifz/meaning", note: "معاني الكلمات والتفسير الميسر وبحث في الآيات" },
      { label: "فلك الختمة", href: "/mihrab/hifz/khatma", note: "ثلاثون جزءًا في فلك وخطط ختمة تُحفظ" },
      { label: "حلقة العائلة والمعلّم", href: "/mihrab/hifz/circle", note: "دعوة وموافقة وتسميع وتقارير بصلاحيات" },
    ],
  },
  {
    id: "shield",
    title: "حصن اليوم",
    color: "#8a6a24",
    items: [
      { label: "درع النور", href: "/mihrab/fortress/shield", note: "ورد يومي من آيات الذكر مع تذكير محلي" },
      { label: "الوعي بالرقية الشرعية", href: "/mihrab/fortress/ruqyah", note: "آيات ثابتة ووعي هادئ بلا تشخيص ولا ترهيب" },
      { label: "مصباح الليل", href: "/mihrab/fortress/night", note: "جلسة نوم هادئة بمؤقت يتوقف عنده الصوت فعلًا" },
      { label: "قلاع السور", href: "/mihrab/fortress", note: "مدينة السور الـ114 وتقدم الحفظ" },
    ],
  },
  {
    id: "audio",
    title: "التلاوة والإسناد",
    color: "#2b8f84",
    items: [
      { label: "المكتبة الصوتية", href: "/mihrab/audio", note: "المشغل الدائم والمصادر المعتمدة حقوقيًا" },
      { label: "الصوت والتلاوات", href: "/audio", note: "الاستماع والتلاوة من الروافد المسجلة" },
      { label: "المصحف الكريم", href: "/quran", note: "النص الكامل في المصحف المعتمد" },
    ],
  },
  {
    id: "daily",
    title: "اليوم والعبادات",
    color: "#1f5a72",
    items: [
      { label: "الهداية اليومية والعبادة", href: "/daily", note: "المواقيت والأذكار ومحطات اليوم" },
      { label: "الآية اليومية", href: "/daily-verse", note: "آية اليوم مع مراجعتها" },
      { label: "مواقيت وقبلة", href: "/mihrab/service/times", note: "المواقيت والمدينة وطريقة الحساب واتجاه القبلة" },
      { label: "التقويم الإسلامي", href: "/calendar", note: "التاريخ الهجري والمناسبات" },
      { label: "رفيق الصيام والتقويم الهجري", href: "/mihrab/service/calendar", note: "التقويم الهجري وصيام السنن والعد التنازلي لرمضان" },
      { label: "ميزان الزكاة", href: "/mihrab/service/zakat", note: "حاسبة زكاة شفافة بأسعار مؤرخة ليست فتوى" },
      { label: "مكتبة الموثوق", href: "/mihrab/service/library", note: "فهرس المكتبة الموثقة ودليل الجهات المعتمدة" },
      { label: "مصحف للجميع", href: "/mihrab/service/accessibility", note: "قراءة مريحة بتكبير وتباين وتنقل صوتي ولوحة مفاتيح" },
      { label: "بداية الطريق", href: "/mihrab/service/begin", note: "سبع محطات للمسلم الجديد والأسرة المبتدئة" },
      { label: "بطاقات النور", href: "/mihrab/service/cards", note: "مصمّم بطاقات آية وذكر مع تصدير PNG" },
      { label: "دليل الصلاة", href: "/prayer-guide", note: "خطوات الصلاة بلا أشخاص" },
      { label: "طريق الصلاة", href: "/mihrab/service/prayer", note: "تعلم الصلاة خطوة بخطوة وتتبع تقدمك" },
      { label: "القبلة", href: "/qibla-compass", note: "اتجاه القبلة من موقعك" },
    ],
  },
] as const;

/** The five destination cards of the owner facade (real routes only).
 *  RTL renders the first child rightmost, so the array is ordered
 *  left-to-right visually: آية اليوم rightmost, then rewards, service,
 *  shield, hifz leftmost — matching «واجهة القسم». */
const DESTINATIONS = [
  { id: "verse", title: "آية اليوم", note: "", href: "/daily-verse", icon: "verse" },
  { id: "rewards", title: "المكافآت والإنجازات", note: "جوائزك في رحلتك", href: "/mihrab/fortress", icon: "trophy" },
  { id: "service", title: "خدمة الناس في دينهم", note: "لنشر الخير والعلم", href: "/daily", icon: "people" },
  { id: "shield", title: "التحصين بالأذكار", note: "حماية ونور دائم", href: "/mihrab/fortress/shield", icon: "shield" },
  { id: "hifz", title: "حفظ القرآن الكريم", note: "خطوة نحو الإتقان", href: "/mihrab/hifz", icon: "book" },
] as const;

/** Lantern states from the user's own record — never invented numbers. */
const LANTERNS = [
  { id: "new", label: "جديد", color: "#8fe3b0" },
  { id: "soon", label: "قريب", color: "#ffc46b" },
  { id: "rooted", label: "راسخ", color: "#aebcff" },
] as const;

type RecitersState =
  | { state: "idle" | "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; items: QuranReciterStream[] };

type LibraryState =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; sources: ApprovedAudioLibrary };

function readHifzLedger(): HifzLedger {
  try {
    const raw = localStorage.getItem(INSTITUTION_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { hifzLedger?: unknown };
      return sanitizeHifzLedger(parsed.hifzLedger);
    }
  } catch {
    // storage unavailable: the facade still renders its invitation
  }
  return { sessions: [], marks: [] };
}

export default function MihrabHubPage() {
  const surahs = useMemo(() => QURAN_CHAPTERS, []);
  const [surah, setSurah] = useState(1);
  const [selectedKey, setSelectedKey] = useState<string | null>(DEFAULT_RECITER_KEY);
  const [reciters, setReciters] = useState<RecitersState>({ state: "loading" });
  const [library, setLibrary] = useState<LibraryState>({ state: "loading" });
  const [verse, setVerse] = useState<DailyVerse | null>(null);
  const [verseFailed, setVerseFailed] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [ledger, setLedger] = useState<HifzLedger>(() => readHifzLedger());
  const [shieldDone, setShieldDone] = useState(0);
  const [playerOpen, setPlayerOpen] = useState(false);
  const favorites = useInstitution((state) => state.favorites);
  const journey = useInstitution((state) => state.journey);
  const reading = useInstitution((state) => state.readingProgress);

  /* ---- today's verse from the verified corpus ---- */
  useEffect(() => {
    let cancelled = false;
    getDailyVerse()
      .then((result) => {
        if (!cancelled) setVerse(result);
      })
      .catch(() => {
        if (!cancelled) setVerseFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---- provider reciters for the player ---- */
  useEffect(() => {
    const controller = new AbortController();
    setReciters({ state: "loading" });
    getQuranRecitations(surah, controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setReciters({ state: "ready", items: payload.reciters });
        const current = payload.reciters.find((item) => reciterKey(item) === selectedKey);
        const chosen = current ?? pickReciter(payload.reciters, selectedKey);
        setSelectedKey(chosen ? reciterKey(chosen) : null);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setReciters({
          state: "error",
          message: error instanceof Error ? error.message : "تعذر جلب قائمة القراء من المصدر.",
        });
      });
    return () => controller.abort();
  }, [surah, reloadToken]);

  /* ---- governed approved library ---- */
  useEffect(() => {
    const controller = new AbortController();
    setLibrary({ state: "loading" });
    fetch(apiUrl("/api/content/audio/library"), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("تعذر تحميل المكتبة المعتمدة.");
        const sources = await response.json() as ApprovedAudioLibrary;
        if (controller.signal.aborted) return;
        setLibrary({ state: "ready", sources });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLibrary({
          state: "error",
          message: error instanceof Error ? error.message : "تعذر تحميل المكتبة المعتمدة.",
        });
      });
    return () => controller.abort();
  }, [reloadToken]);

  /* ---- honest local records for the facade stats ---- */
  useEffect(() => {
    setLedger(readHifzLedger());
    setShieldDone(shieldCheckedToday(loadShieldStore()).length);
  }, [reloadToken]);

  const recitersForPlayer = reciters.state === "ready" ? reciters.items : [];
  const recitersLoading = reciters.state === "loading" || reciters.state === "idle";
  const verseDay = useMemo(() => dailyVerseDayKey(), []);
  const mastery = hifzMasteryPercent(ledger);
  const resume = hifzResumeTarget(ledger);
  const lantern = lanternStateFor(ledger);
  const readResume = readingResumeTarget(reading);
  const readPercent = readResume ? readingProgressPercent(readResume) : null;
  const surahName = surahs.find((item) => item.number === surah)?.arabicName ?? `سورة ${surah}`;

  return (
    <main
      data-mihrab=""
      data-visual="mihrab-hub"
      className={styles.page}
      dir="rtl"
      lang="ar"
    >
      {/* ---- Row 1: progress card + mihrab niche + verse leaf ---- */}
      <header className={styles.hero} aria-labelledby="mihrab-title">
        <section className={styles.progressCard} aria-label="تقدمي في الحفظ">
          <div className={styles.progressRing} style={{ ["--p" as string]: `${mastery ?? 0}%` }} role="img" aria-label={mastery === null ? "لم تسجّل حفظًا بعد" : `نسبة الإتقان ${mastery}٪`}>
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" className={styles.ringTrack} />
              <circle cx="60" cy="60" r="52" className={styles.ringValue} />
            </svg>
            <span className={styles.ringCenter}>
              {mastery === null ? "—" : `${mastery}٪`}
            </span>
          </div>
          <div className={styles.progressText}>
            <strong>تقدمي في الحفظ</strong>
            {mastery === null ? (
              <p>لم تسجّل إتقان سورة بعد — ابدأ بجلسة النور</p>
            ) : (
              <p>أتقنت {ledger.marks.filter((mark) => mark.mastered).length} سورة من 114</p>
            )}
            <Link href="/mihrab/hifz" className={styles.progressCta}>
              متابعة الحفظ
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </div>
        </section>

        <section className={styles.niche} aria-labelledby="mihrab-title">
          <MihrabPlate name="hub-hero-arch" position="50% 48%" scrim="strong" className={styles.nichePlate} />
          <h1 id="mihrab-title" className={styles.title}>محراب النور</h1>
          <p className={styles.subtitle}>Mihrab Al-Noor</p>
          <p className={styles.tagline}>حفظ القرآن + التحصين بالأذكار + خدمة الناس في دينهم</p>
          <div className={styles.lamps} role="group" aria-label="فوانيس محفوظك">
            {LANTERNS.map((lanternItem) => (
              <button
                key={lanternItem.id}
                type="button"
                className={`${styles.lampButton} ${lantern === lanternItem.id ? styles.lampActive : ""}`}
                style={{ ["--c" as string]: lanternItem.color }}
                aria-label={`فانوس ${lanternItem.label}`}
                aria-pressed={lantern === lanternItem.id}
              >
                <svg viewBox="0 0 60 90" fill="none" stroke="#f6e3ae" strokeWidth="1.5" aria-hidden="true">
                  <path d="M30 0v14M20 24h20L30 14zM20 24C8 36 8 58 20 70h20c12-12 12-34 0-46" fill={lanternItem.color} fillOpacity="0.35" />
                  <path d="M30 24v46M14 47h32M18 76h24M30 76v10" />
                </svg>
                <b>{lanternItem.label}</b>
              </button>
            ))}
          </div>
          {resume && (
            <p className={styles.resumeNote}>
              آخر جلسة: سورة {surahs.find((item) => item.number === resume.surah)?.arabicName ?? resume.surah} — {resume.completedAyahs}/{resume.totalAyahs} آية
            </p>
          )}
        </section>

        <aside className={styles.verseLeaf} aria-label="آية اليوم">
          <MihrabPlate name="hub-verse-scroll" position="50% 50%" scrim="soft" className={styles.versePlate} />
          <p className={styles.verseKicker}>آية اليوم</p>
          {verse ? (
            <>
              <p className={styles.verseText} lang="ar" dir="rtl">{verse.arabic}</p>
              <p className={styles.verseRef}>
                سورة {verse.surahName}، الآية {verse.ayah}
                <Link href={`/quran?surah=${verse.surah}&ayah=${verse.ayah}`} className={styles.verseLink}>
                  النص الكامل في المصحف
                </Link>
              </p>
            </>
          ) : verseFailed ? (
            <p className={styles.verseRef} role="status">
              تعذّر قراءة آية اليوم من المصحف المحلي — لا يُعرض نص بديل غير موثق.
            </p>
          ) : (
            <p className={styles.verseRef} role="status" data-verse-day={verseDay}>
              جارٍ قراءة آية اليوم من المصحف الموثق…
            </p>
          )}
        </aside>
      </header>

      {/* ---- Row 2: the five destination cards ---- */}
      <nav className={styles.destinations} aria-label="وجهات المحراب">
        {DESTINATIONS.map((destination) => (
          <Link key={destination.id} href={destination.href} className={styles.destinationCard} data-destination={destination.id}>
            <span className={styles.destinationIcon} aria-hidden="true">
              <DestinationGlyph kind={destination.icon} />
            </span>
            <span className={styles.destinationText}>
              <strong>{destination.title}</strong>
              {destination.note && <small>{destination.note}</small>}
            </span>
            <svg className={styles.destinationArrow} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        ))}
      </nav>

      {/* ---- Row 3: section rail + records ---- */}
      <div className={styles.body}>
        <section className={styles.wingsCard} aria-label="أبواب المحراب">
          <div className={styles.wingsGrid}>
            {WINGS.map((wing) => (
              <div key={wing.id} className={styles.wing} style={{ ["--c" as string]: wing.color }}>
                <h2 className={styles.wingTitle}>{wing.title}</h2>
                <nav className={styles.wingRow} aria-label={wing.title}>
                  {wing.items.map((item) => (
                    <Link
                      key={`${wing.id}-${item.href}-${item.label}`}
                      href={item.href}
                      className={styles.door}
                      title={item.note}
                    >
                      <span className={styles.doorLabel}>{item.label}</span>
                    </Link>
                  ))}
                </nav>
              </div>
            ))}
          </div>
          <p className={styles.aboutLine}>
            <AboutGlyph />
            <strong>وصف القسم</strong>
            <span>عالم روحي متكامل يجمع بين حفظ القرآن الكريم والتحصين بالأذكار وخدمة الناس في دينهم، ليكون دائمًا أقرب إلى الله وأكثر نفعًا للمجتمع.</span>
          </p>
        </section>

        <div className={styles.sideCol}>
          <section className={styles.journeyCard} aria-labelledby="journey-title">
            <h2 id="journey-title" className={styles.midTitle}>
              <JourneyGlyph />
              رحلة القسم
            </h2>
            <ol className={styles.journeyTrack}>
              <li className={styles.journeyStep} data-done={ledger.sessions.length > 0 ? "true" : "false"}>
                <span className={styles.journeyNode} aria-hidden="true"><StepGlyph kind="book" /></span>
                <strong>الحفظ</strong>
                <small>{ledger.sessions.length > 0 ? `${ledger.sessions.length} جلسة` : "ابدأ"}</small>
              </li>
              <li className={styles.journeyStep} data-done={shieldDone > 0 ? "true" : "false"}>
                <span className={styles.journeyNode} aria-hidden="true"><StepGlyph kind="shield" /></span>
                <strong>التحصين</strong>
                <small>{shieldDone > 0 ? `${shieldDone}/4 اليوم` : "ابدأ"}</small>
              </li>
              <li className={styles.journeyStep} data-done={favorites.length > 0 ? "true" : "false"}>
                <span className={styles.journeyNode} aria-hidden="true"><StepGlyph kind="people" /></span>
                <strong>الخدمة</strong>
                <small>{favorites.length > 0 ? `${favorites.length} مفضلة` : "اكتب مفضلتك"}</small>
              </li>
              <li className={styles.journeyStep} data-done={ledger.marks.some((mark) => mark.mastered) ? "true" : "false"}>
                <span className={styles.journeyNode} aria-hidden="true"><StepGlyph kind="gift" /></span>
                <strong>المكافآت</strong>
                <small>{ledger.marks.filter((mark) => mark.mastered).length > 0 ? "أتقنت سورة" : "في الطريق"}</small>
              </li>
            </ol>
          </section>

          <section className={styles.activityCard} aria-labelledby="activity-title">
            <h2 id="activity-title" className={styles.midTitle}>
              <ActivityGlyph />
              أحدث النشاطات
            </h2>
            {journey.length === 0 ? (
              <p className={styles.activityEmpty}>لا نشاط بعد — ابدأ من أي وجهة أعلاه.</p>
            ) : (
              <ul className={styles.activityList}>
                {journey.slice(0, 3).map((event) => (
                  <li key={event.id} className={styles.activityItem}>
                    <span className={styles.activityDot} aria-hidden="true" />
                    <span className={styles.activityLabel}>{event.label}</span>
                    <time className={styles.activityTime} dateTime={new Date(event.at).toISOString()}>
                      {formatRelative(event.at)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className={styles.miniRow}>
            <section className={styles.miniCard} aria-labelledby="reading-title">
              <h2 id="reading-title" className={styles.miniTitle}>
                <ReadingGlyph />
                تابع قراءتك
              </h2>
              {readResume ? (
                <>
                  <p className={styles.readingLabel}>{readResume.titleAr}</p>
                  <p className={styles.readingLocation}>{readResume.locationAr}</p>
                  {readPercent !== null && (
                    <div className={styles.readingBar} role="img" aria-label={`تقدم القراءة ${readPercent}٪`}>
                      <span style={{ ["--p" as string]: `${readPercent}%` }} />
                      <b>{readPercent}٪</b>
                    </div>
                  )}
                  <Link href={readResume.path} className={styles.miniCta}>
                    أكمل القراءة
                  </Link>
                </>
              ) : (
                <p className={styles.readingEmpty}>لم تبدأ قراءة بعد — افتح أي كتاب أو سورة من المحراب.</p>
              )}
            </section>

            <section className={styles.miniCard} aria-labelledby="mihrab-library-title">
              <h2 id="mihrab-library-title" className={styles.miniTitle}>
                <LibraryGlyph />
                مكتبة المحتوى
              </h2>
              {library.state === "ready" && library.sources.length > 0 ? (
                <ul className={styles.libraryList}>
                  {library.sources.slice(0, 2).map((source) => (
                    <li key={source.key} className={styles.libraryItem}>
                      <strong className={styles.libraryName}>{source.nameAr}</strong>
                      <span className={styles.libraryMeta}>
                        {source.recitations.length} تلاوة
                        {source.checkedOn ? ` · مراجعة ${source.checkedOn}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.libraryEmpty}>
                  {library.state === "error"
                    ? "تعذّر تحميل المكتبة المعتمدة حاليًا."
                    : library.state === "loading"
                      ? "جارٍ قراءة المكتبة المعتمدة…"
                      : "لا مصادر صوتية معتمدة بعد — تُعرض هنا حين تُعتمد حقوقيًا."}
                </p>
              )}
              <Link href="/library" className={styles.miniCta}>
                استعرض المكتبة
              </Link>
            </section>
          </div>
        </div>
      </div>

      {/* ---- Row 4: the permanent player, compact until opened ---- */}
      <section className={styles.playerBlock} aria-label="مشغل التلاوة الدائم">
        <button
          type="button"
          className={styles.playerToggle}
          aria-expanded={playerOpen}
          aria-controls="mihrab-player-drawer"
          onClick={() => setPlayerOpen((value) => !value)}
        >
          <span className={styles.playerMark} aria-hidden="true">♪</span>
          <span className={styles.playerLabel}>
            <strong>المشغل الدائم</strong>
            <small>
              {surahName}
              {reciters.state === "ready"
                ? " · اختر القارئ وابدأ التلاوة"
                : recitersLoading
                  ? " · جارٍ جلب القراء من المزوّد"
                  : " · تعذّر جلب قائمة القراء"}
            </small>
          </span>
          <span className={styles.playerChevron} aria-hidden="true">{playerOpen ? "إخفاء" : "فتح المشغل"}</span>
        </button>
        {playerOpen ? (
          <div className={styles.playerDrawer} id="mihrab-player-drawer">
            <MihrabAudioPlayer
              surah={surah}
              onSurahChange={setSurah}
              surahs={surahs}
              reciters={recitersForPlayer}
              recitersLoading={recitersLoading}
              selectedKey={selectedKey}
              onReciterChange={setSelectedKey}
            />
            {reciters.state === "error" && (
              <p role="alert" className={styles.notice}>
                {reciters.message}
                <button type="button" className={styles.retryButton} onClick={() => setReloadToken((token) => token + 1)}>
                  إعادة المحاولة
                </button>
              </p>
            )}
          </div>
        ) : null}
      </section>

      {library.state === "error" && (
        <p role="alert" className={styles.notice}>
          {library.message}
          <button type="button" className={styles.retryButton} onClick={() => setReloadToken((token) => token + 1)}>
            إعادة المحاولة
          </button>
        </p>
      )}
    </main>
  );
}

/** Relative time in Arabic for the activity feed (real timestamps only). */
function formatRelative(at: number): string {
  const diff = Date.now() - at;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "الآن";
  if (minutes < 60) return `منذ ${minutes} دقيقة`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `منذ ${hours} ساعة`;
  const days = Math.floor(hours / 24);
  return `منذ ${days} يوم`;
}

/** Geometric destination glyphs (no emoji in the interface). */
function DestinationGlyph({ kind }: { kind: string }) {
  if (kind === "book") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" strokeLinejoin="round" />
        <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "shield") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" strokeLinejoin="round" />
        <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "people") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" strokeLinecap="round" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "trophy") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" strokeLinejoin="round" />
      <path d="M9 8h6M9 12h4" strokeLinecap="round" />
    </svg>
  );
}

function StepGlyph({ kind }: { kind: "book" | "shield" | "people" | "gift" }) {
  if (kind === "book") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "shield") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "people") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="9" cy="7" r="4" />
        <path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7ZM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7Z" strokeLinejoin="round" />
    </svg>
  );
}

function JourneyGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="6" cy="19" r="3" />
      <path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" strokeLinecap="round" />
      <circle cx="18" cy="5" r="3" />
    </svg>
  );
}

function ActivityGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function AboutGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4M12 8h.01" strokeLinecap="round" />
    </svg>
  );
}

function LibraryGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" strokeLinejoin="round" />
      <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" strokeLinejoin="round" />
    </svg>
  );
}

function ReadingGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" strokeLinejoin="round" />
    </svg>
  );
}
