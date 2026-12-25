/**
 * B14 «ميزان الزكاة» — /mihrab/service/zakat
 *
 * Owner reference «لوحة ميزان الزكاة الإسلامية.png»:
 *  - hero: golden scales over the emerald city, «ميزان الزكاة» + «معين حسابي
 *    لا فتوى»;
 *  - «أدخل أصولك»: نقد / ذهب (غرام) / فضة (غرام) / عروض تجارة / ديون;
 *  - «معيار الحساب»: الحنفية / المالكية / الشافعية / الحنابلة — the school
 *    picks the nisab basis (silver 595 g for Hanafi, gold 85 g otherwise);
 *  - «تفاصيل الحساب»: سعر الذهب، سعر الفضة، تاريخ الحساب (all entered by the
 *    visitor and dated);
 *  - «النتيجة التفصيلية»: إجمالي الأموال، مقدار النصاب، then the gold bar
 *    «زكاة مستحقة تقريبًا» (2.5% of the net wealth above the nisab);
 *  - «معلومات مهمة» / «نصائح للزكاة» / «مراجع مساعدة» cards.
 *
 * Honesty: the maths lives in shared/zakat.ts (unit-tested); prices are
 * entered by the user with their date — never invented; the page repeats
 * that this is a calculator and not a fatwa.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ZAKAT_SCHOOLS,
  computeZakat,
  zakatNisabBasis,
  type ZakatSchool,
} from "@shared/zakat";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-zakat.module.css";

interface ZakatStore {
  cash: string;
  goldGrams: string;
  silverGrams: string;
  tradeGoods: string;
  debts: string;
  goldPrice: string;
  silverPrice: string;
  date: string;
  school: ZakatSchool;
}

const KEY = "yra-mihrab-zakat-v1";

function todayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function defaultStore(): ZakatStore {
  return {
    cash: "",
    goldGrams: "",
    silverGrams: "",
    tradeGoods: "",
    debts: "",
    goldPrice: "",
    silverPrice: "",
    date: todayISO(),
    school: "shafii",
  };
}

function loadStore(): ZakatStore {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ZakatStore>;
      const asText = (value: unknown) => (typeof value === "string" ? value : "");
      return {
        cash: asText(parsed.cash),
        goldGrams: asText(parsed.goldGrams),
        silverGrams: asText(parsed.silverGrams),
        tradeGoods: asText(parsed.tradeGoods),
        debts: asText(parsed.debts),
        goldPrice: asText(parsed.goldPrice),
        silverPrice: asText(parsed.silverPrice),
        date: typeof parsed.date === "string" && parsed.date ? parsed.date : todayISO(),
        school: parsed.school === "hanafi" || parsed.school === "maliki" || parsed.school === "hanbali" ? parsed.school : "shafii",
      };
    }
  } catch {
    /* storage unavailable */
  }
  return defaultStore();
}

function saveStore(store: ZakatStore): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable */
  }
}

function num(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(value);
}

