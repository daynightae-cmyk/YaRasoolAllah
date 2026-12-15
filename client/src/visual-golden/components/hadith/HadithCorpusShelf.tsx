import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Loader2,
  Search,
  ShieldCheck,
} from "lucide-react";
import {
  bookmarkCountForCollection,
  hadithExcerpt,
  hadithKey,
  loadCorpusBook,
  loadCorpusIndex,
  readCountForCollection,
  readHadithProgress,
  toggleHadithBookmark,
  toggleHadithRead,
  type CorpusBook,
  type CorpusBookFile,
  type CorpusCollection,
  type CorpusHadith,
  type CorpusIndex,
  type HadithProgress,
} from "@/visual-golden/services/hadith-corpus";
import styles from "./HadithCorpusShelf.module.css";

interface Props {
  onOpenRecord?: (collection: CorpusCollection, hadith: CorpusHadith) => void;
}

type LoadState =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; index: CorpusIndex };

const ARABIC_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;

function normalizeArabic(value: string): string {
  return value
    .replace(ARABIC_DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function initialSelection(index: CorpusIndex) {
  const params = new URLSearchParams(window.location.search);
  const collectionId = params.get("collection");
  const collection =
    index.collections.find((candidate) => candidate.id === collectionId) ?? index.collections[0];
  const bookParam = Number(params.get("book"));
  const book =
    collection.books.find((candidate) => candidate.number === bookParam) ?? collection.books[0];
  const hadithParam = Number(params.get("hadith"));
  return {
    collection,
    book,
    hadith: Number.isFinite(hadithParam) && hadithParam > 0 ? hadithParam : null,
  };
}

export function HadithCorpusShelf({ onOpenRecord }: Props) {
  const [load, setLoad] = useState<LoadState>({ state: "loading" });
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const [bookNumber, setBookNumber] = useState<number | null>(null);
  const [hadithNumber, setHadithNumber] = useState<number | null>(null);
  const [book, setBook] = useState<{ state: "loading" } | { state: "error" } | { state: "ready"; data: CorpusBookFile }>({ state: "loading" });
  const [progress, setProgress] = useState<HadithProgress>(() => readHadithProgress());
  const [query, setQuery] = useState("");
  const [bookQuery, setBookQuery] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied">("idle");
  const searchRef = useRef<HTMLInputElement | null>(null);
  const bookSearchRef = useRef<HTMLInputElement | null>(null);
  const readerRef = useRef<HTMLElement | null>(null);
  const onOpenRecordRef = useRef(onOpenRecord);
  onOpenRecordRef.current = onOpenRecord;

  useEffect(() => {
    const controller = new AbortController();
    loadCorpusIndex(controller.signal)
      .then((index) => {
        if (controller.signal.aborted) return;
        setLoad({ state: "ready", index });
        const initial = initialSelection(index);
        setCollectionId(initial.collection.id);
        setBookNumber(initial.book.number);
        setHadithNumber(initial.hadith);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoad({ state: "error", message: error instanceof Error ? error.message : String(error) });
      });
    return () => controller.abort();
  }, []);

  const index = load.state === "ready" ? load.index : null;
  const collection = index?.collections.find((candidate) => candidate.id === collectionId) ?? null;
  const bookMeta: CorpusBook | null =
    collection?.books.find((candidate) => candidate.number === bookNumber) ?? null;

  useEffect(() => {
    if (!bookMeta) return;
    const controller = new AbortController();
    setBook({ state: "loading" });
    loadCorpusBook(bookMeta.file, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setBook({ state: "ready", data });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setBook({ state: "error" });
      });
    return () => controller.abort();
  }, [bookMeta?.file]);

  const records = book.state === "ready" ? book.data.hadiths : [];
  const active: CorpusHadith | null = useMemo(() => {
    if (!records.length) return null;
    return (
      records.find((record) => record.n === hadithNumber) ??
      records.find((record) => hadithNumber !== null && record.n >= hadithNumber) ??
      records[0]
    );
  }, [records, hadithNumber]);

  const filtered = useMemo(() => {
    const normalized = normalizeArabic(query);
    const keyed = savedOnly && collection
      ? records.filter((record) => progress.bookmarks[hadithKey(collection.id, record.n)])
      : records;
    if (!normalized && !/^\d+$/.test(query.trim())) return keyed;
    const number = Number(query.trim());
    return keyed.filter((record) => {
      if (/^\d+$/.test(query.trim()) && record.n === number) return true;
      if (!normalized) return false;
      return normalizeArabic(record.t).includes(normalized);
    });
  }, [records, query, savedOnly, collection, progress.bookmarks]);

  const selectBook = useCallback((next: CorpusBook) => {
    setBookNumber(next.number);
    setHadithNumber(null);
    setQuery("");
    setCopyState("idle");
  }, []);

  const selectCollection = useCallback((next: CorpusCollection) => {
    setCollectionId(next.id);
    setBookNumber(next.books[0]?.number ?? null);
    setHadithNumber(null);
    setQuery("");
    setSavedOnly(false);
  }, []);

  // The collection gallery routes a corpus-backed collection here; this shelf
  // stays the only reader for the full edition, so no second reader is created.
  useEffect(() => {
    const openCorpusCollection = (event: Event) => {
      if (load.state !== "ready") return;
      const id = (event as CustomEvent<string>).detail;
      const next = load.index.collections.find((candidate) => candidate.id === id);
      if (!next) return;
      selectCollection(next);
      requestAnimationFrame(() => {
        document.getElementById("hadith-corpus-shelf")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    };
    window.addEventListener("yra:hadith-open-collection", openCorpusCollection);
    return () => window.removeEventListener("yra:hadith-open-collection", openCorpusCollection);
  }, [load, selectCollection]);

  // URL is a convenience mirror of the governed selection, never the source.
  useEffect(() => {
    if (!collection || !bookNumber) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("collection", collection.id);
      url.searchParams.set("book", String(bookNumber));
      if (active) url.searchParams.set("hadith", String(active.n));
      else url.searchParams.delete("hadith");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // The shelf still works without URL synchronization.
    }
  }, [collection, bookNumber, active]);

  useEffect(() => {
    if (!collection || !active) return;
    onOpenRecordRef.current?.(collection, active);
  }, [collection, active?.n]);
  const openRecord = useCallback(
    (record: CorpusHadith) => {
      setHadithNumber(record.n);
      if (collection) onOpenRecordRef.current?.(collection, record);
    },
    [collection],
  );

  useEffect(() => {
    const focusSearch = () => {
      setSavedOnly(false);
      searchRef.current?.focus();
      searchRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    };
    const showBookmarks = () => {
      setSavedOnly(true);
      setQuery("");
    };
    const focusBooks = () => {
      setSavedOnly(false);
      bookSearchRef.current?.focus();
      bookSearchRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    };
    const focusIsnad = () => {
      setSavedOnly(false);
      setQuery("");
      const first = records[0];
      if (first) openRecord(first);
      readerRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    };
    window.addEventListener("yra:hadith-search", focusSearch);
    window.addEventListener("yra:hadith-bookmarks", showBookmarks);
    window.addEventListener("yra:hadith-books", focusBooks);
    window.addEventListener("yra:hadith-isnad", focusIsnad);
    return () => {
      window.removeEventListener("yra:hadith-search", focusSearch);
      window.removeEventListener("yra:hadith-bookmarks", showBookmarks);
      window.removeEventListener("yra:hadith-books", focusBooks);
      window.removeEventListener("yra:hadith-isnad", focusIsnad);
    };
  }, [records, openRecord]);

  const readCount = collection ? readCountForCollection(progress, collection.id) : 0;
  const bookmarkCount = collection ? bookmarkCountForCollection(progress, collection.id) : 0;
  const readPercent = collection && collection.hadithCount > 0
    ? Math.min(100, Math.round((readCount / collection.hadithCount) * 100))
    : 0;

  const bookList = useMemo(() => {
    if (!collection) return [];
    const normalized = normalizeArabic(bookQuery);
    if (!normalized) return collection.books;
    return collection.books.filter(
      (candidate) =>
        String(candidate.number) === normalized ||
        normalizeArabic(candidate.nameEn).includes(normalized),
    );
  }, [collection, bookQuery]);

  const activeIndex = active ? filtered.findIndex((record) => record.n === active.n) : -1;
  const activeIsRead = collection && active ? Boolean(progress.read[hadithKey(collection.id, active.n)]) : false;
  const activeIsSaved = collection && active ? Boolean(progress.bookmarks[hadithKey(collection.id, active.n)]) : false;

  const toggleRead = () => {
    if (!collection || !active) return;
    setProgress(toggleHadithRead(collection.id, active.n));
  };

  const toggleBookmark = () => {
    if (!collection || !active) return;
    setProgress(toggleHadithBookmark(collection.id, active.n));
  };

  const copyActive = async () => {
    if (!active || !collection) return;
    const text = `${active.t}\n\n${collection.nameAr} · الكتاب ${bookNumber} · حديث ${active.n}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 1800);
    } catch {
      setCopyState("idle");
    }
  };

  if (load.state === "loading") {
    return (
      <section className={styles.shelf} id="hadith-corpus-shelf" aria-busy="true">
        <p className={styles.state} role="status">
          <Loader2 size={16} aria-hidden="true" /> جارٍ تحميل فهرس المتن الموثّق…
        </p>
      </section>
    );
  }

  if (load.state === "error") {
    return (
      <section className={styles.shelf} id="hadith-corpus-shelf">
        <p className={styles.state} role="alert">
          تعذّر تحميل فهرس المتن ({load.message}). لا تُعرض بيانات بديلة.
        </p>
      </section>
    );
  }

  const blankHadiths = load.index.totals.blankHadiths ?? 0;

  return (
    <section className={styles.shelf} id="hadith-corpus-shelf" data-visual="hadith-corpus-shelf">
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}><Database size={15} aria-hidden="true" /> متن موثّق · طبعة كاملة</p>
          <h2>رفّ الحديث</h2>
          <p className={styles.lede}>
            {load.index.totals.hadiths.toLocaleString("ar-EG")} حديثًا في{" "}
            {load.index.totals.collections.toLocaleString("ar-EG")} مجموعات،
            منقولة حرفيًا من طبعة <span lang="en">{load.index.source.dataset}</span> المرخّصة{" "}
            <span lang="en">{load.index.source.license}</span>.
            {blankHadiths > 0 ? (
              <>
                {" "}استُبعدت {blankHadiths.toLocaleString("ar-EG")} بطاقة بلا متن في الطبعة الأصلية،
                ولا تُستبدل بنص مُولّد.
              </>
            ) : null}
          </p>
        </div>
        <dl className={styles.ledger}>
          <div>
            <dt>المجموعات</dt>
            <dd>{load.index.totals.collections.toLocaleString("ar-EG")}</dd>
          </div>
          <div>
            <dt>الكتب</dt>
            <dd>{load.index.collections.reduce((sum, entry) => sum + entry.bookCount, 0)}</dd>
          </div>
          <div>
            <dt>قرأت في هذه المجموعة</dt>
            <dd>{readCount.toLocaleString("ar-EG")}</dd>
          </div>
          <div>
            <dt>محفوظاتي</dt>
            <dd>{bookmarkCount.toLocaleString("ar-EG")}</dd>
          </div>
        </dl>
      </header>

      <div className={styles.progressRow}>
        <span className={styles.progressTrack} aria-hidden="true">
          <span className={styles.progressFill} style={{ width: `${readPercent}%` }} />
        </span>
        <span className={styles.progressLabel}>
          {readPercent}% من {collection?.nameAr} مقروء على هذا الجهاز
        </span>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="مجموعات الحديث">
        {load.index.collections.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={entry.id === collectionId}
            className={entry.id === collectionId ? styles.tabOn : styles.tab}
            onClick={() => selectCollection(entry)}
          >
            <strong>{entry.nameAr}</strong>
            <small>{entry.hadithCount.toLocaleString("ar-EG")} حديثًا · {entry.bookCount} كتابًا</small>
          </button>
        ))}
      </div>

      <div className={styles.body}>
        <aside className={styles.booksRail} aria-label={`كتب ${collection?.nameAr ?? ""}`}>
          <div className={styles.railHead}>
            <h3>كتب المجموعة</h3>
            <label className={styles.bookSearch}>
              <Search size={14} aria-hidden="true" />
              <span className={styles.srOnly}>ابحث في أسماء كتب المجموعة</span>
              <input
                ref={bookSearchRef}
                value={bookQuery}
                onChange={(event) => setBookQuery(event.target.value)}
                placeholder="اسم الكتاب أو رقمه"
                inputMode="search"
              />
            </label>
          </div>
          <ul className={styles.bookList}>
            {bookList.map((candidate) => (
              <li key={candidate.number}>
                <button
                  type="button"
                  className={candidate.number === bookNumber ? styles.bookOn : styles.book}
                  onClick={() => selectBook(candidate)}
                  aria-current={candidate.number === bookNumber ? "true" : undefined}
                >
                  <span className={styles.bookNo}>{candidate.number}</span>
                  <span className={styles.bookName}>
                    {candidate.nameEn || `Book ${candidate.number}`}
                    <small>{candidate.count} حديثًا · {candidate.first}–{candidate.last}</small>
                  </span>
                </button>
              </li>
            ))}
            {bookList.length === 0 ? <li className={styles.empty}>لا كتاب مطابق في هذه المجموعة.</li> : null}
          </ul>
        </aside>

        <div className={styles.recordsPane}>
          <div className={styles.recordsHead}>
            <h3>
              الكتاب {bookMeta?.number} · <span lang="en">{bookMeta?.nameEn || "—"}</span>
            </h3>
            <label className={styles.search}>
              <Search size={15} aria-hidden="true" />
              <span className={styles.srOnly}>ابحث داخل الكتاب المفتوح</span>
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="ابحث في نص هذا الكتاب أو رقم الحديث…"
                inputMode="search"
              />
            </label>
            <button
              type="button"
              className={savedOnly ? styles.filterOn : styles.filter}
              onClick={() => setSavedOnly((value) => !value)}
              aria-pressed={savedOnly}
            >
              <Bookmark size={14} aria-hidden="true" /> المحفوظة في هذا الكتاب
            </button>
          </div>
          <ul className={styles.recordList}>
            {book.state === "loading" ? (
              <li className={styles.state}><Loader2 size={15} aria-hidden="true" /> جارٍ تحميل الكتاب…</li>
            ) : null}
            {book.state === "error" ? (
              <li className={styles.state} role="alert">تعذّر تحميل هذا الكتاب. لم يُستبدل بأي نص آخر.</li>
            ) : null}
            {book.state === "ready" && filtered.length === 0 ? (
              <li className={styles.empty}>لا سجل مطابق في هذا الكتاب.</li>
            ) : null}
            {filtered.map((record) => {
              const saved = collection ? Boolean(progress.bookmarks[hadithKey(collection.id, record.n)]) : false;
              const read = collection ? Boolean(progress.read[hadithKey(collection.id, record.n)]) : false;
              return (
                <li key={record.n}>
                  <button
                    type="button"
                    className={record.n === active?.n ? styles.recordOn : styles.record}
                    onClick={() => openRecord(record)}
                    aria-current={record.n === active?.n ? "true" : undefined}
                  >
                    <span className={styles.recordNo}>{record.n}</span>
                    <span className={styles.recordText}>{hadithExcerpt(record.t)}</span>
                    <span className={styles.recordFlags}>
                      {read ? <Check size={12} aria-label="مقروء" /> : null}
                      {saved ? <BookmarkCheck size={12} aria-label="محفوظ" /> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <article ref={readerRef} className={styles.reader} aria-live="polite">
          {active && collection ? (
            <>
              <header className={styles.readerHead}>
                <div>
                  <p className={styles.readerKicker}>
                    {collection.nameAr} · الكتاب {bookNumber} · حديث {active.n}
                  </p>
                  <p className={styles.readerRef} lang="en">
                    {load.index.source.dataset} · {collection.edition} · reference book {active.a}
                  </p>
                </div>
                <div className={styles.readerActions}>
                  <button type="button" onClick={toggleBookmark} aria-pressed={activeIsSaved}>
                    {activeIsSaved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
                    {activeIsSaved ? "محفوظ" : "حفظ"}
                  </button>
                  <button type="button" onClick={copyActive} aria-live="polite">
                    {copyState === "copied" ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                    {copyState === "copied" ? "تم النسخ" : "نسخ"}
                  </button>
                </div>
              </header>

              <p className={styles.matnCaption}>السند والمتن كما وردا في الطبعة، بلا فصل أو تصرف.</p>
              <p className={styles.matn} dir="rtl" lang="ar">{active.t}</p>

              <div className={styles.grades}>
                {active.g.length > 0 ? (
                  active.g.map((grade, index) => (
                    <span key={`${grade.grade}-${index}`} className={styles.gradeOn}>
                      <ShieldCheck size={13} aria-hidden="true" /> {grade.grade}
                      {grade.scholar ? ` — ${grade.scholar}` : ""}
                    </span>
                  ))
                ) : (
                  <span className={styles.gradeMissing}>
                    <ShieldCheck size={13} aria-hidden="true" /> الدرجة غير مذكورة في هذه الطبعة؛ لا تُستنتج هنا.
                  </span>
                )}
              </div>

              <footer className={styles.readerFoot}>
                <button
                  type="button"
                  onClick={() => {
                    const previous = filtered[activeIndex - 1];
                    if (previous) openRecord(previous);
                  }}
                  disabled={activeIndex <= 0}
                >
                  <ChevronRight size={16} aria-hidden="true" /> السابق
                </button>
                <button
                  type="button"
                  className={activeIsRead ? styles.readOn : undefined}
                  onClick={toggleRead}
                  aria-pressed={activeIsRead}
                >
                  <Check size={16} aria-hidden="true" /> {activeIsRead ? "مقروء — إلغاء" : "تعليم كمقروء"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = filtered[activeIndex + 1];
                    if (next) openRecord(next);
                  }}
                  disabled={activeIndex < 0 || activeIndex >= filtered.length - 1}
                >
                  التالي <ChevronLeft size={16} aria-hidden="true" />
                </button>
              </footer>

              <p className={styles.provenance}>
                المصدر: <a href={load.index.source.repository} target="_blank" rel="noopener noreferrer" lang="en">
                  {load.index.source.dataset}
                </a>{" "}
                · الترخيص: <span lang="en">{load.index.source.license}</span>
                {load.index.source.commit ? <> · commit <code>{load.index.source.commit.slice(0, 10)}</code></> : null}
                {" "}· النص كما ورد في الطبعة، بلا اختصار أو تصرف.
              </p>
            </>
          ) : (
            <p className={styles.state}>اختر كتابًا ثم حديثًا لعرض المتن الكامل.</p>
          )}
        </article>
      </div>
    </section>
  );
}
