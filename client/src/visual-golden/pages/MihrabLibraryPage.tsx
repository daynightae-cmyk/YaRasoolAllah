/**
 * B15 «مكتبة الموثوق» — /mihrab/service/library
 *
 * Owner reference «مكتبة الموثوق الإسلامية الفاخرة.png»:
 *  - hero: «مكتبة الموثوق» + «مكتبة الموثوق ودليل أهل العلم»;
 *  - the search bar + category chips (العقيدة / الفقه / الأخلاق / السيرة /
 *    الأسرة) over the REAL library catalog (client/public/data/
 *    library-catalog.v1.json — OpenITI metadata, 9k+ works);
 *  - «محتوى موثوق ومراجع معتمدة»: work cards with the real title, author,
 *    source and «عرض التفاصيل» → the library reader `/library/work/<id>`;
 *  - «دليل الجهات الموثوقة»: country selector + the official fatwa bodies;
 *  - the bottom row: source-review counters from the catalog payload,
 *    «لا تظهر نتيجة بلا مصدر موثق» and «معلومات مهمة».
 *
 * Honesty: no invented books or dead links — every card comes from the
 * catalog row and opens the real reader route; the counts are the payload's
 * own counts.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  loadFullLibraryCatalog,
  normalizeCatalogSearch,
  workMatchesCatalogQuery,
  type CatalogPayload,
  type CatalogWork,
} from "@/visual-golden/services/catalog-library";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-library.module.css";

const CATEGORY_CHIPS = [
  { id: "all", label: "الكل" },
  { id: "I-العقيدة", label: "العقيدة" },
  { id: "J-الفقه", label: "الفقه" },
  { id: "M-الزهد والرقائق والأخلاق", label: "الأخلاق" },
  { id: "D-السيرة النبوية", label: "السيرة" },
  { id: "R-المرأة والأسرة", label: "الأسرة" },
] as const;

const AUTHORITIES = [
  { country: "الإمارات العربية المتحدة", bodies: ["الهيئة العامة للشؤون الإسلامية والأوقاف", "مجلس الإمارات للإفتاء الشرعي", "دائرة الشؤون الإسلامية والعمل الخيري"] },
  { country: "المملكة العربية السعودية", bodies: ["اللجنة الدائمة للبحوث العلمية والإفتاء", "هيئة كبار العلماء"] },
  { country: "مصر", bodies: ["دار الإفتاء المصرية", "الأزهر الشريف — مجمع البحوث الإسلامية"] },
  { country: "المغرب", bodies: ["المجلس العلمي الأعلى", "المجلس العلمي المحلي"] },
] as const;

export default function MihrabLibraryPage() {
  const [catalog, setCatalog] = useState<CatalogPayload | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [country, setCountry] = useState<string>(AUTHORITIES[0].country);
  const [limit, setLimit] = useState(12);

  const load = useCallback(() => {
    setState("loading");
    setError("");
    loadFullLibraryCatalog()
      .then((payload) => {
        setCatalog(payload);
        setState("ready");
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل فهرس المكتبة.");
        setState("error");
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const matches = useMemo(() => {
    if (!catalog) return [] as CatalogWork[];
    const needle = normalizeCatalogSearch(submitted.trim());
    return catalog.works.filter((work) => {
      if (category !== "all" && work.category !== category) return false;
      if (!needle) return true;
      return workMatchesCatalogQuery(work, submitted);
    });
  }, [catalog, submitted, category]);

  const visible = useMemo(() => matches.slice(0, limit), [matches, limit]);
  const applySearch = useCallback(() => {
    setSubmitted(query);
    setLimit(12);
  }, [query]);

  const selectedAuthorities = AUTHORITIES.find((item) => item.country === country) ?? AUTHORITIES[0];

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-library" dir="rtl" lang="ar">
      {/* ---- Hero ---- */}
      <header className={styles.hero}>
        <svg className={styles.heroArt} viewBox="0 0 1200 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b15Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#03201a" />
              <stop offset="1" stopColor="#0a3a2b" />
            </linearGradient>
            <linearGradient id="b15Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe1a6" />
              <stop offset="1" stopColor="#e0902a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="220" fill="url(#b15Sky)" />
          <path d="M360 220V130Q360 40 600 40Q840 40 840 130V220" fill="none" stroke="url(#b15Gold)" strokeWidth="5" />
          {[380, 440, 500, 700, 760, 820].map((x, i) => (
            <g key={x}>
              <rect x={x - 14} y={70 + (i % 2) * 14} width="28" height="150" fill="#0d3b2c" opacity="0.9" />
              {Array.from({ length: 5 }, (_, j) => (
                <rect key={j} x={x - 11} y={84 + (i % 2) * 14 + j * 26} width="22" height="6" fill="url(#b15Gold)" opacity="0.5" />
              ))}
            </g>
          ))}
          <g transform="translate(540 120)">
            <path d="M0 50l60 -22 60 22 -60 24z" fill="url(#b15Gold)" opacity="0.95" />
            <path d="M0 50v16l60 24V74z" fill="#b8853a" />
            <path d="M120 50v16l-60 24V74z" fill="#c9a35a" />
          </g>
        </svg>
        <MihrabPlate name="library-hero" position="50% 55%" scrim="strong" />
        <div className={styles.heroText}>
          <h1>مكتبة الموثوق</h1>
          <p>مكتبة الموثوق ودليل أهل العلم</p>
        </div>
      </header>

      {/* ---- Search + chips ---- */}
      <section className={styles.searchPanel} aria-label="البحث في المكتبة">
        <form
          className={styles.searchForm}
          onSubmit={(event) => { event.preventDefault(); applySearch(); }}
        >
          <label className={styles.srOnly} htmlFor="mihrab-library-search">ابحث في المكتبة</label>
          <input
            id="mihrab-library-search"
            type="search"
            className={styles.searchInput}
            placeholder="ابحث في المكتبة..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            data-library-search
          />
          <button type="submit" className={styles.searchBtn} data-library-search-btn>بحث</button>
        </form>
        <div className={styles.chipRow}>
          {CATEGORY_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className={category === chip.id ? styles.chipActive : styles.chip}
              onClick={() => { setCategory(chip.id); setLimit(12); }}
              aria-pressed={category === chip.id}
              data-library-category={chip.id}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </section>

      {/* ---- Main row: results + authorities ---- */}
      <div className={styles.mainRow}>
        <section className={styles.resultsPanel} aria-labelledby="library-results-title">
          <h2 id="library-results-title" className={styles.panelTitle}>محتوى موثوق ومراجع معتمدة</h2>

          {state === "loading" ? (
            <p className={styles.status} role="status">جارٍ تحميل فهرس المكتبة…</p>
          ) : state === "error" ? (
            <div className={styles.status} role="alert">
              <span>{error}</span>
              <button type="button" className={styles.ghostBtn} onClick={load}>إعادة المحاولة</button>
            </div>
          ) : (
            <>
              <p className={styles.note} role="status">
                {matches.length > 0
                  ? `عرض ${visible.length} من ${matches.length.toLocaleString("ar-EG")} عملًا موثقًا في الفهرس.`
                  : "لا توجد نتائج مطابقة — جرّب كلمة أخرى أو قسمًا مختلفًا."}
              </p>
              <ul className={styles.workGrid}>
                {visible.map((work) => (
                  <li key={work.id} className={styles.workCard} data-library-work={work.id}>
                    <h3 className={styles.workTitle}>{work.titleAr ?? work.titleEn ?? work.id}</h3>
                    <p className={styles.workAuthor}>{work.authorAr ?? work.authorEn ?? "مؤلف غير معروف"}</p>
                    <p className={styles.workMeta}>
                      {work.category ?? "غير مصنف"}
                      {work.deathHijri ? ` · ت ${work.deathHijri}هـ` : ""}
                    </p>
                    <p className={styles.workSource}>المصدر: {work.source}</p>
                    <div className={styles.workActions}>
                      <Link href={`/library/work/${encodeURIComponent(work.id)}`} className={styles.goldBtn}>
                        عرض التفاصيل
                      </Link>
                      {work.sourceUrl ? (
                        <a href={work.sourceUrl} target="_blank" rel="noreferrer noopener" className={styles.ghostBtn}>
                          المصدر الأصلي
                        </a>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
              {matches.length > visible.length ? (
                <button type="button" className={styles.ghostBtn} onClick={() => setLimit((n) => n + 12)}>
                  عرض المزيد
                </button>
              ) : null}
            </>
          )}
        </section>

        <aside className={styles.authoritiesPanel} aria-labelledby="library-authorities-title">
          <h2 id="library-authorities-title" className={styles.panelTitle}>دليل الجهات الموثوقة</h2>
          <label className={styles.field}>
            اختر الدولة
            <select value={country} onChange={(event) => setCountry(event.target.value)} data-library-country>
              {AUTHORITIES.map((item) => (
                <option key={item.country} value={item.country}>{item.country}</option>
              ))}
            </select>
          </label>
          <ul className={styles.bodyList}>
            {selectedAuthorities.bodies.map((body) => (
              <li key={body}>
                <span className={styles.bodyCheck} aria-hidden="true">✓</span>
                {body}
              </li>
            ))}
          </ul>
          <Link href="/sources" className={styles.goldBtn}>لنجد جوابك؟ اسأل جهة موثوقة</Link>
        </aside>
      </div>

      {/* ---- Bottom row ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.bottomCard} aria-labelledby="library-review-title">
          <h2 id="library-review-title" className={styles.panelTitle}>مراجعة المصادر والتحقق منها</h2>
          {catalog ? (
            <ul className={styles.countList}>
              <li><span>الأعمال</span><b>{catalog.counts.works.toLocaleString("ar-EG")}</b></li>
              <li><span>الطبعات</span><b>{catalog.counts.editions.toLocaleString("ar-EG")}</b></li>
              <li><span>النسخ الرقمية</span><b>{catalog.counts.digitalVersions.toLocaleString("ar-EG")}</b></li>
            </ul>
          ) : (
            <p className={styles.note}>تُعرض الأعداد بعد تحميل الفهرس.</p>
          )}
          <p className={styles.note}>{catalog?.rightsNotice ?? "تتم مراجعة المصادر وفحص الحقوق بشكل دوري."}</p>
        </section>

        <section className={styles.bottomCard} aria-labelledby="library-nosource-title">
          <h2 id="library-nosource-title" className={styles.panelTitle}>لا تظهر نتيجة بلا مصدر موثق</h2>
          <p className={styles.note}>نلتزم بالمصادر المعتمدة فقط؛ كل بطاقة تحمل اسم مؤلفها ومصدرها، والرابط الأصلي يفتح عند توفره.</p>
        </section>

        <section className={styles.bottomCard} aria-labelledby="library-info-title">
          <h2 id="library-info-title" className={styles.panelTitle}>معلومات مهمة</h2>
          <p className={styles.note}>
            المكتبة تحتوي على محتوى موثوق من مصادر معتمدة في العلوم الشرعية؛
            ولا تُنشئ كتبًا أو روابط من عندها.
          </p>
        </section>
      </div>

      <footer className={styles.footnote}>
        <p>محتوى موثوق .. من مصادر معتمدة</p>
        <Link href="/mihrab">العودة إلى المحراب</Link>
      </footer>
    </main>
  );
}