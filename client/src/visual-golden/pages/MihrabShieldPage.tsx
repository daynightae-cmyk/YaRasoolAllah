/**
 * B09 «درع النور» — /mihrab/fortress/shield
 *
 * The owner reference «لوحة درع النور اليومية»:
 *  - emerald night with a glowing shield and orbit rings;
 *  - the daily protection ring: 4 categories (morning / evening / sleep /
 *    entering-leaving) — each one a real checklist read from the governed
 *    Quran corpus (Tanzil Uthmani-min, verbatim);
 *  - the chosen dhikr card with its real reference (surah:ayah);
 *  - a daily reminder toggle + time (stored locally, honored by the page);
 *  - family progress row derived only from this device's actual checkmarks.
 *
 * Honesty: the remembrance texts shown are Quranic verses from the verified
 * local corpus (each card shows its surah and ayah and opens the mushaf).
 * Narrated hadith adhkar stay out until the hadith corpus is cleared; the
 * page discloses that boundary. Nothing is invented, no reward is promised
 * beyond the quoted verse, and no red is used.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { BellRing, BookOpen, Check, Clock, Play, ShieldCheck, Volume2 } from "lucide-react";
import { getQuranVerse } from "@/services/quranService";
import {
  SHIELD_PROGRESS_KEY,
  loadShieldStore,
  saveShieldStore,
  shieldTodayKey,
  type ShieldStore,
} from "@/visual-golden/lib/institution/shield-store";
import { apiUrl } from "@/lib/api-origin";
import { SHIELD_DHIKR_CATALOG, type ShieldDhikr } from "@shared/mihrab-content";
import { MihrabPlate } from "@/visual-golden/components/mihrab/MihrabPlate";
import styles from "./mihrab-shield.module.css";

/** Canonical Quranic remembrance references — the text is always fetched.
 *  The catalog is single-sourced in shared/mihrab-content.ts (the server
 *  seeds mh_adhkar_items from it); this page prefers the governed API rows
 *  and falls back to the identical catalog offline. */

const CATEGORIES = [
  { id: "morning", title: "أذكار الصباح", hint: "نشاط وبركة", icon: "sun" },
  { id: "evening", title: "أذكار المساء", hint: "سكينة ووقاية", icon: "moon" },
  { id: "sleep", title: "أذكار النوم", hint: "راحة وطمأنينة", icon: "bed" },
  { id: "entering-leaving", title: "أذكار الدخول والخروج", hint: "حماية وكل مكان", icon: "door" },
] as const;

type CategoryId = (typeof CATEGORIES)[number]["id"];

/** Map a category to the dhikr list it shows (Quranic verses only). */
const CATEGORY_DHIKR: Record<CategoryId, string[]> = {
  morning: ["ayat-al-kursi", "hamd"],
  evening: ["ayat-al-kursi", "hamd"],
  sleep: ["ayat-al-kursi", "ikhlas", "falaq", "nas", "baqarah-end"],
  "entering-leaving": ["hasbunallah", "rabbishrah"],
};

const PROGRESS_KEY = SHIELD_PROGRESS_KEY;

function todayKey(): string {
  return shieldTodayKey();
}

function loadStore(): ShieldStore {
  return loadShieldStore() as ShieldStore;
}

function saveStore(store: ShieldStore): void {
  saveShieldStore(store);
}

