import { useEffect, useMemo, useState } from "react";
import styles from "./MigrationLoader.module.css";

interface MigrationLoaderProps {
  /** Real loading progress, 0..1 (see lib/boot-progress.ts). */
  progress: number;
  /** True when the application has painted its first frame. */
  done: boolean;
  /** Called after the doorway has opened; the parent unmounts the loader. */
  onFinished: () => void;
}

interface CamelSpec {
  x: number;
  y: number;
  scale: number;
  delay: number;
  duration: number;
}

// 7 silhouettes, staggered sizes and gaits (mandate: 6–9 camels).
const CARAVAN: CamelSpec[] = [
  { x: 1130, y: 622, scale: 0.92, delay: 0, duration: 760 },
  { x: 1046, y: 636, scale: 0.78, delay: 180, duration: 820 },
  { x: 966, y: 610, scale: 0.86, delay: 90, duration: 700 },
  { x: 884, y: 628, scale: 0.66, delay: 260, duration: 860 },
  { x: 806, y: 600, scale: 0.74, delay: 40, duration: 780 },
  { x: 724, y: 616, scale: 0.58, delay: 220, duration: 840 },
  { x: 648, y: 604, scale: 0.64, delay: 130, duration: 740 },
];

const ROUTE_LENGTH = 1600;
const ROUTE_D = "M1380 640 C1240 606 1150 656 1000 628 C880 604 800 596 700 610 C560 630 430 592 300 620 C220 638 130 628 40 616";

function Camel({ spec }: { spec: CamelSpec }) {
  return (
    <g
      transform={`translate(${spec.x} ${spec.y}) scale(${spec.scale})`}
      className={styles.camel}
      style={{ animationDelay: `${spec.delay}ms`, animationDuration: `${spec.duration}ms` }}
    >
      {/* Silhouette only: an animal, never a rider or a figure. */}
      <g fill="#160f07">
        <path d="M-34 0 C-40-10-34-20-24-20 C-22-30-12-34-4-28 C2-38 16-36 20-26 C30-26 34-18 32-8 L28 0 Z" />
        <path d="M22-14 C30-18 32-26 34-32 C36-38 40-42 46-44 L50-38 C44-34 42-28 40-22 C38-12 34-6 26-4 Z" />
        <ellipse cx="50" cy="-42" rx="7" ry="4.6" transform="rotate(-18 50 -42)" />
        <path d="M46-46 L44-52 L50-48 Z" />
        <rect x="-30" y="-2" width="4.6" height="22" rx="2" />
        <rect x="-16" y="-2" width="4.4" height="24" rx="2" />
        <rect x="10" y="-2" width="4.4" height="24" rx="2" />
        <rect x="22" y="-2" width="4.6" height="22" rx="2" />
        <path d="M-34-8 C-44-6-46 2-42 8 L-40 6 C-42 0-40-4-32-4 Z" />
      </g>
    </g>
  );
}

