/**
 * Cinematic night-portal backdrop for the access page — drawn entirely in
 * code (SVG + CSS gradients). No reference image is used as a UI substitute;
 * the canonical brand medallion (logo.webp) is the only raster, used as the
 * seal itself.
 */
import styles from "./AccessPage.module.css";

/** Deterministic pseudo-random so SSR/CSR and re-renders never flicker. */
function seeded(index: number, mod: number): number {
  const x = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return ((x - Math.floor(x)) * mod + mod) % mod;
}

function Stars() {
  return (
    <div className={styles.stars} aria-hidden="true">
      {Array.from({ length: 52 }, (_, i) => (
        <span
          key={i}
          className={styles.star}
          style={{
            insetInlineStart: `${seeded(i, 100)}%`,
            top: `${seeded(i + 99, 62)}%`,
            width: `${1 + seeded(i + 7, 2)}px`,
            height: `${1 + seeded(i + 7, 2)}px`,
            animationDelay: `${seeded(i + 13, 5).toFixed(2)}s`,
            animationDuration: `${(2.6 + seeded(i + 21, 3)).toFixed(2)}s`,
          }}
        />
      ))}
    </div>
  );
}

function Embers() {
  return (
    <div className={styles.embers} aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <span
          key={i}
          className={styles.ember}
          style={{
            insetInlineStart: `${4 + seeded(i + 3, 92)}%`,
            animationDelay: `${seeded(i + 31, 9).toFixed(2)}s`,
            animationDuration: `${(7 + seeded(i + 17, 6)).toFixed(2)}s`,
          }}
        />
      ))}
    </div>
  );
}

/** Ornate pointed arch frame behind the card. */
function ArchFrame() {
  const studs: [number, number][] = [
    [90, 430], [118, 300], [185, 190], [300, 108], [450, 62], [600, 108], [715, 190], [782, 300], [810, 430],
  ];
  return (
    <svg className={styles.arch} viewBox="0 0 900 1000" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMin meet">
      <defs>
        <linearGradient id="yra-arch-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f7e3a1" />
          <stop offset="45%" stopColor="#d9b45c" />
          <stop offset="100%" stopColor="#8a6420" />
        </linearGradient>
      </defs>
      <path
        d="M 90 1000 L 90 430 C 90 210 300 92 450 60 C 600 92 810 210 810 430 L 810 1000"
        stroke="url(#yra-arch-gold)"
        strokeWidth="5"
        opacity="0.95"
      />
      <path
        d="M 128 1000 L 128 438 C 128 240 318 132 450 102 C 582 132 772 240 772 438 L 772 1000"
        stroke="url(#yra-arch-gold)"
        strokeWidth="1.6"
        opacity="0.6"
      />
      {studs.map(([cx, cy], i) => (
        <g key={i} transform={`translate(${cx} ${cy})`}>
          <circle r="7" fill="#0a2c24" stroke="#d9b45c" strokeWidth="1.4" />
          <circle r="2.4" fill="#e9cd7d" />
        </g>
      ))}
      {/* finial */}
      <g transform="translate(450 34)">
        <path d="M 0 -18 L 10 0 L 0 18 L -10 0 Z" fill="#0a2c24" stroke="#e9cd7d" strokeWidth="1.6" />
        <circle cy="-24" r="3.4" fill="#e9cd7d" />
      </g>
    </svg>
  );
}

