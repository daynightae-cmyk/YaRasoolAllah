import { useEffect, useMemo, useState } from "react";
import { Copy, Bookmark, StickyNote } from "lucide-react";
import {
  BASIRAH_MODES,
  buildLocalIndex,
  buildKnowledgeGraph,
  findRelatedRecords,
  getKnowledgePath,
  quranSearchRecords,
  searchBasirah,
  surahRecords,
  type BasirahMode,
  type BasirahRecord,
  type BasirahScope,
  type KnowledgeGraph,
  type KnowledgeGraphNode,
} from "@/visual-golden/services/basirah";
import { getQuranChapters } from "@/services/quranService";
import {
  searchVerifiedQuran,
  type QuranSearchHit,
} from "@/visual-golden/services/quran-search";
import { worldPlateForWing } from "@/visual-golden/lib/institution/worlds";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { t } from "@/visual-golden/lib/i18n";
import { BasirahResearchBox } from "@/visual-golden/components/basirah/BasirahResearchBox";
import { BasirahModeSelector } from "@/visual-golden/components/basirah/BasirahModeSelector";
import { BasirahAnswer } from "@/visual-golden/components/basirah/BasirahAnswer";
import { BasirahSourceRail } from "@/visual-golden/components/basirah/BasirahSourceRail";
import { BasirahRelatedPath } from "@/visual-golden/components/basirah/BasirahRelatedPath";
import styles from "@/visual-golden/components/basirah/basirah.module.css";

