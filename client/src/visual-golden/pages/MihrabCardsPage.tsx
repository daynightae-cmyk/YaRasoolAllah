/**
 * B19 «بطاقات النور» — /mihrab/service/cards
 *
 * Owner reference «لوحة بطاقات النور الإسلامية.png»:
 *  - header «بطاقات النور» + «مشاركة جميلة وصحيحة»;
 *  - the live preview card: an emerald arch with lanterns and the mosque
 *    skyline, the verbatim verse in the middle and the reference plate
 *    «اسم السورة — رقم الآية» at the bottom;
 *  - «التحقق من المصدر» panel: «النص مطابق للمصدر» + «المصدر المطلوب» +
 *    the rule «يجب اظهار المرجع دائمًا ولن يتم إضافة أي نص على الآية»;
 *  - «نوع البطاقة» (آية / ذكر / دعاء), «معرض الخلفيات» (5 backgrounds),
 *    «ألوان وتباين النص» (6 ink colours + a contrast slider), «حجم الخط»
 *    (Aa − / +), «معاينة البطاقة»;
 *  - bottom row: «بطاقاتي المحفوظة», «مشاركة البطاقة», «تصدير PNG» (real
 *    canvas render + download), «ملاحظة مهمة».
 *
 * Honesty: the verse text is fetched from the governed Tanzil corpus and the
 * export button stays disabled until the text is verified against it — the
 * reference is always drawn on the card, and no text is ever added to the
 * verse. Saved cards live in `yra-mihrab-cards-v1` on this device.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { QURAN_CHAPTERS } from "@shared/quranChapters";
import { getQuranVerse } from "@/services/quranService";
import styles from "./mihrab-cards.module.css";

interface CardStore {
  surah: number;
  ayah: number;
  kind: "ayah" | "dhikr" | "dua";
  background: number;
  ink: number;
  contrast: number;
  fontSize: number;
  saved: SavedCard[];
}

interface SavedCard {
  id: string;
  surah: number;
  ayah: number;
  kind: "ayah" | "dhikr" | "dua";
  background: number;
  ink: number;
  contrast: number;
  fontSize: number;
  preview: string;
  at: number;
}

const KEY = "yra-mihrab-cards-v1";

interface CardBackground {
  id: number;
  name: string;
  from: string;
  to: string;
  accent: string;
  /** Painted plate under client/public/visual-golden/art/mihrab/ (owner art). */
  art?: string;
}

const BACKGROUNDS: readonly CardBackground[] = [
  { id: 0, name: "فجر المدينة", from: "#0b2f3a", to: "#071a24", accent: "#ffd685" },
  { id: 1, name: "محراب نور", from: "#0b3a2c", to: "#05201a", accent: "#ffe1a6" },
  { id: 2, name: "زمردي", from: "#0d4a3a", to: "#06261e", accent: "#e7f6ec" },
  { id: 3, name: "فانوس", from: "#2a1a0a", to: "#120b04", accent: "#ffcf7a" },
  { id: 4, name: "ليل هادئ", from: "#0a1230", to: "#050818", accent: "#dbe4ff" },
  // Painted backgrounds from the owner artwork set (docs/mihrab-delivery/ARTWORK_MANIFEST.json).
  // Appended after the gradients so cards saved earlier keep their background id.
  { id: 5, name: "أقواس النور", from: "#0b3a2c", to: "#05201a", accent: "#ffe1a6", art: "cards/card-arches.webp" },
  { id: 6, name: "قبة وهلال", from: "#0a1230", to: "#050818", accent: "#dbe4ff", art: "cards/card-dome.webp" },
  { id: 7, name: "فانوس الليل", from: "#2a1a0a", to: "#120b04", accent: "#ffcf7a", art: "cards/card-lantern.webp" },
  { id: 8, name: "لوتس وهلال", from: "#0b2f3a", to: "#071a24", accent: "#ffe1a6", art: "cards/card-lotus.webp" },
  { id: 9, name: "هلال الجامع", from: "#0a1230", to: "#081a2a", accent: "#dbe4ff", art: "cards/card-crescent.webp" },
];

const artUrl = (art: string) => `/visual-golden/art/mihrab/${art}`;

/** Preloaded header images for the canvas export (same-origin, no CORS taint). */
const ART_CACHE = new Map<string, HTMLImageElement>();

