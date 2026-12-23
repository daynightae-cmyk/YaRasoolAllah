import { useCallback, useEffect, useMemo, useState } from "react";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { apiUrl } from "@/lib/api-origin";
import {
  DEFAULT_RECITER_KEY,
  getQuranRecitations,
  pickReciter,
  reciterKey,
  type QuranReciterStream,
} from "@/visual-golden/services/quran-recitation";
import type { ApprovedAudioLibrary } from "@shared/audio-library";
import { MihrabAudioPlayer } from "@/visual-golden/components/mihrab/MihrabAudioPlayer";
import styles from "./mihrab-audio-page.module.css";

/**
 * «المكتبة الصوتية» — /mihrab/audio (B11, P5).
 *
 * Two honest sources, never mixed:
 *  - the live provider stream (MP3Quran.net, `provider_streaming_cleared`)
 *    powers the player: every stream URL is provider-hosted and re-validated
 *    by `getQuranRecitations` before it reaches the audio element;
 *  - the governed `mh_*` library (only `terms_allow` / `written_permission`
 *    sources, served by `/api/content/audio/library`) is listed with its
 *    attribution. When the approved library is empty the section is simply
 *    absent — no "قريبًا", no "تحت المراجعة".
 *
 * Content on this route is Arabic-only (content-language declaration).
 * No reciter image or depiction is ever shown; attribution is text.
 */

type RecitersState =
  | { state: "idle" | "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; items: QuranReciterStream[] };

type LibraryState =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; sources: ApprovedAudioLibrary };

export default function MihrabAudioPage() {
  // The verified Tanzil corpus ships with the bundle: chapter metadata is
  // static truth, not a fetch.
  const surahs = useMemo(() => QURAN_CHAPTERS, []);
  const [surah, setSurah] = useState(1);
  const [selectedKey, setSelectedKey] = useState<string | null>(DEFAULT_RECITER_KEY);
  const [reciters, setReciters] = useState<RecitersState>({ state: "loading" });
  const [library, setLibrary] = useState<LibraryState>({ state: "loading" });
  const [reloadToken, setReloadToken] = useState(0);

  /* ---- provider reciters for the selected surah ---- */
  useEffect(() => {
    const controller = new AbortController();
    setReciters({ state: "loading" });
    getQuranRecitations(surah, controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setReciters({ state: "ready", items: payload.reciters });
        // Keep the visitor's saved reciter when the provider still lists it;
        // otherwise prefer Fares Abbad, then the first listed reading.
        const current = payload.reciters.find((item) => reciterKey(item) === selectedKey);
        const chosen = current ?? pickReciter(payload.reciters, selectedKey);
        setSelectedKey(chosen ? reciterKey(chosen) : null);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setReciters({
          state: "error",
          message: error instanceof Error
            ? error.message
            : "تعذر جلب قائمة القراء من المصدر.",
        });
      });
    return () => controller.abort();
    // selectedKey is intentionally excluded from this effect's inputs:
    // re-fetching on every reciter change would thrash the provider; the
    // resolution happens inside the .then above.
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

  const retry = useCallback(() => setReloadToken((token) => token + 1), []);

  const recitersForPlayer = reciters.state === "ready" ? reciters.items : [];
  const recitersLoading = reciters.state === "loading" || reciters.state === "idle";

  return (
    <main
      data-mihrab=""
      className={styles.page}
      dir="rtl"
      lang="ar"
    >
      <header className={styles.header}>
        <p className={styles.kicker}>محراب النور — الجناح الصوتي</p>
        <h1 className={styles.title}>المكتبة الصوتية</h1>
        <p className={styles.lede}>
          تلاوات من مصادر معلنة، تُبثّ من مصدرها مباشرة. لا تنزيل ولا إعادة استضافة،
          وحقوق كل مصدر ظاهرة دومًا.
        </p>
      </header>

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
          <button type="button" className={styles.retryButton} onClick={retry}>
            إعادة المحاولة
          </button>
        </p>
      )}

      {/* The governed library appears only when at least one source is
          explicitly approved; empty is silence, not a placeholder. */}
      {library.state === "ready" && library.sources.length > 0 && (
        <section className={styles.library} aria-labelledby="mh-library-title">
          <h2 className={styles.sectionTitle} id="mh-library-title">
            مصادر معتمدة حقوقيًا
          </h2>
          <ul className={styles.sourceList}>
            {library.sources.map((source) => (
              <li key={source.key} className={styles.sourceCard}>
                <h3 className={styles.sourceName}>{source.nameAr}</h3>
                <p className={styles.sourceMeta}>
                  {source.attribution}
                  {source.checkedOn ? ` — آخر مراجعة للحقوق: ${source.checkedOn}` : ""}
                </p>
                {source.recitations.length > 0 && (
                  <ul className={styles.reciterList}>
                    {source.recitations.map((recitation) => (
                      <li key={recitation.id} className={styles.reciterItem}>
                        <span className={styles.reciterName}>{recitation.reciterNameAr}</span>
                        <span className={styles.reciterRiwaya}>
                          {recitation.riwaya}
                          {recitation.style ? ` — ${recitation.style}` : ""}
                          {" — "}
                          {recitation.availableSurahs.length} سورة متاحة
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className={styles.sourceLinks}>
                  <a href={source.homepageUrl} target="_blank" rel="noreferrer">
                    صفحة المصدر
                  </a>
                  {source.termsUrl && (
                    <a href={source.termsUrl} target="_blank" rel="noreferrer">
                      الشروط
                    </a>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {library.state === "error" && (
        <p role="alert" className={styles.notice}>
          {library.message}
          <button type="button" className={styles.retryButton} onClick={retry}>
            إعادة المحاولة
          </button>
        </p>
      )}
    </main>
  );
}