export function BasirahPage() {
  const lang = useInstitution((s) => s.lang);
  const addNote = useInstitution((s) => s.addNote);
  const toggleFavorite = useInstitution((s) => s.toggleFavorite);
  const [q, setQ] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get("q") ?? "";
    } catch {
      return "";
    }
  });
  const [scope, setScope] = useState<BasirahScope>("all");
  const [mode, setMode] = useState<BasirahMode>("sourced");
  const [ran, setRan] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).has("q");
    } catch {
      return false;
    }
  });
  const [surahs, setSurahs] = useState<BasirahRecord[]>([]);
  const [catalogState, setCatalogState] = useState<"loading" | "ready" | "error">("loading");
  const [quranHits, setQuranHits] = useState<QuranSearchHit[]>([]);
  const [quranSearchState, setQuranSearchState] = useState<"idle" | "loading" | "ready">("idle");
  const [selectedRecord, setSelectedRecord] = useState<BasirahRecord | null>(null);
  const [knowledgeGraph, setKnowledgeGraph] = useState<KnowledgeGraph | null>(null);
  const [relatedRecords, setRelatedRecords] = useState<BasirahRecord[]>([]);

  const localIndex = useMemo(() => buildLocalIndex(), []);
  const quranRecords = useMemo<BasirahRecord[]>(
    () => quranSearchRecords(quranHits),
    [quranHits],
  );
  const index = useMemo(
    () => [...quranRecords, ...surahs, ...localIndex],
    [quranRecords, surahs, localIndex],
  );

  useEffect(() => {
    let cancelled = false;
    getQuranChapters()
      .then((chapters) => {
        if (cancelled) return;
        setSurahs(surahRecords(chapters));
        setCatalogState("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setSurahs([]);
        setCatalogState("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setKnowledgeGraph(buildKnowledgeGraph(index));
  }, [index]);

  useEffect(() => {
    if (!knowledgeGraph || !selectedRecord) {
      setRelatedRecords([]);
      return;
    }
    // Depth-2 graph expansion can surface dozens of nodes; keep the panel readable.
    setRelatedRecords(findRelatedRecords(knowledgeGraph, selectedRecord.id).slice(0, 12));
  }, [knowledgeGraph, selectedRecord]);

  useEffect(() => {
    let cancelled = false;
    const query = q.trim();
    if ((scope !== "all" && scope !== "quran") || query.length < 2) {
      setQuranHits([]);
      setQuranSearchState("idle");
      return () => {
        cancelled = true;
      };
    }

    setQuranSearchState("loading");
    const timer = window.setTimeout(() => {
      searchVerifiedQuran(query, 30)
        .then((items) => {
          if (!cancelled) {
            setQuranHits(items);
            setQuranSearchState("ready");
          }
        })
        .catch(() => {
          if (!cancelled) {
            setQuranHits([]);
            setQuranSearchState("ready");
          }
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [q, scope]);

  const hits = useMemo(() => searchBasirah(index, q, scope), [index, q, scope]);
  // Render window: an unfiltered catalog of 200+ records would build a very
  // tall DOM; show the first page and let the reader expand explicitly.
  const [showAllHits, setShowAllHits] = useState(false);
  const visibleHits = showAllHits ? hits : hits.slice(0, 24);

  const modeLabel = (lang === "ar" ? BASIRAH_MODES.find((m) => m.id === mode)?.ar : BASIRAH_MODES.find((m) => m.id === mode)?.en) ?? mode;

  return (
    <div className={styles.page} data-visual="basirah-desk" data-basirah-state={catalogState}>
      <header className={styles.hero}>
        <img className={styles.heroArt} src={worldPlateForWing("basirah").plate} alt="" />
        <p className="muted">{t(lang, "basirahSub")}</p>
        <h1>{lang === "ar" ? "بَصِيرَة" : "Basirah"}</h1>
        <p>
          {lang === "ar"
            ? `رفيق اكتشاف المصادر المحلية — ${surahs.length + localIndex.length} سجلًا فهرسيًا، مع بحث نصي في المصحف العربي الكامل عند الاستعلام. بصيرة ليست مفتيًا ولا محرك فتوى.`
            : `Local source-discovery companion — ${surahs.length + localIndex.length} catalog records plus query-time search across the full local Arabic Quran. Basirah is not a mufti or fatwa engine.`}
        </p>
        <span className={styles.boundary}>{t(lang, "basirahBoundary")}</span>
      </header>

      <div className={styles.desk}>
        <section className={styles.surface}>
          <BasirahResearchBox
            value={q}
            onChange={setQ}
            onSubmit={() => setRan(true)}
            placeholder={t(lang, "basirahAsk")}
            submitLabel={lang === "ar" ? "ابحث" : "Search"}
          />
          <BasirahModeSelector scope={scope} mode={mode} lang={lang} onScope={setScope} onMode={setMode} />

          <div className={styles.thread} aria-hidden>
            <span>{lang === "ar" ? "استعلام" : "Query"}</span>
            <i />
            <span>{lang === "ar" ? "مصدر" : "Source"}</span>
            <i />
            <span>{lang === "ar" ? "موضع" : "Passage"}</span>
            <i />
            <span>{lang === "ar" ? "شرح" : "Explanation"}</span>
          </div>

          {quranSearchState === "loading" ? (
            <p className="muted" role="status">
              {lang === "ar" ? "جارٍ البحث في نص القرآن المحلي الموثق…" : "Searching the verified local Quran text…"}
            </p>
          ) : null}
          <BasirahRelatedPath records={hits} lang={lang} />

          {/* Knowledge-graph result cards */}
          {hits.length > 0 ? (
            <section className={styles.resultGrid} aria-label={lang === "ar" ? "نتائج البحث المعرفي" : "Knowledge results"}>
              <h3 className={styles.resultHead}>
                {lang === "ar" ? "سجلات مرتبطة بالاستعلام" : "Knowledge-linked records"}
              </h3>
              <div className={styles.resultList}>
                {visibleHits.map((record) => (
                  <button
                    key={record.id}
                    type="button"
                    className={`${styles.resultCard} ${selectedRecord?.id === record.id ? styles.resultOn : ""}`}
                    onClick={() => setSelectedRecord(record)}
                    aria-pressed={selectedRecord?.id === record.id}
                  >
                    <div className={styles.resultMeta}>
                      <span className={styles.resultKind}>{record.kindAr}</span>
                      <span className={styles.resultScope}>{record.scope}</span>
                    </div>
                    <strong className={styles.resultTitle}>{record.titleAr}</strong>
                    <span className={styles.resultHint}>{record.hintAr}</span>
                    <span className={styles.resultAvailability}>{record.availabilityAr}</span>
                  </button>
                ))}
              </div>
              {hits.length > visibleHits.length ? (
                <button type="button" className={styles.moreBtn} onClick={() => setShowAllHits(true)}>
                  {lang === "ar"
                    ? `عرض كل السجلات (${hits.length}) — تبقى ${hits.length - visibleHits.length} سجلًا`
                    : `Show all ${hits.length} records — ${hits.length - visibleHits.length} more`}
                </button>
              ) : null}
            </section>
          ) : null}

          {/* Related records via Knowledge Graph */}
          {selectedRecord && relatedRecords.length > 0 ? (
            <section className={styles.relatedPanel} aria-label={lang === "ar" ? "سجلات مرتبطة بالرسم البياني المعرفي" : "Related knowledge records"}>
              <div className={styles.relatedHead}>
                <h3>
                  {lang === "ar" ? "مرتبطة بـ" : "Knowledge-linked to"}:{" "}
                  <strong>{selectedRecord.titleAr}</strong>
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className={styles.relatedClose}
                  aria-label={lang === "ar" ? "إغلاق العرض المرتبط" : "Close related view"}
                >
                  ✕
                </button>
              </div>
              <div className={styles.relatedList}>
                {relatedRecords.map((record) => (
                  <button
                    key={record.id}
                    type="button"
                    className={styles.relatedItem}
                    onClick={() => setSelectedRecord(record)}
                    title={record.certaintyReasonAr}
                  >
                    <span className={styles.relatedKind}>
                      {record.kindAr} · {record.certainty}
                    </span>
                    <strong className={styles.relatedTitle}>{record.titleAr}</strong>
                    <span className={styles.relatedScope}>{record.scope}</span>
                  </button>
                ))}
              </div>
              <p className={styles.relatedNote}>
                {lang === "ar"
                  ? "الروابط مبنية على بيانات السجل فقط — لا استنتاج ولا اختراع."
                  : "Links are built from declared records only — no inference, no invention."}
              </p>
            </section>
          ) : null}

          <BasirahAnswer lang={lang} ran={ran} hitCount={hits.length} modeLabel={modeLabel} />

          <div className={styles.actions}>
            <button
              type="button"
              onClick={() =>
                addNote(lang === "ar" ? "بحث بصيرة" : "Basirah research", q || (lang === "ar" ? "مسودة فارغة" : "Empty draft"))
              }
            >
              <StickyNote size={14} /> {lang === "ar" ? "حفظ في الملاحظات" : "Save to notes"}
            </button>
            <button type="button" onClick={() => toggleFavorite({ id: "basirah-query", title: q || "بصيرة", path: "/basirah" })}>
              <Bookmark size={14} /> {lang === "ar" ? "حفظ" : "Save"}
            </button>
            <button type="button" onClick={() => navigator.clipboard?.writeText(q)}>
              <Copy size={14} /> {lang === "ar" ? "نسخ" : "Copy"}
            </button>
          </div>
        </section>

        <BasirahSourceRail records={hits} lang={lang} title={lang === "ar" ? "سكة المصادر" : "Source rail"} />
      </div>
    </div>
  );
}
