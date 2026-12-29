/**
 * B10 «رُكن الوعي بالرقية الشرعية» — /mihrab/fortress/ruqyah
 *
 * Owner reference «لوحة الوعي بالرقية الشرعية الإسلاميّة.png»:
 *  - hero: the illuminated mihrab arch with the open book on its stand and
 *    the title «رُكن الوعي بالرقية الشرعية» + «معرفة صحيحة .. حماية آمنة»;
 *  - «ما الرقية الشرعية؟» panel with the definition + source line;
 *  - «الأذكار والرقي الثابتة» panel with the reading/listening list of
 *    Quranic verses (verbatim from the Tanzil corpus via getQuranVerse);
 *  - «ما لا يجوز» panel (amber, never red): التمائم والأحجبة، الاستعانة
 *    بالجن، التنجيم وعلم الغيب;
 *  - «الصحة أولاً» panel: consult a specialist while continuing the adhkar —
 *    no diagnosis and no promise of cure;
 *  - «ميزان الاحتيال» panel: warn about suspicious practices (money requests,
 *    amulet trade, claiming the unseen, unlawful slaughter, isolation);
 *  - «دليل الجهات الموثوقة» panel: the official fatwa bodies by country;
 *  - «دليل الوالدين» panel: teaching children the adhkar calmly;
 *  - footer: «معرفة صحيحة .. لحياة آمنة ومطمئنة».
 *
 * Honesty: verse text is fetched from the corpus, never written in source;
 * narrated hadith adhkar stay out until the hadith corpus is cleared (shown
 * clearly); no diagnosis of magic/possession/evil eye; no healing promises.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { getQuranVerse } from "@/services/quranService";
import { apiUrl } from "@/lib/api-origin";
import { RUQYAH_VERSES_CATALOG, type RuqyahVerse } from "@shared/mihrab-content";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-ruqyah.module.css";

/* The verse catalog is single-sourced in shared/mihrab-content.ts (the
 * server seeds mh_ruqyah_evidence from it); this page prefers the governed
 * API rows and falls back to the identical catalog offline. */

const PROHIBITED = [
  "التمائم والأحجبة",
  "الاستعانة بالجن",
  "التنجيم وعلم الغيب",
] as const;

const FRAUD_PATTERNS = [
  "طلب المال أو المتاع الشخصي",
  "بيع التمائم أو المنتجات المزعومة",
  "الإدعاء بمعرفة الغيب",
  "طلب ذبح أو أعمال محرمة",
  "العزلة الخاصة",
] as const;

const AUTHORITIES = [
  { id: "eg", name: "مصر", body: "دار الإفتاء المصرية" },
  { id: "sa", name: "السعودية", body: "اللجنة الدائمة للبحوث العلمية والإفتاء" },
  { id: "ae", name: "الإمارات", body: "المجلس الإماراتي للإفتاء" },
  { id: "ma", name: "المغرب", body: "المجلس العلمي الأعلى" },
] as const;

const PARENT_TIPS = [
  "لقّن الطفل الأذكار بتدرّج ولطف دون تخويف.",
  "اقرأ معه المعوذات قبل النوم كعادة مطمئنة.",
  "علّمه أن الشفاء من عند الله، والأخذ بالعلاج مطلوب.",
  "اجعل جلسة المراجعة قريبة وممتعة لا امتحانًا مرهقًا.",
] as const;

const HISTORY_KEY = "yra-mihrab-ruqyah-v1";