/** Hanging Ramadan lantern with animated flame. */
function Lantern({ className }: { className?: string }) {
  return (
    <div className={`${styles.lanternWrap} ${className ?? ""}`} aria-hidden="true">
      <div className={styles.lanternGlow} />
      <svg className={styles.lantern} viewBox="0 0 120 230" fill="none">
        <defs>
          <linearGradient id={`yra-glass-${className ?? "l"}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#3d2b08" />
            <stop offset="30%" stopColor="#ffdf9a" />
            <stop offset="50%" stopColor="#fff3c4" />
            <stop offset="70%" stopColor="#ffdf9a" />
            <stop offset="100%" stopColor="#3d2b08" />
          </linearGradient>
          <radialGradient id={`yra-flame-${className ?? "l"}`} cx="0.5" cy="0.65" r="0.6">
            <stop offset="0%" stopColor="#fffbe8" />
            <stop offset="45%" stopColor="#ffd76a" />
            <stop offset="100%" stopColor="#ff9d2e" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`yra-cap-${className ?? "l"}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f0d488" />
            <stop offset="100%" stopColor="#8a6420" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="10" r="7" stroke="#d9b45c" strokeWidth="2.4" />
        <line x1="60" y1="17" x2="60" y2="34" stroke="#d9b45c" strokeWidth="2.4" />
        <path d="M 42 34 L 78 34 L 72 50 L 48 50 Z" fill={`url(#yra-cap-${className ?? "l"})`} stroke="#d9b45c" strokeWidth="1.6" />
        <path d="M 34 50 L 86 50 L 92 168 L 28 168 Z" fill={`url(#yra-glass-${className ?? "l"})`} stroke="#d9b45c" strokeWidth="2" />
        {/* glass ribs */}
        {[44, 60, 76].map((x) => (
          <line key={x} x1={x} y1="52" x2={x} y2="166" stroke="#a97f2c" strokeWidth="1" opacity="0.7" />
        ))}
        <ellipse className={styles.flame} cx="60" cy="122" rx="13" ry="24" fill={`url(#yra-flame-${className ?? "l"})`} />
        <path d="M 28 168 L 92 168 L 84 184 L 36 184 Z" fill="#8a6420" stroke="#d9b45c" strokeWidth="1.6" />
        <line x1="60" y1="184" x2="60" y2="204" stroke="#d9b45c" strokeWidth="2" />
        <path d="M 60 204 L 68 218 L 60 226 L 52 218 Z" fill="#d9b45c" />
      </svg>
    </div>
  );
}

/** Crescent moon. */
function Crescent() {
  return (
    <svg className={styles.moon} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <mask id="yra-crescent-mask">
          <rect width="120" height="120" fill="white" />
          <circle cx="78" cy="48" r="40" fill="black" />
        </mask>
        <radialGradient id="yra-moon-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#fdf3cf" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#fdf3cf" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#fdf3cf" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="58" fill="url(#yra-moon-glow)" />
      <circle cx="60" cy="60" r="34" fill="#f6e7bd" mask="url(#yra-crescent-mask)" />
    </svg>
  );
}

/** Brass astrolabe, drawn as instrument, not ornament: concentric rings,
 *  hour ticks, and the celestial net that once measured prayer time. */
function Astrolabe() {
  const ticks = Array.from({ length: 72 }, (_, i) => i * 5);
  const net = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <svg className={styles.astrolabe} viewBox="0 0 400 400" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="yra-astro-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="55%" stopColor="#e5c777" stopOpacity="0" />
          <stop offset="100%" stopColor="#e5c777" stopOpacity="0.12" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="190" fill="url(#yra-astro-glow)" />
      <g className={styles.astroRings} stroke="#e5c777" strokeWidth="0.9" opacity="0.65">
        <circle cx="200" cy="200" r="184" />
        <circle cx="200" cy="200" r="166" strokeDasharray="1 7" />
        <circle cx="200" cy="200" r="132" />
        <circle cx="200" cy="200" r="78" strokeDasharray="3 9" />
        <circle cx="200" cy="200" r="42" />
      </g>
      <g className={styles.astroTicks} stroke="#e5c777" strokeWidth="1" opacity="0.55">
        {ticks.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const long = deg % 30 === 0;
          const r1 = 184;
          const r2 = long ? 166 : 176;
          return (
            <line
              key={deg}
              x1={200 + Math.cos(rad) * r1}
              y1={200 + Math.sin(rad) * r1}
              x2={200 + Math.cos(rad) * r2}
              y2={200 + Math.sin(rad) * r2}
              strokeWidth={long ? 1.6 : 0.8}
            />
          );
        })}
      </g>
      <g className={styles.astroNet} stroke="#e9cd7d" strokeWidth="0.7" opacity="0.4">
        {net.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <line
              key={deg}
              x1={200 + Math.cos(rad) * 42}
              y1={200 + Math.sin(rad) * 42}
              x2={200 + Math.cos(rad) * 132}
              y2={200 + Math.sin(rad) * 132}
            />
          );
        })}
        <circle cx="200" cy="200" r="104" strokeDasharray="2 12" />
      </g>
      <g className={styles.astroStars} fill="#f7e6b4">
        {[
          [200, 68], [320, 150], [286, 300], [128, 296], [86, 132],
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={i % 2 ? 1.6 : 2.4} opacity="0.75" />
        ))}
      </g>
      <g className={styles.astroRule} stroke="#f0d68f" strokeWidth="1.1" opacity="0.75">
        <line x1="200" y1="16" x2="200" y2="384" strokeDasharray="18 8 2 8" />
        <line x1="16" y1="200" x2="384" y2="200" strokeDasharray="18 8 2 8" />
      </g>
    </svg>
  );
}