export function MigrationLoader({ progress, done, onFinished }: MigrationLoaderProps) {
  const [opening, setOpening] = useState(false);
  const p = Math.min(1, Math.max(0, progress));

  useEffect(() => {
    if (!done) return;
    setOpening(true);
    const timer = window.setTimeout(onFinished, 1050);
    return () => window.clearTimeout(timer);
  }, [done, onFinished]);

  const sky = useMemo(() => {
    const night = Math.max(0, 1 - p * 1.35);
    const dawn = Math.min(1, p / 0.55);
    const morning = Math.max(0, (p - 0.62) / 0.38);
    return { night, dawn, morning };
  }, [p]);

  const starOpacity = Math.max(0, 1 - p * 1.7);
  const sunOpacity = Math.min(1, Math.max(0, (p - 0.3) / 0.45));
  const palmOpacity = Math.min(1, Math.max(0, (p - 0.72) / 0.28));
  const percent = Math.round(p * 100);

  return (
    <div
      className={`${styles.loader} ${opening ? styles.opening : ""}`}
      role="status"
      aria-live="polite"
      aria-label="طريق الهجرة — تحميل التجربة"
      dir="rtl"
      data-visual="migration-loader"
      data-progress={percent}
    >
      <svg
        className={styles.scene}
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mrSkyNight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#060a1a" />
            <stop offset="0.62" stopColor="#0b1026" />
            <stop offset="1" stopColor="#1d2242" />
          </linearGradient>
          <linearGradient id="mrSkyDawn" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1d2a52" />
            <stop offset="0.6" stopColor="#6d4a63" />
            <stop offset="1" stopColor="#d99a6b" />
          </linearGradient>
          <linearGradient id="mrSkyMorning" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8fb6d9" />
            <stop offset="0.62" stopColor="#e6c98f" />
            <stop offset="1" stopColor="#f4e3bb" />
          </linearGradient>
          <linearGradient id="mrDune" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#caa46a" />
            <stop offset="1" stopColor="#7d5a33" />
          </linearGradient>
          <linearGradient id="mrDuneFar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8a6a4a" />
            <stop offset="1" stopColor="#3d2c1c" />
          </linearGradient>
          <radialGradient id="mrSunGlow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffe9b0" stopOpacity="0.95" />
            <stop offset="0.45" stopColor="#f0b268" stopOpacity="0.55" />
            <stop offset="1" stopColor="#f0b268" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1440" height="900" fill="url(#mrSkyNight)" />
        <rect width="1440" height="900" fill="url(#mrSkyDawn)" opacity={sky.dawn * (1 - sky.morning)} />
        <rect width="1440" height="900" fill="url(#mrSkyMorning)" opacity={sky.morning} />

        <g className={styles.stars} opacity={starOpacity} fill="#f3e7c8">
          {[
            [120, 120], [240, 80], [360, 160], [480, 70], [610, 130], [760, 90], [880, 150],
            [1010, 70], [1140, 130], [1270, 90], [1360, 170], [180, 250], [420, 250], [700, 230],
            [960, 250], [1220, 240], [60, 330], [540, 320], [860, 330], [1300, 330],
          ].map(([cx, cy], index) => (
            <circle
              key={index}
              cx={cx}
              cy={cy}
              r={index % 3 === 0 ? 2.4 : 1.5}
              className={styles.star}
              style={{ animationDelay: `${(index % 7) * 320}ms` }}
            />
          ))}
        </g>

        {/* Low sun at the horizon, never centred (mandate §14.2). */}
        <g opacity={sunOpacity} transform={`translate(0 ${40 - sunOpacity * 40})`}>
          <circle cx="1110" cy="640" r="230" fill="url(#mrSunGlow)" />
          <circle cx="1110" cy="640" r="62" fill="#ffdf9a" />
        </g>

        <path d="M0 660 C220 600 420 640 640 620 C900 596 1140 640 1440 600 V900 H0 Z" fill="url(#mrDuneFar)" opacity="0.9" />
        <path d="M0 720 C260 668 520 700 780 676 C1040 652 1240 692 1440 664 V900 H0 Z" fill="url(#mrDune)" />

        {/* Palm horizon the caravan is heading to. */}
        <g opacity={palmOpacity} fill="#14251b">
          {[70, 150, 235, 320].map((x, index) => (
            <g key={x} transform={`translate(${x} 616) scale(${0.8 + (index % 2) * 0.25})`}>
              <path d="M-4 0 C-2-40-4-70-8-92 L0-92 C4-66 6-36 6 0 Z" />
              <path d="M-6-90 C-30-96-46-88-56-72 C-36-76-20-78-6-82 Z" />
              <path d="M-4-92 C-18-112-38-118-58-114 C-38-104-22-96-6-86 Z" />
              <path d="M0-92 C14-112 34-120 56-116 C36-104 20-96 2-86 Z" />
              <path d="M2-88 C26-96 44-90 58-74 C38-78 20-80 4-82 Z" />
            </g>
          ))}
        </g>

        {/* The ink road draws itself with real progress. */}
        <path
          d={ROUTE_D}
          fill="none"
          stroke="#2a1f14"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={ROUTE_LENGTH}
          strokeDashoffset={ROUTE_LENGTH * (1 - p)}
          opacity="0.75"
        />
        <path
          d={ROUTE_D}
          fill="none"
          stroke="#f0b268"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeDasharray={ROUTE_LENGTH}
          strokeDashoffset={ROUTE_LENGTH * (1 - p)}
          opacity="0.8"
        />

        <g transform={`translate(${-p * 420} 0)`}>
          {CARAVAN.map((spec, index) => (
            <Camel key={index} spec={spec} />
          ))}
        </g>
      </svg>

      <div className={styles.caption}>
        <p className={styles.title}>طريق الهجرة</p>
        <p className={styles.subtitle}>قافلة المعرفة في الطريق إليك</p>
        <div className={styles.meter} role="presentation">
          <span style={{ width: `${percent}%` }} />
        </div>
        <p className={styles.percent}>{percent}٪</p>
      </div>

      {/* Two ornamented wooden doors open once loading is genuinely complete.
          They mount closed only at that moment, then swing outward to reveal
          the already-painted application behind them. */}
      {opening ? (
        <>
          <div className={`${styles.door} ${styles.doorRight}`} aria-hidden="true">
            <span className={styles.doorStar} />
          </div>
          <div className={`${styles.door} ${styles.doorLeft}`} aria-hidden="true">
            <span className={styles.doorStar} />
          </div>
        </>
      ) : null}
    </div>
  );
}
