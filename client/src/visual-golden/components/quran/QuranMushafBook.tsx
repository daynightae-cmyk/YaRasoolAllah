import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { BookOpen, ChevronLeft, ChevronRight, Feather } from "lucide-react";
import type { QuranVerse } from "@/services/quranService";
import { buildMushafReadingPages, spreadForAyah, type MushafReadingPage } from "./mushaf-pagination";
import styles from "./QuranMushafBook.module.css";

interface QuranMushafBookProps {
  verses: QuranVerse[];
  chapterName: string;
  chapterNumber: number;
  selectedAyah: number;
  onSelectAyah(ayah: number): void;
  canPreviousChapter: boolean;
  canNextChapter: boolean;
  onPreviousChapter(): void;
  onNextChapter(): void;
  fontScale: number;
  lineHeight: number;
}

type TurnDirection = 1 | -1;
interface TurnState {
  from: number;
  to: number;
  direction: TurnDirection;
  progress: number;
  dragging: boolean;
}

interface DragState {
  pointerId: number;
  direction: TurnDirection;
  startX: number;
  lastX: number;
  lastTime: number;
  velocity: number;
  moved: boolean;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const settle = (value: number) => 1 - Math.pow(1 - value, 3);

/** A phone shows one full leaf, not two half columns of clipped text. */
const SINGLE_LEAF_QUERY = "(max-width: 640px)";

function useSingleLeaf() {
  const [single, setSingle] = useState(
    () => typeof window !== "undefined" && window.matchMedia(SINGLE_LEAF_QUERY).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(SINGLE_LEAF_QUERY);
    const update = () => setSingle(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return single;
}

/**
 * Fit the leaf, never the scrollbar.
 *
 * A printed mushaf page does not scroll: the verse block shrinks until every
 * ayah of the page is visible inside the leaf.
 *
 * Three rules make this correct, and each one fixes a real past failure:
 *
 *  1. This hook is the **only** writer of `--mushaf-density-fit`. React used to
 *     render it from state too, so the style prop and the measurement overwrote
 *     each other and every probe read the wrong page.
 *  2. Only the leaf and the verse block are observed — never the ayahs. The
 *     block's height comes from the flex column (`flex: 1`), so it does not move
 *     when the type changes, but an ayah does. Observing ayahs made the hook's
 *     own write retrigger the fit, and two interleaved searches then chased each
 *     other's numbers downward instead of settling.
 *  3. Nothing is believed until it holds still. A probe is accepted only when the
 *     requested font-size is on screen *and* the measured height is unchanged
 *     from the previous frame, and an "already fitted" page is accepted only when
 *     a second frame agrees. Chrome applies `font-size` at once but re-flows
 *     after the web face swaps, and a stale read of either was enough to lock a
 *     page in clipped or half-empty for the rest of the visit.
 *
 * The search itself bisects *fits / does not fit* over the whole range instead of
 * dividing. The curve has wrap cliffs — an ayah that re-flows from two lines to
 * three costs a whole line at once — so the honest answer is the largest scale
 * that was measured to fit, even when that leaves balanced margins.
 */
function useLeafFit(enabled: boolean, textSignature: string) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!enabled) return;
    const box = ref.current;
    if (!box) return;
    const paper = box.parentElement;
    let cancelled = false;
    let raf = 0;
    let running = false;
    let rerun = false;
    let searching = false;

    const FLOOR = 0.32;
    const CEILING = 1;
    // Leave a hair of headroom so rounding at the folio can never clip a line.
    const HEADROOM = 0.985;
    // A page whose text fills this much of the leaf is already fitted; the band
    // is hysteresis, so a page that re-wraps by one line cannot ping-pong.
    const FILL_MIN = 0.94;

    const firstAyah = () => box.firstElementChild as HTMLElement | null;

    const availableHeight = () => {
      const cs = getComputedStyle(box);
      return box.clientHeight - parseFloat(cs.paddingTop || "0") - parseFloat(cs.paddingBottom || "0");
    };

    /**
     * Laid-out height of the page.
     *
     * Every ayah is `flex-shrink: 0`, so its border box is its real height; the
     * rows plus the gaps describe the page exactly. `scrollHeight` is not used:
     * it reports the padded scroll box, where an overfull page looks the same as
     * one that exactly fits.
     */
    const contentHeight = () => {
      const kids = box.children;
      if (!kids.length) return 0;
      const gap = parseFloat(getComputedStyle(box).rowGap || "0") || 0;
      let sum = 0;
      for (const kid of kids) sum += (kid as HTMLElement).getBoundingClientRect().height;
      return sum + gap * Math.max(0, kids.length - 1);
    };

    const currentFit = () => {
      const value = Number(box.style.getPropertyValue("--mushaf-density-fit"));
      return Number.isFinite(value) && value > 0 ? value : 1;
    };

    const apply = (scale: number) => {
      box.style.setProperty("--mushaf-density-fit", scale.toFixed(3));
      box.style.setProperty("--mushaf-density-gap", `${Math.max(0.45, 0.9 * scale).toFixed(2)}rem`);
      box.setAttribute("data-mushaf-fit", scale.toFixed(3));
    };

    /** Type size for the ayah with neither the reader scale nor the fit applied. */
    let baseType = 0;
    const readBaseType = () => {
      const probe = firstAyah();
      if (!probe) return;
      const fit = Number(box.style.getPropertyValue("--mushaf-density-fit")) || 1;
      const px = parseFloat(getComputedStyle(probe).fontSize);
      if (Number.isFinite(px) && px > 0) baseType = px / fit;
    };

    /** Height of a verse block (live box or probe clone): rows plus gaps. */
    const heightOf = (el: HTMLElement) => {
      const kids = el.children;
      if (!kids.length) return 0;
      const gap = parseFloat(getComputedStyle(el).rowGap || "0") || 0;
      let sum = 0;
      for (const kid of kids) sum += (kid as HTMLElement).getBoundingClientRect().height;
      return sum + gap * Math.max(0, kids.length - 1);
    };

    /**
     * Build an off-screen copy of the verse block for measuring.
     *
     * Probing the live page would make the text visibly jump through every scale
     * the search tries. The clone sits inside the same leaf at the same width —
     * so Arabic re-wraps identically — hidden and inert; only its settled height
     * is read, and it is removed when the search finishes.
     */
    const buildProbe = () => {
      const clone = box.cloneNode(true) as HTMLElement;
      clone.removeAttribute("id");
      clone.removeAttribute("data-mushaf-fit");
      clone.setAttribute("aria-hidden", "true");
      clone.setAttribute("data-mushaf-probe", "true");
      clone.style.setProperty("position", "absolute");
      clone.style.setProperty("inset-inline-start", "0");
      clone.style.setProperty("top", "0");
      clone.style.setProperty("width", `${box.clientWidth}px`);
      clone.style.setProperty("visibility", "hidden");
      clone.style.setProperty("pointer-events", "none");
      for (const el of clone.querySelectorAll("[id]")) el.removeAttribute("id");
      for (const el of clone.querySelectorAll<HTMLElement>("[tabindex]")) el.tabIndex = -1;
      return clone;
    };

    /**
     * Apply a scale to the clone and report the height the page really has at it.
     *
     * `font-size` is applied synchronously, so a matching computed size proves
     * the scale took effect. The frames after that are for the line boxes to
     * re-flow — the window where a stale read would otherwise lie.
     */
    const probe = (clone: HTMLElement, scale: number, done: (height: number) => void) => {
      clone.style.setProperty("--mushaf-density-fit", scale.toFixed(3));
      clone.style.setProperty("--mushaf-density-gap", `${Math.max(0.45, 0.9 * scale).toFixed(2)}rem`);
      let frames = 0;
      let previous = -1;
      const step = () => {
        if (cancelled) return;
        frames += 1;
        const probeAyah = clone.firstElementChild as HTMLElement | null;
        const px = probeAyah ? parseFloat(getComputedStyle(probeAyah).fontSize) : NaN;
        const styled = baseType <= 0 || (Number.isFinite(px) && Math.abs(px - baseType * scale) <= 0.2);
        const height = heightOf(clone);
        // The height must have stopped moving: a face that swaps mid-search
        // re-flows the rows a frame later, and a single stable read of that
        // stale layout is what made a search settle on the wrong scale.
        const steady = Math.abs(height - previous) <= 0.5;
        if ((styled && steady && frames >= 3) || frames > 20) {
          done(height);
          return;
        }
        previous = height;
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };

    const finish = () => {
      running = false;
      searching = false;
      if (rerun) {
        rerun = false;
        run();
      }
    };

    /**
     * Confirm on the live page, two frames later, that the applied scale really
     * fits.
     *
     * The search measures a hidden clone, and the geometry it measured can be
     * one the leaf has already left behind — a mount-time run has seen a taller
     * leaf than the one that finally settles. Measuring the live page after the
     * write turns that into a self-healing page instead of a permanently clipped
     * one. Only overflow re-arms the search, so a page that simply leaves
     * margins never re-fits itself.
     */
    const audit = () => {
      if (cancelled) return;
      raf = requestAnimationFrame(() => {
        if (cancelled) return;
        raf = requestAnimationFrame(() => {
          if (cancelled || searching) return;
          const content = contentHeight();
          const room = availableHeight();
          if (content > 0 && room > 0 && content > room + 0.5) {
            running = false;
            run();
          }
        });
      });
    };

    /**
     * Bisect the largest scale the page has been *seen* to fit.
     *
     * The scale→height curve is monotone but not proportional — every ayah has a
     * minimum line box and Arabic re-wraps as the type changes — so a direct
     * division overshoots and a bracket capped at the estimate under-fills the
     * leaf. The search therefore spans the full range and only ever accepts a
     * page it measured as fitting.
     */
    const converge = (available: number) => {
      searching = true;
      const clone = buildProbe();
      (paper ?? box.parentElement)?.appendChild(clone);
      const settle = (scale: number) => {
        searching = false;
        apply(scale);
        clone.remove();
        finish();
        audit();
      };

      probe(clone, FLOOR, (floorHeight) => {
        if (cancelled) return settle(FLOOR);
        if (floorHeight > available) {
          // Even the legibility floor overflows: keep it rather than shrink past
          // the point where the text can still be read.
          return settle(FLOOR);
        }
        probe(clone, CEILING, (fullHeight) => {
          if (cancelled) return settle(FLOOR);
          if (fullHeight > 0 && fullHeight <= available) return settle(CEILING);

          let low = FLOOR;
          let high = CEILING;
          let steps = 0;
          const next = () => {
            if (cancelled) return settle(low);
            if (steps >= 7 || high - low < 0.008) return settle(low);
            steps += 1;
            const mid = (low + high) / 2;
            probe(clone, mid, (height) => {
              if (height > 0 && height <= available) low = mid;
              else high = mid;
              next();
            });
          };
          next();
        });
      });
    };

    /** A page that fills this much of the leaf is fitted well enough to keep. */
    const inBand = (content: number, available: number) => content <= available && content >= available * FILL_MIN;

    const run = () => {
      if (cancelled) return;
      if (running) {
        rerun = true;
        return;
      }
      running = true;

      readBaseType();
      const available = availableHeight();
      const content = contentHeight();
      if (available <= 0 || content <= 0) return finish();

      // The estimate is safe to paint, but the search must not run while the
      // Quran face is still loading: fallback metrics are taller, so every probe
      // would report an overflow the real face does not have, and the page would
      // settle visibly short. Until the face is in, only the estimate is applied;
      // `fonts.ready` re-enters here and the search runs for real.
      const fontsPending = typeof document !== "undefined" && Boolean(document.fonts) && document.fonts.status !== "loaded";
      if (fontsPending) {
        const rough = Math.max(FLOOR, Math.min(CEILING, currentFit() * (available / content) * HEADROOM));
        apply(rough);
        finish();
        // The estimate is only as good as the metrics of the face the browser is
        // currently drawing. Verify it on the live page once the real face is in.
        audit();
        return;
      }

      // Already fitted for this page and still filling the leaf: keep it — but
      // only once a second frame agrees. Directly after a zoom or a page mount,
      // the first layout can be read before the Quran face re-flows the verse
      // boxes; trusting that stale "fits" left the page clipped for good.
      if (box.hasAttribute("data-mushaf-fit") && inBand(content, available)) {
        raf = requestAnimationFrame(() => {
          if (cancelled) return finish();
          const settled = contentHeight();
          const room = availableHeight();
          if (Math.abs(settled - content) <= 0.5 && inBand(settled, room)) return finish();
          running = false;
          run();
        });
        return;
      }

      // First estimate from the untouched layout, applied before the search —
      // close enough that the page is already near its fit on first paint.
      const estimate = Math.max(FLOOR, Math.min(CEILING, currentFit() * (available / content) * HEADROOM));
      apply(estimate);
      converge(available);
    };

    /**
     * Ask for the Quran face by name before the first measurement.
     *
     * `document.fonts.ready` resolves as soon as the faces requested so far are
     * done, usually before the stylesheet that declares the Quran face has been
     * fetched. Requesting the face by name gives a promise that resolves only
     * once it can be rendered. Starting the request first is what makes
     * `document.fonts.status` read `loading` during the initial `run()`, so the
     * search waits for real metrics instead of bisecting the fallback face.
     */
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    const faces = fonts
      ? ["1em \"Scheherazade New\"", "1em \"Amiri\""].map((spec) => fonts.load(spec).catch(() => []))
      : [];
    Promise.all(faces)
      .then(() => fonts?.ready)
      .then(() => {
        if (!cancelled) run();
      })
      .catch(() => {});

    // The committed layout is untouched, so this first estimate is accurate and
    // lands before paint: the reader never sees an overfull page.
    run();

    /**
     * Re-measure when the leaf or the block resizes.
     *
     * The block's own height is set by the flex column, so the hook's writes do
     * not move it. Watching the leaf catches a viewport or book-size change; the
     * ayahs are deliberately not observed (see the header).
     */
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => run()) : null;
    if (observer) {
      observer.observe(box);
      if (paper) observer.observe(paper);
    }

    // The surah unfold animates the mushaf with a transform, and
    // getBoundingClientRect reports transformed rects. A fit measured while
    // that entrance is running settles on the scaled leaf and leaves the real
    // page a few pixels overfull once the transform clears, so re-measure when
    // the entrance animation ends.
    const mushaf = box.closest('[data-visual="quran-mushaf"]') as HTMLElement | null;
    const onAnimationEnd = (event: AnimationEvent) => {
      if (event.target === mushaf) run();
    };
    mushaf?.addEventListener("animationend", onAnimationEnd);

    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
      observer?.disconnect();
      mushaf?.removeEventListener("animationend", onAnimationEnd);
    };
  }, [enabled, textSignature]);

  return { ref };
}

