/**
 * B04 «أطلس المتشابهات» — /mihrab/hifz/atlas
 *
 * The owner reference «أطلس المتشابهات القرآنية الفاخر»:
 *  - starry night sky over a glowing network of verse nodes (one highlighted);
 *  - side panel: the selected group, number of similar verses, similarity
 *    percentage, level;
 *  - two facing verse panels with word tiles that highlight the difference;
 *  - two real actions: «أين أكمل؟» (recall drill: complete from memory) and
 *    «ما الفرق؟» (differential highlight).
 *
 * Honesty: similarity is computed by /api/content/quran/similar from the
 * verbatim Tanzil corpus (trigram Jaccard ≥ 0.18, disclosed on the page).
 * The verse text is never altered, reordered or generated; highlighting is
 * visual only. Every node opens a real verse, and every action has an effect.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowLeft, ArrowRight, BookOpen, Compass, Play, Sparkles } from "lucide-react";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { diffVerses } from "@shared/quran-mutashabihat";
import { getSimilarVerses, type SimilarResponse, type SimilarVerseHit } from "@/visual-golden/services/mutashabihat";
import { getDailyVerse, type DailyVerse } from "@/services/quranService";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-atlas.module.css";

type Status = "loading" | "ready" | "empty" | "error";

interface Selected {
  surah: number;
  ayah: number;
}

function parseSelection(search: string): Selected {
  const params = new URLSearchParams(search);
  const surah = Number.parseInt(params.get("surah") ?? "", 10);
  const ayah = Number.parseInt(params.get("ayah") ?? "", 10);
  if (Number.isInteger(surah) && Number.isInteger(ayah) && surah >= 1 && surah <= 114 && ayah >= 1) {
    const chapter = QURAN_CHAPTERS.find((item) => item.number === surah);
    if (chapter && ayah <= chapter.ayahCount) return { surah, ayah };
  }
  return { surah: 1, ayah: 1 };
}

function parsePartner(search: string): { surah: number; ayah: number } | null {
  const raw = new URLSearchParams(search).get("with");
  if (!raw) return null;
  const [s, a] = raw.split(":").map((part) => Number.parseInt(part, 10));
  if (!Number.isInteger(s) || !Number.isInteger(a) || s < 1 || s > 114 || a < 1) return null;
  const chapter = QURAN_CHAPTERS.find((item) => item.number === s);
  if (!chapter || a > chapter.ayahCount) return null;
  return { surah: s, ayah: a };
}

function chapterOf(surah: number) {
  return QURAN_CHAPTERS.find((item) => item.number === surah);
}

function levelOf(score: number): string {
  if (score >= 0.85) return "قريب جدًا";
  if (score >= 0.55) return "متوسط";
  return "بعيد";
}

function splitWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

/** Fetch one verse's verbatim text from the governed local corpus endpoint. */
async function fetchAyahText(surah: number, ayah: number, signal?: AbortSignal): Promise<string> {
  const response = await fetch(`/api/content/quran/surahs/${surah}/ayahs`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) return "";
  const rows = (await response.json()) as Array<{ ayahNumber?: number; ayah?: number; textAr?: string }>;
  if (!Array.isArray(rows)) return "";
  return rows.find((item) => (item.ayahNumber ?? item.ayah) === ayah)?.textAr ?? "";
}

/** Node positions around the central highlighted verse — a real constellation. */
const NODE_POSITIONS = [
  { x: 50, y: 50 },
  { x: 24, y: 22 },
  { x: 68, y: 20 },
  { x: 12, y: 56 },
  { x: 80, y: 48 },
  { x: 30, y: 76 },
  { x: 72, y: 80 },
];

