import { useEffect, useRef, useState } from "react";
import { CeremonyStage, type CeremonyStageHandle } from "@/visual-golden/components/ceremony/CeremonyStage";
import { useEffectiveMotion } from "@/visual-golden/lib/institution/effective-motion";
import styles from "./mihrab-loader.module.css";

/**
 * «لؤلؤة في محراب» — the mihrab boot loader (master doc Ch. 5, loader.svg).
 *
 * Real progress only: `progress` comes from `useBootProgress()`, which
 * advances on actual boot milestones (bundle evaluated → DOM ready → fonts
 * settled → window load → first paint). Each loaded milestone lights one of
 * the eight pearl dots that arc over the niche. Nothing here is a timer that
 * pretends to load.
 *
 * Contract:
 *  - ≥ 350ms minimum display so a fast boot does not flash (the anti-flicker
 *    floor is the only time-based wait; it never advances progress);
 *  - `role="status"` + `aria-live="polite"` and a real progressbar value;
 *  - offline / error / retry states when boot genuinely fails;
 *  - a sourced tip appears only after 1.2s of genuine waiting, and only for
 *    a verified item passed in by the caller (none hard-coded here);
 *  - `prefers-reduced-motion` freezes every decorative motion.
 */

interface MihrabLoaderProps {
  /** Real loading progress, 0..1 (see lib/boot-progress.ts). */
  progress: number;
  /** True when the application has painted its first frame. */
  done: boolean;
  /** Called after the gates have opened; the parent unmounts the loader. */
  onFinished: () => void;
  /** Optional boot failure; switches the scene to the retry state. */
  error?: string | null;
  /** Retry handler for the error state. */
  onRetry?: () => void;
  /** Optional verified tip (text + source) shown after 1.2s of waiting. */
  tip?: { text: string; source: string } | null;
}

/**
 * loader.svg pearl dots, ordered from the lower pearl up the right arc and
 * over the top to the left, so the light rises out of the niche as the real
 * boot milestones arrive.
 */
const DOTS: [number, number][] = [
  [271.64, 408.91],
  [305, 330],
  [280.31, 260.56],
  [204.62, 220.42],
  [123.1, 246.75],
  [85.19, 323.58],
  [113.89, 404.3],
  [191.79, 439.95],
];

/** Anti-flicker floor: never show the scene for less than 350ms. */
const MIN_VISIBLE_MS = 350;
/** Gates swing duration after `done`, then the parent unmounts the scene. */
const OPEN_HOLD_MS = 620;
/** Tip appears only after this much real waiting (master doc Ch. 5.1 #4). */
const TIP_AFTER_MS = 1200;

const STAGES = [
  "نُوقظ النسائم…",
  "نفتح الصفحات…",
  "نُرتّب الحروف…",
  "المحراب يضيء…",
];

function stageText(percent: number): string {
  if (percent >= 100) return "اكتمل النور";
  if (percent >= 74) return STAGES[3];
  if (percent >= 50) return STAGES[2];
  if (percent >= 28) return STAGES[1];
  return STAGES[0];
}