/** Geometric category glyphs drawn in code (no emoji in the interface). */
function CategoryGlyph({ kind }: { kind: string }) {
  if (kind === "sun") {
    return (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" focusable="false">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "moon") {
    return (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" focusable="false">
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "bed") {
    return (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" focusable="false">
        <path d="M3 18v-8a2 2 0 0 1 2-2h5v6h9a2 2 0 0 1 2 2v2M3 16h18M6 8V6h4v2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" focusable="false">
      <path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M3 21h18M14 12h.01" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MihrabShieldPage() {
  const [store, setStore] = useState<ShieldStore>(() => loadStore());
  const [active, setActive] = useState<CategoryId>("morning");
  const [texts, setTexts] = useState<Record<string, string | null>>({});
  const [selectedId, setSelectedId] = useState<string>("ayat-al-kursi");
  const [failed, setFailed] = useState(false);
  const [dhikrItems, setDhikrItems] = useState<ShieldDhikr[]>(SHIELD_DHIKR_CATALOG);
  const [reminderNote, setReminderNote] = useState("");

  const dayKey = todayKey();
  const checkedToday = store.days[dayKey] ?? [];

  // Load the verbatim text of the active category's verses from the local corpus.
  useEffect(() => {
    let cancelled = false;
    const ids = CATEGORY_DHIKR[active];
    Promise.all(
      ids.map(async (id) => {
        const ref = dhikrItems.find((item) => item.id === id);
        if (!ref) return [id, null] as const;
        try {
          const verse = await getQuranVerse(ref.surah, ref.ayah);
          return [id, verse?.arabic?.trim() || null] as const;
        } catch {
          return [id, null] as const;
        }
      }),
    ).then((pairs) => {
      if (cancelled) return;
      setTexts((previous) => ({ ...previous, ...Object.fromEntries(pairs) }));
    });
    return () => {
      cancelled = true;
    };
  }, [active]);

  // Governed adhkar catalog from the server (mh_adhkar_items seeded from
  // the shared catalog); the catalog stays the offline fallback — same rows.
  useEffect(() => {
    let cancelled = false;
    fetch(apiUrl("/api/mihrab/adhkar"), { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { items?: unknown[] } | null) => {
        if (cancelled || !payload || !Array.isArray(payload.items) || payload.items.length === 0) return;
        const byId = new Map(SHIELD_DHIKR_CATALOG.map((item) => [item.id, item]));
        const mapped: ShieldDhikr[] = [];
        for (const row of payload.items as Record<string, unknown>[]) {
          if (!row || typeof row.key !== "string") continue;
          const known = byId.get(row.key);
          mapped.push({
            id: row.key,
            titleAr: typeof row.titleAr === "string" ? row.titleAr : known?.titleAr ?? row.key,
            surah: typeof row.surahNumber === "number" ? row.surahNumber : known?.surah ?? 1,
            ayah: typeof row.ayahFrom === "number" ? row.ayahFrom : known?.ayah ?? 1,
            surahNameAr: known?.surahNameAr ?? "",
            category: typeof row.category === "string" ? row.category : known?.category ?? "",
            note: known?.note ?? "",
          });
        }
        if (mapped.length > 0) setDhikrItems(mapped);
      })
      .catch(() => {
        // Offline: the shared catalog already renders the same rows.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedRef = dhikrItems.find((item) => item.id === selectedId) ?? dhikrItems[0];
  const selectedText = texts[selectedRef.id] ?? null;

  const categoryProgress = useMemo(() => {
    const done: Record<string, number> = {};
    for (const category of CATEGORIES) {
      done[category.id] = checkedToday.includes(category.id) ? 100 : 0;
    }
    return done;
  }, [checkedToday]);

  const completedCount = CATEGORIES.filter((category) => checkedToday.includes(category.id)).length;
  const ringPercent = Math.round((completedCount / CATEGORIES.length) * 100);

  const toggleCategory = useCallback((category: CategoryId) => {
    setStore((previous) => {
      const current = previous.days[dayKey] ?? [];
      const next = current.includes(category) ? current.filter((id) => id !== category) : [...current, category];
      const updated = { ...previous, days: { ...previous.days, [dayKey]: next } };
      saveStore(updated);
      return updated;
    });
  }, [dayKey]);

  const toggleReminder = useCallback(() => {
    setStore((previous) => {
      const updated = { ...previous, reminderEnabled: !previous.reminderEnabled };
      saveStore(updated);
      return updated;
    });
    setReminderNote("");
  }, []);

  const setReminderTime = useCallback((time: string) => {
    setStore((previous) => {
      const updated = { ...previous, reminderTime: time || "06:30" };
      saveStore(updated);
      return updated;
    });
  }, []);

  const checkReminderNow = useCallback(() => {
    if (!store.reminderEnabled) { setReminderNote("فعّل التذكير أولًا"); return; }
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    setReminderNote(hhmm === store.reminderTime ? `حان وقت وردك (${store.reminderTime})` : `التذكير التالي ${store.reminderTime}`);
  }, [store.reminderEnabled, store.reminderTime]);

  const readAloud = useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis || !selectedText) {
      setFailed(true);
      return;
    }
    setFailed(false);
    const utterance = new SpeechSynthesisUtterance(selectedText);
    utterance.lang = "ar-SA";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [selectedText]);

  return (
    <div className={styles.page} data-mihrab data-visual="mihrab-shield">
      <header className={styles.crumb}>
        <Link href="/mihrab/fortress" className={styles.crumbLink}>قلاع السور</Link>
        <span aria-hidden="true">/</span>
        <span>درع النور</span>
      </header>

      <main className={styles.main}>
        <section className={styles.hero} aria-labelledby="shield-title">
          <MihrabPlate name="shield-hero" position="50% 50%" />
          <div className={styles.heroStars} aria-hidden="true" />
          {/* Pure-artwork seat: the floating companion parks here so it never
              covers a card or control (SHL-06). */}
          <span className={styles.aneesPark} data-anees-park aria-hidden="true" />
          <div className={styles.heroStage}>
            <div className={styles.heroText}>
              <h1 id="shield-title">درع النور</h1>
              <p>حصن الطفل والأسرة اليومي</p>
            </div>
            <div className={styles.heroShield} aria-hidden="true">
              <span className={styles.ring1} />
              <span className={styles.ring2} />
              <ShieldCheck size={78} />
            </div>
          </div>
          <div className={styles.dailyRing}>
            <div
              className={styles.ringDial}
              style={{ ["--p" as string]: `${ringPercent}%` }}
              role="img"
              aria-label={`${completedCount} من ${CATEGORIES.length} أذكار مكتملة اليوم`}
            >
              <strong>{completedCount}/{CATEGORIES.length}</strong>
              <span>أذكار مكتملة</span>
            </div>
            <ul className={styles.checkList}>
              {CATEGORIES.map((category) => {
                const done = checkedToday.includes(category.id);
                return (
                  <li key={category.id} data-done={done ? "true" : "false"}>
                    <button
                      type="button"
                      className={styles.checkRow}
                      onClick={() => { setActive(category.id); toggleCategory(category.id); }}
                      aria-pressed={done}
                      aria-label={`${category.title} — ${done ? "مكتمل" : "غير مكتمل"}`}
                      data-shield-check={category.id}
                    >
                      <span className={styles.checkMark} aria-hidden="true">{done ? <Check size={14} /> : null}</span>
                      {category.title}
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className={styles.ringNote} role="status">
              {completedCount === CATEGORIES.length ? "ما شاء الله — اكتمل ورد اليوم" : "أكمل الأربع فئات اليوم"}
            </p>
          </div>
        </section>

        <section className={styles.categories} aria-label="فئات أذكار درع النور">
          {CATEGORIES.map((category) => {
            const done = checkedToday.includes(category.id);
            const isActive = active === category.id;
            return (
              <button
                key={category.id}
                type="button"
                className={`${styles.categoryCard} ${isActive ? styles.categoryActive : ""}`}
                onClick={() => { setActive(category.id); setSelectedId(CATEGORY_DHIKR[category.id][0]); }}
                aria-pressed={isActive}
                data-shield-category={category.id}
              >
                <span className={styles.categoryIcon} aria-hidden="true">
                  <CategoryGlyph kind={category.icon} />
                </span>
                <span className={styles.categoryText}>
                  <strong>{category.title}</strong>
                  <small>{category.hint}</small>
                </span>
                <span className={styles.categoryState} aria-hidden="true">{done ? <Check size={16} /> : null}</span>
                <span className={styles.categoryBar} aria-hidden="true"><i style={{ width: `${categoryProgress[category.id]}%` }} /></span>
                <span className={styles.categoryPct}>{categoryProgress[category.id]}٪</span>
              </button>
            );
          })}
        </section>

        <section className={styles.grid}>
          <div className={styles.card} aria-labelledby="shield-reminder-title">
            <h2 id="shield-reminder-title" className={styles.cardTitle}><BellRing size={18} aria-hidden="true" /> تذكارك اليومي</h2>
            <label className={styles.switchRow}>
              <span>تفعيل التذكير بأذكار اليوم</span>
              <button
                type="button"
                role="switch"
                aria-checked={store.reminderEnabled}
                className={`${styles.switch} ${store.reminderEnabled ? styles.switchOn : ""}`}
                onClick={toggleReminder}
                data-shield-reminder-toggle
              >
                <span />
              </button>
            </label>
            <div className={styles.timeRow}>
              <label htmlFor="shield-reminder-time">الوقت المقترح</label>
              <input
                id="shield-reminder-time"
                type="time"
                value={store.reminderTime}
                onChange={(event) => setReminderTime(event.target.value)}
              />
              <button type="button" className={styles.smallBtn} onClick={checkReminderNow}>
                <Clock size={15} aria-hidden="true" /> احفظ الإعدادات
              </button>
            </div>
            {reminderNote ? <p className={styles.reminderNote} role="status">{reminderNote}</p> : null}
            <p className={styles.localNote}>الإعدادات محفوظة على هذا الجهاز فقط؛ لا يُرسل شيء إلى خادم.</p>
          </div>

          <div className={styles.card} aria-labelledby="shield-selected-title">
            <h2 id="shield-selected-title" className={styles.cardTitle}><BookOpen size={18} aria-hidden="true" /> الذكر المختار</h2>
            <div className={styles.dhikrPicker} role="tablist" aria-label="اختر ذكرًا">
              {CATEGORY_DHIKR[active].map((id) => {
                const ref = dhikrItems.find((item) => item.id === id);
                if (!ref) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={selectedId === id}
                    className={`${styles.dhikrChip} ${selectedId === id ? styles.dhikrChipActive : ""}`}
                    onClick={() => setSelectedId(id)}
                  >
                    {ref.titleAr}
                  </button>
                );
              })}
            </div>
            <p className={styles.dhikrText} dir="rtl" lang="ar">
              {texts[selectedRef.id] === undefined ? "جارٍ قراءة النص من المصحف المحلي…" : texts[selectedRef.id] || "تعذّر قراءة النص من المصحف المحلي."}
            </p>
            <p className={styles.dhikrRef}>
              المصدر: سورة {selectedRef.surahNameAr}، الآية {selectedRef.ayah}
            </p>
            <div className={styles.dhikrActions}>
              <button type="button" className={styles.smallBtn} onClick={readAloud} disabled={!selectedText}>
                <Volume2 size={16} aria-hidden="true" /> استماع
              </button>
              <Link className={styles.openMushaf} href={`/quran?surah=${selectedRef.surah}&ayah=${selectedRef.ayah}`}>
                <Play size={15} aria-hidden="true" /> افتح في المصحف
              </Link>
            </div>
            {failed ? <p className={styles.errorNote} role="alert">النطق الصوتي غير متاح في هذا المتصفح؛ يمكنك قراءة النص.</p> : null}
          </div>

          <div className={styles.card} aria-labelledby="shield-family-title">
            <h2 id="shield-family-title" className={styles.cardTitle}>تقدّم العائلة</h2>
            {/* Honest state: no family account is connected on this device, so
                only the visitor's own real checkmarks are shown. No invented
                member percentages. */}
            <div className={styles.familyRow}>
              <div className={styles.familySelf}>
                <div className={styles.familyRing} style={{ ["--p" as string]: `${ringPercent}%` }}>
                  <span>{ringPercent}٪</span>
                </div>
                <strong>أنت</strong>
              </div>
              <ul className={styles.familyList}>
                {CATEGORIES.map((category) => {
                  const done = checkedToday.includes(category.id);
                  return (
                    <li key={category.id} data-family-slot={category.id} data-done={done ? "true" : "false"}>
                      <span className={styles.familyMark} aria-hidden="true">{done ? "✓" : ""}</span>
                      {category.title}
                      <span className={styles.familyListState}>{done ? "تم" : "لم يُقرأ"}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <p className={styles.localNote}>
              ما تراه هنا هو وردك المحفوظ على هذا الجهاز فقط. لا حسابات ولا نسب لأشخاص آخرين.
              لمشاركة الورد مع العائلة يلزم ربط حلقة عائلية بحساب (غير مفعّلة على هذا الجهاز بعد).
            </p>
          </div>
        </section>

        <p className={styles.scope}>
          النصوص المعروضة آيات من المصحف العربي المحلي الموثق (تنزيل · عثماني minimal 1.1) مع سورة كل آية ورقمها.
          أذكار الحديث المأثورة تنتظر التوثيق؛ لا نعرض هنا متنًا نبويًا غير محقق.
        </p>
      </main>
    </div>
  );
}

export default MihrabShieldPage;