export function MihrabAtlasPage() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const selected = useMemo(() => parseSelection(search), [search]);
  const partner = useMemo(() => parsePartner(search), [search]);
  const [status, setStatus] = useState<Status>("loading");
  const [result, setResult] = useState<SimilarResponse | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"diff" | "recall">("diff");
  const [reveal, setReveal] = useState(false);
  const [daily, setDaily] = useState<DailyVerse | null>(null);
  const [surahPick, setSurahPick] = useState(selected.surah);
  const [ayahPick, setAyahPick] = useState(selected.ayah);
  const [reloadToken, setReloadToken] = useState(0);
  const [ownText, setOwnText] = useState("");
  const [partnerText, setPartnerText] = useState("");

  const chapter = chapterOf(selected.surah);

  useEffect(() => {
    let cancelled = false;
    getDailyVerse().then((verse) => { if (!cancelled) setDaily(verse); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  // Keep the picker in sync with the URL (e.g. after choosing today's verse).
  useEffect(() => { setSurahPick(selected.surah); setAyahPick(selected.ayah); }, [selected.surah, selected.ayah]);

  // Similar verses for the selection — fetched for the comparison as well.
  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setError("");
    getSimilarVerses(selected.surah, selected.ayah, controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setResult(payload);
        setStatus(payload.empty ? "empty" : "ready");
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "تعذّر حساب المتشابهات");
        setStatus("error");
      });
    return () => controller.abort();
  }, [selected.surah, selected.ayah, reloadToken]);

  // The two verbatim texts shown side by side.
  useEffect(() => {
    const controller = new AbortController();
    setOwnText("");
    fetchAyahText(selected.surah, selected.ayah, controller.signal)
      .then((text) => { if (!controller.signal.aborted) setOwnText(text); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [selected.surah, selected.ayah]);

  useEffect(() => {
    setPartnerText("");
    if (!partner) return;
    const controller = new AbortController();
    fetchAyahText(partner.surah, partner.ayah, controller.signal)
      .then((text) => { if (!controller.signal.aborted) setPartnerText(text); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [partner]);

  const partnerHit = partner
    ? result?.hits.find((hit) => hit.surah === partner.surah && hit.ayah === partner.ayah) ?? null
    : null;
  const topHit = partnerHit ?? result?.hits[0] ?? null;
  const shownPartner = partner ?? (topHit ? { surah: topHit.surah, ayah: topHit.ayah } : null);
  const shownPartnerName = shownPartner
    ? `${chapterOf(shownPartner.surah)?.arabicName ?? ""} ${shownPartner.ayah}`
    : "";

  // When no partner was chosen, the top hit's text comes from the payload.
  const effectivePartnerText = partnerText || (partner ? "" : topHit?.text ?? "");

  const diff = useMemo(
    () => (ownText && effectivePartnerText ? diffVerses(ownText, effectivePartnerText) : null),
    [ownText, effectivePartnerText],
  );

  const select = useCallback((surah: number, ayah: number) => {
    setMode("diff");
    setReveal(false);
    navigate(`/mihrab/hifz/atlas?surah=${surah}&ayah=${ayah}`);
  }, [navigate]);

  const openCompare = useCallback((hit: SimilarVerseHit) => {
    setMode("diff");
    setReveal(false);
    navigate(`/mihrab/hifz/atlas?surah=${selected.surah}&ayah=${selected.ayah}&with=${hit.surah}:${hit.ayah}`);
  }, [navigate, selected.surah, selected.ayah]);

  const partnerWords = splitWords(effectivePartnerText);
  const hiddenFrom = partnerWords.length > 2 ? Math.max(1, Math.floor(partnerWords.length * 0.55)) : partnerWords.length;
  const shownCount = reveal ? partnerWords.length : hiddenFrom;

  const pairLabel = partner && shownPartner
    ? `${chapter?.arabicName ?? ""} ${selected.ayah} ↔ ${shownPartnerName}`
    : `${chapter?.arabicName ?? ""} ${selected.ayah}${topHit ? ` ↔ ${topHit.arabicName} ${topHit.ayah}` : ""}`;

  const applyPicker = useCallback(() => {
    const picked = chapterOf(surahPick);
    const ayah = Math.min(Math.max(1, ayahPick), picked?.ayahCount ?? 1);
    select(surahPick, ayah);
  }, [surahPick, ayahPick, select]);

  return (
    <div className={styles.page} data-mihrab data-visual="mihrab-atlas">
      <header className={styles.top}>
        <Link href="/mihrab/hifz" className={styles.crumb}>
          <ArrowRight size={16} aria-hidden="true" /> محراب الحفظ
        </Link>
        <span className={styles.crumbSep} aria-hidden="true">/</span>
        <span className={styles.crumbCurrent}>أطلس المتشابهات</span>
      </header>

      <main className={styles.layout}>
        <section className={styles.sky} aria-labelledby="atlas-title">
          <div className={styles.skyStars} aria-hidden="true" />
          <MihrabPlate name="atlas-constellation" position="50% 50%" scrim="soft" />
          <header className={styles.titleBlock}>
            <h1 id="atlas-title">أطلس المتشابهات</h1>
            <p className={styles.subtitle}>اكتشف التشابه .. وميّز الفروق</p>
          </header>

          {/* The constellation: the selected verse in the glowing centre, its
              computed similar verses as real buttons around it. */}
          <div className={styles.constellation} role="group" aria-label="شبكة الآيات المتشابهة">
            <svg className={styles.links} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {NODE_POSITIONS.slice(1).map((pos, index) => (
                <line key={index} x1="50" y1="50" x2={pos.x} y2={pos.y} />
              ))}
            </svg>
            <button
              type="button"
              className={styles.centreNode}
              onClick={() => select(selected.surah, selected.ayah)}
              aria-label={`الآية المحددة ${chapter?.arabicName ?? ""} ${selected.ayah}`}
              aria-pressed={!partner}
            >
              <BookOpen size={30} aria-hidden="true" />
            </button>
            {(result?.hits ?? []).slice(0, NODE_POSITIONS.length - 1).map((hit, index) => {
              const pos = NODE_POSITIONS[index + 1];
              const active = partner?.surah === hit.surah && partner?.ayah === hit.ayah;
              return (
                <button
                  key={`${hit.surah}:${hit.ayah}`}
                  type="button"
                  className={`${styles.node} ${active ? styles.nodeActive : ""}`}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                  onClick={() => openCompare(hit)}
                  aria-label={`${hit.arabicName} ${hit.ayah} — تشابه ${Math.round(hit.score * 100)}٪`}
                  aria-pressed={active}
                  data-atlas-node={`${hit.surah}:${hit.ayah}`}
                >
                  <BookOpen size={18} aria-hidden="true" />
                  <span>{hit.arabicName} {hit.ayah}</span>
                </button>
              );
            })}
          </div>

          <form
            className={styles.picker}
            onSubmit={(event) => { event.preventDefault(); applyPicker(); }}
            aria-label="اختر آية للبحث عن متشابهاتها"
          >
            <label className={styles.pickerLabel}>
              السورة
              <select
                value={surahPick}
                onChange={(event) => { const s = Number(event.target.value); setSurahPick(s); setAyahPick(1); }}
              >
                {QURAN_CHAPTERS.map((item) => (
                  <option key={item.number} value={item.number}>{item.number}. {item.arabicName}</option>
                ))}
              </select>
            </label>
            <label className={styles.pickerLabel}>
              الآية
              <input
                type="number"
                min={1}
                max={chapterOf(surahPick)?.ayahCount ?? 1}
                value={ayahPick}
                onChange={(event) => setAyahPick(Number(event.target.value) || 1)}
              />
            </label>
            <button type="submit" className={styles.goldBtn}>
              <Sparkles size={16} aria-hidden="true" /> اعرض المتشابهات
            </button>
          </form>
        </section>

        <aside className={styles.panel} aria-label="المجموعة المحددة">
          <h2 className={styles.panelTitle}><Compass size={18} aria-hidden="true" /> المجموعة المحددة</h2>
          <div className={styles.groupRing} aria-hidden="true">
            <span className={styles.groupRingInner}><BookOpen size={30} /></span>
          </div>
          <p className={styles.groupName} data-atlas-pair>{pairLabel}</p>
          <dl className={styles.figures}>
            <div>
              <dt>عدد الآيات المتشابهة</dt>
              <dd data-atlas-count>{result ? result.hits.length : "—"}</dd>
            </div>
            <div>
              <dt>نسبة التشابه</dt>
              <dd data-atlas-score>{topHit ? `${Math.round(topHit.score * 100)}٪` : "—"}</dd>
            </div>
            <div>
              <dt>المستوى</dt>
              <dd>{topHit ? levelOf(topHit.score) : "—"}</dd>
            </div>
          </dl>
          <p className={styles.method}>
            تُحسب النسبة بمقارنة ثلاثية الكلمات (trigram) بعتبة {result ? Math.round(result.method.threshold * 100) : 18}٪ على نص المصحف
            المكتوب حرفيًا من مصدر تنزيل. النص المعروض لا يتغير.
          </p>
        </aside>
      </main>

      {/* Comparison of the two verses — real text, diff highlight only. */}
      <section className={styles.compare} aria-labelledby="atlas-compare-title">
        <h2 id="atlas-compare-title" className={styles.compareTitle}>مقارنة الآيات</h2>
        {status === "loading" ? (
          <p className={styles.notice} role="status">جارٍ حساب المتشابهات من المصحف…</p>
        ) : status === "error" ? (
          <p className={styles.notice} role="alert">
            {error}
            <button type="button" className={styles.retryBtn} onClick={() => setReloadToken((token) => token + 1)}>إعادة المحاولة</button>
          </p>
        ) : status === "empty" && !partner ? (
          <p className={styles.notice} role="status">
            لا توجد آيات متشابهة فوق العتبة المعلنة لهذه الآية. جرّب آية أخرى مثل الفاتحة 1 أو البقرة 1.
          </p>
        ) : (
          <div className={styles.compareGrid}>
            <article className={styles.verseCard} aria-label={`الآية المحددة ${chapter?.arabicName ?? ""} ${selected.ayah}`}>
              <header className={styles.verseHead}>
                <span className={styles.verseSurah}>{chapter?.arabicName ?? ""} {selected.ayah}</span>
              </header>
              <p className={styles.verseText} dir="rtl" lang="ar" data-atlas-own-text>
                {ownText
                  ? splitWords(ownText).map((word, index) => (
                      <span
                        key={index}
                        className={mode === "diff" && diff && diff.leftOnly.includes(word) ? styles.wordDiff : styles.word}
                      >
                        {word}{" "}
                      </span>
                    ))
                  : "جارٍ جلب نص الآية من المصحف…"}
              </p>
            </article>

            <div className={styles.swapMark} aria-hidden="true">
              <ArrowLeft size={18} /><ArrowRight size={18} />
            </div>

            <article className={styles.verseCard} aria-label={shownPartner ? `الآية المقابلة ${shownPartnerName}` : "الآية الأكثر تشابهًا"}>
              <header className={styles.verseHead}>
                <span className={styles.verseSurah}>
                  {shownPartnerName || "أكثر آية تشابهًا"}
                </span>
                {topHit ? <span className={styles.verseScore}>{Math.round(topHit.score * 100)}٪</span> : null}
              </header>
              {shownPartner ? (
                <div className={styles.verseText} dir="rtl" lang="ar" data-atlas-partner-text>
                  {mode === "recall" && !reveal ? (
                    <>
                      {partnerWords.slice(0, shownCount).map((word, index) => (
                        <span key={index} className={styles.word}>{word}{" "}</span>
                      ))}
                      <button type="button" className={styles.continueBtn} onClick={() => setReveal(true)}>
                        أين أكمل؟ اكشف بقية الآية
                      </button>
                    </>
                  ) : partnerWords.length > 0 ? (
                    partnerWords.map((word, index) => (
                      <span
                        key={index}
                        className={mode === "diff" && diff && diff.rightOnly.includes(word) ? styles.wordDiff : styles.word}
                      >
                        {word}{" "}
                      </span>
                    ))
                  ) : (
                    "جارٍ جلب نص الآية المقابلة…"
                  )}
                </div>
              ) : (
                <p className={styles.verseText}>اختر عقدة من الشبكة لعرض المقارنة.</p>
              )}
            </article>
          </div>
        )}
      </section>

      {/* Two real actions from the owner reference. */}
      <section className={styles.actions} aria-label="تدريب المتشابهات">
        <button
          type="button"
          className={`${styles.actionBtn} ${mode === "diff" ? styles.actionActive : ""}`}
          onClick={() => { setMode("diff"); setReveal(false); }}
          disabled={!shownPartner}
          aria-pressed={mode === "diff"}
          data-atlas-action="diff"
        >
          ما الفرق؟ <span>أبرِز الكلمات المختلفة بين الآيتين</span>
        </button>
        <button
          type="button"
          className={`${styles.actionBtn} ${mode === "recall" ? styles.actionActive : ""}`}
          onClick={() => { setMode("recall"); setReveal(false); }}
          disabled={!shownPartner}
          aria-pressed={mode === "recall"}
          data-atlas-action="recall"
        >
          <Play size={16} aria-hidden="true" /> أين أكمل؟ <span>أكمل الآية من حفظك ثم اكشف</span>
        </button>
        {partner ? (
          <button type="button" className={styles.ghostBtn} onClick={() => select(selected.surah, selected.ayah)}>
            <ArrowRight size={16} aria-hidden="true" /> عودة إلى المجموعة
          </button>
        ) : null}
      </section>

      {/* Today's verse: a real local verse, with a direct path to its similar verses. */}
      {daily ? (
        <section className={styles.today} aria-label="آية اليوم">
          <div className={styles.todayIcon} aria-hidden="true"><Sparkles size={20} /></div>
          <div className={styles.todayBody}>
            <span className={styles.todayKicker}>آية اليوم</span>
            <p className={styles.todayText} dir="rtl" lang="ar">{daily.arabic}</p>
            <span className={styles.todayRef}>سورة {daily.surahName}، الآية {daily.ayah}</span>
          </div>
          <button
            type="button"
            className={styles.goldBtn}
            onClick={() => select(daily.surah, daily.ayah)}
          >
            اعرض متشابهاتها
          </button>
        </section>
      ) : null}

      <p className={styles.footnote}>
        الخطوة التالية في الرحلة: <Link href="/mihrab/hifz">محراب الحفظ</Link> · <Link href="/mihrab/hifz/river">نهر التكرار</Link>
      </p>
    </div>
  );
}

export default MihrabAtlasPage;