export function MihrabLoader({
  progress,
  done,
  onFinished,
  error = null,
  onRetry,
  tip = null,
}: MihrabLoaderProps) {
  const mountedAt = useRef<number>(Date.now());
  const [opening, setOpening] = useState(false);
  const openedRef = useRef(false);
  const [showTip, setShowTip] = useState(false);
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [webglFailed, setWebglFailed] = useState(false);
  const stageRef = useRef<CeremonyStageHandle | null>(null);
  const effectiveMotion = useEffectiveMotion();
  const p = Math.min(1, Math.max(0.04, progress));
  const percent = Math.round(p * 100);
  const litDots = Math.min(DOTS.length, Math.floor(p * DOTS.length));

  // The genuine 3D boot scene: pearls light ONLY as real milestones arrive,
  // the centre pearl grows with progress, and the gates open on `done`.
  useEffect(() => {
    stageRef.current?.setProgress(p);
  }, [p]);

  useEffect(() => {
    stageRef.current?.setOpen(opening || done);
  }, [opening, done]);

  // Track real connectivity so the offline state is not a guess.
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // Open the gates only when the app is genuinely done, and respect the
  // 350ms anti-flicker floor (counting from mount) without faking progress.
  useEffect(() => {
    if (!done || error || openedRef.current) return;
    openedRef.current = true;
    const elapsed = Date.now() - mountedAt.current;
    const wait = Math.max(0, MIN_VISIBLE_MS - elapsed);
    setOpening(true);
    const timer = window.setTimeout(onFinished, wait + OPEN_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [done, error, onFinished]);

  // Verified tip only after a real wait on a non-ready boot.
  useEffect(() => {
    if (!tip || done || error) {
      setShowTip(false);
      return;
    }
    const t = window.setTimeout(() => setShowTip(true), TIP_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [tip, done, error]);

  const state = error ? "error" : !online ? "offline" : opening ? "opening" : "loading";

  return (
    <div
      className={`${styles.loader} ${opening ? styles.opening : ""}`}
      role="status"
      aria-live="polite"
      aria-label="محراب النور — تحميل التجربة"
      dir="rtl"
      data-visual="mihrab-loader"
      data-state={state}
      data-progress={percent}
    >
      <div className={styles.canvas}>
        {/* The genuine 3D boot scene behind the DOM status card. The SVG below
            stays mounted as the calm WebGL-failure fallback. */}
        <CeremonyStage
          mode="loader"
          motion={effectiveMotion === "reduced" ? "reduced" : "full"}
          onReady={(handle) => {
            stageRef.current = handle;
            handle?.setProgress(p);
            handle?.setOpen(opening || done);
          }}
          onUnavailable={() => setWebglFailed(true)}
        />
        {!webglFailed ? null : (
        <svg
          className={styles.scene}
          viewBox="0 0 390 844"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="mhLoaderPearl" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#fff9ee" />
              <stop offset="0.7" stopColor="#ffe7b8" />
              <stop offset="1" stopColor="#ffc46b" stopOpacity="0.85" />
            </radialGradient>
            <radialGradient id="mhLoaderGlow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#ffc46b" stopOpacity="0.55" />
              <stop offset="0.55" stopColor="#ffab3d" stopOpacity="0.2" />
              <stop offset="1" stopColor="#ffab3d" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="mhLoaderNiche" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#18255a" />
              <stop offset="1" stopColor="#121c45" />
            </linearGradient>
          </defs>

          <rect width="390" height="844" fill="#0b1230" />

          {/* Soft glow behind the niche that grows with real progress. */}
          <circle
            cx="195"
            cy="340"
            r={70 + p * 120}
            fill="url(#mhLoaderGlow)"
            opacity={0.35 + p * 0.55}
          />

          {/* Niche arch from loader.svg: M75 500 V320 a120 120 0 0 1 240 0 V500 z */}
          <path
            d="M75 500V320.0a120.0 120.0 0 0 1 240 0V500z"
            fill="url(#mhLoaderNiche)"
            stroke="#ffab3d"
            strokeWidth="2"
          />
          {/* Inner arch ornament (code-drawn, not a reproduction). */}
          <path
            d="M105 500V325a90 90 0 0 1 180 0V500"
            fill="none"
            stroke="#ffc46b"
            strokeOpacity="0.22"
            strokeWidth="1.5"
          />

          {/* Eight pearl dots. Lit dots turn gold as real progress arrives. */}
          {DOTS.map(([cx, cy], index) => {
            const lit = index < litDots;
            return (
              <circle
                key={index}
                cx={cx}
                cy={cy}
                r={lit ? 5 : 4}
                fill={lit ? "#ffc46b" : "#fff9ee"}
                stroke="none"
                opacity={lit ? 1 : 0.55}
                className={lit ? styles.dotLit : styles.dot}
                style={{ transitionDelay: `${index * 40}ms` }}
              />
            );
          })}

          {/* The pearl at the centre of the niche. Grows with progress. */}
          <circle
            cx="195"
            cy="340"
            r={38 + p * 8}
            fill="url(#mhLoaderPearl)"
            className={done ? styles.pearlDone : styles.pearl}
          />
          <circle
            cx="195"
            cy="340"
            r={30}
            fill="none"
            stroke="#fff9ee"
            strokeOpacity="0.4"
            strokeWidth="1"
          />

          {/* Progress track from loader.svg: x70 y600 w250 h10 rx5. */}
          <rect x="70" y="600" width="250" height="10" rx="5" fill="#1b2a63" />
          <rect
            x="70"
            y="600"
            width={Math.max(20, Math.round(250 * p))}
            height="10"
            rx="5"
            fill="#ffc46b"
            className={styles.barFill}
          />

          {/* Bottom card from loader.svg: x50 y660 w290 h90 rx18. */}
          <rect
            x="50"
            y="660"
            width="290"
            height="90"
            rx="18"
            fill="#121c45"
            stroke="#ffc46b"
            strokeOpacity="0.18"
          />
        </svg>
        )}

        {/* Text sits inside the bottom card (same 390×844 canvas units). */}
        <div className={styles.card}>
          <p className={styles.title}>محراب النور</p>
          <p className={styles.status}>{error ? "تعذّر إكمال التحميل" : !online ? "لا اتصال بالشبكة" : stageText(percent)}</p>
          <div
            className={styles.track}
            role="progressbar"
            aria-label="نسبة تحميل محراب النور"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <span style={{ transform: `scaleX(${p})` }} />
          </div>
          <p className={styles.percent} dir="ltr">
            {percent}٪
          </p>
        </div>

        {/* Error / offline state: gentle amber tone, concrete action. */}
        {error || !online ? (
          <div className={styles.notice} role="alert">
            <p>
              {error
                ? "لم نتمكن من تجهيز التجربة الآن."
                : "يبدو أن الاتصال انقطع أثناء التحميل."}
            </p>
            {onRetry ? (
              <button type="button" className={styles.retry} onClick={onRetry}>
                إعادة المحاولة
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Verified tip — only when the caller supplies a sourced, verified one. */}
        {tip && showTip && !error ? (
          <aside className={styles.tip}>
            <p>{tip.text}</p>
            <small>المصدر: {tip.source}</small>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