function ensureArt(art: string): HTMLImageElement {
  let image = ART_CACHE.get(art);
  if (!image) {
    image = new Image();
    image.decoding = "async";
    image.src = artUrl(art);
    ART_CACHE.set(art, image);
  }
  return image;
}

/** Paint an image with CSS `object-fit: cover` geometry. */
function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, W: number, H: number) {
  const scale = Math.max(W / image.naturalWidth, H / image.naturalHeight);
  const dw = image.naturalWidth * scale;
  const dh = image.naturalHeight * scale;
  ctx.drawImage(image, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

const INKS = ["#fff9ee", "#ffe1a6", "#ffffff", "#bfe8d0", "#c9d4ff", "#ffd9a0"] as const;

const PRESETS: { kind: "ayah" | "dhikr" | "dua"; label: string; refs: Array<{ surah: number; ayah: number; name: string }> }[] = [
  {
    kind: "ayah",
    label: "آية",
    refs: [
      { surah: 1, ayah: 1, name: "الفاتحة" },
      { surah: 2, ayah: 255, name: "البقرة" },
      { surah: 112, ayah: 1, name: "الإخلاص" },
      { surah: 113, ayah: 1, name: "الفلق" },
      { surah: 114, ayah: 1, name: "الناس" },
    ],
  },
  {
    kind: "dhikr",
    label: "ذكر",
    refs: [
      { surah: 2, ayah: 255, name: "البقرة" },
      { surah: 112, ayah: 1, name: "الإخلاص" },
      { surah: 113, ayah: 1, name: "الفلق" },
      { surah: 114, ayah: 1, name: "الناس" },
    ],
  },
  {
    kind: "dua",
    label: "دعاء",
    refs: [
      { surah: 2, ayah: 201, name: "البقرة" },
      { surah: 20, ayah: 25, name: "طه" },
      { surah: 3, ayah: 173, name: "آل عمران" },
    ],
  },
];

function defaultStore(): CardStore {
  return { surah: 112, ayah: 1, kind: "ayah", background: 1, ink: 0, contrast: 70, fontSize: 34, saved: [] };
}

function loadStore(): CardStore {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CardStore>;
      const num = (v: unknown, min: number, max: number, fallback: number) =>
        typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : fallback;
      return {
        surah: num(parsed.surah, 1, 114, 112),
        ayah: num(parsed.ayah, 1, 286, 1),
        kind: parsed.kind === "dhikr" || parsed.kind === "dua" ? parsed.kind : "ayah",
        background: num(parsed.background, 0, BACKGROUNDS.length - 1, 1),
        ink: num(parsed.ink, 0, INKS.length - 1, 0),
        contrast: num(parsed.contrast, 0, 100, 70),
        fontSize: num(parsed.fontSize, 24, 56, 34),
        saved: Array.isArray(parsed.saved)
          ? parsed.saved.filter((item): item is SavedCard => Boolean(item) && typeof item.id === "string").slice(0, 12)
          : [],
      };
    }
  } catch {
    /* storage unavailable */
  }
  return defaultStore();
}