export default function MihrabRuqyahPage() {
  const [texts, setTexts] = useState<Record<string, string | null>>({});
  const [failed, setFailed] = useState(false);
  const [activeId, setActiveId] = useState<string>("fatiha");
  const [showMore, setShowMore] = useState(false);
  const [showAdhkar, setShowAdhkar] = useState(false);
  const [showHealth, setShowHealth] = useState(false);
  const [showParents, setShowParents] = useState(false);
  const [country, setCountry] = useState<string>("eg");
  const [readIds, setReadIds] = useState<string[]>([]);
  const [verses, setVerses] = useState<RuqyahVerse[]>(RUQYAH_VERSES_CATALOG);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { read?: unknown };
        if (Array.isArray(parsed.read)) {
          setReadIds(parsed.read.filter((id): id is string => typeof id === "string"));
        }
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  const markRead = useCallback((id: string) => {
    setReadIds((previous) => {
      if (previous.includes(id)) return previous;
      const next = [...previous, id];
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify({ read: next }));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      verses.map(async (verse) => {
        try {
          const result = await getQuranVerse(verse.surah, verse.ayah);
          return [verse.id, result?.arabic?.trim() || null] as const;
        } catch {
          return [verse.id, null] as const;
        }
      }),
    ).then((pairs) => {
      if (cancelled) return;
      const record: Record<string, string | null> = {};
      for (const [id, text] of pairs) record[id] = text;
      setTexts(record);
      if (pairs.every(([, text]) => !text)) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Governed ruqyah evidence from the server (mh_ruqyah_evidence seeded
  // from the shared catalog); swapped in only on full coverage, with the
  // catalog notes kept client-side (evidence rows carry no note column).
  useEffect(() => {
    let cancelled = false;
    fetch(apiUrl("/api/mihrab/ruqyah"), { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { items?: unknown[] } | null) => {
        if (cancelled || !payload || !Array.isArray(payload.items)) return;
        const byKey = new Map<string, Record<string, unknown>>();
        for (const row of payload.items as Record<string, unknown>[]) {
          if (row && typeof row.itemKey === "string" && !byKey.has(row.itemKey)) byKey.set(row.itemKey, row);
        }
        const mapped: RuqyahVerse[] = [];
        for (const known of RUQYAH_VERSES_CATALOG) {
          const row = byKey.get(known.id);
          if (!row) return;
          const ref = typeof row.quranRef === "string" ? row.quranRef.split(":") : [];
          const surah = Number(ref[0]);
          const ayah = Number(ref[1]);
          mapped.push({
            ...known,
            label: typeof row.titleAr === "string" ? row.titleAr : known.label,
            surah: Number.isFinite(surah) && surah > 0 ? surah : known.surah,
            ayah: Number.isFinite(ayah) && ayah > 0 ? ayah : known.ayah,
          });
        }
        if (mapped.length > 0) setVerses(mapped);
      })
      .catch(() => {
        // Offline: the shared catalog already renders the same rows.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = useMemo(() => verses.find((verse) => verse.id === activeId) ?? verses[0], [activeId, verses]);
  const selectedText = texts[selected.id] ?? null;

  const readAloud = useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis || !selectedText) {
      setFailed(true);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(selectedText);
    utterance.lang = "ar-SA";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    markRead(selected.id);
  }, [selectedText, selected.id, markRead]);

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-ruqyah" dir="rtl" lang="ar">
      {/* ---- Hero ---- */}
      <header className={styles.hero}>
        <svg className={styles.heroArt} viewBox="0 0 1200 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b10Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#03201a" />
              <stop offset="1" stopColor="#0a3a2b" />
            </linearGradient>
            <linearGradient id="b10Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe1a6" />
              <stop offset="1" stopColor="#e0902a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="220" fill="url(#b10Sky)" />
          {/* the arch */}
          <path d="M420 220V120Q420 30 600 30Q780 30 780 120V220" fill="none" stroke="url(#b10Gold)" strokeWidth="5" />
          <path d="M450 220V125Q450 55 600 55Q750 55 750 125V220" fill="none" stroke="#c9a35a" strokeWidth="2" opacity="0.6" />
          {/* open book on stand */}
          <g transform="translate(540 110)">
            <path d="M0 46l60 -20 60 20 -60 22z" fill="url(#b10Gold)" opacity="0.9" />
            <path d="M0 46v18l60 22V68z" fill="#b8853a" />
            <path d="M120 46v18l-60 22V68z" fill="#c9a35a" />
            <path d="M60 68V90" stroke="#7a5a22" strokeWidth="2" />
          </g>
          {/* hanging lanterns */}
          {[330, 870].map((x) => (
            <g key={x}>
              <line x1={x} y1="0" x2={x} y2="44" stroke="#f6e3ae" strokeWidth="1.5" opacity="0.7" />
              <rect x={x - 12} y="44" width="24" height="34" rx="6" fill="#ffd685" opacity="0.85" />
              <rect x={x - 15} y="78" width="30" height="6" rx="2" fill="#c9a35a" />
            </g>
          ))}
        </svg>
        <MihrabPlate name="ruqyah-hero" position="50% 55%" />
        <div className={styles.heroText}>
          <h1>رُكن الوعي بالرقية الشرعية</h1>
          <p>معرفة صحيحة .. حماية آمنة</p>
        </div>
      </header>

      {/* ---- Row 1: definition + adhkar ---- */}
      <div className={styles.topRow}>
        <section className={styles.definePanel} aria-labelledby="ruqyah-define-title">
          <h2 id="ruqyah-define-title">ما الرقية الشرعية؟</h2>
          <p>
            هي الدعاء والذكر من القرآن الكريم والأحاديث الثابتة، لطلب الشفاء والرحمة من الله تعالى.
          </p>
          {showMore ? (
            <p className={styles.note}>
              الرقية الشرعية سببٌ من الأسباب، والشافي هو الله وحده؛ تُقرأ على النفس وعلى المريض
              بأدبٍ، ولا تُترك جهة الأسباب الطبية. وتُجتنب كل الممارسات المحرمة أو المشبوهة.
            </p>
          ) : null}
          <button type="button" className={styles.goldBtn} onClick={() => setShowMore((value) => !value)} aria-expanded={showMore}>
            {showMore ? "إخفاء التفاصيل" : "مزيد من التفاصيل"}
          </button>
          <p className={styles.sourceNote}>المصدر: القرآن والسنة</p>
        </section>

        <section className={styles.adhkarPanel} aria-labelledby="ruqyah-adhkar-title">
          <h2 id="ruqyah-adhkar-title">الأذكار والرقي الثابتة</h2>
          <p className={styles.note}>الأذكار المشروعة والأدعية الثابتة من الكتاب والسنة — النصوص القرآنية تُقرأ من المصحف الموثق.</p>
          <button type="button" className={styles.goldBtn} onClick={() => setShowAdhkar((value) => !value)} aria-expanded={showAdhkar} data-ruqyah-adhkar>
            {showAdhkar ? "إخفاء الأذكار" : "عرض الأذكار"}
          </button>
          <p className={styles.sourceNote}>المصدر: القرآن الكريم (تنزيل). أذكار الحديث المأثورة تنتظر التوثيق ولا نعرض متنًا نبويًا غير محقق.</p>
        </section>
      </div>

      {/* ---- Adhkar reader ---- */}
      {showAdhkar ? (
        <section className={styles.readerPanel} aria-labelledby="ruqyah-reader-title">
          <h2 id="ruqyah-reader-title">المعوّذات والآيات الثابتة</h2>
          <div className={styles.readerBody}>
            <ul className={styles.verseList}>
              {verses.map((verse) => {
                const isActive = verse.id === activeId;
                const isRead = readIds.includes(verse.id);
                return (
                  <li key={verse.id}>
                    <button
                      type="button"
                      className={`${styles.verseBtn} ${isActive ? styles.verseActive : ""}`}
                      onClick={() => { setActiveId(verse.id); markRead(verse.id); }}
                      aria-pressed={isActive}
                      data-ruqyah-verse={verse.id}
                    >
                      <span className={styles.verseLabel}>{verse.label}</span>
                      <span className={styles.verseNote}>{isRead ? "✓ تمت القراءة" : verse.note}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className={styles.readerPane}>
              <p className={styles.readerRef}>سورة {selected.surahNameAr}، الآية {selected.ayah}</p>
              {selectedText ? (
                <p className={styles.verseText} lang="ar" dir="rtl" data-ruqyah-text>{selectedText}</p>
              ) : failed ? (
                <p className={styles.note} role="alert">تعذّر قراءة النص من المصحف المحلي — لا يُعرض نص بديل غير موثق.</p>
              ) : (
                <p className={styles.note} role="status">جارٍ قراءة النص من المصحف الموثق…</p>
              )}
              <div className={styles.readerActions}>
                <button type="button" className={styles.goldBtn} onClick={readAloud} disabled={!selectedText} data-ruqyah-speak>
                  استماع
                </button>
                <Link href={`/quran?surah=${selected.surah}&ayah=${selected.ayah}`} className={styles.ghostBtn}>
                  النص الكامل في المصحف
                </Link>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* ---- Row 2: prohibited + health first + fraud scale ---- */}
      <div className={styles.midRow}>
        <section className={styles.warnPanel} aria-labelledby="ruqyah-prohibited-title">
          <h2 id="ruqyah-prohibited-title">ما لا يجوز</h2>
          <ul className={styles.warnList}>
            {PROHIBITED.map((item) => (
              <li key={item}><span className={styles.warnMark} aria-hidden="true">✕</span>{item}</li>
            ))}
          </ul>
          <p className={styles.note}>التوقف عن ذلك والرجوع إلى الله.</p>
        </section>

        <section className={styles.healthPanel} aria-labelledby="ruqyah-health-title">
          <h2 id="ruqyah-health-title">الصحة أولاً</h2>
          <p>
            عند استمرار الأعراض أو الشك في الحالة الصحية، استشر طبيبًا مختصًا، مع الاستمرار في الرقية
            الشرعية والأذكار.
          </p>
          {showHealth ? (
            <p className={styles.note}>
              هذه الصفحة للتوعية لا للتشخيص، ولا تدّعي شفاءً ولا تُغني عن الطبيب المختص.
            </p>
          ) : null}
          <button type="button" className={styles.goldBtn} onClick={() => setShowHealth((value) => !value)} aria-expanded={showHealth}>
            {showHealth ? "إخفاء النصيحة" : "نصائح صحية"}
          </button>
        </section>

        <section className={styles.fraudPanel} aria-labelledby="ruqyah-fraud-title">
          <h2 id="ruqyah-fraud-title">ميزان الاحتيال</h2>
          <p className={styles.note}>احذر من الممارسات المشبوهة مثل:</p>
          <ul className={styles.warnList}>
            {FRAUD_PATTERNS.map((item) => (
              <li key={item}><span className={styles.warnMark} aria-hidden="true">!</span>{item}</li>
            ))}
          </ul>
          <p className={styles.note}>في حال الشك .. توقف واستشر العلماء الموثوقين.</p>
        </section>
      </div>

      {/* ---- Row 3: authorities + parents ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.authorityPanel} aria-labelledby="ruqyah-authority-title">
          <h2 id="ruqyah-authority-title">دليل الجهات الموثوقة</h2>
          <p className={styles.note}>جهات الإفتاء والفتوى المعتمدة في بلدك:</p>
          <div className={styles.chipRow}>
            {AUTHORITIES.map((authority) => (
              <button
                key={authority.id}
                type="button"
                className={`${styles.chip} ${country === authority.id ? styles.chipActive : ""}`}
                onClick={() => setCountry(authority.id)}
                aria-pressed={country === authority.id}
                data-ruqyah-country={authority.id}
              >
                {authority.name}
              </button>
            ))}
          </div>
          <p className={styles.authorityBody}>
            الجهة المعتمدة في {AUTHORITIES.find((item) => item.id === country)?.name ?? ""}:{" "}
            <strong>{AUTHORITIES.find((item) => item.id === country)?.body ?? ""}</strong>
          </p>
        </section>

        <section className={styles.parentsPanel} aria-labelledby="ruqyah-parents-title">
          <h2 id="ruqyah-parents-title">دليل الوالدين</h2>
          <p className={styles.note}>كيف نعلّم أطفالنا الأذكار والرقية الشرعية بأسلوب آمن ومطمئن؟</p>
          {showParents ? (
            <ul className={styles.tipsList}>
              {PARENT_TIPS.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          ) : null}
          <button type="button" className={styles.goldBtn} onClick={() => setShowParents((value) => !value)} aria-expanded={showParents}>
            {showParents ? "إخفاء التوجيهات" : "نصائح وتوجيهات"}
          </button>
        </section>
      </div>

      <footer className={styles.footnote}>
        <p>معرفة صحيحة .. لحياة آمنة ومطمئنة</p>
        <Link href="/mihrab/fortress/shield">العودة إلى درع النور</Link>
      </footer>
    </main>
  );
}