export default function MihrabZakatPage() {
  const [store, setStore] = useState<ZakatStore>(() => loadStore());
  const [showDetails, setShowDetails] = useState(false);

  const set = useCallback((patch: Partial<ZakatStore>) => {
    setStore((previous) => {
      const next = { ...previous, ...patch };
      saveStore(next);
      return next;
    });
  }, []);

  useEffect(() => {
    // Persist the initial date once so the ledger carries a real date
    // (mount-only: the store is re-saved by the mutation helpers afterwards).
    saveStore(store);
  }, []);

  const result = useMemo(() => computeZakat({
    cash: num(store.cash),
    goldGrams: num(store.goldGrams),
    silverGrams: num(store.silverGrams),
    tradeGoods: num(store.tradeGoods),
    debts: num(store.debts),
    goldPrice: num(store.goldPrice),
    silverPrice: num(store.silverPrice),
    school: store.school,
  }), [store]);

  const basisLabel = zakatNisabBasis(store.school) === "silver" ? "الفضة (595 غرامًا)" : "الذهب (85 غرامًا)";

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-zakat" dir="rtl" lang="ar">
      {/* ---- Hero ---- */}
      <header className={styles.hero}>
        <svg className={styles.heroArt} viewBox="0 0 1200 230" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="b14Sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#03201a" />
              <stop offset="1" stopColor="#0a3a2b" />
            </linearGradient>
            <linearGradient id="b14Gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffe1a6" />
              <stop offset="1" stopColor="#e0902a" />
            </linearGradient>
          </defs>
          <rect width="1200" height="230" fill="url(#b14Sky)" />
          {/* the scales (ميزان) */}
          <g transform="translate(250 20)" stroke="url(#b14Gold)" strokeWidth="6" fill="none">
            <line x1="120" y1="30" x2="120" y2="170" />
            <line x1="30" y1="50" x2="210" y2="50" />
            <path d="M30 50 L0 110 H60 Z" fill="url(#b14Gold)" fillOpacity="0.5" />
            <path d="M210 50 L180 110 H240 Z" fill="url(#b14Gold)" fillOpacity="0.5" />
            <ellipse cx="120" cy="176" rx="60" ry="10" fill="url(#b14Gold)" fillOpacity="0.6" />
            <circle cx="120" cy="24" r="10" fill="url(#b14Gold)" />
          </g>
          <g fill="#0d3b2c">
            <rect x="560" y="172" width="580" height="48" />
            {[640, 740, 840, 940, 1040].map((x, i) => (
              <g key={x}>
                <rect x={x - 22} y={136 - (i % 2) * 16} width="44" height="38" />
                <path d={`M${x - 28} ${136 - (i % 2) * 16}q28 -40 56 0z`} fill="url(#b14Gold)" opacity="0.55" />
              </g>
            ))}
          </g>
          {[520, 1120].map((x) => (
            <g key={x}>
              <line x1={x} y1="0" x2={x} y2="40" stroke="#f6e3ae" strokeWidth="1.5" opacity="0.7" />
              <rect x={x - 11} y="40" width="22" height="32" rx="5" fill="#ffd685" opacity="0.85" />
            </g>
          ))}
        </svg>
        <MihrabPlate name="zakat-hero" position="50% 50%" />
        <div className={styles.heroText}>
          <h1>ميزان الزكاة</h1>
          <p>معين حسابي لا فتوى</p>
        </div>
      </header>

      {/* ---- Assets input ---- */}
      <section className={styles.assetsPanel} aria-labelledby="zakat-assets-title">
        <h2 id="zakat-assets-title" className={styles.panelTitle}>أدخل أصولك</h2>
        <div className={styles.assetsGrid}>
          <label className={styles.assetField}>
            <span className={styles.assetLabel}>نقد</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              placeholder="0"
              value={store.cash}
              onChange={(event) => set({ cash: event.target.value })}
              data-zakat-cash
            />
            <span className={styles.assetUnit}>ر.س</span>
          </label>
          <label className={styles.assetField}>
            <span className={styles.assetLabel}>ذهب</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              placeholder="0"
              value={store.goldGrams}
              onChange={(event) => set({ goldGrams: event.target.value })}
              data-zakat-gold
            />
            <span className={styles.assetUnit}>غرام</span>
          </label>
          <label className={styles.assetField}>
            <span className={styles.assetLabel}>فضة</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              placeholder="0"
              value={store.silverGrams}
              onChange={(event) => set({ silverGrams: event.target.value })}
              data-zakat-silver
            />
            <span className={styles.assetUnit}>غرام</span>
          </label>
          <label className={styles.assetField}>
            <span className={styles.assetLabel}>عروض تجارة</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              placeholder="0"
              value={store.tradeGoods}
              onChange={(event) => set({ tradeGoods: event.target.value })}
              data-zakat-trade
            />
            <span className={styles.assetUnit}>ر.س</span>
          </label>
          <label className={styles.assetField}>
            <span className={styles.assetLabel}>ديون</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              placeholder="0"
              value={store.debts}
              onChange={(event) => set({ debts: event.target.value })}
              data-zakat-debts
            />
            <span className={styles.assetUnit}>ر.س</span>
          </label>
        </div>
      </section>

      {/* ---- Row: standard | details | result ---- */}
      <div className={styles.midRow}>
        <section className={styles.standardPanel} aria-labelledby="zakat-standard-title">
          <h2 id="zakat-standard-title" className={styles.panelTitle}>معيار الحساب</h2>
          <ul className={styles.schoolList}>
            {ZAKAT_SCHOOLS.map((school) => (
              <li key={school.id}>
                <label className={styles.schoolRow}>
                  <input
                    type="radio"
                    name="zakat-school"
                    checked={store.school === school.id}
                    onChange={() => set({ school: school.id })}
                    data-zakat-school={school.id}
                  />
                  <span>{school.nameAr}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className={styles.note}>أساس النصاب المختار: {basisLabel}. حسب جهة موثوقة.</p>
        </section>

        <section className={styles.detailsPanel} aria-labelledby="zakat-details-title">
          <h2 id="zakat-details-title" className={styles.panelTitle}>تفاصيل الحساب</h2>
          <label className={styles.detailField}>
            <span>سعر الذهب (تقريبي) — ر.س / غرام</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              placeholder="0"
              value={store.goldPrice}
              onChange={(event) => set({ goldPrice: event.target.value })}
              data-zakat-gold-price
            />
          </label>
          <label className={styles.detailField}>
            <span>سعر الفضة (تقريبي) — ر.س / غرام</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              placeholder="0"
              value={store.silverPrice}
              onChange={(event) => set({ silverPrice: event.target.value })}
              data-zakat-silver-price
            />
          </label>
          <label className={styles.detailField}>
            <span>تاريخ الحساب</span>
            <input
              type="date"
              value={store.date}
              onChange={(event) => set({ date: event.target.value })}
              data-zakat-date
            />
          </label>
          <p className={styles.note}>الأسعار يُدخلها المستخدم من مصدره وتُؤرَّخ بتاريخ الحساب؛ لا تُجلب تلقائيًا.</p>
        </section>

        <section className={styles.resultPanel} aria-labelledby="zakat-result-title">
          <h2 id="zakat-result-title" className={styles.panelTitle}>النتيجة التفصيلية</h2>
          <dl className={styles.resultList}>
            <div>
              <dt>إجمالي الأموال</dt>
              <dd data-zakat-total>{formatMoney(result.totalAssets)} <small>ر.س</small></dd>
            </div>
            <div>
              <dt>مقدار النصاب</dt>
              <dd data-zakat-nisab>{formatMoney(result.nisabValue)} <small>ر.س</small></dd>
            </div>
            <div>
              <dt>صافي المال بعد الديون</dt>
              <dd data-zakat-net>{formatMoney(result.netWealth)} <small>ر.س</small></dd>
            </div>
          </dl>
          <p className={result.eligible ? styles.dueBar : styles.noDueBar} data-zakat-due>
            {result.eligible
              ? <>زكاة مستحقة تقريبًا <strong>{formatMoney(result.zakatDue)} ر.س</strong></>
              : "لم يبلغ المال النصاب — لا زكاة واجبة (تقديريًا)."}
          </p>
        </section>
      </div>

      {/* ---- Row: references | tips | important ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.bottomCard} aria-labelledby="zakat-ref-title">
          <h2 id="zakat-ref-title" className={styles.panelTitle}>مراجع مساعدة</h2>
          <p className={styles.note}>مواصفات النصاب وحساب الزكاة حسب آخر التحديثات.</p>
          {showDetails ? (
            <ul className={styles.detailList}>
              <li>نصاب الذهب: 85 غرامًا. نصاب الفضة: 595 غرامًا.</li>
              <li>مقدار الزكاة: ربع العشر (2.5٪) من صافي المال البالغ النصاب.</li>
              <li>يُضاف إلى المال النقدي: قيمة الذهب والفضة وعروض التجارة، ويُخصم الدين الحالّ.</li>
              <li>الأرقام تبقى على جهازك ولا تُرسل إلى أي خادم.</li>
            </ul>
          ) : null}
          <button type="button" className={styles.goldBtn} onClick={() => setShowDetails((value) => !value)} aria-expanded={showDetails} data-zakat-refs>
            {showDetails ? "إخفاء التفاصيل" : "عرض التفاصيل"}
          </button>
        </section>

        <section className={styles.bottomCard} aria-labelledby="zakat-tips-title">
          <h2 id="zakat-tips-title" className={styles.panelTitle}>نصائح للزكاة</h2>
          <ul className={styles.checkList}>
            <li><span aria-hidden="true">✓</span> أخرج زكاتك في وقتها.</li>
            <li><span aria-hidden="true">✓</span> احسب الزكاة بدقة.</li>
            <li><span aria-hidden="true">✓</span> استعن بأهل العلم.</li>
          </ul>
        </section>

        <section className={styles.bottomCard} aria-labelledby="zakat-important-title">
          <h2 id="zakat-important-title" className={styles.panelTitle}>معلومات مهمة</h2>
          <ul className={styles.checkList}>
            <li><span aria-hidden="true">✓</span> هذه أداة حسابية، وللحالات الخاصة اسأل جهة الفتوى.</li>
            <li><span aria-hidden="true">✓</span> الأرقام المالية تبقى على جهازك.</li>
            <li><span aria-hidden="true">✓</span> زكاتك تطهّر مالك وتزيد بركته بإذن الله.</li>
          </ul>
          <Link href="/sources" className={styles.ghostBtn}>دليل جهات الفتوى</Link>
        </section>
      </div>

      <footer className={styles.footnote}>
        <p>محتوى موثوق .. من مصادر معتمدة</p>
        <Link href="/mihrab">العودة إلى المحراب</Link>
      </footer>
    </main>
  );
}