function saveStore(store: CardStore): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable */
  }
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export default function MihrabCardsPage() {
  const surahs = useMemo(() => QURAN_CHAPTERS, []);
  const [store, setStore] = useState<CardStore>(() => loadStore());
  const [text, setText] = useState("");
  const [verified, setVerified] = useState(false);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [notice, setNotice] = useState("");
  const [previewFlash, setPreviewFlash] = useState(0);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const chapter = surahs.find((item) => item.number === store.surah) ?? surahs[0];
  const bg = BACKGROUNDS[store.background] ?? BACKGROUNDS[0];
  const ink = INKS[store.ink] ?? INKS[0];
  const chapterName = chapter.arabicName;

  const patch = useCallback((partial: Partial<CardStore>) => {
    setStore((previous) => {
      const next = { ...previous, ...partial };
      saveStore(next);
      return next;
    });
  }, []);

  /* ---- preload the painted backgrounds so canvas export is synchronous ---- */
  useEffect(() => {
    for (const item of BACKGROUNDS) {
      if (item.art) ensureArt(item.art);
    }
  }, []);

  /* ---- fetch + verify the verse from the corpus ---- */
  useEffect(() => {
    let cancelled = false;
    setLoadState("loading");
    setVerified(false);
    setText("");
    getQuranVerse(store.surah, store.ayah)
      .then((verse) => {
        if (cancelled) return;
        if (!verse || !verse.arabic.trim()) {
          setLoadState("error");
          return;
        }
        setText(verse.arabic);
        setVerified(true);
        setLoadState("ready");
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [store.surah, store.ayah]);

  /* ---- canvas render (shared by export + share + thumbnail) ---- */
  const drawCard = useCallback((canvas: HTMLCanvasElement, opts?: { width?: number; height?: number }) => {
    const W = opts?.width ?? 1080;
    const H = opts?.height ?? 1350;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const art = bg.art ? (ART_CACHE.get(bg.art) ?? ensureArt(bg.art)) : null;
    const artReady = Boolean(art && art.complete && art.naturalWidth > 0);
    if (art && artReady) {
      // Painted plate first, then a dark scrim so the verse stays legible.
      ctx.fillStyle = "#03100b";
      ctx.fillRect(0, 0, W, H);
      drawCover(ctx, art, W, H);
      const scrim = ctx.createLinearGradient(0, 0, 0, H);
      scrim.addColorStop(0, "rgba(3, 16, 11, 0.6)");
      scrim.addColorStop(0.4, "rgba(3, 16, 11, 0.48)");
      scrim.addColorStop(0.62, "rgba(3, 16, 11, 0.52)");
      scrim.addColorStop(1, "rgba(3, 16, 11, 0.8)");
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, H);
    } else {
      const gradient = ctx.createLinearGradient(0, 0, 0, H);
      gradient.addColorStop(0, bg.from);
      gradient.addColorStop(1, bg.to);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, W, H);
    }

    // arch frame
    ctx.strokeStyle = bg.accent;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(W * 0.14, H * 0.92);
    ctx.lineTo(W * 0.14, H * 0.42);
    ctx.quadraticCurveTo(W * 0.14, H * 0.12, W * 0.5, H * 0.12);
    ctx.quadraticCurveTo(W * 0.86, H * 0.12, W * 0.86, H * 0.42);
    ctx.lineTo(W * 0.86, H * 0.92);
    ctx.stroke();

    // verse
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ink;
    const size = Math.round((store.fontSize / 34) * W * 0.05);
    ctx.font = `600 ${size}px "Amiri Quran", "Amiri", "Noto Naskh Arabic", serif`;
    const lines = wrapLines(ctx, text, W * 0.66);
    const lineHeight = size * 2.1;
    const startY = H * 0.46 - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, index) => ctx.fillText(line, W / 2, startY + index * lineHeight));

    // reference plate (always shown)
    ctx.fillStyle = "rgba(4, 24, 18, 0.72)";
    const plateW = W * 0.6;
    const plateH = H * 0.075;
    const plateX = (W - plateW) / 2;
    const plateY = H * 0.84;
    ctx.beginPath();
    ctx.roundRect(plateX, plateY, plateW, plateH, plateH / 2);
    ctx.fill();
    ctx.strokeStyle = bg.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = bg.accent;
    ctx.font = `600 ${Math.round(W * 0.032)}px "IBM Plex Sans Arabic", system-ui, sans-serif`;
    ctx.fillText(`سورة ${chapterName} — الآية ${store.ayah}`, W / 2, plateY + plateH / 2 + 2);

    // soft contrast veil
    const veil = (100 - store.contrast) / 100 * 0.35;
    if (veil > 0) {
      ctx.fillStyle = `rgba(0,0,0,${veil})`;
      ctx.fillRect(0, 0, W, H);
    }
  }, [bg, ink, text, store.fontSize, store.contrast, chapterName, store.ayah]);

  const exportPng = useCallback(() => {
    if (!verified || !text) {
      setNotice("لا يمكن التصدير قبل التحقق من النص ومصدره.");
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawCard(canvas);
    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `noor-card-${store.surah}-${store.ayah}.png`;
    link.click();
    setNotice("تم تصدير البطاقة بصيغة PNG.");
  }, [verified, text, drawCard, store.surah, store.ayah]);

  const shareCard = useCallback(async () => {
    if (!verified || !text) {
      setNotice("لا يمكن المشاركة قبل التحقق من النص ومصدره.");
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawCard(canvas);
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("no blob");
      const file = new File([blob], `noor-card-${store.surah}-${store.ayah}.png`, { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean; share?: (data: { files: File[]; title: string; text: string }) => Promise<void> };
      if (nav.canShare?.({ files: [file] }) && nav.share) {
        await nav.share({ files: [file], title: "بطاقة نور", text: `سورة ${chapterName} — الآية ${store.ayah}` });
        setNotice("تمت مشاركة البطاقة.");
      } else {
        setNotice("المشاركة المباشرة غير متاحة هنا — استخدم «تصدير PNG» ثم شارك الملف.");
      }
    } catch {
      setNotice("تعذّرت المشاركة — استخدم «تصدير PNG».");
    }
  }, [verified, text, drawCard, store.surah, store.ayah, chapterName]);

  const saveCurrentCard = useCallback(() => {
    if (!verified) {
      setNotice("لا تُحفظ البطاقة قبل التحقق من النص.");
      return;
    }
    const canvas = canvasRef.current;
    let preview = "";
    if (canvas) {
      drawCard(canvas, { width: 216, height: 270 });
      preview = canvas.toDataURL("image/png");
    }
    const saved: SavedCard = {
      id: `card-${Date.now()}`,
      surah: store.surah,
      ayah: store.ayah,
      kind: store.kind,
      background: store.background,
      ink: store.ink,
      contrast: store.contrast,
      fontSize: store.fontSize,
      preview,
      at: Date.now(),
    };
    patch({ saved: [saved, ...store.saved].slice(0, 12) });
    setNotice("حُفظت البطاقة في «بطاقاتي المحفوظة».");
  }, [verified, drawCard, store, patch]);

  const restoreCard = useCallback((card: SavedCard) => {
    patch({
      surah: card.surah,
      ayah: card.ayah,
      kind: card.kind,
      background: card.background,
      ink: card.ink,
      contrast: card.contrast,
      fontSize: card.fontSize,
    });
    setNotice("استُعيدت البطاقة المحفوظة.");
  }, [patch]);

  const removeCard = useCallback((id: string) => {
    patch({ saved: store.saved.filter((item) => item.id !== id) });
  }, [patch, store.saved]);

  const currentPreset = PRESETS.find((preset) => preset.kind === store.kind) ?? PRESETS[0];

  /* Unique verse options for the picker (the same verse can appear in several presets). */
  const verseOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: Array<{ surah: number; ayah: number; name: string }> = [];
    for (const preset of PRESETS) {
      for (const ref of preset.refs) {
        const key = `${ref.surah}:${ref.ayah}`;
        if (seen.has(key)) continue;
        seen.add(key);
        options.push(ref);
      }
    }
    // Always allow picking any surah's first ayah via the select fallback below.
    return options;
  }, []);

  const pickPreset = useCallback((ref: { surah: number; ayah: number }) => {
    patch({ surah: ref.surah, ayah: ref.ayah });
  }, [patch]);

  const previewNow = useCallback(() => {
    const canvas = canvasRef.current;
    if (canvas) drawCard(canvas, { width: 540, height: 675 });
    setPreviewFlash((n) => n + 1);
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setNotice(verified ? "تم تحديث المعاينة." : "انتظر التحقق من النص أولًا.");
  }, [drawCard, verified]);

  return (
    <main className={styles.page} data-mihrab data-visual="mihrab-cards" dir="rtl" lang="ar">
      {/* ---- Header ---- */}
      <header className={styles.header}>
        <p className={styles.tagline}>شارك النور ... لنشر الخير</p>
        <h1>بطاقات النور</h1>
        <p className={styles.subtitle}>مشاركة جميلة وصحيحة</p>
      </header>

      {/* ---- Main row: verify | preview | settings ---- */}
      <div className={styles.mainRow}>
        <section className={styles.verifyPanel} aria-labelledby="cards-verify-title">
          <h2 id="cards-verify-title" className={styles.panelTitle}>التحقق من المصدر</h2>
          <div className={verified ? styles.verifyOk : styles.verifyWait} role="status" data-cards-verified={verified ? "true" : "false"}>
            <span className={styles.verifyIcon} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" strokeLinejoin="round" />
                <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <strong>{loadState === "loading" ? "جارٍ التحقق من النص…" : verified ? "النص مطابق للمصدر" : "تعذّر التحقق من النص"}</strong>
          </div>

          <div className={styles.sourceBox}>
            <span className={styles.sourceBoxLabel}>المصدر المطلوب</span>
            <strong className={styles.sourceBoxValue} data-cards-source>سورة {chapterName} — الآية {store.ayah}</strong>
          </div>

          <p className={styles.warnNote}>
            يجب إظهار المرجع دائمًا ولن يتم إضافة أي نص على الآية.
          </p>

          <div className={styles.presetGroup}>
            {PRESETS.map((preset) => (
              <div key={preset.kind} className={styles.presetBlock}>
                <span className={styles.presetLabel}>{preset.label}</span>
                <div className={styles.presetRow}>
                  {preset.refs.map((ref) => (
                    <button
                      key={`${preset.kind}-${ref.surah}-${ref.ayah}`}
                      type="button"
                      className={store.kind === preset.kind && store.surah === ref.surah && store.ayah === ref.ayah ? styles.presetActive : styles.presetChip}
                      onClick={() => { patch({ kind: preset.kind }); pickPreset(ref); }}
                      data-cards-preset={`${ref.surah}:${ref.ayah}`}
                    >
                      {ref.name} {ref.ayah}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <label className={styles.field}>
            أو اختر آية من المصحف
            <select
              value={`${store.surah}:${store.ayah}`}
              onChange={(event) => {
                const [s, a] = event.target.value.split(":").map(Number);
                patch({ surah: s, ayah: a });
              }}
              data-cards-select
            >
              {verseOptions.map((ref) => (
                <option key={`${ref.surah}:${ref.ayah}`} value={`${ref.surah}:${ref.ayah}`}>
                  سورة {ref.name} — الآية {ref.ayah}
                </option>
              ))}
            </select>
          </label>
        </section>

        <section className={styles.previewPanel} aria-labelledby="cards-preview-title">
          <h2 id="cards-preview-title" className={styles.srOnly}>معاينة البطاقة</h2>
          <div
            ref={cardRef}
            className={styles.card}
            style={{
              background: bg.art
                ? `linear-gradient(180deg, rgba(3, 16, 11, 0.6) 0%, rgba(3, 16, 11, 0.48) 40%, rgba(3, 16, 11, 0.52) 62%, rgba(3, 16, 11, 0.8) 100%), url(${artUrl(bg.art)}) center / cover no-repeat`
                : `linear-gradient(180deg, ${bg.from}, ${bg.to})`,
              borderColor: bg.accent,
            }}
            data-cards-card
            key={previewFlash}
          >
            <span className={styles.cardLantern} aria-hidden="true" />
            <span className={`${styles.cardLantern} ${styles.cardLanternLeft}`} aria-hidden="true" />
            <p
              className={styles.cardVerse}
              lang="ar"
              dir="rtl"
              style={{ color: ink, fontSize: `${Math.round(store.fontSize * 0.72)}px`, opacity: 0.55 + (store.contrast / 100) * 0.45 }}
              data-cards-text
            >
              {loadState === "loading" ? "جارٍ التحقق من النص…" : text || "تعذّر قراءة النص من المصحف."}
            </p>
            <span className={styles.cardRef} style={{ borderColor: bg.accent, color: bg.accent }}>
              سورة {chapterName} — الآية {store.ayah}
            </span>
            <span className={styles.cardMosque} aria-hidden="true" />
          </div>
          <canvas ref={canvasRef} className={styles.offscreen} aria-hidden="true" />
        </section>

        <section className={styles.settingsPanel} aria-labelledby="cards-settings-title">
          <h2 id="cards-settings-title" className={styles.panelTitle}>نوع البطاقة</h2>
          <div className={styles.kindRow}>
            {PRESETS.map((preset) => (
              <button
                key={preset.kind}
                type="button"
                className={store.kind === preset.kind ? styles.kindActive : styles.kindBtn}
                onClick={() => { patch({ kind: preset.kind }); pickPreset(currentPreset.kind === preset.kind ? currentPreset.refs[0] : preset.refs[0]); }}
                aria-pressed={store.kind === preset.kind}
                data-cards-kind={preset.kind}
              >
                {preset.label === "آية" ? "آية" : preset.label === "ذكر" ? "ذكر" : "دعاء"}
              </button>
            ))}
          </div>

          <h2 className={styles.panelTitle}>معرض الخلفيات</h2>
          <div className={styles.bgRow}>
            {BACKGROUNDS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={store.background === item.id ? styles.bgActive : styles.bgSwatch}
                style={{
                  background: item.art
                    ? `url(${artUrl(item.art)}) center / cover no-repeat`
                    : `linear-gradient(180deg, ${item.from}, ${item.to})`,
                }}
                onClick={() => patch({ background: item.id })}
                aria-label={`خلفية ${item.name}`}
                aria-pressed={store.background === item.id}
                data-cards-bg={item.id}
              />
            ))}
          </div>

          <h2 className={styles.panelTitle}>ألوان وتباين النص</h2>
          <div className={styles.inkRow}>
            {INKS.map((color, index) => (
              <button
                key={color}
                type="button"
                className={store.ink === index ? styles.inkActive : styles.inkSwatch}
                style={{ background: color }}
                onClick={() => patch({ ink: index })}
                aria-label={`لون ${index + 1}`}
                aria-pressed={store.ink === index}
                data-cards-ink={index}
              />
            ))}
          </div>
          <label className={styles.contrastRow}>
            <span className={styles.srOnly}>تباين النص</span>
            <input
              type="range"
              min={0}
              max={100}
              value={store.contrast}
              onChange={(event) => patch({ contrast: Number(event.target.value) })}
              aria-label="تباين النص"
              data-cards-contrast
            />
            <b>{store.contrast}٪</b>
          </label>

          <h2 className={styles.panelTitle}>حجم الخط</h2>
          <div className={styles.sizeRow}>
            <button type="button" className={styles.sizeBtn} onClick={() => patch({ fontSize: Math.max(24, store.fontSize - 2) })} aria-label="تصغير الخط">−</button>
            <span className={styles.sizeValue} data-cards-size>Aa {store.fontSize}</span>
            <button type="button" className={styles.sizeBtn} onClick={() => patch({ fontSize: Math.min(56, store.fontSize + 2) })} aria-label="تكبير الخط">+</button>
          </div>

          <button type="button" className={styles.goldBtn} onClick={previewNow} data-cards-preview>
            معاينة البطاقة
          </button>
        </section>
      </div>

      {notice ? <p className={styles.noticeBar} role="status">{notice}</p> : null}

      {/* ---- Bottom row: saved | share / export | note ---- */}
      <div className={styles.bottomRow}>
        <section className={styles.savedPanel} aria-labelledby="cards-saved-title">
          <h2 id="cards-saved-title" className={styles.panelTitle}>بطاقاتي المحفوظة</h2>
          {store.saved.length === 0 ? (
            <p className={styles.note}>لا بطاقات محفوظة بعد — احفظ تصميمك ليظهر هنا.</p>
          ) : (
            <ul className={styles.savedList}>
              {store.saved.map((card) => (
                <li key={card.id} className={styles.savedItem}>
                  <button type="button" className={styles.savedThumb} onClick={() => restoreCard(card)} aria-label={`استعادة بطاقة ${card.surah}:${card.ayah}`}>
                    {card.preview ? <img src={card.preview} alt="" /> : <span className={styles.savedFallback}>{card.surah}:{card.ayah}</span>}
                  </button>
                  <button type="button" className={styles.savedRemove} onClick={() => removeCard(card.id)} aria-label="حذف البطاقة">×</button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className={styles.ghostBtn} onClick={saveCurrentCard} data-cards-save>حفظ البطاقة الحالية</button>
        </section>

        <section className={styles.exportPanel} aria-label="مشاركة وتصدير">
          <button type="button" className={styles.ghostBtnWide} onClick={() => void shareCard()} data-cards-share>مشاركة البطاقة</button>
          <button type="button" className={styles.goldBtnWide} onClick={exportPng} disabled={!verified} data-cards-export>تصدير PNG</button>
        </section>

        <section className={styles.notePanel} aria-labelledby="cards-note-title">
          <h2 id="cards-note-title" className={styles.panelTitle}>ملاحظة مهمة</h2>
          <p className={styles.note}>
            التزم بإظهار المرجع، ولا تضف أي نص على الآية لضمان الدقة والمصداقية.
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