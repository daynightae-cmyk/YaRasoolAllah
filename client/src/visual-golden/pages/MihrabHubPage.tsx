import { useMemo } from "react";
import { Link } from "wouter";
import { getDailyVerse, dailyVerseDayKey, type DailyVerse } from "@/services/quranService";
import { useEffect, useState } from "react";
import { apiUrl } from "@/lib/api-origin";
import { MihrabAudioPlayer } from "@/visual-golden/components/mihrab/MihrabAudioPlayer";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { DEFAULT_RECITER_KEY, getQuranRecitations, pickReciter, reciterKey, type QuranReciterStream } from "@/visual-golden/services/quran-recitation";
import type { ApprovedAudioLibrary } from "@shared/audio-library";
import styles from "./mihrab-hub.module.css";

/**
 * «محراب النور» — /mihrab (mission §5, built from kit/hub.html and raised).
 *
 * The hall: a live mihrab niche with three lanterns (new / soon / rooted,
 * from the user's own record — never invented numbers), today's verse from
 * the verified Tanzil corpus, then three wings of real destinations. A new
 * visitor sees an invitation to begin, not zeros.
 *
 * Content on this route is Arabic-only (content-language declaration).
 * No depiction of prophets, companions, angels or reciters; attribution is
 * text; the player never autoplays.
 */

/**
 * T-005 / SHL-03: only real, routed destinations are listed. Every href here
 * resolves to a page in App.tsx (no soft-404 "ضلّت القافلة الطريق" doors).
 * Hidden doors are not rendered as dead links; wings that have a real page
 * list it, and related routes (audio, daily, Quran) are linked from the wing
 * that actually owns them.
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
    ],
  },
  {
    id: "shield",
    title: "حصن اليوم",
    color: "#8a6a24",
    items: [
      { label: "درع النور", href: "/mihrab/fortress/shield", note: "ورد يومي من آيات الذكر مع تذكير محلي" },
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
      { label: "التقويم الإسلامي", href: "/calendar", note: "التاريخ الهجري والمناسبات" },
      { label: "دليل الصلاة", href: "/prayer-guide", note: "خطوات الصلاة بلا أشخاص" },
      { label: "القبلة", href: "/qibla-compass", note: "اتجاه القبلة من موقعك" },
    ],
  },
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

export default function MihrabHubPage() {
  const surahs = useMemo(() => QURAN_CHAPTERS, []);
  const [surah, setSurah] = useState(1);
  const [selectedKey, setSelectedKey] = useState<string | null>(DEFAULT_RECITER_KEY);
  const [reciters, setReciters] = useState<RecitersState>({ state: "loading" });
  const [library, setLibrary] = useState<LibraryState>({ state: "loading" });
  const [verse, setVerse] = useState<DailyVerse | null>(null);
  const [verseFailed, setVerseFailed] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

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

  const recitersForPlayer = reciters.state === "ready" ? reciters.items : [];
  const recitersLoading = reciters.state === "loading" || reciters.state === "idle";
  const verseDay = useMemo(() => dailyVerseDayKey(), []);

  return (
    <main
      data-mihrab=""
      className={styles.page}
      dir="rtl"
      lang="ar"
    >
      <header className={styles.hero}>
        <section className={styles.niche} aria-labelledby="mihrab-title">
          <h1 id="mihrab-title" className={styles.title}>محراب النور</h1>
          <div className={styles.lamps} role="group" aria-label="فوانيس محفوظك">
            {LANTERNS.map((lantern) => (
              <button
                key={lantern.id}
                type="button"
                className={styles.lampButton}
                style={{ ["--c" as string]: lantern.color }}
                aria-label={`فانوس ${lantern.label}`}
              >
                <svg viewBox="0 0 60 90" fill="none" stroke="#f6e3ae" strokeWidth="1.5" aria-hidden="true">
                  <path d="M30 0v14M20 24h20L30 14zM20 24C8 36 8 58 20 70h20c12-12 12-34 0-46" fill={lantern.color} fillOpacity="0.35" />
                  <path d="M30 24v46M14 47h32M18 76h24M30 76v10" />
                </svg>
                <b>{lantern.label}</b>
              </button>
            ))}
          </div>
        </section>

        <aside className={styles.verseLeaf} aria-label="آية اليوم">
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

      {/* The permanent player — the mission asks for «المشغل الدائم». */}
      <section className={styles.playerBlock} aria-label="مشغل التلاوة الدائم">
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
      </section>

      {/* The three wings of real destinations. */}
      <div className={styles.wings}>
        {WINGS.map((wing) => (
          <section key={wing.id} className={styles.wing} aria-labelledby={`wing-${wing.id}`}>
            <h2 id={`wing-${wing.id}`} className={styles.wingTitle} style={{ ["--c" as string]: wing.color }}>
              {wing.title}
            </h2>
            <nav className={styles.wingRow} aria-label={wing.title}>
              {wing.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={styles.door}
                  style={{ ["--c" as string]: wing.color }}
                >
                  <span className={styles.doorLabel}>{item.label}</span>
                  <span className={styles.doorNote}>{item.note}</span>
                </Link>
              ))}
            </nav>
          </section>
        ))}
      </div>

      {/* The governed library appears only when at least one source is
          explicitly approved; empty is silence, not a placeholder. */}
      {library.state === "ready" && library.sources.length > 0 && (
        <section className={styles.library} aria-labelledby="mihrab-library-title">
          <h2 id="mihrab-library-title" className={styles.libraryTitle}>
            مصادر صوتية معتمدة حقوقيًا
          </h2>
          <ul className={styles.libraryList}>
            {library.sources.map((source) => (
              <li key={source.key} className={styles.libraryItem}>
                <strong className={styles.libraryName}>{source.nameAr}</strong>
                <span className={styles.libraryMeta}>
                  {source.attribution}
                  {source.checkedOn ? ` — آخر مراجعة للحقوق: ${source.checkedOn}` : ""}
                </span>
                <span className={styles.libraryCount}>
                  {source.recitations.length} تلاوة
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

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