export { useLeafFit };

function useReducedMotion() {  const [systemReduced, setSystemReduced] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [userReduced, setUserReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReduced(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return { reduced: systemReduced || userReduced, userReduced, setUserReduced, systemReduced };
}

function CornerOrnament({ position }: { position: "tl" | "tr" | "bl" | "br" }) {
  return (
    <svg
      viewBox="0 0 82 82"
      className={`${styles.cornerOrnament} ${styles[`corner_${position}`]}`}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 79C3 38 38 3 79 3" />
      <path d="M12 79C12 44 44 12 79 12" />
      <path d="M3 59C29 57 43 43 41 23C40 10 28 7 20 13C12 19 14 31 25 32C34 33 37 24 32 22" />
      <path d="M59 3C57 29 43 43 23 41C10 40 7 28 13 20C19 12 23 22 16 32" />
      <path d="M3 3L17 3L3 17Z" className={styles.cornerSolid} />
      <circle cx="24" cy="24" r="2.6" />
    </svg>
  );
}

interface PageFaceProps {
  page?: MushafReadingPage<QuranVerse>;
  side: "right" | "left";
  selectedAyah: number;
  onSelectAyah(ayah: number): void;
  chapterName: string;
  chapterNumber: number;
  fontScale: number;
  lineHeight: number;
  back?: boolean;
  interactive?: boolean;
}

function PageFace({
  page,
  side,
  selectedAyah,
  onSelectAyah,
  chapterName,
  chapterNumber,
  fontScale,
  lineHeight,
  back = false,
  interactive = true,
}: PageFaceProps) {
  const pageTextLength = page?.verses.reduce((sum, verse) => sum + verse.arabic.length, 0) ?? 0;
  // The fit depends on the text, the reader's type scale and the leading: any of
  // them changing means the page must be measured again.
  const fitSignature = `${fontScale}|${lineHeight}|${page?.verses.map((verse) => verse.arabic).join(" ") ?? ""}`;
  const { ref: versesRef } = useLeafFit(!back && Boolean(page), fitSignature);
  const isOpening = chapterNumber === 1;
  // The fit variables are deliberately absent: `useLeafFit` owns
  // `--mushaf-density-fit` and `--mushaf-density-gap`, and writes them to the
  // verse block itself. Rendering them from state here as well is what made two
  // writers fight over one property.
  const pageStyle = {
    "--mushaf-font-scale": fontScale,
    "--mushaf-line-height": lineHeight,
    "--mushaf-page-weight": pageTextLength,
  } as CSSProperties;

  return (
    <div
      className={`${styles.paper} ${side === "right" ? styles.right : styles.left} ${back ? styles.back : ""} ${isOpening ? styles.openingPage : ""}`}
      data-quran-page={back ? undefined : side}
      style={pageStyle}
      aria-label={page ? `${side === "right" ? "الصفحة اليمنى" : "الصفحة اليسرى"}، الآيات ${page.firstAyah} إلى ${page.lastAyah}` : "صفحة ختام السورة"}
    >
      <div className={styles.frame} aria-hidden="true">
        <CornerOrnament position="tl" />
        <CornerOrnament position="tr" />
        <CornerOrnament position="bl" />
        <CornerOrnament position="br" />
        <span className={styles.frameBandTop} />
        <span className={styles.frameBandBottom} />
        <span className={styles.frameBandSideRight} />
        <span className={styles.frameBandSideLeft} />
        <span className={styles.frameDiamondTop} />
        <span className={styles.frameDiamondBottom} />
      </div>

      {isOpening && side === "right" ? (
        <div className={styles.openingCrest} aria-hidden="true">
          <svg viewBox="0 0 120 64" focusable="false">
            <path d="M60 4c11 12 23 18 38 18-8 12-13 22-14 34H36c-1-12-6-22-14-34 15 0 27-6 38-18Z" />
            <path d="M60 14c7 8 15 12 24 12-5 8-8 15-9 22H45c-1-7-4-14-9-22 9 0 17-4 24-12Z" />
            <circle cx="60" cy="32" r="4" />
            <path d="M30 58h60M36 53h48" />
          </svg>
        </div>
      ) : null}

      <div className={styles.pageHeading}>
        <span>{isOpening ? "سورة الفاتحة" : `سورة ${chapterName}`}</span>
        {page ? <small>الآيات {page.firstAyah}–{page.lastAyah}</small> : null}
      </div>

      <div
        ref={versesRef}
        className={`${styles.verses} ${isOpening ? styles.openingVerses : ""}`}
      >
        {page ? page.verses.map((verse) => (
          <button
            type="button"
            key={`${verse.surah}:${verse.ayah}`}
            id={interactive && !back ? `quran-ayah-${verse.surah}-${verse.ayah}` : undefined}
            data-ayah={`${verse.surah}:${verse.ayah}`}
            className={`${styles.ayah} ${verse.ayah === selectedAyah ? styles.ayahOn : ""}`}
            onClick={() => onSelectAyah(verse.ayah)}
            aria-pressed={verse.ayah === selectedAyah}
            title={`الآية ${verse.ayah}`}
            tabIndex={back || !interactive ? -1 : 0}
          >
            <span lang="ar" className={styles.ayahText}>{verse.arabic}</span>
            <span className={styles.ayahNumber} aria-label={`الآية ${verse.ayah}`}>{verse.ayah}</span>
          </button>
        )) : (
          <div className={styles.endMark}>
            <BookOpen aria-hidden="true" />
            <span>نهاية السورة</span>
          </div>
        )}
      </div>

      <div className={styles.pageFoot} aria-hidden="true">
        <i />
        <span>{page ? `${page.firstAyah} — ${page.lastAyah}` : "تمّ"}</span>
        <i />
      </div>
    </div>
  );
}

export function QuranMushafBook({
  verses,
  chapterName,
  chapterNumber,
  selectedAyah,
  onSelectAyah,
  canPreviousChapter,
  canNextChapter,
  onPreviousChapter,
  onNextChapter,
  fontScale,
  lineHeight,
}: QuranMushafBookProps) {
  const singleLeaf = useSingleLeaf();
  const perSpread = singleLeaf ? 1 : 2;
  // Typography is the reader's choice. Bigger print means fewer verses on a
  // page, exactly like a printed mushaf — never shrunken text to force a fit.
  const density = Math.max(
    0.55,
    (fontScale / 1) * (lineHeight / 2.35),
  );
  const base = singleLeaf ? { budget: 330, max: 4 } : { budget: 360, max: chapterNumber === 1 ? 4 : 5 };
  const weights = {
    budget: Math.round(base.budget / density),
    max: Math.max(1, Math.min(base.max, Math.round(base.max / density))),
  };
  const pages = useMemo(
    () => buildMushafReadingPages(verses, weights.budget, weights.max),
    [verses, weights.budget, weights.max],
  );
  const pageAt = (spread: number, column: number) => pages[spread * perSpread + column];
  const spreadCount = Math.max(1, Math.ceil(pages.length / perSpread));
  const [spreadIndex, setSpreadIndex] = useState(() => spreadForAyah(pages, selectedAyah));
  const [turn, setTurn] = useState<TurnState | null>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressCornerClick = useRef(false);
  const touchStart = useRef<number | null>(null);
  const selectRef = useRef(onSelectAyah);
  const previousChapterRef = useRef(onPreviousChapter);
  const nextChapterRef = useRef(onNextChapter);
  selectRef.current = onSelectAyah;
  previousChapterRef.current = onPreviousChapter;
  nextChapterRef.current = onNextChapter;
  const { reduced, userReduced, setUserReduced, systemReduced } = useReducedMotion();
  const selectSpreadPosition = useCallback((index: number) => {
    const page = pages[index * perSpread] ?? pages[index * perSpread + 1];
    if (page) selectRef.current(page.firstAyah);
  }, [pages, perSpread]);

  useEffect(() => {
    if (turn) return;
    setSpreadIndex(Math.min(spreadForAyah(pages, selectedAyah, perSpread), spreadCount - 1));
  }, [pages, selectedAyah, spreadCount, turn, perSpread]);

  const finishTurn = useCallback((target: number) => {
    setSpreadIndex(target);
    setTurn(null);
    selectSpreadPosition(target);
  }, [selectSpreadPosition]);

  useEffect(() => {
    if (!turn || turn.dragging) return;
    let frame = 0;
    const fromProgress = turn.progress;
    const startedAt = performance.now();
    const duration = Math.max(180, 760 * (1 - fromProgress));
    const tick = (now: number) => {
      const elapsed = clamp((now - startedAt) / duration);
      const progress = fromProgress + (1 - fromProgress) * elapsed;
      if (elapsed >= 1) {
        finishTurn(turn.to);
        return;
      }
      setTurn((current) => current && current.to === turn.to ? { ...current, progress } : current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [turn?.from, turn?.to, turn?.dragging, finishTurn]);

  const startTurn = useCallback((direction: TurnDirection, dragging = false) => {
    if (turn) return;
    const target = spreadIndex + direction;
    if (target < 0) {
      if (canPreviousChapter) previousChapterRef.current();
      return;
    }
    if (target >= spreadCount) {
      if (canNextChapter) nextChapterRef.current();
      return;
    }
    if (reduced) {
      finishTurn(target);
      return;
    }
    setTurn({ from: spreadIndex, to: target, direction, progress: dragging ? 0 : 0.015, dragging });
  }, [turn, spreadIndex, spreadCount, canPreviousChapter, canNextChapter, reduced, finishTurn]);

  const goToSpread = (target: number) => {
    const bounded = Math.min(spreadCount - 1, Math.max(0, target));
    if (bounded === spreadIndex || turn) return;
    if (reduced || Math.abs(bounded - spreadIndex) > 1) {
      finishTurn(bounded);
      return;
    }
    startTurn(bounded > spreadIndex ? 1 : -1);
  };

  const cornerPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, direction: TurnDirection) => {
    if (turn || event.button !== 0) return;
    suppressCornerClick.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      direction,
      startX: event.clientX,
      lastX: event.clientX,
      lastTime: performance.now(),
      velocity: 0,
      moved: false,
    };
    startTurn(direction, true);
  };

  const cornerPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    const width = bookRef.current?.clientWidth ?? 800;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const now = performance.now();
    const delta = event.clientX - drag.startX;
    drag.velocity = (event.clientX - drag.lastX) / Math.max(1, now - drag.lastTime);
    drag.lastX = event.clientX;
    drag.lastTime = now;
    drag.moved ||= Math.abs(delta) > 4;
    const raw = drag.direction === 1 ? delta / (width * 0.42) : -delta / (width * 0.42);
    setTurn((current) => current ? { ...current, progress: clamp(raw), dragging: true } : current);
  };

  const cornerPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    setTurn((current) => {
      if (!current) return null;
      const thrownForward = drag.direction === 1 ? drag.velocity > 0.45 : drag.velocity < -0.45;
      if (current.progress < 0.24 && !thrownForward && drag.moved) return null;
      return { ...current, dragging: false };
    });
  };

  /**
   * The verse under a point, if any.
   *
   * The corner affordance floats above the paper, so a click on it never
   * reaches the text underneath. When the reader aims at a verse that sits
   * under the corner, the verse wins: they meant the word, not a page turn.
   */
  const verseAt = (x: number, y: number) => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-ayah]"));
    return nodes.find((node) => {
      const box = node.getBoundingClientRect();
      return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    }) ?? null;
  };

  const cornerClick = (direction: TurnDirection, event: ReactMouseEvent<HTMLButtonElement>) => {
    if (suppressCornerClick.current) {
      suppressCornerClick.current = false;
      return;
    }
    const verse = verseAt(event.clientX, event.clientY);
    if (verse) {
      verse.click();
      return;
    }
    startTurn(direction);
  };

  const touchStarted = (event: ReactTouchEvent<HTMLDivElement>) => {
    touchStart.current = null;
    if (event.target instanceof Element && event.target.closest("[data-page-corner]")) return;
    touchStart.current = event.changedTouches[0]?.clientX ?? null;
  };
  const touchEnded = (event: ReactTouchEvent<HTMLDivElement>) => {
    if (touchStart.current === null || turn) return;
    const end = event.changedTouches[0]?.clientX ?? touchStart.current;
    const distance = end - touchStart.current;
    touchStart.current = null;
    if (Math.abs(distance) < 56) return;
    startTurn(distance > 0 ? 1 : -1);
  };

  const currentRight = pageAt(spreadIndex, 0);
  const currentLeft = pageAt(spreadIndex, 1);
  const targetRight = turn ? pageAt(turn.to, 0) : undefined;
  const targetLeft = turn ? pageAt(turn.to, 1) : undefined;
  const visualProgress = turn ? (turn.dragging ? turn.progress : settle(turn.progress)) : 0;
  const angle = visualProgress * 180;
  const lift = Math.sin(visualProgress * Math.PI);
  const leafStyle = turn ? {
    "--leaf-angle": `${turn.direction === 1 ? angle : -angle}deg`,
    "--leaf-lift": lift,
    "--leaf-curl": `${lift * 4.5}deg`,
  } as CSSProperties : undefined;
  const baseRight = turn?.direction === -1 ? targetRight : turn && visualProgress >= 0.5 ? targetRight : currentRight;
  const baseLeft = turn?.direction === 1 ? targetLeft : turn && visualProgress >= 0.5 ? targetLeft : currentLeft;
  const leafFront = turn?.direction === 1 ? currentLeft : currentRight;
  const leafBack = turn?.direction === 1 ? targetRight : targetLeft;
  const sharedFaceProps = {
    selectedAyah,
    onSelectAyah,
    chapterName,
    chapterNumber,
    fontScale,
    lineHeight,
  };

  return (
    // key: a surah change remounts the sheet so the unfold animation replays
    // once for the new surah (state above survives inside QuranMushafBook).
    <section
      key={chapterNumber}
      className={`${styles.mushaf} ${chapterNumber === 1 ? styles.fatihaMushaf : ""}`}
      data-visual="quran-mushaf"
      data-spread-count={spreadCount}
      data-page-count={pages.length}
      data-verse-count={verses.length}
      data-surah={chapterNumber}
      data-reduced-motion={reduced ? "true" : "false"}
      aria-label="المصحف — كتاب واحد مفتوح على صفحتين"
      dir="rtl"
    >
      <div
        ref={bookRef}
        className={styles.book}
        dir="rtl"
        lang="ar"
        tabIndex={0}
        role="group"
        aria-label="مصحف مفتوح. السهم الأيسر للموضع التالي والأيمن للسابق. يمكن سحب زاوية الورقة."
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "PageDown") { event.preventDefault(); startTurn(1); }
          if (event.key === "ArrowRight" || event.key === "PageUp") { event.preventDefault(); startTurn(-1); }
          if (event.key === "Home") { event.preventDefault(); goToSpread(0); }
          if (event.key === "End") { event.preventDefault(); goToSpread(spreadCount - 1); }
        }}
        onTouchStart={touchStarted}
        onTouchEnd={touchEnded}
      >
        <div className={styles.pageStack} aria-hidden="true" />
        <div className={styles.cover} aria-hidden="true" />
        <div className={styles.ribbon} aria-hidden="true" />
        <div
          className={`${styles.baseSpread} ${singleLeaf ? styles.singleLeaf : ""}`}
          data-visual="quran-spread"
          data-leaves={perSpread}
        >
          <PageFace {...sharedFaceProps} page={baseRight} side="right" />
          {singleLeaf ? null : <PageFace {...sharedFaceProps} page={baseLeft} side="left" />}
        </div>
        {singleLeaf ? null : <div className={styles.gutter} aria-hidden="true"><span /></div>}

        {turn ? (
          <>
            <div
              className={`${styles.turnShadow} ${turn.direction === 1 ? styles.shadowNext : styles.shadowPrevious}`}
              style={{
                opacity: lift * 0.7,
                transform: `translateX(${turn.direction === 1 ? -visualProgress * 62 : visualProgress * 62}%) scaleY(${0.98 + lift * 0.02})`,
              }}
              aria-hidden="true"
            />
            <div
              className={`${styles.leaf} ${turn.direction === 1 ? styles.leafNext : styles.leafPrevious}`}
              style={leafStyle}
              data-visual="quran-turning-leaf"
              aria-hidden="true"
            >
              <div className={`${styles.face} ${turn.direction === 1 ? styles.faceRight : styles.faceLeft}`}>
                <PageFace {...sharedFaceProps} page={leafFront} side={turn.direction === 1 ? "left" : "right"} interactive={false} />
              </div>
              <div className={`${styles.face} ${styles.reverseFace}`}>
                <PageFace {...sharedFaceProps} page={leafBack} side={turn.direction === 1 ? "right" : "left"} back />
              </div>
              <div className={styles.curlEdge} aria-hidden="true" />
            </div>
          </>
        ) : null}

        <button
          type="button"
          className={`${styles.corner} ${styles.cornerNext}`}
          data-page-corner="next"
          aria-label="اقلب الورقة إلى الموضع التالي"
          title="اسحب الورقة أو اضغط للتالي"
          disabled={!canNextChapter && spreadIndex >= spreadCount - 1}
          onPointerDown={(event) => cornerPointerDown(event, 1)}
          onPointerMove={cornerPointerMove}
          onPointerUp={cornerPointerUp}
          onPointerCancel={() => { dragRef.current = null; setTurn(null); }}
          onClick={(event) => cornerClick(1, event)}
        />
        <button
          type="button"
          className={`${styles.corner} ${styles.cornerPrevious}`}
          data-page-corner="previous"
          aria-label="اقلب الورقة إلى الموضع السابق"
          title="اسحب الورقة أو اضغط للسابق"
          disabled={!canPreviousChapter && spreadIndex <= 0}
          onPointerDown={(event) => cornerPointerDown(event, -1)}
          onPointerMove={cornerPointerMove}
          onPointerUp={cornerPointerUp}
          onPointerCancel={() => { dragRef.current = null; setTurn(null); }}
          onClick={(event) => cornerClick(-1, event)}
        />
      </div>

      <div className={styles.bookCaption} aria-live="polite">
        <span>{chapterName}</span>
        <span>·</span>
        <span>الموضع {spreadIndex + 1} من {spreadCount}</span>
        <span>·</span>
        <span>{currentRight?.firstAyah ?? "—"}–{currentLeft?.lastAyah ?? currentRight?.lastAyah ?? "—"}</span>
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          onClick={() => startTurn(-1)}
          disabled={!canPreviousChapter && spreadIndex <= 0}
          aria-label="الموضع السابق"
        >
          <ChevronRight size={18} aria-hidden="true" /> السابق
        </button>
        <label>
          <span>الموضع</span>
          <select
            aria-label="اختيار موضع القراءة"
            value={spreadIndex}
            onChange={(event) => goToSpread(Number(event.target.value))}
            disabled={Boolean(turn)}
          >
            {Array.from({ length: spreadCount }, (_, index) => {
              const right = pageAt(index, 0);
              const left = pageAt(index, 1);
              return (
                <option key={index} value={index}>
                  {index + 1} / {spreadCount} · {right?.firstAyah ?? "—"}–{left?.lastAyah ?? right?.lastAyah ?? "—"}
                </option>
              );
            })}
          </select>
        </label>
        <button
          type="button"
          onClick={() => startTurn(1)}
          disabled={!canNextChapter && spreadIndex >= spreadCount - 1}
          aria-label="الموضع التالي"
        >
          التالي <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={styles.motionButton}
          aria-pressed={userReduced || systemReduced}
          disabled={systemReduced}
          onClick={() => setUserReduced((value) => !value)}
          title={systemReduced ? "تقليل الحركة مفعّل من إعدادات النظام" : "بديل فوري دون حركة الورقة"}
        >
          <Feather size={15} aria-hidden="true" /> {systemReduced ? "تقليل الحركة" : userReduced ? "تحريك الورق" : "بلا حركة"}
        </button>
      </div>
      <p className={styles.instructions}>
        اضغط زاوية الورقة أو اسحبها · مرّر أفقيًا على الهاتف · الأسهم و Page Up / Page Down
      </p>
      {!turn ? (
        <span className={styles.srOnly} aria-live="polite">
          الموضع {spreadIndex + 1} من {spreadCount}. الآيات {currentRight?.firstAyah} إلى {currentLeft?.lastAyah ?? currentRight?.lastAyah}.
        </span>
      ) : null}
    </section>
  );
}