/** Mosque skyline silhouette along the bottom. */
function Skyline() {
  const window = (x: number, y: number) => (
    <rect key={`${x}-${y}`} x={x} y={y} width="5" height="8" rx="2" fill="#e9cd7d" opacity="0.85" />
  );
  const minaret = (x: number) => (
    <g key={x} fill="#04231c">
      <rect x={x} y={150} width="34" height="110" />
      <rect x={x - 5} y={140} width="44" height="12" rx="2" />
      <rect x={x + 5} y={96} width="24" height="48" />
      <rect x={x + 1} y={88} width="32" height="10" rx="2" />
      <path d={`M ${x + 4} 88 L ${x + 17} 52 L ${x + 30} 88 Z`} />
      <circle cx={x + 17} cy="46" r="4" fill="#e9cd7d" />
    </g>
  );
  const dome = (x: number, w: number) => (
    <g key={x} fill="#04231c">
      <rect x={x} y={196} width={w} height="64" />
      <rect x={x + 10} y={176} width={w - 20} height="24" />
      <path d={`M ${x + 8} 178 C ${x + 8} 128 ${x + w / 2} 108 ${x + w / 2} 104 C ${x + w - 8} 108 ${x + w - 8} 128 ${x + w - 8} 178 Z`} />
      <rect x={x + w / 2 - 2} y={88} width="4" height="18" />
      <circle cx={x + w / 2} cy="86" r="4" fill="#e9cd7d" />
    </g>
  );
  return (
    <svg className={styles.skyline} viewBox="0 0 1440 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect x="0" y="212" width="1440" height="48" fill="#04231c" />
      {minaret(70)}
      {dome(210, 190)}
      {minaret(470)}
      {dome(1030, 190)}
      {minaret(1336)}
      {/* lit windows */}
      {[110, 132, 250, 300, 360, 500, 540, 1080, 1130, 1200, 1260, 1370].map((x) => window(x, 226))}
      {[246, 300, 1066, 1130].map((x) => window(x, 188))}
    </svg>
  );
}

export function AccessScene() {
  return (
    <div className={styles.scene} aria-hidden="true">
      <div className={styles.sky} />
      <Stars />
      <Crescent />
      <Astrolabe />
      <ArchFrame />
      <Lantern className={styles.lanternLeft} />
      <Lantern className={styles.lanternRight} />
      <Skyline />
      <div className={styles.water}>
        <span className={`${styles.reflection} ${styles.reflectionLeft}`} />
        <span className={`${styles.reflection} ${styles.reflectionRight}`} />
        <span className={`${styles.reflection} ${styles.reflectionMoon}`} />
      </div>
      <Embers />
    </div>
  );
}
